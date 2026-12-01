import { arcControl, project, quadAngle, quadPath, quadPoint, sampleLandDots } from './dot-map';

describe('dot map helpers', () => {
  it('projects the corners and the middle of the world', () => {
    expect(project(-180, 90, 1000, 500)).toEqual({ x: 0, y: 0 });
    expect(project(0, 0, 1000, 500)).toEqual({ x: 500, y: 250 });
    expect(project(180, -90, 1000, 500)).toEqual({ x: 1000, y: 500 });
  });

  it('keeps only the cells whose centre is land', () => {
    // 4 × 2 image, the left half painted
    const rgba = new Uint8ClampedArray(4 * 2 * 4);
    for (const px of [0, 1, 4, 5]) rgba[px * 4 + 3] = 255;
    const dots = sampleLandDots(rgba, 4, 2, 4, 2);
    expect(dots).toEqual([
      { x: 0.125, y: 0.25 },
      { x: 0.375, y: 0.25 },
      { x: 0.125, y: 0.75 },
      { x: 0.375, y: 0.75 },
    ]);
  });

  it('bows the arc upwards and runs through both ends', () => {
    const a = { x: 100, y: 200 };
    const b = { x: 500, y: 200 };
    const c = arcControl(a, b);
    expect(c.x).toBe(300);
    expect(c.y).toBeLessThan(200);
    expect(quadPoint(a, c, b, 0)).toEqual(a);
    expect(quadPoint(a, c, b, 1)).toEqual(b);
    expect(quadPoint(a, c, b, 0.5).y).toBeLessThan(200);
  });

  it('heads up and to the right at the start of a rising arc, and down at the end', () => {
    const a = { x: 0, y: 100 };
    const b = { x: 200, y: 100 };
    const c = arcControl(a, b);
    expect(quadAngle(a, c, b, 0)).toBeLessThan(0);
    expect(quadAngle(a, c, b, 1)).toBeGreaterThan(0);
  });

  it('writes the curve as an SVG path', () => {
    expect(quadPath({ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 })).toBe('M 1 2 Q 3 4 5 6');
  });
});
