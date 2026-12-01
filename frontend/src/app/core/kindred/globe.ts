import { geoInterpolate } from 'd3-geo';

/** Longitude and latitude in degrees. */
export type LonLat = readonly [lon: number, lat: number];

export interface GlobePoint {
  /** Distance right of the globe's centre, as a share of its radius (-1 to 1). */
  x: number;
  /** Distance above the globe's centre, as a share of its radius (-1 to 1). */
  y: number;
  /** How squarely the point faces the viewer: 1 in the middle, 0 on the rim, negative on the far side. */
  z: number;
}

const RAD = Math.PI / 180;

/** Where a spot on Earth lands when the globe is turned so that `centre` faces the viewer (orthographic view). */
export function orthographic(point: LonLat, centre: LonLat): GlobePoint {
  const lam = (point[0] - centre[0]) * RAD;
  const phi = point[1] * RAD;
  const phi0 = centre[1] * RAD;
  const cosC = Math.cos(phi);
  return {
    x: cosC * Math.sin(lam),
    y: Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * cosC * Math.cos(lam),
    z: Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * cosC * Math.cos(lam),
  };
}

/**
 * A point a fraction t (0 to 1) of the way along the great circle from a to b. `bow` swings the route that many
 * degrees to the north at its middle, so a trip out and a trip back do not lie on top of each other.
 */
export function arcPoint(a: LonLat, b: LonLat, t: number, bow = 0): LonLat {
  const [lon, lat] = geoInterpolate([a[0], a[1]], [b[0], b[1]])(Math.min(1, Math.max(0, t)));
  return [lon, lat + bow * Math.sin(Math.PI * t)];
}

/** How far above the surface something flying along an arc is at t, as a share of the globe's radius. */
export function arcAltitude(t: number, peak: number): number {
  return peak * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
}
