import { assertNever } from './room';

/** What the one-box composer can send. Each maps to a real API call. */
export type ComposeKind = 'note' | 'letter' | 'request' | 'question';

export const COMPOSE_KINDS: ReadonlyArray<{ id: ComposeKind; label: string; hint: string }> = [
  { id: 'note', label: 'A kind note', hint: 'Goes to the next stranger who asks for kindness' },
  { id: 'letter', label: 'A letter', hint: 'Pinned to the wall for anyone to open' },
  { id: 'request', label: 'Ask for kindness', hint: 'Strangers send you warm words' },
  { id: 'question', label: 'Ask the world', hint: 'Answers come back from other countries' },
];

/** API limits (mirrors the backend DTOs) so we can nudge before a round-trip. */
export const LIMITS = {
  letterTitle: { min: 3, max: 140 },
  letterContent: { min: 20, max: 5000 },
  kindnessContent: { min: 10, max: 2000 },
  kindnessNote: { max: 400 },
  questionTitle: { min: 8, max: 180 },
  questionContext: { max: 2000 },
  answer: { min: 12, max: 3500 },
} as const;

const FEELING = /\b(i feel|i'm having|i’m having|im having|rough|struggling|could use|anxious|lonely|tired|overwhelmed|sad|scared)\b/;

/** Best guess at what the writer meant, from the text alone. */
export function guessKind(text: string): ComposeKind {
  const t = text.trim().toLowerCase();
  if (!t) return 'note';
  if (t.endsWith('?')) return 'question';
  if (FEELING.test(t)) return 'request';
  if (t.length > 160) return 'letter';
  return 'note';
}

const TOPIC_HINTS: ReadonlyArray<[string, RegExp]> = [
  ['CAREER', /\b(job|work|career|boss|office|promotion|quit|salary)\b/],
  ['TRAVEL', /\b(travel|trip|abroad|visit|country|city|flight)\b/],
  ['CULTURE', /\b(culture|tradition|ritual|holiday|festival|custom|language)\b/],
  ['EDUCATION', /\b(school|study|university|college|learn|exam|teacher)\b/],
  ['RELATIONSHIPS', /\b(friend|partner|family|love|parents|lonely|marriage|dating)\b/],
  ['LIFESTYLE', /\b(habit|routine|food|morning|sleep|home|cook|weekend)\b/],
];

/** PerspectiveCategory code that best fits a question. */
export function guessTopic(text: string): string {
  const lower = text.toLowerCase();
  return TOPIC_HINTS.find(([, re]) => re.test(lower))?.[0] ?? 'PERSONAL_DEVELOPMENT';
}

const HARSH = ['hate you', 'stupid', 'idiot', 'loser', 'shut up', 'ugly', 'worthless', 'kill yourself'];
const WARM = ['thank', 'hope', 'proud', 'kind', 'gentle', 'glad', 'rest', 'soft', 'brave', 'you are', 'you’re', 'okay', 'warm', 'care'];

export interface ToneReading {
  /** 0–1 warmth estimate for the meter. */
  score: number;
  harsh: string | null;
  label: string;
}

/** Light client-side tone hint. The server still moderates everything. */
export function readTone(text: string): ToneReading {
  const lower = text.toLowerCase();
  const harsh = HARSH.find((w) => lower.includes(w)) ?? null;
  if (harsh) {
    return { score: 0.12, harsh, label: `Kindred keeps things gentle — maybe soften “${harsh}”?` };
  }
  const words = countWords(lower);
  if (!words) return { score: 0, harsh: null, label: 'Your words will warm this up.' };
  const warmth = WARM.filter((w) => lower.includes(w)).length;
  const score = Math.min(1, words / 60 + warmth * 0.14);
  if (score < 0.35) return { score, harsh: null, label: 'A lovely start.' };
  if (score < 0.75) return { score, harsh: null, label: 'Warm and honest.' };
  return { score, harsh: null, label: 'This will make someone’s day.' };
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** First sentence, trimmed to fit a letter title. */
export function titleFromText(text: string, max = 70): string {
  const first = text.trim().split(/(?<=[.!?])\s+|\n/)[0] ?? '';
  const clean = first.replace(/[.!?]+$/, '').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Splits a long question into a title (the question) and optional context. */
export function splitQuestion(text: string): { title: string; context?: string } {
  const value = text.trim();
  if (value.length <= LIMITS.questionTitle.max) {
    return { title: value.endsWith('?') ? value : `${value}?` };
  }
  const sentences = value.split(/(?<=[.!?])\s+/);
  const questionIndex = sentences.findIndex((s) => s.trim().endsWith('?'));
  const titleSentence = sentences[questionIndex >= 0 ? questionIndex : 0] ?? value;
  const title = titleSentence.length > LIMITS.questionTitle.max
    ? `${titleSentence.slice(0, LIMITS.questionTitle.max - 1).trim()}?`
    : titleSentence.trim();
  const context = sentences.filter((_, i) => i !== (questionIndex >= 0 ? questionIndex : 0)).join(' ').trim();
  return context ? { title, context: context.slice(0, LIMITS.questionContext.max) } : { title };
}

/** Returns a gentle problem description, or null when the draft can be sent. */
export function validateCompose(kind: ComposeKind, text: string, picked: string | null): string | null {
  const value = text.trim();
  const tone = readTone(value);
  if (tone.harsh) return tone.label;
  switch (kind) {
    case 'note':
      return value.length < LIMITS.kindnessContent.min ? 'Just a few words more — at least 10 characters.' : null;
    case 'letter':
      if (value.length < LIMITS.letterContent.min || countWords(value) < 6) {
        return 'A letter needs a few sentences — even three is perfect.';
      }
      if (titleFromText(value).length < LIMITS.letterTitle.min) return 'Start with a short first sentence — it becomes the title.';
      return picked ? null : 'Pick a stamp so it finds the right reader.';
    case 'request':
      if (value.length > LIMITS.kindnessNote.max) return 'Keep it under 400 characters — strangers read it at a glance.';
      return picked ? null : 'Which kind of kindness would help?';
    case 'question':
      return splitQuestion(value).title.length < LIMITS.questionTitle.min ? 'Ask a full question — a few more words.' : null;
    default:
      return assertNever(kind);
  }
}
