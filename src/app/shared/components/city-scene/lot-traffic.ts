import { Path, Pose } from './path';

export const BAYS_PER_ROW = 11;
export const BAY_WIDTH = 2.6;
/** The bay that is reserved for the visitor's car. */
export const MY_BAY = 'B8';

/** One way through the lot: in from the road, along both lanes, and out again. */
export const LOOP = new Path(
  [[-32, -75], [-32, 0], [18, 0], [18, 17], [-32, 17], [-32, 110]],
  4.6,
);
/** The visitor's drive through the city. It joins the loop just before the entrance. */
export const ROUTE = new Path(
  [[-151.8, 97], [-151.8, 48], [-88, 48], [-88, -52], [-32, -52], [-32, -12]],
  6,
);
export const JOIN = LOOP.closest(-32, -12);
const ENTRY = 36;
/** A bay path starts on the lane; this first part of it is the same as the loop. */
const SHARED = 6.5;
const DEPARTURE_WAIT = 3;
/** This far into its bay a car no longer stands on the lane. */
const CLEAR_OF_LANE = 7;

export interface Bay {
  id: string;
  x: number;
  y: number;
  /** 1 when cars stand in it with the nose to +y, otherwise -1. */
  side: 1 | -1;
  /** Where cars leave the loop for this bay. */
  turn: number;
  depth: number;
  pose(distance: number): Pose;
  taken: boolean;
  reserved: boolean;
}

export interface TrafficCar {
  state: 'route' | 'lane' | 'in' | 'parked' | 'out' | 'gone';
  bay: Bay | null;
  /** Along the route or the loop. */
  s: number;
  /** Along the path of the bay. */
  u: number;
  speed: number;
  /** Seconds left in the bay, or before backing out. */
  wait: number;
  paint: number;
  mine: boolean;
}

function createBays(): Bay[] {
  const rows = [
    { row: 'A', y: 6, lane: 0, side: 1 },
    { row: 'B', y: -6, lane: 0, side: -1 },
    { row: 'C', y: 11, lane: 17, side: -1 },
    { row: 'D', y: 23, lane: 17, side: 1 },
  ] as const;
  return rows.flatMap(({ row, y, lane, side }) =>
    Array.from({ length: BAYS_PER_ROW }, (_, i): Bay => {
      const x = (i - (BAYS_PER_ROW - 1) / 2) * BAY_WIDTH - 1;
      const heading = lane === 0 ? 1 : -1;
      const path = new Path([[x - heading * 11, lane], [x, lane], [x, y]], 4.5);
      return {
        id: `${row}${heading === 1 ? i + 1 : BAYS_PER_ROW - i}`,
        x,
        y,
        side,
        turn: LOOP.closest(x - heading * 4.5, lane),
        depth: path.length - SHARED,
        pose: (distance) => path.pose(distance + SHARED),
        taken: false,
        reserved: false,
      };
    }),
  );
}

/** Cars that queue, park, back out and leave. The visitor's car drives in from the city and stays in its bay. */
export class LotTraffic {
  readonly bays = createBays();
  readonly mine: TrafficCar;
  cars: TrafficCar[] = [];
  private untilNext = 1;

  constructor(
    private readonly paints: number,
    private readonly random: () => number = Math.random,
  ) {
    for (const bay of this.bays) {
      if (bay.id === MY_BAY || random() > 0.62) continue;
      bay.taken = true;
      this.cars.push(this.car({ state: 'parked', bay, wait: this.between(3, 110) }));
    }
    const bay = this.bays.find((b) => b.id === MY_BAY)!;
    bay.reserved = true;
    this.mine = this.car({ state: 'route', bay, mine: true, wait: Infinity });
    this.cars.push(this.mine);
  }

  pose(car: TrafficCar): Pose {
    if (car.state === 'route') return ROUTE.pose(car.s);
    if (car.state === 'lane' || !car.bay) return LOOP.pose(car.s);
    return car.bay.pose(car.state === 'parked' ? car.bay.depth : car.u);
  }

  /** dt in seconds. The visitor's car waits at the start until `go` is true. */
  step(dt: number, go: boolean): void {
    // New cars start on the street that the visitor's car also uses, so they wait until it is past.
    if (this.mine.state !== 'route') {
      this.untilNext -= dt;
      if (this.untilNext <= 0 && !this.laneBusy(24, 75)) this.arrive();
    }
    for (const car of this.cars) {
      switch (car.state) {
        case 'route':
          if (go) this.driveRoute(car, dt);
          break;
        case 'lane':
          this.driveLane(car, dt);
          break;
        case 'in':
          this.driveIn(car, dt);
          break;
        case 'parked':
          this.stay(car, dt);
          break;
        case 'out':
          this.backOut(car, dt);
          break;
      }
    }
    this.cars = this.cars.filter((car) => car.state !== 'gone');
  }

  private arrive(): void {
    const free = this.bays.filter((bay) => !bay.taken && !bay.reserved);
    if (!free.length || this.cars.length > 33) return;
    const bay = free[Math.floor(this.random() * free.length)];
    bay.reserved = true;
    this.cars.push(this.car({ state: 'lane', bay, s: ENTRY, speed: 6, wait: this.between(25, 120) }));
    this.untilNext = this.between(5.5, 10);
  }

  private driveRoute(car: TrafficCar, dt: number): void {
    const slowDown = 6 + (ROUTE.length - car.s) * 0.38;
    car.speed = Math.min(21, slowDown, car.speed + 9 * dt);
    car.s += car.speed * dt;
    if (car.s >= ROUTE.length) {
      car.s = JOIN + car.s - ROUTE.length;
      car.state = 'lane';
    }
  }

  private driveLane(car: TrafficCar, dt: number): void {
    let wanted = 6.2;
    if (car.bay) wanted = Math.min(wanted, 2.6 + Math.max(0, car.bay.turn - car.s) * 0.42);
    for (const other of this.cars) {
      const place = other === car ? null : placeOnLoop(other);
      const gap = place === null ? 0 : place - car.s;
      if (gap > 0 && gap < 14) wanted = Math.min(wanted, Math.max(0, (gap - 6.6) * 0.9));
    }
    car.speed += Math.max(-7 * dt, Math.min(3 * dt, wanted - car.speed));
    car.s += car.speed * dt;
    if (car.bay && car.s >= car.bay.turn) {
      if (this.neighbourMoves(car)) {
        car.s = car.bay.turn;
        car.speed = 0;
        return;
      }
      car.state = 'in';
      car.u = 0;
      car.bay.taken = true;
    } else if (!car.bay && car.s > LOOP.length - 2) {
      car.state = 'gone';
    }
  }

  private driveIn(car: TrafficCar, dt: number): void {
    const rest = car.bay!.depth - car.u;
    car.speed = Math.max(0.35, Math.min(2.6, rest * 1.1));
    car.u += car.speed * dt;
    if (rest < 0.03) {
      car.state = 'parked';
      car.bay!.reserved = false;
    }
  }

  private stay(car: TrafficCar, dt: number): void {
    car.wait -= dt;
    if (car.wait > 0) return;
    const { turn } = car.bay!;
    if (this.neighbourMoves(car) || this.laneBusy(turn - 15, turn + 8)) {
      car.wait = DEPARTURE_WAIT;
      return;
    }
    car.state = 'out';
    car.u = car.bay!.depth;
    car.speed = 0;
  }

  private backOut(car: TrafficCar, dt: number): void {
    car.speed = Math.min(2.2, car.speed + 2 * dt, 0.4 + car.u * 1.2);
    car.u -= car.speed * dt;
    if (car.u > 0.05) return;
    car.state = 'lane';
    car.s = car.bay!.turn;
    car.speed = 0;
    car.bay!.taken = false;
    car.bay = null;
  }

  /** Whether another car is turning in or backing out close to the bay of this one. */
  private neighbourMoves(car: TrafficCar): boolean {
    return this.cars.some(
      (other) =>
        other !== car &&
        (other.state === 'out' || (other.state === 'in' && other.u < CLEAR_OF_LANE)) &&
        Math.abs(other.bay!.turn - car.bay!.turn) < 9,
    );
  }

  private laneBusy(from: number, to: number): boolean {
    return this.cars.some((car) => {
      const place = placeOnLoop(car);
      return place !== null && place > from && place < to;
    });
  }

  private car(values: Partial<TrafficCar> & Pick<TrafficCar, 'state' | 'bay'>): TrafficCar {
    const paint = Math.floor(this.random() * this.paints);
    return { s: 0, u: 0, speed: 0, wait: 0, mine: false, paint, ...values };
  }

  private between(a: number, b: number): number {
    return a + (b - a) * this.random();
  }
}

/** Where a car is in the way of the others on the loop. */
function placeOnLoop(car: TrafficCar): number | null {
  if (car.state === 'lane') return car.s;
  if (car.state === 'in' && car.u < CLEAR_OF_LANE) return car.bay!.turn + car.u;
  if (car.state === 'out') return car.bay!.turn + Math.min(car.u, 2);
  return null;
}
