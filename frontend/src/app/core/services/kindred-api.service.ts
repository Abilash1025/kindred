import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  PollResult,
  BlockEntry,
  ConversationDetail,
  ConversationMessageItem,
  ConversationSummary,
  InboxOverview,
  KindnessAppreciationType,
  KindnessSummary,
  LetterDetail,
  LetterReplyItem,
  PerspectiveAnswerItem,
  PerspectiveQuestionDetail,
  PerspectiveQuestionSummary,
  PublicLetterSummary,
  ReceiveLetterResult,
  ReportReason,
  ReportTargetType,
  RequestKindnessResponse,
  SavedMomentsResponse,
} from '../models/kindred.models';
import type { CountryCount } from '../kindred/world';

/** Filters plus keyset paging: pass the last item's publicId as `cursor` for the next page. */
export interface ListFilters {
  category?: string;
  country?: string;
  search?: string;
  cursor?: string;
  limit?: number;
}

function listParams(filters?: ListFilters): HttpParams {
  let params = new HttpParams();
  if (filters?.category) params = params.set('category', filters.category);
  if (filters?.country && filters.country !== 'ANY') params = params.set('country', filters.country);
  if (filters?.search?.trim()) params = params.set('search', filters.search.trim());
  if (filters?.cursor) params = params.set('cursor', filters.cursor);
  if (filters?.limit) params = params.set('limit', String(filters.limit));
  return params;
}

@Injectable({ providedIn: 'root' })
export class KindredApiService {
  private readonly http = inject(HttpClient);

  // --- Letters ---
  listPublicLetters(filters?: ListFilters) {
    const params = listParams(filters);
    return firstValueFrom(
      this.http.get<PublicLetterSummary[]>('/api/letters', { params }),
    );
  }

  getLetterQueueStats() {
    return firstValueFrom(
      this.http.get<{ pendingStrangerLetters: number }>('/api/letters/queue-stats'),
    );
  }

  createLetter(payload: {
    title: string;
    content: string;
    category: string;
    visibility: 'PRIVATE' | 'PUBLIC';
    countryPreference?: string;
    originCountry?: string;
    allowReplies?: boolean;
  }) {
    return firstValueFrom(
      this.http.post<{
        publicId: string;
        status: string;
        deliveredImmediately: boolean;
        heldForReview: boolean;
        createdAt: string;
      }>('/api/letters', payload),
    );
  }

  receiveLetter(payload: {
    category?: string;
    countryPreference?: string;
    waitIfEmpty?: boolean;
  }) {
    return firstValueFrom(
      this.http.post<ReceiveLetterResult>('/api/letters/receive', payload),
    );
  }

  getLetterDetail(publicId: string) {
    return firstValueFrom(this.http.get<LetterDetail>(`/api/letters/${publicId}`));
  }

  replyToLetter(publicId: string, payload: { content: string; parentReplyPublicId?: string }) {
    return firstValueFrom(
      this.http.post<LetterReplyItem>(`/api/letters/${publicId}/replies`, payload),
    );
  }

  // --- Kindness ---
  /** Letters, kindness notes, and questions already on the site. */
  getGiven() {
    return firstValueFrom(
      this.http.get<{ letters: number; kindness: number; questions: number }>('/api/given'),
    );
  }

  getKindnessSummary() {
    return firstValueFrom(this.http.get<KindnessSummary>('/api/kindness/summary'));
  }

  requestKindness(payload: { category: string; promptNote?: string }) {
    return firstValueFrom(
      this.http.post<RequestKindnessResponse>('/api/kindness/requests', payload),
    );
  }

  giveKindness(payload: { category: string; content: string; requestPublicId?: string }) {
    return firstValueFrom(
      this.http.post<{
        publicId: string;
        deliveredImmediately: boolean;
        heldForReview: boolean;
        createdAt: string;
      }>('/api/kindness/messages', payload),
    );
  }

  appreciateKindness(publicId: string, appreciationType: KindnessAppreciationType) {
    return firstValueFrom(
      this.http.post<{
        publicId: string;
        appreciationType: KindnessAppreciationType;
        appreciatedAt: string | null;
        alreadyAppreciated: boolean;
      }>(`/api/kindness/messages/${publicId}/appreciate`, { appreciationType }),
    );
  }

  // --- Perspectives ---
  listQuestions(filters?: ListFilters) {
    const params = listParams(filters);
    return firstValueFrom(
      this.http.get<PerspectiveQuestionSummary[]>('/api/perspectives/questions', { params }),
    );
  }

  /** How many questions were asked from each country; powers the globe. */
  countQuestionCountries() {
    return firstValueFrom(this.http.get<CountryCount[]>('/api/perspectives/countries'));
  }

  vote(publicId: string, choices: number[]) {
    return firstValueFrom(this.http.post<PollResult>('/api/wall/vote/' + publicId, {choices}));
  }

  react(kind:string, target:string, emotion:string) {
    return firstValueFrom(this.http.post<{emotion:string|null}>('/api/wall/reaction', {kind,target,emotion}));
  }

  createQuestion(payload: {
    options?: string[];
    multiple?: boolean;
    title: string;
    context?: string;
    category: string;
    countryPreference?: string;
    originCountry?: string;
  }) {
    return firstValueFrom(
      this.http.post<{
        publicId: string;
        title: string;
        category: string;
        heldForReview: boolean;
        poll?: PollResult | null;
        createdAt: string;
      }>('/api/perspectives/questions', payload),
    );
  }

  getQuestionDetail(publicId: string) {
    return firstValueFrom(
      this.http.get<PerspectiveQuestionDetail>(`/api/perspectives/questions/${publicId}`),
    );
  }

  addAnswer(questionPublicId: string, payload: { content: string; authorCountry?: string }) {
    return firstValueFrom(
      this.http.post<PerspectiveAnswerItem>(
        `/api/perspectives/questions/${questionPublicId}/answers`,
        payload,
      ),
    );
  }

  appreciateAnswer(answerPublicId: string, note?: string) {
    return firstValueFrom(
      this.http.post<{
        publicId: string;
        isAppreciatedByAuthor: boolean;
        appreciatedAt: string | null;
        appreciationNote: string | null;
      }>(`/api/perspectives/answers/${answerPublicId}/appreciate`, { note }),
    );
  }

  // --- Inbox & Saved ---
  getInbox() {
    return firstValueFrom(this.http.get<InboxOverview>('/api/inbox'));
  }

  markNotificationRead(publicId: string) {
    return firstValueFrom(
      this.http.patch<{ unreadCount: number }>(`/api/inbox/notifications/${publicId}/read`, {}),
    );
  }

  markAllNotificationsRead() {
    return firstValueFrom(
      this.http.patch<{ unreadCount: number }>('/api/inbox/notifications/read-all', {}),
    );
  }

  getSavedMoments() {
    return firstValueFrom(this.http.get<SavedMomentsResponse>('/api/saved'));
  }

  saveMoment(
    itemType: 'LETTER' | 'PERSPECTIVE_QUESTION' | 'KINDNESS_MESSAGE',
    targetPublicId: string,
  ) {
    return firstValueFrom(
      this.http.post<{ savedPublicId: string; saved: boolean }>('/api/saved', {
        itemType,
        targetPublicId,
      }),
    );
  }

  removeSavedMoment(savedPublicId: string) {
    return firstValueFrom(
      this.http.delete<{ saved: boolean }>(`/api/saved/${savedPublicId}`),
    );
  }

  // --- Conversations ---
  listConversations() {
    return firstValueFrom(this.http.get<ConversationSummary[]>('/api/conversations'));
  }

  requestConversation(payload: {
    sourceType: 'LETTER' | 'PERSPECTIVE';
    sourcePublicId: string;
    targetItemPublicId?: string;
  }) {
    return firstValueFrom(
      this.http.post<{
        publicId: string;
        status: string;
        alreadyExists: boolean;
      }>('/api/conversations/request', payload),
    );
  }

  respondConversation(publicId: string, accept: boolean) {
    return firstValueFrom(
      this.http.post<{ publicId: string; status: string }>(
        `/api/conversations/${publicId}/respond`,
        { accept },
      ),
    );
  }

  getConversationDetail(publicId: string) {
    return firstValueFrom(
      this.http.get<ConversationDetail>(`/api/conversations/${publicId}`),
    );
  }

  sendConversationMessage(publicId: string, content: string) {
    return firstValueFrom(
      this.http.post<ConversationMessageItem>(`/api/conversations/${publicId}/messages`, {
        content,
      }),
    );
  }

  closeConversation(publicId: string) {
    return firstValueFrom(
      this.http.post<{ publicId: string; status: string }>(
        `/api/conversations/${publicId}/close`,
        {},
      ),
    );
  }

  // --- Reports & Blocks ---
  submitReport(payload: {
    targetType: ReportTargetType;
    targetPublicId: string;
    reason: ReportReason;
    details?: string;
  }) {
    return firstValueFrom(
      this.http.post<{ reportPublicId: string; escalated: boolean }>('/api/reports', payload),
    );
  }

  listBlocks() {
    return firstValueFrom(this.http.get<BlockEntry[]>('/api/blocks'));
  }

  blockByContent(payload: {
    targetType: ReportTargetType;
    targetPublicId: string;
    reason?: string;
  }) {
    return firstValueFrom(this.http.post<BlockEntry>('/api/blocks/by-content', payload));
  }

  unblock(blockPublicId: string) {
    return firstValueFrom(this.http.delete<{ unblocked: boolean }>(`/api/blocks/${blockPublicId}`));
  }
}
