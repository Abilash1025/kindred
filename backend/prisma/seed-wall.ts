import 'dotenv/config';
import { PrismaClient, type Prisma } from '@prisma/client';

// This namespace marks the local wall examples, including their fictional authors.
const demo = (id: number) => 'dec0de00-a114-4e01-8000-' + String(id).padStart(12, '0');
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000);

async function addQuickPolls(tx: Prisma.TransactionClient) {
  const examples = [
    {
      title: 'Have you ever kept a letter for more than ten years?',
      options: ['Yes', 'No'],
      votes: [0, 1, 0, 0],
    },
    {
      title: 'How rested do you feel today, from 1 to 5?',
      options: ['1', '2', '3', '4', '5'],
      votes: [1, 2, 3, 3],
    },
    {
      title: 'Which would you rather receive on your birthday?',
      options: ['A handwritten note', 'A surprise visit'],
      votes: [1, 0, 0, 1],
    },
  ];
  for (const [i, sample] of examples.entries()) {
    const publicId = demo(204 + i);
    if (await tx.perspectiveQuestion.findUnique({ where: { publicId } })) continue;
    await tx.perspectiveQuestion.create({
      data: {
        publicId,
        author: { connect: { publicId: demo(1) } },
        title: sample.title,
        category: 'LIFESTYLE',
        originCountry: 'LK',
        countryPreference: 'ANY',
        createdAt: ago(36 + i * 5),
        poll: { multiple: false, options: sample.options },
        votes: {
          create: sample.votes.map((answer, k) => ({
            user: { connect: { publicId: demo(2 + k) } },
            choices: 1 << answer,
          })),
        },
      },
    });
  }
}

async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (
    process.env.NODE_ENV === 'production' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/kindred'
  ) {
    throw new Error('Wall examples require the local development database.');
  }
  const db = new PrismaClient();
  try {
    await db.$transaction(
      async (tx) => {
        if (await tx.anonymousUser.findUnique({ where: { publicId: demo(1) } })) {
          await addQuickPolls(tx);
          console.log('Wall examples are up to date.');
          return;
        }
        const regions = ['LK', 'PT', 'JP', 'CA', 'KE', 'GB', 'IN', 'AU'];
        const users: number[] = [];
        for (const [i, preferredRegion] of regions.entries()) {
          const user = await tx.anonymousUser.create({
            data: { publicId: demo(i + 1), preferredRegion },
          });
          users.push(user.id);
        }
        await addQuickPolls(tx);
        const letters = [
          {
            category: 'GRATITUDE',
            title: 'The extra chair on the balcony',
            content:
              'On my first night in a new city, my neighbour pulled a second chair onto her balcony. We sat there in silence watching the buses turn on their lights.\n\nI bought a spare chair today. I hope I get to do the same for someone.',
          },
          {
            category: 'COURAGE',
            title: 'I swam a whole length today',
            content:
              'I started swimming lessons at thirty-eight. For weeks I could only make it to the blue tile halfway down the pool. Today I touched the other wall.\n\nWhat is your blue tile? I hope you get a little closer this week.',
          },
          {
            category: 'EVERYDAY',
            title: 'A small ritual for rainy mornings',
            content:
              'My dad always warmed our socks on the radiator before school. It took me years to notice he was doing it.\n\nThis morning I warmed a pair for my daughter. She laughed all the way to the bus.',
          },
        ] as const;
        const questions = [
          {
            title: 'What helps you feel at home in a new place?',
            category: 'LIFESTYLE',
            poll: {
              multiple: true,
              options: [
                'Cooking something familiar',
                'Finding a quiet walk',
                'Meeting a neighbour',
                'Calling a friend',
              ],
            },
            votes: [3, 6, 9, 5, 10],
            answers: [
              'Learning the name of the person at the bakery helped me feel like a regular.',
            ],
          },
          {
            title: 'What is a small tradition you want to keep?',
            category: 'CULTURE',
            answers: [
              'We each tell one funny story from the week at Sunday lunch.',
              'My sister and I still send each other postcards, even when we travel together.',
            ],
          },
          {
            title: 'You have a free hour. Where would you spend it?',
            category: 'TRAVEL',
            poll: {
              multiple: false,
              options: ['By the sea', 'In a bookshop', 'At a café', 'On a forest trail'],
            },
            votes: [1, 2, 1, 4, 8],
            answers: ['The secondhand bookshop near my station has a very friendly cat.'],
          },
        ] as const;
        for (const [i, letter] of letters.entries()) {
          const post = await tx.letter.create({
            data: {
              ...letter,
              publicId: demo(101 + i),
              authorId: users[i],
              originCountry: regions[i],
              countryPreference: 'ANY',
              visibility: 'PUBLIC',
              status: 'PUBLISHED',
              createdAt: ago(6 + i * 9),
            },
          });
          await tx.letterReply.create({
            data: {
              letterId: post.id,
              authorId: users[7],
              recipientUserId: post.authorId,
              content: [
                'I hope someone takes that seat soon.',
                'My blue tile is playing a song for my family.',
                'My mum did this with towels after a bath!',
              ][i],
            },
          });
        }
        for (const [i, q] of questions.entries()) {
          const post = await tx.perspectiveQuestion.create({
            data: {
              publicId: demo(201 + i),
              authorId: users[i],
              originCountry: regions[i],
              category: q.category,
              title: q.title,
              countryPreference: 'ANY',
              createdAt: ago(8 + i * 8),
              ...('poll' in q
                ? { poll: { multiple: q.poll.multiple, options: [...q.poll.options] } }
                : {}),
            },
          });
          if ('votes' in q)
            await tx.pollVote.createMany({
              data: q.votes.map((choices, k) => ({
                questionId: post.id,
                userId: users[k + 3],
                choices,
              })),
            });
          await tx.perspectiveAnswer.createMany({
            data: q.answers.map((content, k) => ({
              questionId: post.id,
              authorId: users[k + 3],
              authorCountry: regions[k + 3],
              content,
            })),
          });
        }
        for (const [i, request] of (
          [
            {
              category: 'MOTIVATION',
              promptNote:
                'My first driving lesson is tomorrow. What helped you get past the nerves?',
            },
            {
              category: 'ACHIEVEMENT',
              promptNote: 'I finished my first 5K this morning and wanted to tell someone.',
            },
          ] as const
        ).entries()) {
          await tx.kindnessRequest.create({
            data: {
              publicId: demo(301 + i),
              requesterId: users[i + 3],
              promptNote: request.promptNote,
              category: request.category,
              createdAt: ago(15 + i * 7),
            },
          });
        }
        for (const [kind, id, emotions] of [
          ['letter', 101, ['love', 'hug', 'smile']],
          ['letter', 102, ['strength', 'support']],
          ['question', 201, ['love', 'thanks']],
          ['question', 202, ['smile']],
          ['request', 301, ['support', 'strength']],
          ['request', 302, ['smile', 'love']],
        ] as const) {
          await tx.wallReaction.createMany({
            data: emotions.map((emotion, i) => ({
              kind,
              target: demo(id),
              emotion,
              userId: users[5 + i],
            })),
          });
        }
        console.log(
          'Added 3 letters with replies, 6 questions with 4 answers, 5 polls with 22 votes, 2 kindness requests and 12 reactions.',
        );
      },
      { timeout: 30000 },
    );
  } finally {
    await db.$disconnect();
  }
}
seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
