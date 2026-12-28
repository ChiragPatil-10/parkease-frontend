import { Path } from './path';

describe('Path', () => {
  const corner = new Path([[0, 0], [20, 0], [20, 20]], 5);

  it('is shorter than its corners because it cuts them round', () => {
    expect(corner.length).toBeCloseTo(30 + (Math.PI * 5) / 2, 1);
  });

  it('turns the car from the first direction to the last', () => {
    expect(corner.pose(2).yaw).toBeCloseTo(0);
    expect(corner.pose(corner.length - 2).yaw).toBeCloseTo(Math.PI / 2);
  });

  it('goes straight on outside its ends', () => {
    expect(corner.pose(-10).x).toBeCloseTo(-10);
    expect(corner.pose(corner.length + 10).y).toBeCloseTo(30);
  });

  it('finds the closest place', () => {
    expect(corner.closest(7, 3)).toBeCloseTo(7, 0);
  });
});
