import 'dotenv/config';
import {
  KindnessCategory,
  LetterCategory,
  LetterStatus,
  LetterVisibility,
  ModerationStatus,
  PerspectiveCategory,
  PrismaClient,
  QueueItemType,
  QueueStatus,
} from '@prisma/client';

/**
 * Local demo volume: many anonymous strangers, open letters, questions with answers,
 * open kindness requests and queued notes — enough to exercise paging, filters and the wall.
 *
 * Additive and idempotent. Refuses to run in production or against a non-local database.
 * Run with: npm run seed:demo
 */

const DEMO_MARKER_TITLE = 'The bus driver who waited for me in the rain';

const COUNTRIES = [
  'JP', 'PT', 'KE', 'CA', 'IN', 'BR', 'DE', 'FI', 'KR', 'NG', 'MX', 'AU', 'FR', 'EG', 'PH', 'US', 'GB', 'AR',
  'ZA', 'VN', 'SE', 'IT', 'ES', 'NL', 'TR', 'ID', 'GH', 'CL', 'NZ', 'TW', 'MA', 'PL', 'IE', 'SG', 'CO', 'TH',
];

const LETTER_TITLES: Record<LetterCategory, string[]> = {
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
    DEMO_MARKER_TITLE,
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

const OPENINGS = [
  'I don’t know where you are reading this, but I hope it is somewhere warm.',
  'It is late here and the street outside is finally quiet.',
  'I almost didn’t write this, and then I thought of you — whoever you are.',
  'This morning started badly and ended somewhere better, so I wanted to tell someone.',
  'I keep a notebook of small good things, and today I wanted to share one.',
  'Some days feel heavier than others, and today was one of the heavy ones.',
];

const MIDDLES = [
  'For a long time I believed everyone else had a map and I was the only one guessing. Lately I have started to notice that most people are guessing too, and that they are kind about it when you admit it.',
  'A stranger did something small for me last week — held a door, shared an umbrella, smiled at the right moment — and it carried me further than any big gesture ever has.',
  'I moved to a new city this year. The first months were lonely in a way I didn’t expect, but slowly the baker started recognising me, and that felt like a beginning.',
  'I have been learning that rest is not a reward you earn after finishing everything. It is part of how anything gets finished at all.',
  'My grandmother used to say that a day is not ruined until you decide it is. I didn’t understand her then. I think I am starting to now.',
  'There was a season when getting out of bed felt like climbing a hill. It doesn’t anymore, not every day, and I wanted someone out there to know that seasons really do change.',
];

const CLOSINGS = [
  'Whatever you are carrying today, I hope you get to set it down for a moment.',
  'Be gentle with yourself tonight. You have done more than you think.',
  'If nobody has told you lately: you matter to the world in ways you cannot see.',
  'Drink some water, open a window, and let one good thing in.',
  'I am rooting for you from very far away.',
  'Thank you for reading a stranger’s letter. That alone is a kind thing to do.',
];

const QUESTIONS: Array<{ title: string; context: string | null; category: PerspectiveCategory }> = [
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

const ANSWERS = [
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

const KINDNESS_NOTES: Array<{ category: KindnessCategory; note: string | null }> = [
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

const KINDNESS_MESSAGES = [
  'You do not have to carry next month inside today. Whatever small good thing you managed this morning was already enough.',
  'Somebody out there is glad you exist. Today, that somebody is me.',
  'Slow progress is still progress. Your pace is allowed to be your own.',
  'You are allowed to rest before you are finished.',
  'Your first try counted. It always counted.',
  'The fact that you care so much is proof of how good you are.',
  'Even the moon has phases. You are going to be fine.',
  'Drink some water, open a window, and be proud of one thing you did today.',
];

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261129);
const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
const daysAgo = (max: number): Date => new Date(Date.now() - Math.floor(rand() * max * 24 * 60 * 60 * 1000));

function assertLocalDatabase(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed refused: NODE_ENV is production.');
  }
  const url = process.env.DATABASE_URL ?? '';
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error('Demo seed refused: DATABASE_URL is missing or invalid.');
  }
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`Demo seed refused: database host "${host}" is not local.`);
  }
}

async function seedDemo(): Promise<void> {
  assertLocalDatabase();
  const prisma = new PrismaClient();

  try {
    if (await prisma.letter.findFirst({ where: { title: DEMO_MARKER_TITLE }, select: { id: true } })) {
      console.log('Demo data already present. Nothing to do.');
      return;
    }

    const users = [];
    for (let i = 0; i < 48; i++) {
      users.push(await prisma.anonymousUser.create({ data: { preferredRegion: COUNTRIES[i % COUNTRIES.length] } }));
    }
    const country = (userIndex: number) => COUNTRIES[userIndex % COUNTRIES.length];

    // ── open letters ──
    const categories = Object.keys(LETTER_TITLES) as LetterCategory[];
    const letterRows = [];
    for (const category of categories) {
      for (const title of LETTER_TITLES[category]) {
        for (let copy = 0; copy < 3; copy++) {
          const authorIndex = Math.floor(rand() * users.length);
          letterRows.push({
            authorId: users[authorIndex].id,
            title: copy === 0 ? title : `${title} (${['part two', 'a postscript'][copy - 1]})`,
            content: `${pick(OPENINGS)}\n\n${pick(MIDDLES)}\n\n${pick(CLOSINGS)}`,
            category,
            visibility: LetterVisibility.PUBLIC,
            originCountry: country(authorIndex),
            countryPreference: 'ANY',
            status: LetterStatus.PUBLISHED,
            moderationStatus: ModerationStatus.APPROVED,
            allowReplies: rand() > 0.25,
            createdAt: daysAgo(90),
          });
        }
      }
    }
    await prisma.letter.createMany({ data: letterRows });

    const publicLetters = await prisma.letter.findMany({
      where: { title: { in: letterRows.map((l) => l.title) }, visibility: LetterVisibility.PUBLIC },
      select: { id: true, authorId: true, allowReplies: true, createdAt: true },
    });
    const replies = [];
    for (const letter of publicLetters) {
      if (!letter.allowReplies || rand() > 0.4) continue;
      const count = 1 + Math.floor(rand() * 3);
      for (let r = 0; r < count; r++) {
        const author = pick(users.filter((u) => u.id !== letter.authorId));
        replies.push({
          letterId: letter.id,
          authorId: author.id,
          recipientUserId: letter.authorId,
          content: pick(KINDNESS_MESSAGES),
          moderationStatus: ModerationStatus.APPROVED,
          createdAt: new Date(letter.createdAt.getTime() + (r + 1) * 3_600_000),
        });
      }
    }
    if (replies.length > 0) await prisma.letterReply.createMany({ data: replies });

    // ── private letters waiting in the stranger queue ──
    for (let i = 0; i < 8; i++) {
      const authorIndex = Math.floor(rand() * users.length);
      const category = pick(categories);
      const letter = await prisma.letter.create({
        data: {
          authorId: users[authorIndex].id,
          title: pick(LETTER_TITLES[category]),
          content: `${pick(OPENINGS)}\n\n${pick(MIDDLES)}\n\n${pick(CLOSINGS)}`,
          category,
          visibility: LetterVisibility.PRIVATE,
          originCountry: country(authorIndex),
          countryPreference: 'ANY',
          status: LetterStatus.PENDING_DELIVERY,
          moderationStatus: ModerationStatus.APPROVED,
          allowReplies: true,
        },
      });
      await prisma.deliveryQueue.create({
        data: {
          itemType: QueueItemType.LETTER,
          letterId: letter.id,
          category,
          countryPreference: 'ANY',
          excludeUserId: letter.authorId,
          status: QueueStatus.PENDING,
        },
      });
    }

    // ── questions + answers ──
    let answerCount = 0;
    for (let round = 0; round < 3; round++) {
      for (const q of QUESTIONS) {
        const authorIndex = Math.floor(rand() * users.length);
        const question = await prisma.perspectiveQuestion.create({
          data: {
            authorId: users[authorIndex].id,
            title: round === 0 ? q.title : q.title.replace(/\?$/, round === 1 ? ' — honestly?' : ', in your experience?'),
            context: q.context,
            category: q.category,
            countryPreference: 'ANY',
            originCountry: country(authorIndex),
            moderationStatus: ModerationStatus.APPROVED,
            createdAt: daysAgo(60),
          },
        });
        const answers = Math.floor(rand() * 5);
        for (let a = 0; a < answers; a++) {
          const answerIndex = Math.floor(rand() * users.length);
          if (users[answerIndex].id === question.authorId) continue;
          await prisma.perspectiveAnswer.create({
            data: {
              questionId: question.id,
              authorId: users[answerIndex].id,
              content: pick(ANSWERS),
              authorCountry: country(answerIndex),
              moderationStatus: ModerationStatus.APPROVED,
              isAppreciatedByAuthor: rand() > 0.7,
              createdAt: new Date(question.createdAt.getTime() + (a + 1) * 5_400_000),
            },
          });
          answerCount++;
        }
      }
    }

    // ── open kindness requests ──
    for (const [i, req] of KINDNESS_NOTES.entries()) {
      await prisma.kindnessRequest.create({
        data: {
          requesterId: users[(i * 7) % users.length].id,
          category: req.category,
          promptNote: req.note,
          createdAt: daysAgo(4),
        },
      });
    }

    // ── kind notes waiting in the queue for the next person who asks ──
    const kindnessCategories = Object.values(KindnessCategory);
    for (let i = 0; i < 16; i++) {
      const sender = users[(i * 5 + 3) % users.length];
      const category = kindnessCategories[i % kindnessCategories.length];
      const message = await prisma.kindnessMessage.create({
        data: { senderId: sender.id, category, content: pick(KINDNESS_MESSAGES) },
      });
      await prisma.deliveryQueue.create({
        data: {
          itemType: QueueItemType.KINDNESS_MESSAGE,
          kindnessMessageId: message.id,
          category,
          excludeUserId: sender.id,
          status: QueueStatus.PENDING,
        },
      });
    }

    console.log(
      `Demo seed done: ${users.length} strangers, ${letterRows.length} open letters (${replies.length} replies), ` +
        `8 queued letters, ${QUESTIONS.length * 3} questions (${answerCount} answers), ` +
        `${KINDNESS_NOTES.length} kindness requests, 16 queued kind notes.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

seedDemo().catch((error: unknown) => {
  console.error('Demo seed failed:', error);
  process.exit(1);
});
