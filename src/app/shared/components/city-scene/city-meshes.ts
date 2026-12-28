import { color, Vec3 } from './gl-math';
import { BAY_WIDTH, BAYS_PER_ROW, Bay, JOIN, LOOP, ROUTE } from './lot-traffic';
import { Finish, MeshBuilder } from './mesh-builder';
import { Pose } from './path';

// Colours of the 3D scene only. The interface uses the tokens in styles.css.
const ASPHALT = color('#474f5b');
const ROAD = color('#3d4450');
const LINE = color('#eef1f4');
const KERB = color('#b9c0c8');
const PAVEMENT = color('#cfd5db');
const GRASS = color('#9fb08c');
const LEAF = color('#6f8f66');
const LEAF_LIGHT = color('#83a274');
const TRUNK = color('#75614f');
const DARK = color('#1b2028');
const GLASS = color('#141a22');
const STEEL = color('#77818d');
const WHITE = color('#e4e7ea');
const RED = color('#d2413a');
const ROOF = color('#8b8d8e');
const BLUE = color('#2f6bff');
const WALLS = ['#d8c3a0', '#c98f6b', '#b9684c', '#e6dccb', '#a9b4ba', '#cfa877', '#8f9ca3', '#dcd6cc', '#b88a78', '#9aa58f'].map(color);
const TOWERS = ['#6f8797', '#5b7285', '#7d929c', '#4f6472'].map(color);
const AWNINGS = ['#a8423a', '#2f6b58', '#2b5a8a', '#c88a2e'].map(color);

export const AMBER = color('#f6b93b');
export const GREEN = color('#35c27a');
export const MY_PAINT = color('#ffffff');
export const PAINTS = ['#e8ebee', '#aab3bd', '#5b6673', '#2b323c', '#7f8a96', '#27476b', '#8d2f2c', '#cfd5db'].map(color);

const GROUND = -0.14;
const GROUND_FLOOR = 3.6;
const STOREY = 3.3;
const STREETS_X = [-330, -270, -210, -150, -90, -30, 30, 90, 150];
const STREETS_Y = [-160, -105, -50, 45, 100, 155];

/** The same city on every visit. */
function repeatableRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const mirror = (f: (side: 1 | -1) => void): void => {
  f(-1);
  f(1);
};

/** A car of 4.3 m with its nose to +x, in the paint given when drawing. */
export function carMesh(): MeshBuilder {
  const m = new MeshBuilder();
  const painted = { painted: true };
  // Cross-sections of the body: x, underside, top, half the width.
  const sections = [
    [-2.18, 0.34, 0.8, 0.74],
    [-2.02, 0.26, 0.93, 0.86],
    [-1.1, 0.24, 0.97, 0.91],
    [0.75, 0.24, 0.93, 0.91],
    [1.75, 0.26, 0.8, 0.86],
    [2.1, 0.32, 0.66, 0.74],
  ];
  const outline = ([x, low, high, w]: number[]): Vec3[] => [
    [x, -w * 0.9, low],
    [x, -w, low + 0.2],
    [x, -w, high - 0.16],
    [x, -w * 0.84, high],
    [x, w * 0.84, high],
    [x, w, high - 0.16],
    [x, w, low + 0.2],
    [x, w * 0.9, low],
  ];
  for (let i = 0; i < sections.length - 1; i++) {
    const [a, b] = [outline(sections[i]), outline(sections[i + 1])];
    const inside: Vec3 = [(sections[i][0] + sections[i + 1][0]) / 2, 0, 0.6];
    a.forEach((p, j) => {
      const next = (j + 1) % a.length;
      m.quad(p, a[next], b[next], b[j], WHITE, inside, painted);
    });
  }
  for (const end of [outline(sections[0]), outline(sections[5])]) {
    for (let j = 1; j < 7; j++) m.triangle(end[0], end[j], end[j + 1], WHITE, [0, 0, 0.6], painted);
  }
  m.hull(
    [[-1.75, -0.78, 0.93], [1, -0.78, 0.88], [1, 0.78, 0.88], [-1.75, 0.78, 0.93]],
    [[-1.15, -0.6, 1.4], [0.15, -0.6, 1.42], [0.15, 0.6, 1.42], [-1.15, 0.6, 1.4]],
    WHITE,
    { painted: true, side: GLASS },
  );
  mirror((side) => {
    m.box([0.62, side * 0.98, 0.88], [0.2, 0.18, 0.13], WHITE, painted);
    m.box([2.07, side * 0.56, 0.5], [0.1, 0.3, 0.12], color('#fff8e0'), { finish: Finish.Glowing });
    m.box([-2.13, side * 0.56, 0.64], [0.12, 0.32, 0.11], RED, { finish: Finish.Glowing });
    for (const x of [-1.32, 1.32]) {
      const wheel = (radius: number, y: number, points: number) =>
        Array.from({ length: points }, (_, i): Vec3 => {
          const angle = (i / points) * Math.PI * 2;
          return [x + Math.cos(angle) * radius, y, 0.33 + Math.sin(angle) * radius];
        });
      m.hull(wheel(0.33, side * 0.71, 12), wheel(0.33, side * 0.93, 12), DARK);
      m.hull(wheel(0.18, side * 0.82, 8), wheel(0.18, side * 0.94, 8), STEEL);
    }
  });
  return m;
}

/** A 1 m cube in the paint given when drawing. */
export function lightMesh(): MeshBuilder {
  return new MeshBuilder().box([0, 0, 0], [1, 1, 1], WHITE, { painted: true, finish: Finish.Glowing });
}

/** The outline around the reserved bay. */
export function bayFrameMesh(): MeshBuilder {
  const m = new MeshBuilder();
  mirror((side) => {
    m.box([0, side * 1.17, 0.03], [5, 0.14, 0.03], AMBER, { finish: Finish.Glowing });
    m.box([side * 2.43, 0, 0.03], [0.14, 2.48, 0.03], AMBER, { finish: Finish.Glowing });
  });
  return m;
}

export function pinMesh(): MeshBuilder {
  const glowing = { finish: Finish.Glowing };
  return new MeshBuilder()
    .cylinder([0, 0, 0], 0.02, 1.2, AMBER, 8, 0.75, glowing)
    .cylinder([0, 0, 1.2], 0.75, 0.5, AMBER, 8, 0.4, glowing);
}

export function barrierMesh(): MeshBuilder {
  const m = new MeshBuilder().box([2.7, 0, -0.08], [5.4, 0.12, 0.16], LINE);
  for (const x of [1.6, 3.2, 4.8]) m.box([x, 0, -0.09], [0.7, 0.13, 0.18], RED);
  return m;
}

/** The blue line on the street, from the start to the reserved bay. */
export function routeMesh(bay: Bay): MeshBuilder {
  const m = new MeshBuilder();
  const dash = (p: Pose) =>
    m.box([p.x, p.y, 0.02], [1.75, 0.75, 0.05], BLUE, { finish: Finish.Glowing, rotate: p.yaw });
  for (let s = 0; s < ROUTE.length; s += 1.5) dash(ROUTE.pose(s));
  for (let s = JOIN; s < bay.turn; s++) dash(LOOP.pose(s));
  for (let u = 0; u < bay.depth; u += 0.8) dash(bay.pose(u));
  return m;
}

/** Streets, buildings, trees and the parking lot: everything that does not move. */
export function cityMesh(bays: Bay[]): MeshBuilder {
  const m = new MeshBuilder();
  const random = repeatableRandom(11);
  m.box([-40, 20, -0.5], [640, 520, 0.36], PAVEMENT);
  addStreets(m, random);
  addLot(m, bays);
  addBlocks(m, random);
  return m;
}

const nearCrossing = (streets: number[], at: number, distance: number): boolean =>
  streets.some((street) => Math.abs(street - at) < distance);

function addStreets(m: MeshBuilder, random: () => number): void {
  for (const y of STREETS_Y) m.box([-40, y, -0.115], [640, 8, 0.1], ROAD);
  for (const x of STREETS_X) {
    m.box([x, 20, -0.12], [8.4, 520, 0.1], ROAD);
    for (let y = -160; y < 170; y += 6) {
      if (nearCrossing(STREETS_Y, y, 6) || (x === -30 && atEntrance(y))) continue;
      m.box([x, y, -0.02], [0.14, 3, 0.02], LINE);
    }
    for (let y = -150; y < 150; y += 9) {
      if (nearCrossing(STREETS_Y, y, 9)) continue;
      mirror((side) => {
        if (x === -30 && side > 0 && y > -14 && y < 32) return;
        if (random() < 0.55) addTree(m, x + side * 5.4, y, 0.72 + random() * 0.25);
      });
    }
    for (const y of STREETS_Y) {
      mirror((side) => {
        for (let i = -3; i <= 3; i++) {
          m.box([x + i * 1.05, y + side * 5.6, -0.018], [0.5, 2, 0.02], LINE);
        }
      });
    }
  }
  for (const y of STREETS_Y) {
    for (let x = -325; x < 205; x += 6) {
      if (!nearCrossing(STREETS_X, x, 6)) m.box([x, y, -0.013], [3, 0.14, 0.02], LINE);
    }
  }
}

const atEntrance = (y: number): boolean => Math.abs(y) <= 5 || Math.abs(y - 17) <= 5;

function addBlocks(m: MeshBuilder, random: () => number): void {
  const columns = [[-326, -274], [-266, -214], [-206, -154], [-146, -94], [-86, -34], [-26, 26], [34, 86], [94, 146]];
  const rows = [[-156, -109], [-101, -54], [-46, 41], [49, 96], [104, 151]];
  for (const [x0, x1] of columns) {
    for (const [y0, y1] of rows) {
      const [width, depth] = [x1 - x0, y1 - y0];
      if (x0 === -26 && y0 === -46) {
        // The block of the parking lot: two low shops, so that they do not hide it.
        addBuilding(m, random, [-14, -31], [18, 20], GROUND_FLOOR);
        addBuilding(m, random, [10, -31], [24, 20], GROUND_FLOOR);
        for (let i = 0; i < 9; i++) addTree(m, -20 + i * 5.2, 34.5, 1);
        continue;
      }
      if (random() < 0.12) {
        m.box([(x0 + x1) / 2, (y0 + y1) / 2, -0.13], [width - 2, depth - 2, 0.06], GRASS);
        for (let i = 0; i < 16; i++) {
          const x = x0 + 4 + (width - 8) * random();
          addTree(m, x, y0 + 4 + (depth - 8) * random(), 1.2 + random() * 0.6);
        }
        continue;
      }
      const across = 3;
      const along = Math.max(2, Math.round(depth / 20));
      const [w, d] = [(width - 3) / across, (depth - 3) / along];
      for (let i = 0; i < across; i++) {
        for (let j = 0; j < along; j++) {
          const at: [number, number] = [x0 + 1.5 + w * (i + 0.5), y0 + 1.5 + d * (j + 0.5)];
          const nearLot = Math.abs(at[0] + 4) < 75 && Math.abs(at[1] - 8) < 75;
          const height = nearLot ? 4 + random() * 8 : 6 + random() * 26;
          addBuilding(m, random, at, [w - 2.5 - random() * 3, d - 2.5 - random() * 3], height);
        }
      }
    }
  }
}

function addBuilding(
  m: MeshBuilder,
  random: () => number,
  [x, y]: [number, number],
  [w, d]: [number, number],
  height: number,
): void {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const low = height <= GROUND_FLOOR;
  const upper = low ? 0 : Math.max(1, Math.round((height - GROUND_FLOOR) / STOREY)) * STOREY;
  const tower = upper > 19 && random() < 0.6;
  const wall = pick(tower ? TOWERS : WALLS);
  const roof = GROUND + GROUND_FLOOR + upper;

  m.box([x, y, GROUND], [w, d, GROUND_FLOOR], tower ? color('#59636b') : wall, { finish: Finish.Shop });
  if (upper) {
    const finish = tower ? Finish.Glass : Finish.Windows;
    m.box([x, y, GROUND + GROUND_FLOOR], [w, d, upper], wall, { finish });
  }
  m.box([x, y, GROUND + GROUND_FLOOR - 0.12], [w + 0.25, d + 0.25, 0.22], color('#e3e0d8'));
  m.box([x, y, roof], [w - 0.1, d - 0.1, 0.05], ROOF);
  mirror((side) => {
    m.box([x + side * (w / 2 - 0.12), y, roof], [0.35, d + 0.1, 0.8], wall);
    m.box([x, y + side * (d / 2 - 0.12), roof], [w + 0.1, 0.35, 0.8], wall);
    if (tower) return;
    const awning = pick(AWNINGS);
    const shops = Math.floor(w / 5);
    for (let i = 0; i < shops; i++) {
      if (random() > 0.6) continue;
      const at: Vec3 = [x + (i - (shops - 1) / 2) * 4.8, y + side * (d / 2 + 0.6), GROUND + 2.75];
      m.box(at, [3.6, 1.2, 0.12], awning);
    }
  });

  if (low) {
    // Solar panels
    for (let i = 0; i < 4; i++) {
      m.box([x + (i - 1.5) * w * 0.2, y, roof + 0.3], [w * 0.16, d * 0.6, 0.12], color('#1f3550'));
    }
    return;
  }
  // Stairwell, air conditioning and water tanks
  m.box([x - w * 0.2, y + d * 0.15, roof], [3.4, 3.4, 2.5], color('#c9c6be'));
  for (let i = 0; i < 3; i++) {
    if (random() < 0.75) {
      m.box([x + w * (0.05 + 0.14 * i), y - d * 0.22, roof], [1.6, 1.3, 1], color('#aab0b4'));
    }
  }
  for (let i = 0; i < 2 && !tower; i++) {
    if (random() > 0.7) continue;
    m.box([x - w * 0.3 + i * 2.4, y - d * 0.28, roof], [1.3, 1.3, 0.5], STEEL);
    m.cylinder([x - w * 0.3 + i * 2.4, y - d * 0.28, roof + 0.5], 0.85, 1.5, color('#30363d'), 9);
  }
}

function addTree(m: MeshBuilder, x: number, y: number, size: number): void {
  m.cylinder([x, y, 0], 0.16 * size, 1.6 * size, TRUNK, 6);
  m.cylinder([x, y, 1.3 * size], 0.9 * size, 1.1 * size, LEAF, 8, 1.5 * size);
  m.cylinder([x, y, 2.4 * size], 1.5 * size, 1.5 * size, LEAF_LIGHT, 8, 0.5 * size);
}

function addLot(m: MeshBuilder, bays: Bay[]): void {
  m.box([-1.5, 8.5, -0.1], [46, 37, 0.1], ASPHALT);
  for (const y of [0, 17]) m.box([-26, y, -0.09], [6, 7.4, 0.1], ASPHALT);
  for (const y of [6, -6, 11, 23]) {
    for (let i = 0; i <= BAYS_PER_ROW; i++) {
      m.box([(i - BAYS_PER_ROW / 2) * BAY_WIDTH - 1, y, 0], [0.1, 5, 0.02], LINE);
    }
  }
  m.box([-1, 8.5, 0], [BAYS_PER_ROW * BAY_WIDTH, 0.12, 0.02], LINE);
  for (const bay of bays) m.box([bay.x, bay.y + bay.side * 2.15, 0], [1.7, 0.16, 0.12], KERB);
  for (const [y, heading] of [[0, 1], [17, -1]]) {
    for (const x of [-14, 0, 12]) {
      m.box([x - heading * 0.3, y, 0], [1.5, 0.14, 0.02], LINE);
      mirror((side) => {
        m.box([x + heading * 0.55, y + side * 0.28, 0], [0.85, 0.14, 0.02], LINE, {
          rotate: -heading * side * 0.75,
        });
      });
    }
  }
  for (const x of [-17.2, 15.4]) {
    m.box([x, 8.5, 0], [3, 9.4, 0.16], KERB).box([x, 8.5, 0.16], [2.6, 9, 0.05], GRASS);
    addTree(m, x, 5.8, 0.95);
    addTree(m, x, 11.2, 1.1);
  }
  const kerbs = [
    [-1.5, -10.2, 47, 0.3],
    [-1.5, 27.2, 47, 0.3],
    [22, 8.5, 0.3, 37.4],
    [-24.7, -7, 0.3, 6.5],
    [-24.7, 8.5, 0.3, 9.4],
    [-24.7, 24.1, 0.3, 6.4],
  ];
  for (const [x, y, w, d] of kerbs) m.box([x, y, 0], [w, d, 0.45], KERB);
  for (const [x, y] of [[-14, 8.5], [-1, 8.5], [12, 8.5], [-23, -5], [-23, 22], [19.5, 8.5]]) {
    m.cylinder([x, y, 0], 0.09, 6.6, STEEL, 6).box([x, y, 6.55], [1.5, 0.35, 0.12], STEEL);
  }
  // Booth and barrier posts
  m.box([-22.6, 4.7, 0], [2, 1.8, 0.2], KERB);
  m.box([-22.6, 4.7, 0.2], [1.6, 1.4, 2.2], WHITE);
  m.box([-22.6, 4.7, 1.2], [1.64, 1.44, 0.75], GLASS);
  m.box([-22.6, 4.7, 2.4], [2.3, 2.1, 0.16], DARK);
  for (const y of [-4, 13]) m.box([-22.6, y, 0], [0.45, 0.45, 1.15], DARK);
  // Parking sign, with the P towards the street
  m.cylinder([-26.3, -5, 0], 0.1, 5, STEEL, 6).box([-26.3, -5, 4], [0.2, 2, 2], color('#1f57c9'));
  const letter: [number, number, number, number][] = [
    [-4.65, 4.4, 0.24, 1.2],
    [-4.97, 5.35, 0.88, 0.24],
    [-4.97, 4.85, 0.88, 0.24],
    [-5.29, 4.85, 0.24, 0.74],
  ];
  for (const [y, z, w, h] of letter) {
    m.box([-26.42, y, z], [0.06, w, h], LINE, { finish: Finish.Glowing });
  }
}
