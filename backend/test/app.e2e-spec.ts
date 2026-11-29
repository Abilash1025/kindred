import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

function extractCookieValue(setCookieHeader: string[] | undefined, name: string): string | null {
  if (!setCookieHeader) return null;
  for (const raw of setCookieHeader) {
    if (raw.startsWith(`${name}=`)) {
      return raw.split(';')[0] ?? null;
    }
  }
  return null;
}

describe('Kindred API Integration (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const createdLetterIds: string[] = [];
  const createdQuestionIds: string[] = [];
  const createdKindnessMsgIds: string[] = [];
  const createdKindnessReqIds: string[] = [];
  const createdSessionIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );

    await app.init();
    prisma = app.get(PrismaService);
  }, 30_000);

  afterAll(async () => {
    const clean = (arr: string[]) => arr.filter(Boolean);
    if (clean(createdLetterIds).length > 0) {
      await prisma.letter.deleteMany({
        where: { publicId: { in: clean(createdLetterIds) } },
      });
    }
    if (clean(createdQuestionIds).length > 0) {
      await prisma.perspectiveQuestion.deleteMany({
        where: { publicId: { in: clean(createdQuestionIds) } },
      });
    }
    if (clean(createdKindnessMsgIds).length > 0) {
      await prisma.kindnessMessage.deleteMany({
        where: { publicId: { in: clean(createdKindnessMsgIds) } },
      });
    }
    if (clean(createdKindnessReqIds).length > 0) {
      await prisma.kindnessRequest.deleteMany({
        where: { publicId: { in: clean(createdKindnessReqIds) } },
      });
    }
    if (clean(createdSessionIds).length > 0) {
      await prisma.anonymousSession.deleteMany({
        where: { publicId: { in: clean(createdSessionIds) } },
      });
    }
    await app.close();
  }, 30_000);

  async function createAnonymousAgent() {
    const agent = request.agent(app.getHttpServer());
    const res = await agent.get('/api/session/me').expect(200);
    const body = res.body as {
      sessionPublicId: string;
      csrfToken: string;
      id?: number;
      anonymousUserId?: number;
    };
    expect(body.sessionPublicId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(body.id).toBeUndefined();
    expect(body.anonymousUserId).toBeUndefined();

    const setCookies = res.headers['set-cookie'] as unknown as string[] | undefined;
    expect(extractCookieValue(setCookies, 'kindred_sid')).toBeTruthy();
    createdSessionIds.push(body.sessionPublicId);

    return { agent, csrf: body.csrfToken, sessionPublicId: body.sessionPublicId };
  }

  it('reports database connectivity via /api/health and platform metadata via /api/meta', async () => {
    const health = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.database).toBe('connected');

    const meta = await request(app.getHttpServer()).get('/api/meta').expect(200);
    expect(meta.body.countries.length).toBeGreaterThan(10);
  });

  it('pages public letters and questions with a keyset cursor and no overlap', async () => {
    const server = app.getHttpServer();
    for (const path of ['/api/letters', '/api/perspectives/questions']) {
      const first = await request(server).get(path).query({ limit: 3 }).expect(200);
      const firstIds = (first.body as Array<{ publicId: string }>).map((item) => item.publicId);
      expect(firstIds.length).toBeLessThanOrEqual(3);
      if (firstIds.length < 3) continue;

      const second = await request(server)
        .get(path)
        .query({ limit: 3, cursor: firstIds[firstIds.length - 1] })
        .expect(200);
      const secondIds = (second.body as Array<{ publicId: string }>).map((item) => item.publicId);
      expect(secondIds.some((id) => firstIds.includes(id))).toBe(false);
    }

    await request(server).get('/api/letters').query({ limit: 500 }).expect(400);
    await request(server).get('/api/letters').query({ cursor: 'not-a-uuid' }).expect(400);
  });

  it('rejects cookie-authenticated state mutation when X-Kindred-Csrf header is missing', async () => {
    const userA = await createAnonymousAgent();

    await userA.agent
      .post('/api/letters')
      .send({
        title: 'CSRF Check',
        content: 'This request intentionally omits the CSRF token header to verify protection.',
        category: 'LIFE',
        visibility: 'PUBLIC',
      })
      .expect(403);
  });

  it('generates hashed recovery code, restores anonymous mailbox into new session, and invalidates reuse', async () => {
    const userA = await createAnonymousAgent();

    const letterRes = await userA.agent
      .post('/api/letters')
      .set('X-Kindred-Csrf', userA.csrf)
      .send({
        title: 'Recovery continuity check',
        content: 'Writing a letter so we can confirm our anonymous mailbox persists after recovery.',
        category: 'REFLECTION',
        visibility: 'PRIVATE',
      })
      .expect(201);
    createdLetterIds.push(letterRes.body.publicId);

    const codeRes = await userA.agent
      .post('/api/session/recovery-code')
      .set('X-Kindred-Csrf', userA.csrf)
      .expect(201);
    expect(codeRes.body.recoveryCode).toMatch(/^KND-/);

    const freshBrowser = await createAnonymousAgent();
    const recoverRes = await freshBrowser.agent
      .post('/api/session/recover')
      .set('X-Kindred-Csrf', freshBrowser.csrf)
      .send({ recoveryCode: codeRes.body.recoveryCode })
      .expect(200);

    createdSessionIds.push(recoverRes.body.session.sessionPublicId);

    const recoveredInbox = await freshBrowser.agent.get('/api/inbox').expect(200);
    expect(
      recoveredInbox.body.sentLetters.some(
        (l: { publicId: string }) => l.publicId === letterRes.body.publicId,
      ),
    ).toBe(true);

    // Reusing single-use token must fail
    const anotherBrowser = await createAnonymousAgent();
    await anotherBrowser.agent
      .post('/api/session/recover')
      .set('X-Kindred-Csrf', anotherBrowser.csrf)
      .send({ recoveryCode: codeRes.body.recoveryCode })
      .expect(401);
  });

  it('enforces private letter access isolation, delivery deduplication, and mutual-consent conversation gate', async () => {
    const author = await createAnonymousAgent();
    const recipient = await createAnonymousAgent();
    const outsider = await createAnonymousAgent();

    const createRes = await author.agent
      .post('/api/letters')
      .set('X-Kindred-Csrf', author.csrf)
      .send({
        title: 'Quiet Private Letter Alpha',
        content:
          'Sending a deeply private message across borders that only one stranger may open and reply to.',
        category: 'HEALING',
        visibility: 'PRIVATE',
        originCountry: 'JP',
        countryPreference: 'ANY',
      })
      .expect(201);
    expect(createRes.body.heldForReview).toBe(false);
    const letterId = createRes.body.publicId as string;
    createdLetterIds.push(letterId);

    // Outsider cannot read a private letter they didn't receive
    await outsider.agent.get(`/api/letters/${letterId}`).expect(403);

    // Author cannot receive their own letter from the queue
    const selfReceive = await author.agent
      .post('/api/letters/receive')
      .set('X-Kindred-Csrf', author.csrf)
      .send({ category: 'HEALING', countryPreference: 'JP', waitIfEmpty: false })
      .expect(201);
    if (selfReceive.body.matched) {
      expect(selfReceive.body.letter.publicId).not.toBe(letterId);
    }

    // Recipient claims the waiting HEALING letter
    const receiveRes = await recipient.agent
      .post('/api/letters/receive')
      .set('X-Kindred-Csrf', recipient.csrf)
      .send({ category: 'HEALING', countryPreference: 'JP', waitIfEmpty: false })
      .expect(201);
    expect(receiveRes.body.matched).toBe(true);
    expect(receiveRes.body.letter.publicId).toBe(letterId);

    // Recipient can read and reply to that received letter
    await recipient.agent.get(`/api/letters/${letterId}`).expect(200);

    const replyRes = await recipient.agent
      .post(`/api/letters/${letterId}/replies`)
      .set('X-Kindred-Csrf', recipient.csrf)
      .send({
        content: 'Thank you for sending this across the world. Your words arrived safely.',
      })
      .expect(201);
    const replyId = replyRes.body.publicId as string;

    // Mutual-consent conversation gate on author's letter
    const inviteRes = await author.agent
      .post('/api/conversations/request')
      .set('X-Kindred-Csrf', author.csrf)
      .send({
        sourceType: 'LETTER',
        sourcePublicId: letterId,
        targetItemPublicId: replyId,
      })
      .expect(201);
    const convId = inviteRes.body.publicId as string;
    expect(inviteRes.body.status).toBe('PENDING_CONSENT');

    // Cannot message before recipient consents
    await author.agent
      .post(`/api/conversations/${convId}/messages`)
      .set('X-Kindred-Csrf', author.csrf)
      .send({ content: 'Attempting to chat before mutual consent' })
      .expect(403);

    // Recipient accepts
    const acceptRes = await recipient.agent
      .post(`/api/conversations/${convId}/respond`)
      .set('X-Kindred-Csrf', recipient.csrf)
      .send({ accept: true })
      .expect(201);
    expect(acceptRes.body.status).toBe('ACTIVE');

    // Now messages succeed
    const msgRes = await recipient.agent
      .post(`/api/conversations/${convId}/messages`)
      .set('X-Kindred-Csrf', recipient.csrf)
      .send({ content: 'Glad we opened this space to talk anonymously.' })
      .expect(201);
    expect(msgRes.body.content).toContain('Glad we opened');
  });

  it('connects kindness requests with genuine human messages and delivers appreciation', async () => {
    const requester = await createAnonymousAgent();
    const giver = await createAnonymousAgent();

    const reqRes = await requester.agent
      .post('/api/kindness/requests')
      .set('X-Kindred-Csrf', requester.csrf)
      .send({
        category: 'ACHIEVEMENT',
        promptNote: 'Finished a long project and could use a warm word.',
      })
      .expect(201);
    createdKindnessReqIds.push(reqRes.body.requestPublicId);

    const receivedIds = async () => {
      const inbox = await requester.agent.get('/api/inbox').expect(200);
      return (inbox.body.receivedKindness as Array<{ publicId: string }>).map((m) => m.publicId);
    };

    // A note already waiting in the queue (e.g. demo data) is delivered on the spot.
    if (reqRes.body.matched) {
      expect(await receivedIds()).toContain(reqRes.body.message.publicId);
      return;
    }

    // Target this request so older open requests in a shared database can't take the note.
    const giveRes = await giver.agent
      .post('/api/kindness/messages')
      .set('X-Kindred-Csrf', giver.csrf)
      .send({
        category: 'ACHIEVEMENT',
        content: 'Well done for seeing your hard effort all the way through today.',
        requestPublicId: reqRes.body.requestPublicId,
      })
      .expect(201);
    createdKindnessMsgIds.push(giveRes.body.publicId);

    expect(giveRes.body.deliveredImmediately).toBe(true);
    expect(await receivedIds()).toContain(giveRes.body.publicId);

    const appRes = await requester.agent
      .post(`/api/kindness/messages/${giveRes.body.publicId}/appreciate`)
      .set('X-Kindred-Csrf', requester.csrf)
      .send({ appreciationType: 'MADE_ME_SMILE' })
      .expect(201);
    expect(appRes.body.appreciationType).toBe('MADE_ME_SMILE');
  });

  it('publishes perspective questions, answers, private appreciations, and safety blocking', async () => {
    const asker = await createAnonymousAgent();
    const responder = await createAnonymousAgent();

    const qRes = await asker.agent
      .post('/api/perspectives/questions')
      .set('X-Kindred-Csrf', asker.csrf)
      .send({
        title: 'What small evening ritual helps you leave work behind?',
        context: 'Curious how different cultures mark the shift from workday to rest.',
        category: 'LIFESTYLE',
        originCountry: 'CA',
      })
      .expect(201);
    const qId = qRes.body.publicId as string;
    createdQuestionIds.push(qId);

    const ansRes = await responder.agent
      .post(`/api/perspectives/questions/${qId}/answers`)
      .set('X-Kindred-Csrf', responder.csrf)
      .send({
        content: 'Walking for twenty minutes without headphones right after shutting my laptop.',
        authorCountry: 'DE',
      })
      .expect(201);
    const ansId = ansRes.body.publicId as string;

    await asker.agent
      .post(`/api/perspectives/answers/${ansId}/appreciate`)
      .set('X-Kindred-Csrf', asker.csrf)
      .send({ note: 'I will try a walk without headphones tonight.' })
      .expect(201);

    const detail = await asker.agent.get(`/api/perspectives/questions/${qId}`).expect(200);
    expect(detail.body.answers.length).toBe(1);
    expect(detail.body.answers[0].isAppreciatedByAuthor).toBe(true);

    // Block responder by answer UUID -> responder's answer disappears from asker's view
    await asker.agent
      .post('/api/blocks/by-content')
      .set('X-Kindred-Csrf', asker.csrf)
      .send({
        targetType: 'PERSPECTIVE_ANSWER',
        targetPublicId: ansId,
        reason: 'Integration test block check',
      })
      .expect(201);

    const afterBlock = await asker.agent.get(`/api/perspectives/questions/${qId}`).expect(200);
    expect(afterBlock.body.answers.length).toBe(0);
  });
});
