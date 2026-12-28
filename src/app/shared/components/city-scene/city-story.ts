import {
  AMBER,
  barrierMesh,
  bayFrameMesh,
  carMesh,
  cityMesh,
  GREEN,
  lightMesh,
  MY_PAINT,
  PAINTS,
  pinMesh,
  routeMesh,
} from './city-meshes';
import { ease, lerp, mix, transform, Vec3 } from './gl-math';
import { Bay, JOIN, LotTraffic, MY_BAY, ROUTE } from './lot-traffic';
import { Camera, Item, Mesh, Renderer } from './renderer';

export interface Label {
  text: string;
  at: Vec3;
  /** The visitor's own lot or bay. */
  mine: boolean;
}
export interface Frame {
  labels: Label[];
  /** 0 is clear, 1 is fully faded out. */
  fade: number;
}

/** Seconds: the city from above, before the car starts. */
const OVERVIEW = 3;
const PRICES_VISIBLE = 6.5;
const PARKED_VIEW = 5.5;
/** After this part of the route the label shows the bay instead of the lot. */
const STREET_PART = 0.82;

const OVERVIEW_CAMERA = { eye: [-60, -205, 200] as Vec3, target: [-47, -2, 0] as Vec3 };
const LOT_CAMERA = { eye: [-24, -33, 22] as Vec3, target: [1, 1, 0] as Vec3 };
const OTHER_LOTS: Label[] = [
  { text: '₹55/hr', at: [60, 72, 16], mine: false },
  { text: '₹35/hr', at: [-118, -78, 18], mine: false },
  { text: '₹60/hr', at: [0, 128, 18], mine: false },
];
const ID = transform([0, 0, 0]);

/**
 * One loop: the city with prices, the drive along the route, and the car in its reserved bay.
 * The city stays the same; the other cars are different every time.
 */
export class CityStory {
  private readonly city: Mesh;
  private readonly route: Mesh;
  private readonly car: Mesh;
  private readonly light: Mesh;
  private readonly frame: Mesh;
  private readonly pin: Mesh;
  private readonly barrier: Mesh;
  private readonly bay: Bay;
  private readonly through = Array.from({ length: 26 }, (_, i) => ({
    x: [30, 90, 150][i % 3],
    side: i % 2 ? 1 : -1,
    start: Math.floor(i / 6) * 68 + (i % 6) * 9,
    paint: PAINTS[(i * 5) % PAINTS.length],
  }));

  private traffic = new LotTraffic(PAINTS.length);
  private time = 0;
  private parkedFor = 0;
  private camera = OVERVIEW_CAMERA;
  private streetCamera = OVERVIEW_CAMERA;
  private readonly gates = [0, 0];

  constructor(private readonly renderer: Renderer) {
    this.bay = this.traffic.bays.find((bay) => bay.id === MY_BAY)!;
    this.city = renderer.upload(cityMesh(this.traffic.bays));
    this.route = renderer.upload(routeMesh(this.bay));
    this.car = renderer.upload(carMesh());
    this.light = renderer.upload(lightMesh());
    this.frame = renderer.upload(bayFrameMesh());
    this.pin = renderer.upload(pinMesh());
    this.barrier = renderer.upload(barrierMesh());
  }

  /** Moves everything on by dt seconds and draws it. */
  play(dt: number, shiftX: number): Frame {
    this.time += dt;
    this.traffic.step(dt, this.time >= OVERVIEW);
    const mine = this.traffic.mine;
    if (mine.state === 'parked') this.parkedFor += dt;

    const start = ease(this.time / 6);
    this.moveCamera(dt, start);
    const camera: Camera = { ...this.camera, shadowSize: lerp(150, 60, start) };
    this.renderer.draw(this.items(), camera, shiftX);

    const fade = Math.max(0, 1 - this.time, this.parkedFor - PARKED_VIEW);
    const labels = this.labels();
    if (this.parkedFor > PARKED_VIEW + 1.1) this.restart();
    return { labels, fade: Math.min(1, fade) };
  }

  private restart(): void {
    this.traffic = new LotTraffic(PAINTS.length);
    this.time = 0;
    this.parkedFor = 0;
    this.camera = OVERVIEW_CAMERA;
  }

  private moveCamera(dt: number, start: number): void {
    const mine = this.traffic.mine;
    let wanted: typeof OVERVIEW_CAMERA;
    if (mine.state === 'route') {
      const { x, y } = this.traffic.pose(mine);
      wanted = {
        eye: mix(OVERVIEW_CAMERA.eye, [x - 14, y - 48, 44], start),
        target: mix(OVERVIEW_CAMERA.target, [x + 4, y + 4, 0], start),
      };
      this.streetCamera = wanted;
    } else {
      const t = mine.state === 'lane' ? ease((mine.s - JOIN) / (this.bay.turn - JOIN)) : 1;
      wanted = {
        eye: mix(this.streetCamera.eye, LOT_CAMERA.eye, t),
        target: mix(this.streetCamera.target, LOT_CAMERA.target, t),
      };
    }
    const follow = 1 - Math.exp(-dt * 3);
    this.camera = {
      eye: mix(this.camera.eye, wanted.eye, follow),
      target: mix(this.camera.target, wanted.target, follow),
    };
  }

  private items(): Item[] {
    const items: Item[] = [
      { mesh: this.city, at: ID },
      { mesh: this.route, at: ID },
    ];
    const gateOpen = [0, 0];
    for (const car of this.traffic.cars) {
      const { x, y, yaw } = this.traffic.pose(car);
      const paint = car.mine ? MY_PAINT : PAINTS[car.paint];
      items.push({ mesh: this.car, at: transform([x, y, 0], yaw), paint });
      if (car.state !== 'lane') continue;
      if (x > -31 && x < -17 && Math.abs(y) < 3) gateOpen[0] = 1;
      if (x > -29 && x < -14 && Math.abs(y - 17) < 3) gateOpen[1] = 1;
    }
    for (const { x, side, start, paint } of this.through) {
      const y = side * (((start + this.time * 9) % 340) - 170);
      items.push({ mesh: this.car, at: transform([x - side * 2, y, 0], (side * Math.PI) / 2), paint });
    }
    [-3.6, 13.4].forEach((y, i) => {
      this.gates[i] = lerp(this.gates[i], gateOpen[i], 0.06);
      const at = transform([-22.6, y, 1.05], Math.PI / 2, [1, 1, 1], this.gates[i] * 1.4);
      items.push({ mesh: this.barrier, at });
    });
    for (const bay of this.traffic.bays) {
      if (bay.taken) continue;
      const at = transform([bay.x, bay.y + bay.side * 2.32, 0.1], 0, [1.2, 0.14, 0.14]);
      items.push({ mesh: this.light, at, paint: bay.reserved ? AMBER : GREEN });
    }
    const { x, y } = this.bay;
    items.push({ mesh: this.frame, at: transform([x, y, 0], Math.PI / 2) });
    if (!this.arrived()) {
      const height = 1.6 + Math.sin(this.time * 2.4) * 0.25;
      items.push({ mesh: this.pin, at: transform([x, y, height], this.time * 1.2) });
    }
    return items;
  }

  private arrived(): boolean {
    return this.traffic.mine.state === 'in' || this.traffic.mine.state === 'parked';
  }

  private labels(): Label[] {
    const mine = this.traffic.mine;
    const labels = this.time < PRICES_VISIBLE ? [...OTHER_LOTS] : [];
    if (mine.state === 'route' && mine.s < ROUTE.length * STREET_PART) {
      labels.push({ text: '₹40/hr, your lot', at: [-1, 8, 9], mine: true });
    } else {
      const status =
        mine.state === 'parked' ? 'Checked in' : mine.state === 'in' ? 'Arriving' : 'Reserved for you';
      const at: Vec3 = [this.bay.x, this.bay.y, this.arrived() ? 2.9 : 4.1];
      labels.push({ text: `${MY_BAY}  ${status}`, at, mine: true });
    }
    return labels;
  }
}
