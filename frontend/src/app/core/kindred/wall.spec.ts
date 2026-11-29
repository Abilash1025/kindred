import type {
  OpenKindnessRequestItem,
  PerspectiveQuestionSummary,
  PublicLetterSummary,
} from '../models/kindred.models';
import {
  appendUnique,
  countWall,
  filterWall,
  interleaveWall,
  letterItem,
  nextCursor,
  questionItem,
  requestItem,
  wallCountries,
} from './wall';

const letter = (n: number): PublicLetterSummary => ({
  publicId: `letter-${n}`,
  title: `Letter ${n}`,
  excerpt: 'A small kind thing happened today.',
  contentLength: 120,
  category: 'GRATITUDE',
  visibility: 'PUBLIC',
  originCountry: null,
  countryPreference: null,
  allowReplies: true,
  replyCount: 0,
  isOwn: false,
  savedPublicId: null,
  createdAt: '2026-11-29T10:00:00.000Z',
});

const question = (n: number): PerspectiveQuestionSummary => ({
  publicId: `question-${n}`,
  title: `Question ${n}?`,
  context: null,
  category: 'CULTURE',
  countryPreference: null,
  originCountry: null,
  answerCount: 0,
  isOwn: false,
  savedPublicId: null,
  createdAt: '2026-11-29T10:00:00.000Z',
});

const request = (n: number): OpenKindnessRequestItem => ({
  publicId: `request-${n}`,
  category: 'DIFFICULT_DAY',
  promptNote: null,
  createdAt: '2026-11-29T10:00:00.000Z',
});

const range = <T>(count: number, make: (n: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i + 1));

describe('wall helpers', () => {
  it('interleaves kinds in the wall rhythm', () => {
    const wall = interleaveWall(range(4, letter), range(2, question), range(2, request));
    expect(wall.map((item) => item.type)).toEqual([
      'letter',
      'question',
      'letter',
      'request',
      'letter',
      'question',
      'request',
      'letter',
    ]);
  });

  it('keeps every item exactly once even when one kind runs out', () => {
    const wall = interleaveWall(range(10, letter), range(1, question));
    expect(wall.length).toBe(11);
    expect(new Set(wall.map((item) => item.key)).size).toBe(11);
    expect(wall.filter((item) => item.type === 'question').length).toBe(1);
  });

  it('returns an empty wall for empty input', () => {
    expect(interleaveWall([], [], [])).toEqual([]);
  });

  it('appends a page without duplicating cards already pinned', () => {
    const existing = [letterItem(letter(1), true), questionItem(question(1))];
    const merged = appendUnique(existing, [letterItem(letter(1)), letterItem(letter(2))]);
    expect(merged.map((item) => item.key)).toEqual(['l:letter-1', 'q:question-1', 'l:letter-2']);
    expect(merged[0].pending).toBeTrue();
  });

  it('only offers a next cursor when the page was full', () => {
    expect(nextCursor(range(3, letter), 3)).toBe('letter-3');
    expect(nextCursor(range(2, letter), 3)).toBeNull();
    expect(nextCursor([], 3)).toBeNull();
  });

  describe('filters', () => {
    const wall = [
      letterItem({ ...letter(1), originCountry: 'PT' }),
      letterItem({ ...letter(2), originCountry: 'JP' }),
      questionItem({ ...question(1), originCountry: 'PT' }),
      requestItem(request(1)),
    ];

    it('shows everything for the "all" kind and no country', () => {
      expect(filterWall(wall, 'all', '').length).toBe(4);
    });

    it('narrows by kind', () => {
      expect(filterWall(wall, 'letter', '').map((i) => i.key)).toEqual(['l:letter-1', 'l:letter-2']);
      expect(filterWall(wall, 'request', '').length).toBe(1);
    });

    it('narrows by country and drops anonymous requests', () => {
      expect(filterWall(wall, 'all', 'PT').map((i) => i.key)).toEqual(['l:letter-1', 'q:question-1']);
    });

    it('combines kind and country', () => {
      expect(filterWall(wall, 'question', 'JP')).toEqual([]);
    });

    it('counts each kind and lists countries once', () => {
      expect(countWall(wall)).toEqual({ all: 4, letter: 2, question: 1, request: 1 });
      expect(wallCountries(wall)).toEqual(['PT', 'JP']);
    });
  });});
