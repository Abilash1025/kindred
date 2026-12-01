import { LucideEarth, LucideHandHeart, LucideLayers, LucideMail, type LucideIconInput } from '@lucide/angular';
import type { HeroKind } from '../../core/kindred/hero-cards';

export interface KindFilter {
  id: HeroKind;
  label: string;
  icon: LucideIconInput;
}

/** What the filter above the wall can pick. */
export const WALL_KINDS: readonly KindFilter[] = [
  { id: 'all', label: 'Everything', icon: LucideLayers },
  { id: 'letter', label: 'Letters', icon: LucideMail },
  { id: 'question', label: 'Questions', icon: LucideEarth },
  { id: 'request', label: 'Kindness', icon: LucideHandHeart },
];
