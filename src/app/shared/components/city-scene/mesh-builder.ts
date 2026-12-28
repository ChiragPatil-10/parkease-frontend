import { cross, dot, normalize, sub, Vec3 } from './gl-math';

/** What the shader does with a surface. */
export enum Finish {
  Plain = 0,
  /** Bright in its own colour, without shadow. */
  Glowing = 1,
  /** Wall with windows, glass front and shop front: the windows are drawn by the shader. */
  Windows = 2,
  Glass = 3,
  Shop = 4,
}

export interface Surface {
  finish?: Finish;
  /** Take the paint colour given when drawing instead of the fixed colour. */
  painted?: boolean;
  /** Fixed colour for the sides only. */
  side?: Vec3;
  rotate?: number;
}

export const FLOATS_PER_VERTEX = 11;

/** Collects triangles: position, normal, colour, finish, painted. */
export class MeshBuilder {
  readonly data: number[] = [];

  /** The normal points away from `inside`. */
  triangle(a: Vec3, b: Vec3, c: Vec3, col: Vec3, inside: Vec3, surface: Surface = {}): void {
    let normal = normalize(cross(sub(b, a), sub(c, a)));
    const middle: Vec3 = [
      (a[0] + b[0] + c[0]) / 3,
      (a[1] + b[1] + c[1]) / 3,
      (a[2] + b[2] + c[2]) / 3,
    ];
    if (dot(normal, sub(middle, inside)) < 0) normal = [-normal[0], -normal[1], -normal[2]];
    for (const point of [a, b, c]) {
      this.data.push(...point, ...normal, ...col, surface.finish ?? 0, surface.painted ? 1 : 0);
    }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, col: Vec3, inside: Vec3, surface?: Surface): void {
    this.triangle(a, b, c, col, inside, surface);
    this.triangle(a, c, d, col, inside, surface);
  }

  /** A closed shape between two outlines with the same number of points. */
  hull(bottom: Vec3[], top: Vec3[], col: Vec3, surface: Surface = {}): this {
    const all = [...bottom, ...top];
    const mean = (i: number) => all.reduce((sum, p) => sum + p[i], 0) / all.length;
    const inside: Vec3 = [mean(0), mean(1), mean(2)];
    const sides: Surface = surface.side ? { ...surface, painted: false } : surface;
    bottom.forEach((point, i) => {
      const next = (i + 1) % bottom.length;
      this.quad(point, bottom[next], top[next], top[i], surface.side ?? col, inside, sides);
    });
    for (let i = 1; i < bottom.length - 1; i++) {
      this.triangle(top[0], top[i], top[i + 1], col, inside, surface);
      this.triangle(bottom[0], bottom[i], bottom[i + 1], col, inside, surface);
    }
    return this;
  }

  /** x and y are the middle, z is the underside. */
  box(at: Vec3, size: Vec3, col: Vec3, surface: Surface = {}): this {
    const [c, s] = [Math.cos(surface.rotate ?? 0), Math.sin(surface.rotate ?? 0)];
    const outline = (z: number) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]): Vec3 => {
        const [x, y] = [(i * size[0]) / 2, (j * size[1]) / 2];
        return [at[0] + x * c - y * s, at[1] + x * s + y * c, z];
      });
    return this.hull(outline(at[2]), outline(at[2] + size[2]), col, surface);
  }

  cylinder(at: Vec3, radius: number, height: number, col: Vec3, sides = 8, topRadius = radius, surface: Surface = {}): this {
    const ring = (r: number, z: number) =>
      Array.from({ length: sides }, (_, i): Vec3 => {
        const angle = (i / sides) * Math.PI * 2;
        return [at[0] + Math.cos(angle) * r, at[1] + Math.sin(angle) * r, z];
      });
    return this.hull(ring(radius, at[2]), ring(topRadius, at[2] + height), col, surface);
  }
}
