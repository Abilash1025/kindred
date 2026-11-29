import type {
  OpenKindnessRequestItem,
  PerspectiveQuestionSummary,
  PublicLetterSummary,
} from '../models/kindred.models';
import { assertNever } from './room';

export type WallItem =
  | { type: 'letter'; key: string; data: PublicLetterSummary; pending?: boolean }
  | { type: 'question'; key: string; data: PerspectiveQuestionSummary; pending?: boolean }
  | { type: 'request'; key: string; data: OpenKindnessRequestItem; pending?: boolean };

export const WALL_PAGE_SIZE = 18;

export const letterItem = (data: PublicLetterSummary, pending = false): WallItem => ({
  type: 'letter',
  key: `l:${data.publicId}`,
  data,
  pending,
});

export const questionItem = (data: PerspectiveQuestionSummary, pending = false): WallItem => ({
  type: 'question',
  key: `q:${data.publicId}`,
  data,
  pending,
});

export const requestItem = (data: OpenKindnessRequestItem, pending = false): WallItem => ({
  type: 'request',
  key: `r:${data.publicId}`,
  data,
  pending,
});

/**
 * Mixes letters, questions and open requests into one wall rhythm
 * (two letters, a question, a request…) so no single kind dominates a screen.
 */
export function interleaveWall(
  letters: readonly PublicLetterSummary[],
  questions: readonly PerspectiveQuestionSummary[],
  requests: readonly OpenKindnessRequestItem[] = [],
): WallItem[] {
  const queues: WallItem[][] = [
    letters.map((l) => letterItem(l)),
    questions.map((q) => questionItem(q)),
    requests.map((r) => requestItem(r)),
  ];
  const rhythm = [0, 1, 0, 2, 0, 1, 2];
  const out: WallItem[] = [];
  let step = 0;
  while (queues.some((q) => q.length > 0)) {
    const preferred = queues[rhythm[step % rhythm.length]];
    const next = preferred.length > 0 ? preferred.shift() : queues.find((q) => q.length > 0)?.shift();
    if (next) out.push(next);
    step++;
  }
  return out;
}

/** Appends a page without duplicating cards already on the wall (e.g. freshly pinned ones). */
export function appendUnique(existing: readonly WallItem[], incoming: readonly WallItem[]): WallItem[] {
  const seen = new Set(existing.map((item) => item.key));
  return [...existing, ...incoming.filter((item) => !seen.has(item.key))];
}

/** Keyset cursor for the next page: the last item's publicId, or null when the page wasn't full. */
export function nextCursor<T extends { publicId: string }>(page: readonly T[], pageSize: number): string | null {
  return page.length >= pageSize ? (page[page.length - 1]?.publicId ?? null) : null;
}

export type WallKind = 'all' | WallItem['type'];

/** Country a wall item came from, or null when it has none (kindness requests are anonymous). */
export function wallCountry(item: WallItem): string | null {
  switch (item.type) {
    case 'letter':
    case 'question':
      return item.data.originCountry;
    case 'request':
      return null;
    default:
      return assertNever(item);
  }
}

/** The wall narrowed by kind and country; an empty country means every country. */
export function filterWall(items: readonly WallItem[], kind: WallKind, country: string): WallItem[] {
  return items.filter((item) => (kind === 'all' || item.type === kind) && (!country || wallCountry(item) === country));
}

/** How many items of each kind are on the wall (for the filter chip counts). */
export function countWall(items: readonly WallItem[]): Record<WallKind, number> {
  const counts: Record<WallKind, number> = { all: items.length, letter: 0, question: 0, request: 0 };
  for (const item of items) counts[item.type]++;
  return counts;
}

/** Country codes present on the wall, in first-seen order. */
export function wallCountries(items: readonly WallItem[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    const code = wallCountry(item);
    if (code) seen.add(code);
  }
  return [...seen];
}
