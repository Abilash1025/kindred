import {
  LucideBriefcase,
  LucideCloudSun,
  LucideCoffee,
  LucideCompass,
  LucideEarth,
  LucideFlower2,
  LucideGraduationCap,
  LucideHeart,
  LucideHeartHandshake,
  LucideHouse,
  LucideLifeBuoy,
  LucideLightbulb,
  LucideMountain,
  LucideMoon,
  LucidePartyPopper,
  LucidePlane,
  LucideRocket,
  LucideSparkles,
  LucideSprout,
  LucideSunrise,
  LucideBandage,
  LucideUsers,
  type LucideIconInput,
} from '@lucide/angular';

export const LETTER_ICONS: Readonly<Record<string, LucideIconInput>> = {
  LIFE: LucideSprout,
  HOPE: LucideSunrise,
  GRATITUDE: LucideHeartHandshake,
  REFLECTION: LucideMoon,
  COURAGE: LucideMountain,
  HEALING: LucideBandage,
  EVERYDAY: LucideCoffee,
  OTHER: LucideSparkles,
};

export const KINDNESS_ICONS: Readonly<Record<string, LucideIconInput>> = {
  DIFFICULT_DAY: LucideCloudSun,
  MOTIVATION: LucideRocket,
  FUTURE_UNCERTAINTY: LucideCompass,
  ACHIEVEMENT: LucidePartyPopper,
  GENERAL_ENCOURAGEMENT: LucideHeart,
  SURPRISE_ME: LucideFlower2,
};

/** One-line explanation shown under each kindness category token. */
export const KINDNESS_HINTS: Readonly<Record<string, string>> = {
  DIFFICULT_DAY: 'Today is heavy. A soft word would help.',
  MOTIVATION: 'A push to keep going.',
  FUTURE_UNCERTAINTY: 'Not sure what comes next.',
  ACHIEVEMENT: 'Something went well — cheer with me.',
  GENERAL_ENCOURAGEMENT: 'Just a little warmth, any kind.',
  SURPRISE_ME: 'Whatever a stranger wants to say.',
};

export const TOPIC_ICONS: Readonly<Record<string, LucideIconInput>> = {
  CULTURE: LucideEarth,
  EDUCATION: LucideGraduationCap,
  RELATIONSHIPS: LucideUsers,
  LIFESTYLE: LucideHouse,
  CAREER: LucideBriefcase,
  TRAVEL: LucidePlane,
  PERSONAL_DEVELOPMENT: LucideLightbulb,
};

export const FALLBACK_ICON: LucideIconInput = LucideLifeBuoy;

export function iconFor(map: Readonly<Record<string, LucideIconInput>>, code: string): LucideIconInput {
  return map[code] ?? FALLBACK_ICON;
}
