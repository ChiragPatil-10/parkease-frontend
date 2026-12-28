/** The little 3D maths the city scene needs. Matrices are 4 by 4, column by column, as WebGL expects them. */
export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
/** 0 to 1 with a soft start and end. */
export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    }
  }
  return out;
}

export function lookAt(eye: Vec3, target: Vec3): Mat4 {
  const z = normalize(sub(eye, target));
  const x = normalize(cross([0, 0, 1], z));
  const y = cross(z, x);
  // prettier-ignore
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

/** shiftX moves the middle of the picture to the side: 0.3 is 15% of the width to the right. */
export function perspective(fov: number, aspect: number, near: number, far: number, shiftX = 0): Mat4 {
  const f = 1 / Math.tan(fov / 2);
  const depth = near - far;
  // prettier-ignore
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    -shiftX, 0, (far + near) / depth, -1,
    0, 0, (2 * far * near) / depth, 0,
  ]);
}

export function orthographic(size: number, near: number, far: number): Mat4 {
  // prettier-ignore
  return new Float32Array([
    1 / size, 0, 0, 0,
    0, 1 / size, 0, 0,
    0, 0, -2 / (far - near), 0,
    0, 0, -(far + near) / (far - near), 1,
  ]);
}

/** Position, turn around the vertical axis, scale, and pitch (nose up or down). */
export function transform(at: Vec3, yaw = 0, scale: Vec3 = [1, 1, 1], pitch = 0): Mat4 {
  const [c, s, p, q] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const [sx, sy, sz] = scale;
  // prettier-ignore
  return new Float32Array([
    c * p * sx, s * p * sx, q * sx, 0,
    -s * sy, c * sy, 0, 0,
    -c * q * sz, -s * q * sz, p * sz, 0,
    at[0], at[1], at[2], 1,
  ]);
}

/** "#rrggbb" to linear light, which the shader calculates in. */
export function color(hex: string): Vec3 {
  const channel = (i: number) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2;
  return [channel(1), channel(3), channel(5)];
}
