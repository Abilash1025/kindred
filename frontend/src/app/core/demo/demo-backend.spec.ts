import type {
  KindnessSummary,
  LetterDetail,
  PerspectiveQuestionDetail,
  PerspectiveQuestionSummary,
  PlatformMetadata,
  PublicLetterSummary,
  RequestKindnessResponse,
} from '../models/kindred.models';
import { DemoBackend } from './demo-backend';

describe('DemoBackend', () => {
  let backend: DemoBackend;

  const get = <T>(url: string): T => {
    const res = backend.handle('GET', url, undefined);
    expect(res.status).withContext(url).toBe(200);
    return res.body as T;
  };

  beforeEach(() => {
    backend = new DemoBackend();
  });

  it('serves the categories and countries the app needs', () => {
    const meta = get<PlatformMetadata>('/api/meta');
    expect(meta.countries.length).toBeGreaterThan(30);
    expect(meta.letterCategories.map((c) => c.code)).toContain('HOPE');
    expect(meta.kindnessCategories.length).toBe(6);
    expect(meta.perspectiveCategories.length).toBe(7);
  });

  it('lists open letters newest first and pages with a cursor', () => {
    const first = get<PublicLetterSummary[]>('/api/letters?limit=10');
    expect(first.length).toBe(10);
    const dates = first.map((l) => l.createdAt);
    expect([...dates].sort().reverse()).toEqual(dates);

    const next = get<PublicLetterSummary[]>(`/api/letters?limit=10&cursor=${first[9].publicId}`);
    expect(next.length).toBe(10);
    expect(next.some((l) => first.some((f) => f.publicId === l.publicId))).toBeFalse();
  });

  it('filters letters by category, country and a word they say', () => {
    const hope = get<PublicLetterSummary[]>('/api/letters?category=HOPE&limit=50');
    expect(hope.length).toBeGreaterThan(0);
    expect(hope.every((l) => l.category === 'HOPE')).toBeTrue();

    const found = get<PublicLetterSummary[]>('/api/letters?search=umbrella&limit=50');
    expect(found.length).toBeGreaterThan(0);
    expect(get<PublicLetterSummary[]>('/api/letters?search=zzzznotaword').length).toBe(0);
  });

  it('puts a new open letter on the wall and opens it', () => {
    const created = backend.handle('POST', '/api/letters', {
      title: 'Hello from the demo',
      content: 'A short note written while trying out the Kindred demo.',
      category: 'HOPE',
      visibility: 'PUBLIC',
    });
    expect(created.status).toBe(201);
    const { publicId } = created.body as { publicId: string };

    const wall = get<PublicLetterSummary[]>('/api/letters?limit=5');
    expect(wall[0].publicId).toBe(publicId);
    expect(wall[0].isOwn).toBeTrue();

    const detail = get<LetterDetail>(`/api/letters/${publicId}`);
    expect(detail.title).toBe('Hello from the demo');
  });

  it('refuses a letter that is too short, with a message the app can show', () => {
    const res = backend.handle('POST', '/api/letters', { title: 'Hi', content: 'short', visibility: 'PUBLIC' });
    expect(res.status).toBe(400);
    expect((res.body as { message: string }).message).toContain('at least');
  });

  it('delivers a stranger’s letter once and never the same one twice', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const res = backend.handle('POST', '/api/letters/receive', {});
      const letter = (res.body as { matched: boolean; letter: { publicId: string } | null }).letter;
      expect(letter).not.toBeNull();
      expect(seen.has(letter!.publicId)).toBeFalse();
      seen.add(letter!.publicId);
    }
  });

  it('answers a kindness request with a note, and removes a request once someone answers it', () => {
    const asked = backend.handle('POST', '/api/kindness/requests', { category: 'DIFFICULT_DAY' });
    const reply = asked.body as RequestKindnessResponse;
    expect(reply.matched).toBeTrue();
    expect(reply.message?.content.length).toBeGreaterThan(10);

    const before = get<KindnessSummary>('/api/kindness/summary');
    expect(before.openRequests.length).toBeGreaterThan(0);
    const target = before.openRequests[0];
    const given = backend.handle('POST', '/api/kindness/messages', {
      category: target.category,
      content: 'You are doing better than you think.',
      requestPublicId: target.publicId,
    });
    expect(given.status).toBe(201);

    const after = get<KindnessSummary>('/api/kindness/summary');
    expect(after.openRequests.some((r) => r.publicId === target.publicId)).toBeFalse();
  });

  it('keeps asked questions, answers them and counts them per country for the globe', () => {
    const created = backend.handle('POST', '/api/perspectives/questions', {
      title: 'What does a quiet evening look like for you?',
      category: 'LIFESTYLE',
      originCountry: 'IN',
    });
    const { publicId } = created.body as { publicId: string };
    const answered = backend.handle('POST', `/api/perspectives/questions/${publicId}/answers`, {
      content: 'Tea on the balcony and no screens at all.',
    });
    expect(answered.status).toBe(201);

    const detail = get<PerspectiveQuestionDetail>(`/api/perspectives/questions/${publicId}`);
    expect(detail.isOwnQuestion).toBeTrue();
    expect(detail.answers.length).toBe(1);

    const list = get<PerspectiveQuestionSummary[]>('/api/perspectives/questions?limit=50');
    expect(list.find((q) => q.publicId === publicId)?.answerCount).toBe(1);

    const countries = get<Array<{ country: string; count: number }>>('/api/perspectives/countries');
    expect(countries.some((c) => c.country === 'IN')).toBeTrue();
  });

  it('saves and un-saves a moment', () => {
    const [letter] = get<PublicLetterSummary[]>('/api/letters?limit=1');
    const saved = backend.handle('POST', '/api/saved', { itemType: 'LETTER', targetPublicId: letter.publicId });
    const { savedPublicId } = saved.body as { savedPublicId: string };
    expect(get<{ letters: unknown[] }>('/api/saved').letters.length).toBe(1);

    backend.handle('DELETE', `/api/saved/${savedPublicId}`, undefined);
    expect(get<{ letters: unknown[] }>('/api/saved').letters.length).toBe(0);
  });

  it('makes a recovery key that works only in this visit', () => {
    const made = backend.handle('POST', '/api/session/recovery-code', {}).body as { recoveryCode: string };
    expect(made.recoveryCode).toMatch(/^KND(-[A-Z0-9]{4}){4}$/);
    expect(backend.handle('POST', '/api/session/recover', { recoveryCode: made.recoveryCode }).status).toBe(200);
    expect(backend.handle('POST', '/api/session/recover', { recoveryCode: 'KND-AAAA-AAAA-AAAA-AAAA' }).status).toBe(400);
  });

  it('says plainly when something is not part of the demo', () => {
    const res = backend.handle('POST', '/api/conversations/request', {});
    expect(res.status).toBe(404);
    expect((res.body as { message: string }).message).toContain('demo');
  });
});
