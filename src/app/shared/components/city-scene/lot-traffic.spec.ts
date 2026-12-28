import { LotTraffic, MY_BAY, TrafficCar } from './lot-traffic';

function repeatable(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Four points along the middle of a car, and the least distance between those of two cars. */
function distance(traffic: LotTraffic, a: TrafficCar, b: TrafficCar): number {
  const points = (car: TrafficCar) => {
    const { x, y, yaw } = traffic.pose(car);
    return [-1.4, -0.5, 0.5, 1.4].map((d) => [x + Math.cos(yaw) * d, y + Math.sin(yaw) * d]);
  };
  const second = points(b);
  return Math.min(
    ...points(a).flatMap(([x, y]) => second.map(([p, q]) => Math.hypot(p - x, q - y))),
  );
}

describe('LotTraffic', () => {
  it('keeps the bay of the visitor free and parks their car in it', () => {
    const traffic = new LotTraffic(8, repeatable(5));
    const bay = traffic.bays.find((b) => b.id === MY_BAY)!;
    expect(bay.taken).toBe(false);

    let time = 0;
    while (traffic.mine.state !== 'parked' && time < 90) {
      traffic.step(0.05, true);
      time += 0.05;
    }
    expect(traffic.mine.state).toBe('parked');
    expect(time).toBeLessThan(60);
    const { x, y } = traffic.pose(traffic.mine);
    expect(Math.hypot(x - bay.x, y - bay.y)).toBeLessThan(0.3);
  });

  it('waits at the start until it may go', () => {
    const traffic = new LotTraffic(8, repeatable(5));
    traffic.step(0.05, false);
    expect(traffic.mine.s).toBe(0);
  });

  it('never puts two cars in one bay', () => {
    const traffic = new LotTraffic(8, repeatable(9));
    for (let i = 0; i < 2400; i++) {
      traffic.step(0.05, true);
      const parked = traffic.cars.filter((c) => c.state === 'parked').map((c) => c.bay!.id);
      expect(new Set(parked).size).toBe(parked.length);
    }
  });

  it.each([1, 2, 3, 4])('lets no cars drive into each other (run %i)', (seed) => {
    const traffic = new LotTraffic(8, repeatable(seed * 7919));
    let least = Infinity;
    for (let i = 0; i < 1200; i++) {
      traffic.step(0.05, true);
      if (i % 4) continue;
      const moving = traffic.cars.filter((c) => c.state !== 'parked');
      for (const car of moving) {
        for (const other of traffic.cars) {
          if (other !== car) least = Math.min(least, distance(traffic, car, other));
        }
      }
    }
    // Cars are 1.8 m wide.
    expect(least).toBeGreaterThan(1.8);
  });
});
