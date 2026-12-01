import { type HeroCard, SURPRISE_NOTES, buildHeroQueue, clip, filterHeroCards, isRealCard, mixHeroQueue, pickSurprise, shuffled, trimPartialWord } from './hero-cards';

const letter = (n: number): HeroCard => ({
  kind: 'letter',
  id: `l${n}`,
  title: `Letter ${n}`,
  excerpt: 'A small kind thing.',
  body: `The whole of letter ${n}.`,
  stamp: 'Gratitude',
  place: `Place ${n}`,
  country: n % 2 === 0 ? 'JP' : 'PT',
});
const question = (n: number): HeroCard => ({
  kind: 'question',
  id: `q${n}`,
  title: `Q${n}?`,
  answers: n,
  place: 'Kyoto',
  country: 'JP',
});
const request = (n: number): HeroCard => ({ kind: 'request', id: `r${n}`, note: 'Rough week.', label: 'Encouragement', category: 'GENERAL_ENCOURAGEMENT', promptNote: null });
const word = (text: string): HeroCard => ({ kind: 'word', id: `w-${text}`, text });

describe('hero cards', () => {
  it('follows every real card with a kind word, adds a second word after every other card and an envelope every fourth', () => {
    const real = [letter(1), question(1), letter(2), question(2), letter(3), letter(4)];
    const out = mixHeroQueue(real, [word('breathe'), word('you matter')]);
    expect(out.map((c) => c.kind)).toEqual([
      'letter',
      'word',
      'question',
      'word',
      'word',
      'letter',
      'word',
      'question',
      'word',
      'word',
      'bubble',
      'letter',
      'word',
      'letter',
      'word',
      'word',
    ]);
  });

  it('keeps every real card exactly once', () => {
    const real = [letter(1), letter(2), question(1)];
    const out = mixHeroQueue(real, [word('hi')]);
    expect(out.filter(isRealCard).map((c) => c.id)).toEqual(['l1', 'l2', 'q1']);
  });

  it('gives every falling word its own id so two copies can be on screen', () => {
    const out = mixHeroQueue([letter(1), letter(2), letter(3)], [word('hi')]);
    const ids = out.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('falls back to words and bubbles when there are no real cards', () => {
    const out = mixHeroQueue([], [word('a'), word('b'), word('c'), word('d'), word('e')]);
    expect(out.some(isRealCard)).toBeFalse();
    expect(out.filter((c) => c.kind === 'word').length).toBe(5);
    expect(out.filter((c) => c.kind === 'bubble').length).toBe(1);
  });

  it('returns only the real cards when there are no words', () => {
    const real = [letter(1)];
    expect(mixHeroQueue(real, [])).toEqual(real);
  });

  it('shuffles without losing or duplicating items', () => {
    const items = [1, 2, 3, 4, 5, 6];
    const out = shuffled(items, () => 0.3);
    expect([...out].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('clips on a word boundary and leaves short text alone', () => {
    expect(clip('short text', 40)).toBe('short text');
    const clipped = clip('The tofu seller rings a little bell at six forty every morning', 30);
    expect(clipped.endsWith('…')).toBeTrue();
    expect(clipped.length).toBeLessThanOrEqual(31);
    expect(clipped).not.toContain('  ');
  });

  describe('envelope surprises', () => {
    it('alternates a real letter with a kind note', () => {
      const cards = [letter(1), question(1), letter(2)];
      const first = pickSurprise(cards, 0);
      expect(first).toEqual({ text: 'The whole of letter 1.', from: 'Place 1', letterId: 'l1' });
      const second = pickSurprise(cards, 1);
      expect(second.letterId).toBeNull();
      expect(second.text).toBe(SURPRISE_NOTES[0]);
      expect(pickSurprise(cards, 2).letterId).toBe('l2');
      expect(pickSurprise(cards, 3).text).toBe(SURPRISE_NOTES[1]);
    });

    it('cycles through the letters and never runs out', () => {
      const cards = [letter(1), letter(2)];
      expect(pickSurprise(cards, 4).letterId).toBe('l1');
      expect(pickSurprise(cards, 100).letterId).not.toBeUndefined();
    });

    it('uses only kind notes when there are no letters', () => {
      const cards = [question(1)];
      const texts = [0, 1, 2].map((n) => pickSurprise(cards, n).text);
      expect(texts).toEqual([SURPRISE_NOTES[0], SURPRISE_NOTES[1], SURPRISE_NOTES[2]]);
      expect(pickSurprise([], 0).letterId).toBeNull();
      expect(pickSurprise([], SURPRISE_NOTES.length).text).toBe(SURPRISE_NOTES[0]);
    });
  });
});

describe('trimPartialWord', () => {
  it('drops a word cut in half and adds an ellipsis', () => {
    expect(trimPartialWord('most people are guessing too, and that they are kind about it whe')).toBe(
      'most people are guessing too, and that they are kind about it…',
    );
  });

  it('keeps text that already ends a sentence', () => {
    expect(trimPartialWord('You matter.')).toBe('You matter.');
  });

  it('never leaves a dangling comma before the ellipsis', () => {
    expect(trimPartialWord('thank you, tha')).toBe('thank you…');
  });

  it('handles a single cut word', () => {
    expect(trimPartialWord('hell')).toBe('hell…');
  });
});

describe('wall filter', () => {
  const cards = [letter(1), letter(2), question(1), request(1), word('hi')];

  it('keeps only real cards of the chosen kind', () => {
    expect(filterHeroCards(cards, 'letter', '').map((c) => c.id)).toEqual(['l1', 'l2']);
    expect(filterHeroCards(cards, 'all', '').map((c) => c.id)).toEqual(['l1', 'l2', 'q1', 'r1']);
  });

  it('drops kindness requests when a country is chosen', () => {
    expect(filterHeroCards(cards, 'all', 'JP').map((c) => c.id)).toEqual(['l2', 'q1']);
  });

  it('mixes in kind words only when nothing is filtered', () => {
    const real = [letter(1), question(1)];
    expect(buildHeroQueue(real, [word('a')], true).map((c) => c.kind)).toEqual(['letter', 'question']);
    expect(buildHeroQueue(real, [word('a')], false).some((c) => c.kind === 'word')).toBe(true);
  });
});
