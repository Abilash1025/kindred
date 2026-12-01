import type { CategoryOption } from '../models/kindred.models';

/**
 * The words of the demo: sample letters, questions, answers and kindness notes, written in the voice of the app.
 * They match the local demo seed (backend/prisma/seed-demo.ts), so the live demo reads like a running app.
 */

export const DEMO_LETTER_CATEGORIES: readonly CategoryOption[] = [
  { code: 'LIFE', label: 'Life & Seasons' },
  { code: 'HOPE', label: 'Hope & Patience' },
  { code: 'GRATITUDE', label: 'Gratitude' },
  { code: 'REFLECTION', label: 'Quiet Reflection' },
  { code: 'COURAGE', label: 'Courage' },
  { code: 'HEALING', label: 'Healing' },
  { code: 'EVERYDAY', label: 'Everyday Moments' },
  { code: 'OTHER', label: 'Open Letter' },
];

export const DEMO_KINDNESS_CATEGORIES: readonly CategoryOption[] = [
  { code: 'DIFFICULT_DAY', label: 'Difficult day' },
  { code: 'MOTIVATION', label: 'Motivation' },
  { code: 'FUTURE_UNCERTAINTY', label: 'Future uncertainty' },
  { code: 'ACHIEVEMENT', label: 'Achievement' },
  { code: 'GENERAL_ENCOURAGEMENT', label: 'General encouragement' },
  { code: 'SURPRISE_ME', label: 'Surprise me' },
];

export const DEMO_PERSPECTIVE_CATEGORIES: readonly CategoryOption[] = [
  { code: 'CULTURE', label: 'Culture' },
  { code: 'EDUCATION', label: 'Education' },
  { code: 'RELATIONSHIPS', label: 'Relationships' },
  { code: 'LIFESTYLE', label: 'Lifestyle' },
  { code: 'CAREER', label: 'Career' },
  { code: 'TRAVEL', label: 'Travel' },
  { code: 'PERSONAL_DEVELOPMENT', label: 'Personal development' },
];

/** Where the sample strangers are writing from. */
export const DEMO_ORIGINS: readonly string[] = [
  'JP', 'PT', 'KE', 'CA', 'IN', 'BR', 'DE', 'FI', 'KR', 'NG', 'MX', 'AU', 'FR', 'EG', 'PH', 'US', 'GB', 'AR',
  'ZA', 'VN', 'SE', 'IT', 'ES', 'NL', 'TR', 'ID', 'GH', 'CL', 'NZ', 'TW', 'MA', 'PL', 'IE', 'SG', 'CO', 'TH',
];

export const DEMO_LETTER_TITLES: Readonly<Record<string, readonly string[]>> = {
  LIFE: [
    'Notes from a kitchen table at 2 a.m.',
    'What my grandmother’s garden taught me about waiting',
    'On being the new person, again',
    'A small list of things that went right this week',
    'The year I stopped pretending to be busy',
  ],
  HOPE: [
    'For whoever thinks the good part is over',
    'Spring arrives even in cities like mine',
    'You are earlier in your story than you think',
    'A light left on for a stranger',
    'Tomorrow has not met you yet',
  ],
  GRATITUDE: [
    'The bus driver who waited for me in the rain',
    'Thank you to the nurse who learned my name',
    'A thank-you to a stranger with an umbrella',
    'To the neighbour who leaves extra bread on the step',
    'Grateful for one ordinary, quiet Sunday',
  ],
  REFLECTION: [
    'What I would tell myself at nineteen',
    'Things I understood only after moving away',
    'The difference between rest and quitting',
    'On liking who I am when nobody is watching',
    'Old photographs and the person I used to be',
  ],
  COURAGE: [
    'I finally said the hard thing out loud',
    'Starting a degree at forty-one',
    'Leaving the job that looked perfect on paper',
    'The first time I asked for help',
    'Driving on the highway after the accident',
  ],
  HEALING: [
    'Grief comes in waves, and so does relief',
    'The first morning it hurt a little less',
    'Learning to sleep without the radio on',
    'For anyone missing someone today',
    'Small repairs, one day at a time',
  ],
  EVERYDAY: [
    'The cat who adopted our whole building',
    'A tram conductor who sings every stop',
    'What I cooked when I had nothing in the fridge',
    'The best ten minutes of my day',
    'Rain on the window and a good book',
  ],
  OTHER: [
    'A letter with no particular reason',
    'If you found this, hello',
    'Postcards I never sent',
    'Random kindness from a stranger on a train',
    'Just checking in on the world',
  ],
};

export const DEMO_OPENINGS: readonly string[] = [
  'I don’t know where you are reading this, but I hope it is somewhere warm.',
  'It is late here and the street outside is finally quiet.',
  'I almost didn’t write this, and then I thought of you — whoever you are.',
  'This morning started badly and ended somewhere better, so I wanted to tell someone.',
  'I keep a notebook of small good things, and today I wanted to share one.',
  'Some days feel heavier than others, and today was one of the heavy ones.',
];

export const DEMO_MIDDLES: readonly string[] = [
  'For a long time I believed everyone else had a map and I was the only one guessing. Lately I have started to notice that most people are guessing too, and that they are kind about it when you admit it.',
  'A stranger did something small for me last week — held a door, shared an umbrella, smiled at the right moment — and it carried me further than any big gesture ever has.',
  'I moved to a new city this year. The first months were lonely in a way I didn’t expect, but slowly the baker started recognising me, and that felt like a beginning.',
  'I have been learning that rest is not a reward you earn after finishing everything. It is part of how anything gets finished at all.',
  'My grandmother used to say that a day is not ruined until you decide it is. I didn’t understand her then. I think I am starting to now.',
  'There was a season when getting out of bed felt like climbing a hill. It doesn’t anymore, not every day, and I wanted someone out there to know that seasons really do change.',
];

export const DEMO_CLOSINGS: readonly string[] = [
  'Whatever you are carrying today, I hope you get to set it down for a moment.',
  'Be gentle with yourself tonight. You have done more than you think.',
  'If nobody has told you lately: you matter to the world in ways you cannot see.',
  'Drink some water, open a window, and let one good thing in.',
  'I am rooting for you from very far away.',
  'Thank you for reading a stranger’s letter. That alone is a kind thing to do.',
];

/** Short, warm replies strangers leave under a letter. */
export const DEMO_REPLIES: readonly string[] = [
  'You do not have to carry next month inside today. Whatever small good thing you managed this morning was already enough.',
  'Somebody out there is glad you exist. Today, that somebody is me.',
  'Slow progress is still progress. Your pace is allowed to be your own.',
  'You are allowed to rest before you are finished.',
  'Your first try counted. It always counted.',
  'Even the moon has phases. You are going to be fine.',
];

export interface DemoQuestionSeed {
  title: string;
  context: string | null;
  category: string;
}

export const DEMO_QUESTIONS: readonly DemoQuestionSeed[] = [
  { title: 'What small habit made the biggest difference to your mornings?', context: null, category: 'LIFESTYLE' },
  { title: 'How do people in your country comfort a friend who is grieving?', context: 'I want to show up better for a friend and would love to learn from other cultures.', category: 'CULTURE' },
  { title: 'Is it normal to feel lost in your late twenties?', context: 'Everyone around me seems to know what they are doing.', category: 'PERSONAL_DEVELOPMENT' },
  { title: 'How did you know it was time to leave a job you were good at?', context: null, category: 'CAREER' },
  { title: 'What do you wish someone had told you before your first year at university?', context: null, category: 'EDUCATION' },
  { title: 'How do you keep a long-distance friendship alive?', context: 'My best friend moved across the world and we keep missing each other.', category: 'RELATIONSHIPS' },
  { title: 'What is a place in your city that tourists never see but should?', context: null, category: 'TRAVEL' },
  { title: 'What does a good weekend look like where you live?', context: null, category: 'LIFESTYLE' },
  { title: 'How do you say “I’m proud of you” in your family without saying it?', context: null, category: 'CULTURE' },
  { title: 'How do you deal with comparing yourself to friends online?', context: 'I know it is not real, but it still gets to me.', category: 'PERSONAL_DEVELOPMENT' },
  { title: 'What helped you learn a second language as an adult?', context: null, category: 'EDUCATION' },
  { title: 'How do you make friends in a new city after thirty?', context: null, category: 'RELATIONSHIPS' },
  { title: 'Did changing careers late ever feel worth it?', context: 'Thinking about moving from finance into teaching.', category: 'CAREER' },
  { title: 'What food reminds you of home the moment you smell it?', context: null, category: 'CULTURE' },
  { title: 'What is one thing travel taught you about strangers?', context: null, category: 'TRAVEL' },
  { title: 'How do you rest when your mind will not switch off?', context: null, category: 'PERSONAL_DEVELOPMENT' },
  { title: 'What is a tradition from your childhood you still keep?', context: null, category: 'CULTURE' },
  { title: 'How do you set boundaries with family without guilt?', context: 'Visiting home always leaves me exhausted.', category: 'RELATIONSHIPS' },
  { title: 'What job did you have that taught you the most?', context: null, category: 'CAREER' },
  { title: 'Which teacher changed the way you see the world?', context: null, category: 'EDUCATION' },
];

export const DEMO_ANSWERS: readonly string[] = [
  'Where I live we bring food — not because anyone is hungry, but because cooking says “I am staying” better than words do.',
  'It took me a long time to learn this, but feeling lost usually means you are paying attention. The people who look certain are often just quieter about it.',
  'I write three lines in a notebook every night: one thing that went well, one thing I learned, one thing I am looking forward to. It sounds small. It changed a lot.',
  'For me the sign was that weekends stopped fixing it. When rest no longer restores you, the problem is usually the path, not the pace.',
  'Find one weekly thing — a class, a market, a running club — and keep going even when it feels awkward. By the fourth week people start saying your name.',
  'We schedule a call on the same day every month, like an appointment we are not allowed to cancel. Even when we have nothing to say, we say it together.',
  'I stopped trying to learn the whole language and started learning the sentences I actually needed for my day. The rest followed.',
  'Walk without headphones once a week. You will notice your city again, and it will notice you.',
  'My grandfather never said it, but he would quietly fix whatever was broken in my flat. That was the whole sentence.',
  'Unfollow generously. You are allowed to curate what gets to speak to you every morning.',
  'Changing careers at 38 was the scariest and best decision I have made. The first year was humbling; the second was the happiest of my working life.',
  'Bread from the corner bakery on Sunday mornings. Every city I have lived in since, I look for that smell first.',
];

export interface DemoRequestSeed {
  category: string;
  note: string | null;
}

export const DEMO_REQUESTS: readonly DemoRequestSeed[] = [
  { category: 'DIFFICULT_DAY', note: 'Long shift and a sad phone call. Anything gentle would help.' },
  { category: 'MOTIVATION', note: 'Starting my thesis chapter again tomorrow, for the fourth time.' },
  { category: 'FUTURE_UNCERTAINTY', note: 'Waiting to hear back about a visa. Trying to stay calm.' },
  { category: 'ACHIEVEMENT', note: 'I ran my first 5k today and nobody I know was there!' },
  { category: 'GENERAL_ENCOURAGEMENT', note: null },
  { category: 'DIFFICULT_DAY', note: 'First week without my dog. The flat is too quiet.' },
  { category: 'MOTIVATION', note: 'Job interview on Friday. I always talk myself out of things.' },
  { category: 'FUTURE_UNCERTAINTY', note: 'Moving countries next month and I am scared I will be lonely.' },
  { category: 'SURPRISE_ME', note: null },
  { category: 'ACHIEVEMENT', note: 'Six months sober today.' },
  { category: 'DIFFICULT_DAY', note: null },
  { category: 'GENERAL_ENCOURAGEMENT', note: 'Just feeling a bit invisible lately.' },
];

/** Notes a stranger writes back when someone asks for kindness. */
export const DEMO_KINDNESS_NOTES: readonly string[] = [
  'You do not have to carry next month inside today. Whatever small good thing you managed this morning was already enough.',
  'Somebody out there is glad you exist. Today, that somebody is me.',
  'Slow progress is still progress. Your pace is allowed to be your own.',
  'You are allowed to rest before you are finished.',
  'Your first try counted. It always counted.',
  'The fact that you care so much is proof of how good you are.',
  'Even the moon has phases. You are going to be fine.',
  'Drink some water, open a window, and be proud of one thing you did today.',
];

export const DEMO_DAILY_PROMPTS: readonly string[] = [
  'Offer a word of steady encouragement to someone waiting on news they cannot control.',
  'Tell a stranger about one small thing that went right today.',
  'Write the sentence you needed to hear last week.',
  'Say thank you to someone who will never know it was you.',
  'Remind someone that resting is not the same as giving up.',
  'Send a little warmth to someone who is starting something new.',
  'Share one thing that made you smile this month.',
];
