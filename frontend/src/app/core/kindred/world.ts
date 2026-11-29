/** Pure helpers for the "Ask the world" country picker and globe. No Angular, easy to test. */

export interface CountryCount {
  country: string;
  count: number;
}

export interface CountryOption {
  code: string;
  name: string;
  count: number;
}

const ANY = 'ANY';

/** Turns the platform country list plus per-country question counts into the options the picker shows. */
export function countryOptions(
  countries: readonly { code: string; name: string }[],
  counts: ReadonlyMap<string, number>,
): CountryOption[] {
  return countries
    .filter((c) => c.code !== ANY)
    .map((c) => ({ code: c.code, name: c.name, count: counts.get(c.code) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Lower-cases and strips accents so "cote" finds "Côte d'Ivoire". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Matches by name start first, then by any word start, then by containing text, then by code. */
export function searchCountries(options: readonly CountryOption[], query: string, limit = 7): CountryOption[] {
  const q = fold(query);
  if (!q) return options.slice(0, limit);

  const rank = (o: CountryOption): number => {
    const name = fold(o.name);
    if (name.startsWith(q)) return 0;
    if (name.split(/[\s'’-]+/).some((w) => w.startsWith(q))) return 1;
    if (name.includes(q)) return 2;
    if (o.code.toLowerCase() === q) return 0;
    return -1;
  };

  return options
    .map((o) => ({ o, r: rank(o) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || b.o.count - a.o.count || a.o.name.localeCompare(b.o.name))
    .slice(0, limit)
    .map((x) => x.o);
}

export function totalQuestions(counts: ReadonlyMap<string, number>): number {
  let total = 0;
  for (const n of counts.values()) total += n;
  return total;
}

export function toCountMap(rows: readonly CountryCount[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.country && row.count > 0) map.set(row.country, (map.get(row.country) ?? 0) + row.count);
  }
  return map;
}

/** Signed shortest turn from one longitude to another, in degrees (-180, 180]. */
export function shortestTurn(from: number, to: number): number {
  const diff = (((to - from) % 360) + 540) % 360 - 180;
  return diff === -180 ? 180 : diff;
}

/** The globe rotation `[lambda, phi]` that brings a place to the middle of the view. */
export function rotationFor(lat: number, lng: number, maxTilt = 55): [number, number] {
  const tilt = Math.max(-maxTilt, Math.min(maxTilt, -lat));
  return [-lng, tilt];
}
