import type { OpenKindnessRequestItem, PerspectiveQuestionSummary, PublicLetterSummary } from '../models/kindred.models';
import type { MetadataService } from '../services/metadata.service';
import { type HeroCard, clip, trimPartialWord } from './hero-cards';
import { KINDNESS_HINTS } from './icons';

/** The wall's real cards (letters, questions, kindness requests) as the hero rain and the whole-wall window both draw them. */
export function letterToCard(meta: MetadataService, l: Pick<PublicLetterSummary, 'publicId' | 'title' | 'excerpt' | 'category' | 'originCountry'>): HeroCard {
  return {
    kind: 'letter',
    id: l.publicId,
    title: clip(l.title, 36),
    excerpt: clip(l.excerpt, 70),
    body: trimPartialWord(clip(l.excerpt, 260)),
    stamp: meta.letterCategoryLabel(l.category),
    place: meta.countryName(l.originCountry),
    country: l.originCountry,
  };
}

export function questionToCard(meta: MetadataService, q: Pick<PerspectiveQuestionSummary, 'publicId' | 'title' | 'answerCount' | 'originCountry'>): HeroCard {
  return {
    kind: 'question',
    id: q.publicId,
    title: clip(q.title, 62),
    answers: q.answerCount,
    place: meta.countryName(q.originCountry),
    country: q.originCountry,
  };
}

export function requestToCard(meta: MetadataService, r: Pick<OpenKindnessRequestItem, 'publicId' | 'category' | 'promptNote'>): HeroCard {
  return {
    kind: 'request',
    id: r.publicId,
    note: clip(r.promptNote || KINDNESS_HINTS[r.category] || 'A little warmth would help.', 74),
    label: meta.kindnessCategoryLabel(r.category),
    category: r.category,
    promptNote: r.promptNote,
  };
}
