import { arcAltitude, arcPoint, orthographic } from './globe';

describe('globe', () => {
  it('puts the centre of the view in the middle, facing us', () => {
    const p = orthographic([10, 20], [10, 20]);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(1, 6);
  });

  it('puts a spot 90 degrees east on the equator on the right-hand rim', () => {
    const p = orthographic([90, 0], [0, 0]);
    expect(p.x).toBeCloseTo(1, 6);
    expect(p.y).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(0, 6);
  });

  it('puts the far side of the world behind the globe', () => {
    expect(orthographic([180, 0], [0, 0]).z).toBeLessThan(0);
  });

  it('raises the north pole when the view is tilted towards it', () => {
    expect(orthographic([0, 90], [0, 0]).y).toBeCloseTo(1, 6);
  });

  it('starts and ends an arc on its two cities', () => {
    const lisbon: [number, number] = [-9.14, 38.72];
    const manila: [number, number] = [120.98, 14.6];
    const start = arcPoint(lisbon, manila, 0);
    const end = arcPoint(manila, lisbon, 0);
    expect(start[0]).toBeCloseTo(lisbon[0], 4);
    expect(start[1]).toBeCloseTo(lisbon[1], 4);
    expect(end[0]).toBeCloseTo(manila[0], 4);
    expect(end[1]).toBeCloseTo(manila[1], 4);
  });

  it('bows the middle of an arc to the north but leaves its ends alone', () => {
    const a: [number, number] = [0, 0];
    const b: [number, number] = [90, 0];
    expect(arcPoint(a, b, 0.5, 10)[1]).toBeCloseTo(10, 4);
    expect(arcPoint(a, b, 0, 10)[1]).toBeCloseTo(0, 6);
    expect(arcPoint(a, b, 1, 10)[1]).toBeCloseTo(0, 6);
  });

  it('lifts something flying highest in the middle of the trip', () => {
    expect(arcAltitude(0, 0.2)).toBeCloseTo(0, 6);
    expect(arcAltitude(0.5, 0.2)).toBeCloseTo(0.2, 6);
    expect(arcAltitude(1, 0.2)).toBeCloseTo(0, 6);
  });
});
