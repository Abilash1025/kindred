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
 * Development-only seed script.
 * Strictly guarded so production environments never receive sample content.
 */
async function seedDevelopmentData(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seed refused in production environment.');
  }

  const prisma = new PrismaClient();

  try {
    const existingLetters = await prisma.letter.count();
    if (existingLetters > 0) {
      console.log('Development sample data already present. Skipping duplicate seed.');
      return;
    }

    const sampleAuthors = await Promise.all([
      prisma.anonymousUser.create({
        data: { preferredRegion: 'JP' },
      }),
      prisma.anonymousUser.create({
        data: { preferredRegion: 'PT' },
      }),
      prisma.anonymousUser.create({
        data: { preferredRegion: 'KE' },
      }),
      prisma.anonymousUser.create({
        data: { preferredRegion: 'CA' },
      }),
    ]);

    const [authorJp, authorPt, authorKe, authorCa] = sampleAuthors;

    await prisma.letter.createMany({
      data: [
        {
          authorId: authorJp.id,
          title: 'To whoever is awake past midnight worrying about next year',
          content:
            'It is raining quietly outside my window in Kyoto. Last winter I thought my slow pace meant I was falling behind everyone I grew up with. Looking back twelve months later, the detours taught me how to listen to my own breathing again. Take one unhurried step tomorrow; you do not have to solve your entire life tonight.',
          category: LetterCategory.HOPE,
          visibility: LetterVisibility.PUBLIC,
          originCountry: 'JP',
          countryPreference: 'ANY',
          status: LetterStatus.PUBLISHED,
          moderationStatus: ModerationStatus.APPROVED,
          allowReplies: true,
        },
        {
          authorId: authorPt.id,
          title: 'A small note of gratitude from a Lisbon morning tram',
          content:
            'An elderly baker gave me a warm pastel de nata because I helped pick up his dropped parcel of paper bags. Neither of us shared many words, yet the rest of my week felt softer. If you feel invisible today, please remember that tiny kindnesses ripple much farther than you ever witness.',
          category: LetterCategory.GRATITUDE,
          visibility: LetterVisibility.PUBLIC,
          originCountry: 'PT',
          countryPreference: 'ANY',
          status: LetterStatus.PUBLISHED,
          moderationStatus: ModerationStatus.APPROVED,
          allowReplies: true,
        },
        {
          authorId: authorCa.id,
          title: 'Starting over in a city where nobody knows my name',
          content:
            'Three weeks after moving across provinces for work, the quiet evenings felt heavier than I expected. Tonight I finally cooked dinner just for myself instead of eating out of boxes. Changing chapters is clumsy, and that clumsiness means you are brave enough to try.',
          category: LetterCategory.COURAGE,
          visibility: LetterVisibility.PUBLIC,
          originCountry: 'CA',
          countryPreference: 'ANY',
          status: LetterStatus.PUBLISHED,
          moderationStatus: ModerationStatus.APPROVED,
          allowReplies: true,
        },
      ],
    });

    const queuedPrivateLetter = await prisma.letter.create({
      data: {
        authorId: authorKe.id,
        title: 'From Nairobi after a long week of rain and patience',
        content:
          'Sometimes the hardest days are not dramatic — they are just repetitive and quiet. Wherever you are opening this envelope, I hope something gentle interrupts your routine today.',
        category: LetterCategory.REFLECTION,
        visibility: LetterVisibility.PRIVATE,
        originCountry: 'KE',
        countryPreference: 'ANY',
        status: LetterStatus.PENDING_DELIVERY,
        moderationStatus: ModerationStatus.APPROVED,
        allowReplies: true,
      },
    });

    await prisma.deliveryQueue.create({
      data: {
        itemType: QueueItemType.LETTER,
        letterId: queuedPrivateLetter.id,
        category: LetterCategory.REFLECTION,
        countryPreference: 'ANY',
        excludeUserId: authorKe.id,
        status: QueueStatus.PENDING,
      },
    });

    const q1 = await prisma.perspectiveQuestion.create({
      data: {
        authorId: authorPt.id,
        title: 'What quiet daily ritual from your culture helps slow down a stressful week?',
        context:
          'Looking for genuine everyday habits — tea breaks, evening walks, shared meals, or small rituals that reset your perspective.',
        category: PerspectiveCategory.CULTURE,
        countryPreference: 'ANY',
        originCountry: 'PT',
        moderationStatus: ModerationStatus.APPROVED,
      },
    });

    const q2 = await prisma.perspectiveQuestion.create({
      data: {
        authorId: authorKe.id,
        title: 'How did you know it was time to change career direction rather than push harder?',
        context:
          'Trying to tell the difference between temporary burnout and outgrowing the path itself.',
        category: PerspectiveCategory.CAREER,
        countryPreference: 'ANY',
        originCountry: 'KE',
        moderationStatus: ModerationStatus.APPROVED,
      },
    });

    const q3 = await prisma.perspectiveQuestion.create({
      data: {
        authorId: authorJp.id,
        title: 'What is one piece of advice about solo travel that changed how you meet strangers?',
        context: null,
        category: PerspectiveCategory.TRAVEL,
        countryPreference: 'ANY',
        originCountry: 'JP',
        moderationStatus: ModerationStatus.APPROVED,
      },
    });

    await prisma.perspectiveAnswer.createMany({
      data: [
        {
          questionId: q1.id,
          authorId: authorJp.id,
          content:
            'Steeping loose-leaf hojicha at 4 p.m. without bringing my phone into the kitchen. Even five minutes of watching steam rise reminds me that time is lived, not only managed.',
          authorCountry: 'JP',
          moderationStatus: ModerationStatus.APPROVED,
        },
        {
          questionId: q1.id,
          authorId: authorCa.id,
          content:
            'Taking a short walk right after sunset regardless of the weather. Seeing neighbors’ warm kitchen lights makes even lonely evenings feel connected.',
          authorCountry: 'CA',
          moderationStatus: ModerationStatus.APPROVED,
        },
        {
          questionId: q2.id,
          authorId: authorCa.id,
          content:
            'When rest stopped restoring my curiosity. A vacation cures exhaustion; it cannot cure feeling misaligned with what your days are building.',
          authorCountry: 'CA',
          moderationStatus: ModerationStatus.APPROVED,
        },
        {
          questionId: q3.id,
          authorId: authorPt.id,
          content:
            'Sitting at neighborhood café counters instead of dining alone with headphones. People are far warmer when you look unhurried and approachable.',
          authorCountry: 'PT',
          moderationStatus: ModerationStatus.APPROVED,
        },
      ],
    });

    await prisma.kindnessRequest.create({
      data: {
        requesterId: authorCa.id,
        category: KindnessCategory.FUTURE_UNCERTAINTY,
        promptNote: 'Waiting on a big life decision this month and trying to stay grounded.',
      },
    });

    const queuedKindness = await prisma.kindnessMessage.create({
      data: {
        senderId: authorKe.id,
        category: KindnessCategory.GENERAL_ENCOURAGEMENT,
        content:
          'You do not have to carry next month inside today. Whatever small good thing you managed this morning was already enough.',
      },
    });

    await prisma.deliveryQueue.create({
      data: {
        itemType: QueueItemType.KINDNESS_MESSAGE,
        kindnessMessageId: queuedKindness.id,
        category: KindnessCategory.GENERAL_ENCOURAGEMENT,
        excludeUserId: authorKe.id,
        status: QueueStatus.PENDING,
      },
    });

    console.log('Seeded Kindred development sample data cleanly.');
  } finally {
    await prisma.$disconnect();
  }
}

seedDevelopmentData().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
