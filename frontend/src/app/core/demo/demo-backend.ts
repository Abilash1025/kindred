import { LIMITS } from '../kindred/compose';
import type { CountryCount } from '../kindred/world';
import type {
  BlockEntry,
  ConversationSummary,
  InboxNotificationItem,
  InboxOverview,
  KindnessAppreciationType,
  KindnessSummary,
  LetterDetail,
  LetterReplyItem,
  PerspectiveAnswerItem,
  PerspectiveQuestionDetail,
  PerspectiveQuestionSummary,
  PlatformMetadata,
  PublicLetterSummary,
  RequestKindnessResponse,
  SavedMomentsResponse,
  SessionSummary,
} from '../models/kindred.models';
import { DEMO_COUNTRIES } from './demo-countries';
import {
  DEMO_ANSWERS,
  DEMO_CLOSINGS,
  DEMO_DAILY_PROMPTS,
  DEMO_KINDNESS_CATEGORIES,
  DEMO_KINDNESS_NOTES,
  DEMO_LETTER_CATEGORIES,
  DEMO_LETTER_TITLES,
  DEMO_MIDDLES,
  DEMO_OPENINGS,
  DEMO_ORIGINS,
  DEMO_PERSPECTIVE_CATEGORIES,
  DEMO_QUESTIONS,
  DEMO_REPLIES,
  DEMO_REQUESTS,
} from './demo-content';

/** What the demo "server" says back: a status and a body, like a real response. */
export interface DemoResult {
  status: number;
  body: unknown;
}

type Body = Record<string, unknown>;

interface Call {
  query: URLSearchParams;
  body: Body;
}

type Route = readonly [method: string, pattern: RegExp, run: (match: RegExpMatchArray, call: Call) => DemoResult];

class DemoFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface LetterRecord {
  publicId: string;
  title: string;
  content: string;
  category: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  originCountry: string | null;
  countryPreference: string | null;
  allowReplies: boolean;
  isOwn: boolean;
  deliveredToMe: boolean;
  createdAt: string;
  replies: LetterReplyItem[];
}

interface QuestionRecord {
  publicId: string;
  title: string;
  context: string | null;
  category: string;
  originCountry: string | null;
  countryPreference: string | null;
  isOwn: boolean;
  createdAt: string;
  answers: PerspectiveAnswerItem[];
}

interface RequestRecord {
  publicId: string;
  category: string;
  promptNote: string | null;
  isOwn: boolean;
  createdAt: string;
}

interface KindnessRecord {
  publicId: string;
  category: string;
  content: string;
  direction: 'received' | 'sent';
  appreciationType: KindnessAppreciationType | null;
  appreciatedAt: string | null;
  createdAt: string;
}

interface SavedRecord {
  savedPublicId: string;
  itemType: 'LETTER' | 'PERSPECTIVE_QUESTION' | 'KINDNESS_MESSAGE';
  targetPublicId: string;
  savedAt: string;
}

interface DeliveryRecord {
  deliveryPublicId: string;
  letterPublicId: string;
  deliveredAt: string;
}

const SEED = 20261129;
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function text(body: Body, key: string): string {
  const value = body[key];
  return typeof value === 'string' ? value.trim() : '';
}

function needText(body: Body, key: string, min: number, what: string): string {
  const value = text(body, key);
  if (value.length < min) throw new DemoFailure(400, `${what} needs at least ${min} characters.`);
  return value;
}

function excerptOf(content: string): string {
  return content.length > 160 ? `${content.slice(0, 157).trimEnd()}…` : content;
}

function ok(body: unknown, status = 200): DemoResult {
  return { status, body };
}

/**
 * The server the GitHub Pages demo does not have: it keeps sample strangers, letters, questions and requests in
 * memory and answers the same /api calls the real backend does. Anything the visitor writes lives only in this tab
 * until it is closed or reloaded.
 */
export class DemoBackend {
  private rand = mulberry32(SEED);
  private seq = 0;
  private letters: LetterRecord[] = [];
  private questions: QuestionRecord[] = [];
  private requests: RequestRecord[] = [];
  private kindness: KindnessRecord[] = [];
  private deliveries: DeliveryRecord[] = [];
  private saved: SavedRecord[] = [];
  private blocks: BlockEntry[] = [];
  private notifications: InboxNotificationItem[] = [];
  private session!: SessionSummary;
  private recoveryCode: string | null = null;
  private now = Date.now();

  private readonly routes: readonly Route[] = [
    ['GET', /^\/api\/meta$/, () => ok(this.meta())],
    ['GET', /^\/api\/health$/, () => ok({ status: 'ok', service: 'kindred-demo' })],

    ['GET', /^\/api\/session\/me$/, () => ok(this.sessionSummary())],
    ['PATCH', /^\/api\/session\/preferences$/, (_m, c) => ok(this.updatePreferences(c.body))],
    ['POST', /^\/api\/session\/recovery-code$/, () => ok(this.makeRecoveryCode(), 201)],
    ['POST', /^\/api\/session\/recover$/, (_m, c) => ok(this.recover(c.body))],
    ['POST', /^\/api\/session\/reset$/, () => this.reset()],

    ['GET', /^\/api\/notifications\/push-subscriptions\/status$/, () => ok({ activeCount: 0 })],
    ['GET', /^\/api\/notifications\/vapid-public-key$/, () => ok({ publicKey: null, enabled: false })],
    ['POST', /^\/api\/notifications\/push-subscriptions$/, () => ok({ ok: true })],
    ['DELETE', /^\/api\/notifications\/push-subscriptions$/, () => ok({ ok: true })],

    ['GET', /^\/api\/letters$/, (_m, c) => ok(this.listLetters(c.query))],
    ['GET', /^\/api\/letters\/queue-stats$/, () => ok({ pendingStrangerLetters: 3 })],
    ['POST', /^\/api\/letters$/, (_m, c) => ok(this.createLetter(c.body), 201)],
    ['POST', /^\/api\/letters\/receive$/, (_m, c) => ok(this.receiveLetter(c.body))],
    ['GET', /^\/api\/letters\/([^/]+)$/, (m) => ok(this.letterDetail(m[1]))],
    ['POST', /^\/api\/letters\/([^/]+)\/replies$/, (m, c) => ok(this.replyToLetter(m[1], c.body), 201)],

    ['GET', /^\/api\/kindness\/summary$/, () => ok(this.kindnessSummary())],
    ['POST', /^\/api\/kindness\/requests$/, (_m, c) => ok(this.requestKindness(c.body), 201)],
    ['POST', /^\/api\/kindness\/messages$/, (_m, c) => ok(this.giveKindness(c.body), 201)],
    ['POST', /^\/api\/kindness\/messages\/([^/]+)\/appreciate$/, (m, c) => ok(this.appreciateKindness(m[1], c.body))],

    ['GET', /^\/api\/perspectives\/questions$/, (_m, c) => ok(this.listQuestions(c.query))],
    ['GET', /^\/api\/perspectives\/countries$/, () => ok(this.questionCountries())],
    ['POST', /^\/api\/perspectives\/questions$/, (_m, c) => ok(this.createQuestion(c.body), 201)],
    ['GET', /^\/api\/perspectives\/questions\/([^/]+)$/, (m) => ok(this.questionDetail(m[1]))],
    ['POST', /^\/api\/perspectives\/questions\/([^/]+)\/answers$/, (m, c) => ok(this.addAnswer(m[1], c.body), 201)],
    ['POST', /^\/api\/perspectives\/answers\/([^/]+)\/appreciate$/, (m, c) => ok(this.appreciateAnswer(m[1], c.body))],

    ['GET', /^\/api\/inbox$/, () => ok(this.inbox())],
    ['PATCH', /^\/api\/inbox\/notifications\/read-all$/, () => ok(this.markNotifications())],
    ['PATCH', /^\/api\/inbox\/notifications\/([^/]+)\/read$/, (m) => ok(this.markNotifications(m[1]))],

    ['GET', /^\/api\/saved$/, () => ok(this.savedMoments())],
    ['POST', /^\/api\/saved$/, (_m, c) => ok(this.saveMoment(c.body), 201)],
    ['DELETE', /^\/api\/saved\/([^/]+)$/, (m) => ok(this.removeSaved(m[1]))],

    ['GET', /^\/api\/conversations$/, () => ok([] satisfies ConversationSummary[])],

    ['POST', /^\/api\/reports$/, () => ok({ reportPublicId: this.id('report'), escalated: false }, 201)],
    ['GET', /^\/api\/blocks$/, () => ok(this.blocks)],
    ['POST', /^\/api\/blocks\/by-content$/, (_m, c) => ok(this.block(c.body), 201)],
    ['DELETE', /^\/api\/blocks\/([^/]+)$/, (m) => ok(this.unblock(m[1]))],
  ];

  constructor() {
    this.init();
  }

  /** Answers one API call. Failures come back as a status and a message, never as a thrown error. */
  handle(method: string, url: string, body: unknown): DemoResult {
    const parsed = new URL(url, 'https://demo.local');
    const call: Call = {
      query: parsed.searchParams,
      body: typeof body === 'object' && body !== null ? (body as Body) : {},
    };
    try {
      for (const [verb, pattern, run] of this.routes) {
        if (verb !== method.toUpperCase()) continue;
        const match = parsed.pathname.match(pattern);
        if (match) return run(match, call);
      }
      throw new DemoFailure(404, 'That part of Kindred is not available in the demo.');
    } catch (err) {
      if (err instanceof DemoFailure) return { status: err.status, body: { message: err.message } };
      throw err;
    }
  }

  // --- the sample world ---

  private init(): void {
    this.rand = mulberry32(SEED);
    this.seq = 0;
    this.now = Date.now();
    this.letters = [];
    this.questions = [];
    this.requests = [];
    this.kindness = [];
    this.deliveries = [];
    this.saved = [];
    this.blocks = [];
    this.recoveryCode = null;
    this.session = {
      sessionPublicId: 'demo-session',
      preferredRegion: null,
      waitingForLetter: false,
      hasRecoveryCode: false,
      recoveryHint: null,
      unreadNotifications: 1,
      csrfToken: 'demo',
      createdAt: this.iso(this.now),
    };
    this.seedLetters();
    this.seedQuestions();
    this.seedRequests();
    this.seedMailbox();
  }

  private seedLetters(): void {
    for (const [category, titles] of Object.entries(DEMO_LETTER_TITLES)) {
      titles.forEach((title, t) => {
        const copies = t < 2 ? 2 : 1;
        for (let copy = 0; copy < copies; copy++) {
          const createdMs = this.now - this.rand() * 60 * DAY;
          const allowReplies = this.rand() > 0.25;
          const replies: LetterReplyItem[] = [];
          if (allowReplies && this.rand() < 0.4) {
            const count = 1 + Math.floor(this.rand() * 3);
            for (let r = 0; r < count; r++) {
              replies.push({
                publicId: this.id('reply'),
                content: this.pick(DEMO_REPLIES),
                isOwn: false,
                isFromLetterAuthor: false,
                createdAt: this.iso(Math.min(this.now, createdMs + (r + 1) * HOUR)),
              });
            }
          }
          this.letters.push({
            publicId: this.id('letter'),
            title: copy === 0 ? title : `${title} (a postscript)`,
            content: `${this.pick(DEMO_OPENINGS)}\n\n${this.pick(DEMO_MIDDLES)}\n\n${this.pick(DEMO_CLOSINGS)}`,
            category,
            visibility: 'PUBLIC',
            originCountry: this.pick(DEMO_ORIGINS),
            countryPreference: 'ANY',
            allowReplies,
            isOwn: false,
            deliveredToMe: false,
            createdAt: this.iso(createdMs),
            replies,
          });
        }
      });
    }
  }

  private seedQuestions(): void {
    for (const seed of DEMO_QUESTIONS) {
      const createdMs = this.now - this.rand() * 30 * DAY;
      const answers: PerspectiveAnswerItem[] = [];
      const count = 1 + Math.floor(this.rand() * 4);
      for (let a = 0; a < count; a++) {
        answers.push({
          publicId: this.id('answer'),
          content: this.pick(DEMO_ANSWERS),
          authorCountry: this.pick(DEMO_ORIGINS),
          isOwnAnswer: false,
          isAppreciatedByAuthor: false,
          appreciatedAt: null,
          appreciationNote: null,
          createdAt: this.iso(Math.min(this.now, createdMs + (a + 1) * 3 * HOUR)),
        });
      }
      this.questions.push({
        publicId: this.id('question'),
        title: seed.title,
        context: seed.context,
        category: seed.category,
        originCountry: this.pick(DEMO_ORIGINS),
        countryPreference: 'ANY',
        isOwn: false,
        createdAt: this.iso(createdMs),
        answers,
      });
    }
  }

  private seedRequests(): void {
    for (const seed of DEMO_REQUESTS) {
      this.requests.push({
        publicId: this.id('request'),
        category: seed.category,
        promptNote: seed.note,
        isOwn: false,
        createdAt: this.iso(this.now - this.rand() * 4 * DAY),
      });
    }
  }

  /** A mailbox that is not empty on the first visit: two letters and two notes that reached the visitor. */
  private seedMailbox(): void {
    for (const letter of [this.letters[3], this.letters[11]]) {
      letter.deliveredToMe = true;
      this.deliveries.push({
        deliveryPublicId: this.id('delivery'),
        letterPublicId: letter.publicId,
        deliveredAt: this.iso(this.now - (1 + this.rand()) * DAY),
      });
    }
    DEMO_KINDNESS_NOTES.slice(0, 2).forEach((content, i) => {
      this.kindness.push({
        publicId: this.id('kindness'),
        category: i === 0 ? 'DIFFICULT_DAY' : 'MOTIVATION',
        content,
        direction: 'received',
        appreciationType: null,
        appreciatedAt: null,
        createdAt: this.iso(this.now - (2 + i) * DAY),
      });
    });
    this.notifications = [
      {
        publicId: this.id('notice'),
        type: 'SYSTEM',
        title: 'Welcome to the Kindred demo',
        body: 'This preview runs on sample letters. What you write stays in this tab and is never sent.',
        actionPath: '/about',
        referencePublicId: null,
        isRead: false,
        readAt: null,
        createdAt: this.iso(this.now),
      },
    ];
  }

  // --- helpers ---

  private id(prefix: string): string {
    return `${prefix}-${++this.seq}`;
  }

  private iso(ms: number): string {
    return new Date(ms).toISOString();
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rand() * list.length)];
  }

  private savedId(type: SavedRecord['itemType'], target: string): string | null {
    return this.saved.find((s) => s.itemType === type && s.targetPublicId === target)?.savedPublicId ?? null;
  }

  private paged<T extends { publicId: string }>(items: readonly T[], query: URLSearchParams): T[] {
    const limit = Math.min(Math.max(Number(query.get('limit')) || 20, 1), 50);
    const cursor = query.get('cursor');
    const start = cursor ? items.findIndex((i) => i.publicId === cursor) + 1 : 0;
    return items.slice(start, start + limit);
  }

  private newestFirst<T extends { createdAt: string }>(items: readonly T[]): T[] {
    return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // --- platform and session ---

  private meta(): PlatformMetadata {
    return {
      countries: [...DEMO_COUNTRIES],
      letterCategories: [...DEMO_LETTER_CATEGORIES],
      kindnessCategories: [...DEMO_KINDNESS_CATEGORIES],
      perspectiveCategories: [...DEMO_PERSPECTIVE_CATEGORIES],
    };
  }

  private sessionSummary(): SessionSummary {
    return { ...this.session, unreadNotifications: this.notifications.filter((n) => !n.isRead).length };
  }

  private updatePreferences(body: Body): SessionSummary {
    if (typeof body['preferredRegion'] === 'string') this.session.preferredRegion = body['preferredRegion'];
    if (typeof body['waitingForLetter'] === 'boolean') this.session.waitingForLetter = body['waitingForLetter'];
    return this.sessionSummary();
  }

  private makeRecoveryCode(): { recoveryCode: string; hintLastFour: string; warning: string } {
    const group = (): string =>
      Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
    const code = `KND-${group()}-${group()}-${group()}-${group()}`;
    this.recoveryCode = code;
    this.session.hasRecoveryCode = true;
    this.session.recoveryHint = code.slice(-4);
    return {
      recoveryCode: code,
      hintLastFour: code.slice(-4),
      warning: 'Demo only: this key works in this tab and nowhere else.',
    };
  }

  private recover(body: Body): { session: SessionSummary; notice: string } {
    const code = text(body, 'recoveryCode').toUpperCase();
    if (!this.recoveryCode || code !== this.recoveryCode) {
      throw new DemoFailure(400, 'That recovery key does not match. In the demo only a key made in this tab works.');
    }
    return { session: this.sessionSummary(), notice: 'Welcome back. Your mailbox is as you left it.' };
  }

  private reset(): DemoResult {
    this.init();
    return ok({ ok: true });
  }

  // --- letters ---

  private summaryOf(letter: LetterRecord): PublicLetterSummary {
    return {
      publicId: letter.publicId,
      title: letter.title,
      excerpt: excerptOf(letter.content),
      contentLength: letter.content.length,
      category: letter.category,
      visibility: letter.visibility,
      originCountry: letter.originCountry,
      countryPreference: letter.countryPreference,
      allowReplies: letter.allowReplies,
      replyCount: letter.replies.length,
      isOwn: letter.isOwn,
      savedPublicId: this.savedId('LETTER', letter.publicId),
      createdAt: letter.createdAt,
    };
  }

  private listLetters(query: URLSearchParams): PublicLetterSummary[] {
    const category = query.get('category');
    const country = query.get('country');
    const search = query.get('search')?.toLowerCase();
    const found = this.newestFirst(this.letters).filter(
      (l) =>
        l.visibility === 'PUBLIC' &&
        (!category || l.category === category) &&
        (!country || l.originCountry === country) &&
        (!search || `${l.title} ${l.content}`.toLowerCase().includes(search)),
    );
    return this.paged(found, query).map((l) => this.summaryOf(l));
  }

  private createLetter(body: Body): { publicId: string; status: string; deliveredImmediately: boolean; heldForReview: boolean; createdAt: string } {
    const title = needText(body, 'title', LIMITS.letterTitle.min, 'The title');
    const content = needText(body, 'content', LIMITS.letterContent.min, 'The letter');
    const visibility = body['visibility'] === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
    const createdAt = this.iso(Date.now());
    const letter: LetterRecord = {
      publicId: this.id('letter'),
      title,
      content,
      category: text(body, 'category') || 'OTHER',
      visibility,
      originCountry: text(body, 'originCountry') || null,
      countryPreference: text(body, 'countryPreference') || 'ANY',
      allowReplies: body['allowReplies'] !== false,
      isOwn: true,
      deliveredToMe: false,
      createdAt,
      replies: [],
    };
    this.letters.push(letter);
    return {
      publicId: letter.publicId,
      status: visibility === 'PUBLIC' ? 'PUBLISHED' : 'QUEUED',
      deliveredImmediately: false,
      heldForReview: false,
      createdAt,
    };
  }

  private receiveLetter(body: Body): { matched: boolean; queuedWaiting: boolean; letter: LetterRecordView | null } {
    const category = text(body, 'category');
    const country = text(body, 'countryPreference');
    const candidates = this.letters.filter(
      (l) =>
        l.visibility === 'PUBLIC' &&
        !l.isOwn &&
        !l.deliveredToMe &&
        (!category || l.category === category) &&
        (!country || country === 'ANY' || l.originCountry === country),
    );
    if (candidates.length === 0) {
      const wait = body['waitIfEmpty'] === true;
      if (wait) this.session.waitingForLetter = true;
      return { matched: false, queuedWaiting: wait, letter: null };
    }
    const letter = this.pick(candidates);
    letter.deliveredToMe = true;
    this.deliveries.push({ deliveryPublicId: this.id('delivery'), letterPublicId: letter.publicId, deliveredAt: this.iso(Date.now()) });
    return {
      matched: true,
      queuedWaiting: false,
      letter: {
        publicId: letter.publicId,
        title: letter.title,
        content: letter.content,
        category: letter.category,
        originCountry: letter.originCountry,
        createdAt: letter.createdAt,
      },
    };
  }

  private findLetter(publicId: string): LetterRecord {
    const letter = this.letters.find((l) => l.publicId === publicId);
    if (!letter) throw new DemoFailure(404, 'That letter could not be found.');
    return letter;
  }

  private letterDetail(publicId: string): LetterDetail {
    const letter = this.findLetter(publicId);
    return {
      publicId: letter.publicId,
      title: letter.title,
      content: letter.content,
      category: letter.category,
      visibility: letter.visibility,
      status: letter.visibility === 'PUBLIC' ? 'PUBLISHED' : 'QUEUED',
      moderationStatus: 'APPROVED',
      originCountry: letter.originCountry,
      countryPreference: letter.countryPreference,
      allowReplies: letter.allowReplies,
      isOwn: letter.isOwn,
      isDeliveredToMe: letter.deliveredToMe,
      savedPublicId: this.savedId('LETTER', letter.publicId),
      createdAt: letter.createdAt,
      replies: [...letter.replies],
    };
  }

  private replyToLetter(publicId: string, body: Body): LetterReplyItem {
    const letter = this.findLetter(publicId);
    if (!letter.allowReplies) throw new DemoFailure(403, 'The writer chose not to receive replies.');
    const reply: LetterReplyItem = {
      publicId: this.id('reply'),
      content: needText(body, 'content', LIMITS.kindnessContent.min, 'Your reply'),
      isOwn: true,
      isFromLetterAuthor: letter.isOwn,
      createdAt: this.iso(Date.now()),
    };
    letter.replies.push(reply);
    return reply;
  }

  // --- kindness ---

  private kindnessSummary(): KindnessSummary {
    const open = this.newestFirst(this.requests.filter((r) => !r.isOwn));
    const day = Math.floor(Date.now() / DAY);
    return {
      dailyPrompt: DEMO_DAILY_PROMPTS[day % DEMO_DAILY_PROMPTS.length],
      openRequestsCount: open.length,
      queuedMessagesCount: 14 + this.kindness.filter((k) => k.direction === 'sent').length,
      openRequests: open.map((r) => ({
        publicId: r.publicId,
        category: r.category,
        promptNote: r.promptNote,
        createdAt: r.createdAt,
      })),
    };
  }

  private requestKindness(body: Body): RequestKindnessResponse {
    const category = text(body, 'category');
    const index = DEMO_KINDNESS_CATEGORIES.findIndex((c) => c.code === category);
    if (index < 0) throw new DemoFailure(400, 'Pick a kind of kindness first.');
    const now = this.iso(Date.now());
    const request: RequestRecord = {
      publicId: this.id('request'),
      category,
      promptNote: text(body, 'promptNote') || null,
      isOwn: true,
      createdAt: now,
    };
    this.requests.push(request);
    const note: KindnessRecord = {
      publicId: this.id('kindness'),
      category,
      content: DEMO_KINDNESS_NOTES[(index + this.seq) % DEMO_KINDNESS_NOTES.length],
      direction: 'received',
      appreciationType: null,
      appreciatedAt: null,
      createdAt: now,
    };
    this.kindness.push(note);
    return {
      matched: true,
      requestPublicId: request.publicId,
      status: 'MATCHED',
      message: { publicId: note.publicId, category, content: note.content, deliveredAt: now, createdAt: now },
    };
  }

  private giveKindness(body: Body): { publicId: string; deliveredImmediately: boolean; heldForReview: boolean; createdAt: string } {
    const content = needText(body, 'content', LIMITS.kindnessContent.min, 'Your note');
    const requestId = text(body, 'requestPublicId');
    const request = requestId ? this.requests.find((r) => r.publicId === requestId) : undefined;
    if (requestId && !request) throw new DemoFailure(404, 'That request has already been answered.');
    if (request) this.requests = this.requests.filter((r) => r.publicId !== request.publicId);
    const createdAt = this.iso(Date.now());
    const sent: KindnessRecord = {
      publicId: this.id('kindness'),
      category: request?.category ?? (text(body, 'category') || 'GENERAL_ENCOURAGEMENT'),
      content,
      direction: 'sent',
      appreciationType: null,
      appreciatedAt: null,
      createdAt,
    };
    this.kindness.push(sent);
    return { publicId: sent.publicId, deliveredImmediately: !!request, heldForReview: false, createdAt };
  }

  private appreciateKindness(publicId: string, body: Body): { publicId: string; appreciationType: KindnessAppreciationType; appreciatedAt: string | null; alreadyAppreciated: boolean } {
    const note = this.kindness.find((k) => k.publicId === publicId && k.direction === 'received');
    if (!note) throw new DemoFailure(404, 'That note could not be found.');
    if (note.appreciationType) {
      return { publicId, appreciationType: note.appreciationType, appreciatedAt: note.appreciatedAt, alreadyAppreciated: true };
    }
    note.appreciationType = body['appreciationType'] as KindnessAppreciationType;
    note.appreciatedAt = this.iso(Date.now());
    return { publicId, appreciationType: note.appreciationType, appreciatedAt: note.appreciatedAt, alreadyAppreciated: false };
  }

  // --- perspectives ---

  private questionSummary(q: QuestionRecord): PerspectiveQuestionSummary {
    return {
      publicId: q.publicId,
      title: q.title,
      context: q.context,
      category: q.category,
      countryPreference: q.countryPreference,
      originCountry: q.originCountry,
      answerCount: q.answers.length,
      isOwn: q.isOwn,
      savedPublicId: this.savedId('PERSPECTIVE_QUESTION', q.publicId),
      createdAt: q.createdAt,
    };
  }

  private listQuestions(query: URLSearchParams): PerspectiveQuestionSummary[] {
    const category = query.get('category');
    const country = query.get('country');
    const search = query.get('search')?.toLowerCase();
    const found = this.newestFirst(this.questions).filter(
      (q) =>
        (!category || q.category === category) &&
        (!country || q.originCountry === country) &&
        (!search || `${q.title} ${q.context ?? ''}`.toLowerCase().includes(search)),
    );
    return this.paged(found, query).map((q) => this.questionSummary(q));
  }

  private questionCountries(): CountryCount[] {
    const counts = new Map<string, number>();
    for (const q of this.questions) {
      if (q.originCountry) counts.set(q.originCountry, (counts.get(q.originCountry) ?? 0) + 1);
    }
    return [...counts].map(([country, count]) => ({ country, count }));
  }

  private findQuestion(publicId: string): QuestionRecord {
    const question = this.questions.find((q) => q.publicId === publicId);
    if (!question) throw new DemoFailure(404, 'That question could not be found.');
    return question;
  }

  private createQuestion(body: Body): { publicId: string; title: string; category: string; heldForReview: boolean; createdAt: string } {
    const title = needText(body, 'title', LIMITS.questionTitle.min, 'The question');
    const question: QuestionRecord = {
      publicId: this.id('question'),
      title,
      context: text(body, 'context') || null,
      category: text(body, 'category') || 'CULTURE',
      originCountry: text(body, 'originCountry') || null,
      countryPreference: text(body, 'countryPreference') || 'ANY',
      isOwn: true,
      createdAt: this.iso(Date.now()),
      answers: [],
    };
    this.questions.push(question);
    return { publicId: question.publicId, title, category: question.category, heldForReview: false, createdAt: question.createdAt };
  }

  private questionDetail(publicId: string): PerspectiveQuestionDetail {
    const q = this.findQuestion(publicId);
    return {
      publicId: q.publicId,
      title: q.title,
      context: q.context,
      category: q.category,
      countryPreference: q.countryPreference,
      originCountry: q.originCountry,
      isOwnQuestion: q.isOwn,
      savedPublicId: this.savedId('PERSPECTIVE_QUESTION', q.publicId),
      createdAt: q.createdAt,
      answers: [...q.answers],
    };
  }

  private addAnswer(publicId: string, body: Body): PerspectiveAnswerItem {
    const question = this.findQuestion(publicId);
    const answer: PerspectiveAnswerItem = {
      publicId: this.id('answer'),
      content: needText(body, 'content', LIMITS.answer.min, 'Your answer'),
      authorCountry: text(body, 'authorCountry') || null,
      isOwnAnswer: true,
      isAppreciatedByAuthor: false,
      appreciatedAt: null,
      appreciationNote: null,
      createdAt: this.iso(Date.now()),
    };
    question.answers.push(answer);
    return answer;
  }

  private appreciateAnswer(answerId: string, body: Body): { publicId: string; isAppreciatedByAuthor: boolean; appreciatedAt: string | null; appreciationNote: string | null } {
    for (const question of this.questions) {
      const answer = question.answers.find((a) => a.publicId === answerId);
      if (!answer) continue;
      if (!question.isOwn) throw new DemoFailure(403, 'Only the person who asked can say thank you.');
      answer.isAppreciatedByAuthor = true;
      answer.appreciatedAt = this.iso(Date.now());
      answer.appreciationNote = text(body, 'note') || null;
      return {
        publicId: answerId,
        isAppreciatedByAuthor: true,
        appreciatedAt: answer.appreciatedAt,
        appreciationNote: answer.appreciationNote,
      };
    }
    throw new DemoFailure(404, 'That answer could not be found.');
  }

  // --- mailbox, saved, safety ---

  private inbox(): InboxOverview {
    const own = this.newestFirst(this.letters.filter((l) => l.isOwn));
    return {
      unreadCount: this.notifications.filter((n) => !n.isRead).length,
      notifications: this.newestFirst(this.notifications),
      receivedLetters: this.deliveries.flatMap((d) => {
        const letter = this.letters.find((l) => l.publicId === d.letterPublicId);
        return letter
          ? [
              {
                deliveryPublicId: d.deliveryPublicId,
                deliveryStatus: 'DELIVERED',
                deliveredAt: d.deliveredAt,
                openedAt: null,
                letterPublicId: letter.publicId,
                title: letter.title,
                excerpt: excerptOf(letter.content),
                category: letter.category,
                originCountry: letter.originCountry,
                replyCount: letter.replies.length,
                createdAt: letter.createdAt,
              },
            ]
          : [];
      }),
      sentLetters: own.map((l) => ({
        publicId: l.publicId,
        title: l.title,
        category: l.category,
        visibility: l.visibility,
        status: l.visibility === 'PUBLIC' ? 'PUBLISHED' : 'QUEUED',
        countryPreference: l.countryPreference,
        originCountry: l.originCountry,
        replyCount: l.replies.length,
        deliveryCount: 0,
        createdAt: l.createdAt,
      })),
      receivedKindness: this.newestFirst(this.kindness.filter((k) => k.direction === 'received')).map((k) => ({
        publicId: k.publicId,
        category: k.category,
        content: k.content,
        status: 'DELIVERED',
        appreciationType: k.appreciationType,
        appreciatedAt: k.appreciatedAt,
        deliveredAt: k.createdAt,
        createdAt: k.createdAt,
      })),
      sentKindness: this.newestFirst(this.kindness.filter((k) => k.direction === 'sent')).map((k) => ({
        publicId: k.publicId,
        category: k.category,
        excerpt: excerptOf(k.content),
        status: 'DELIVERED',
        appreciationType: null,
        appreciatedAt: null,
        deliveredAt: k.createdAt,
        createdAt: k.createdAt,
      })),
      kindnessRequests: this.newestFirst(this.requests.filter((r) => r.isOwn)).map((r) => ({
        publicId: r.publicId,
        category: r.category,
        promptNote: r.promptNote,
        status: 'MATCHED',
        createdAt: r.createdAt,
      })),
    };
  }

  private markNotifications(publicId?: string): { unreadCount: number } {
    const readAt = this.iso(Date.now());
    for (const n of this.notifications) {
      if (!publicId || n.publicId === publicId) {
        n.isRead = true;
        n.readAt = n.readAt ?? readAt;
      }
    }
    return { unreadCount: this.notifications.filter((n) => !n.isRead).length };
  }

  private saveMoment(body: Body): { savedPublicId: string; saved: boolean } {
    const itemType = body['itemType'];
    const target = text(body, 'targetPublicId');
    if (itemType !== 'LETTER' && itemType !== 'PERSPECTIVE_QUESTION' && itemType !== 'KINDNESS_MESSAGE') {
      throw new DemoFailure(400, 'That cannot be saved.');
    }
    const existing = this.savedId(itemType, target);
    if (existing) return { savedPublicId: existing, saved: true };
    const record: SavedRecord = { savedPublicId: this.id('saved'), itemType, targetPublicId: target, savedAt: this.iso(Date.now()) };
    this.saved.push(record);
    return { savedPublicId: record.savedPublicId, saved: true };
  }

  private removeSaved(savedPublicId: string): { saved: boolean } {
    this.saved = this.saved.filter((s) => s.savedPublicId !== savedPublicId);
    return { saved: false };
  }

  private savedMoments(): SavedMomentsResponse {
    const result: SavedMomentsResponse = { letters: [], questions: [], kindness: [] };
    for (const s of this.newestFirst(this.saved.map((r) => ({ ...r, createdAt: r.savedAt })))) {
      if (s.itemType === 'LETTER') {
        const l = this.letters.find((x) => x.publicId === s.targetPublicId);
        if (l) {
          result.letters.push({
            savedPublicId: s.savedPublicId,
            savedAt: s.savedAt,
            publicId: l.publicId,
            title: l.title,
            excerpt: excerptOf(l.content),
            category: l.category,
            originCountry: l.originCountry,
            visibility: l.visibility,
            createdAt: l.createdAt,
          });
        }
      } else if (s.itemType === 'PERSPECTIVE_QUESTION') {
        const q = this.questions.find((x) => x.publicId === s.targetPublicId);
        if (q) {
          result.questions.push({
            savedPublicId: s.savedPublicId,
            savedAt: s.savedAt,
            publicId: q.publicId,
            title: q.title,
            context: q.context,
            category: q.category,
            originCountry: q.originCountry,
            answerCount: q.answers.length,
            createdAt: q.createdAt,
          });
        }
      } else {
        const k = this.kindness.find((x) => x.publicId === s.targetPublicId);
        if (k) {
          result.kindness.push({
            savedPublicId: s.savedPublicId,
            savedAt: s.savedAt,
            publicId: k.publicId,
            category: k.category,
            content: k.content,
            appreciationType: k.appreciationType,
            createdAt: k.createdAt,
          });
        }
      }
    }
    return result;
  }

  private block(body: Body): BlockEntry {
    const entry: BlockEntry = {
      blockPublicId: this.id('block'),
      reason: text(body, 'reason') || null,
      createdAt: this.iso(Date.now()),
    };
    this.blocks.push(entry);
    return entry;
  }

  private unblock(blockPublicId: string): { unblocked: boolean } {
    this.blocks = this.blocks.filter((b) => b.blockPublicId !== blockPublicId);
    return { unblocked: true };
  }
}

/** The letter fields a received letter carries (what /api/letters/receive returns). */
interface LetterRecordView {
  publicId: string;
  title: string;
  content: string;
  category: string;
  originCountry: string | null;
  createdAt: string;
}
