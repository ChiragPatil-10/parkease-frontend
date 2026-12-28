import { lerp } from './gl-math';

type Point = readonly [number, number];
export interface Pose {
  x: number;
  y: number;
  yaw: number;
}

const STEP = 0.25;
/** Half the distance between the axles: the car points from its back axle to its front axle. */
const HALF_WHEELBASE = 1.2;

/** A route along corner points, with the corners rounded. Distances are in metres from the start. */
export class Path {
  private readonly points: Point[] = [];
  private readonly distances: number[] = [0];
  readonly length: number;

  constructor(corners: Point[], radius: number) {
    let from = corners[0];
    for (let i = 1; i < corners.length - 1; i++) {
      const corner = corners[i];
      const u = direction(corner, from);
      const v = direction(corner, corners[i + 1]);
      const start: Point = [corner[0] + u[0] * radius, corner[1] + u[1] * radius];
      const end: Point = [corner[0] + v[0] * radius, corner[1] + v[1] * radius];
      const centre: Point = [start[0] + v[0] * radius, start[1] + v[1] * radius];
      this.line(from, start);
      const a = Math.atan2(start[1] - centre[1], start[0] - centre[0]);
      const turn = Math.atan2(end[1] - centre[1], end[0] - centre[0]) - a;
      const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
      const steps = Math.ceil((Math.abs(angle) * radius) / STEP);
      for (let j = 0; j < steps; j++) {
        const at = a + (angle * j) / steps;
        this.points.push([centre[0] + Math.cos(at) * radius, centre[1] + Math.sin(at) * radius]);
      }
      from = end;
    }
    const last = corners[corners.length - 1];
    this.line(from, last);
    this.points.push(last);
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      this.distances.push(this.distances[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.distances[this.distances.length - 1];
  }

  pose(distance: number): Pose {
    const back = this.point(distance - HALF_WHEELBASE);
    const front = this.point(distance + HALF_WHEELBASE);
    return {
      x: (back[0] + front[0]) / 2,
      y: (back[1] + front[1]) / 2,
      yaw: Math.atan2(front[1] - back[1], front[0] - back[0]),
    };
  }

  /** The distance along the path of the place closest to x, y. */
  closest(x: number, y: number): number {
    let best = 0;
    let least = Infinity;
    this.points.forEach((p, i) => {
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < least) {
        least = d;
        best = this.distances[i];
      }
    });
    return best;
  }

  /** Before the start and after the end the path goes straight on. */
  private point(distance: number): Point {
    const p = this.points;
    if (distance <= 0) return beyond(p[0], p[1], p[0], distance);
    if (distance >= this.length) {
      return beyond(p[p.length - 2], p[p.length - 1], p[p.length - 1], distance - this.length);
    }
    let low = 0;
    let high = p.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (this.distances[middle] <= distance) low = middle;
      else high = middle;
    }
    const t = (distance - this.distances[low]) / (this.distances[high] - this.distances[low] || 1);
    return [lerp(p[low][0], p[high][0], t), lerp(p[low][1], p[high][1], t)];
  }

  private line(a: Point, b: Point): void {
    const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
    for (let i = 0; i < steps; i++) {
      this.points.push([lerp(a[0], b[0], i / steps), lerp(a[1], b[1], i / steps)]);
    }
  }
}

function direction(from: Point, to: Point): Point {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
}

function beyond(a: Point, b: Point, start: Point, distance: number): Point {
  const d = direction(a, b);
  return [start[0] + d[0] * distance, start[1] + d[1] * distance];
}
