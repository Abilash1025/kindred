/** Helpers for the dotted world map and the arcs letters fly along in the journey section. */

export interface Pt {
  x: number;
  y: number;
}

/** Plain equirectangular projection of a longitude/latitude onto a width × height box. */
export function project(lon: number, lat: number, width: number, height: number): Pt {
  return { x: ((lon + 180) / 360) * width, y: ((90 - lat) / 180) * height };
}

/**
 * Turns a drawn silhouette into a grid of dots: reads the alpha of an RGBA image (land painted, sea clear)
 * at the centre of each cell and returns the cells that are land, as fractions of the map (0 to 1).
 */
export function sampleLandDots(rgba: ArrayLike<number>, width: number, height: number, cols: number, rows: number, minAlpha = 96): Pt[] {
  const dots: Pt[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const px = Math.min(width - 1, Math.floor(((col + 0.5) / cols) * width));
      const py = Math.min(height - 1, Math.floor(((row + 0.5) / rows) * height));
      if (rgba[(py * width + px) * 4 + 3] >= minAlpha) dots.push({ x: (col + 0.5) / cols, y: (row + 0.5) / rows });
    }
  }
  return dots;
}

/** Control point that bows the straight line a→b upwards, more for longer trips. */
export function arcControl(a: Pt, b: Pt, bow = 0.32): Pt {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - dist * bow };
}

/** Point a fraction t (0 to 1) of the way along the quadratic curve a → control → b. */
export function quadPoint(a: Pt, control: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
  };
}

/** Direction of travel in degrees at t (0 = pointing right, 90 = pointing down). */
export function quadAngle(a: Pt, control: Pt, b: Pt, t: number): number {
  const dx = 2 * (1 - t) * (control.x - a.x) + 2 * t * (b.x - control.x);
  const dy = 2 * (1 - t) * (control.y - a.y) + 2 * t * (b.y - control.y);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/** SVG path data for the quadratic curve. */
export function quadPath(a: Pt, control: Pt, b: Pt): string {
  return `M ${a.x} ${a.y} Q ${control.x} ${control.y} ${b.x} ${b.y}`;
}
