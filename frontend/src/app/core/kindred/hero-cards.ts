/** One thing that can fall in the hero: a real wall card, a short kind word, or a decorative envelope. */
export type HeroCard =
  | { kind: 'letter'; id: string; title: string; excerpt: string; body: string; stamp: string; place: string }
  | { kind: 'question'; id: string; title: string; answers: number; place: string }
  | { kind: 'request'; id: string; note: string; label: string }
  | { kind: 'word'; id: string; text: string }
  | { kind: 'bubble'; id: string };

export function isRealCard(card: HeroCard): boolean {
  return card.kind === 'letter' || card.kind === 'question' || card.kind === 'request';
}

/**
 * Orders the hero's falling items: every real card is followed by a small kind word (and every second one by
 * another), with an envelope bubble every fourth, so letters, questions and requests are mixed with plenty of
 * small kind words and no single kind fills the screen.
 * With no real cards (offline, empty wall) only words and bubbles fall.
 */
export function mixHeroQueue(real: readonly HeroCard[], words: readonly HeroCard[]): HeroCard[] {
  if (words.length === 0) return [...real];
  const out: HeroCard[] = [];
  let w = 0;
  let b = 0;
  const nextWord = (): HeroCard => ({ ...words[w % words.length], id: `${words[w % words.length].id}#${w++}` });
  const bubble = (): HeroCard => ({ kind: 'bubble', id: `bubble-${b++}` });

  if (real.length === 0) {
    for (let i = 0; i < words.length; i++) {
      out.push(nextWord());
      if (i % 4 === 3) out.push(bubble());
    }
    return out;
  }

  real.forEach((card, i) => {
    out.push(card, nextWord());
    if (i % 2 === 1) out.push(nextWord());
    if (i % 4 === 3) out.push(bubble());
  });
  return out;
}

/** What an opened envelope shows: a message, who it is from, and a letter to open when it came from one. */
export interface Surprise {
  text: string;
  from: string;
  letterId: string | null;
}

/** Short kind notes shown when the wall has no letters to reveal (or between letters). */
export const SURPRISE_NOTES: readonly string[] = [
  'You don’t have to have it all figured out today.',
  'Somebody you will never meet is glad you are here.',
  'Rest is not a reward. It is allowed.',
  'The heavy days end. This one will too.',
  'You are doing better than you think.',
  'Small steps still count as steps.',
  'Be as gentle with yourself as you would be with a friend.',
  'Someone, somewhere, is thinking warm thoughts about a stranger. That includes you.',
];

/**
 * The n-th envelope opens a real letter when there are letters to show, alternating with a short kind note,
 * so a run of envelopes feels varied. Without letters it cycles through the notes.
 */
export function pickSurprise(cards: readonly HeroCard[], n: number): Surprise {
  const letters = cards.filter((c): c is Extract<HeroCard, { kind: 'letter' }> => c.kind === 'letter');
  if (letters.length > 0 && n % 2 === 0) {
    const letter = letters[(n / 2) % letters.length];
    return { text: letter.body, from: letter.place, letterId: letter.id };
  }
  const note = SURPRISE_NOTES[Math.floor(n / (letters.length > 0 ? 2 : 1)) % SURPRISE_NOTES.length];
  return { text: note, from: 'a stranger', letterId: null };
}
/** Deterministic-friendly shuffle (Fisher–Yates) taking the random source as a parameter so tests can fix it. */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Trims text to a card-friendly length on a word boundary. */
export function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** An API excerpt is cut mid-word; show it as a complete-looking snippet ending in an ellipsis. */
export function trimPartialWord(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim().replace(/…$/, '');
  if (/[.!?”"')]$/.test(clean)) return clean;
  const lastSpace = clean.lastIndexOf(' ');
  const whole = lastSpace > 0 ? clean.slice(0, lastSpace) : clean;
  return `${whole.replace(/[,;:\s—-]+$/, '')}…`;
}