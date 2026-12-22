export interface CountryOption {
  code: string;
  name: string;
}

export interface CategoryOption {
  code: string;
  label: string;
}

export interface PlatformMetadata {
  countries: CountryOption[];
  letterCategories: CategoryOption[];
  kindnessCategories: CategoryOption[];
  perspectiveCategories: CategoryOption[];
}

export interface SessionSummary {
  sessionPublicId: string;
  preferredRegion: string | null;
  waitingForLetter: boolean;
  hasRecoveryCode: boolean;
  recoveryHint: string | null;
  unreadNotifications: number;
  csrfToken: string;
  createdAt: string;
}

export interface GeneratedRecoveryCode {
  recoveryCode: string;
  hintLastFour: string;
  warning: string;
}

export interface RecoverSessionResponse {
  session: SessionSummary;
  notice: string;
}

export interface ReactionSummary {
  mine: string | null;
  emotions: string[];
}

export interface PollResult {
  options: string[];
  multiple: boolean;
  voters: number;
  selected: number[];
  counts: number[];
}

export interface PublicLetterSummary {
  reaction?: ReactionSummary;
  publicId: string;
  title: string;
  excerpt: string;
  contentLength: number;
  category: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  originCountry: string | null;
  countryPreference: string | null;
  allowReplies: boolean;
  replyCount: number;
  isOwn: boolean;
  savedPublicId: string | null;
  createdAt: string;
}

export interface LetterReplyItem {
  publicId: string;
  content: string;
  isOwn: boolean;
  isFromLetterAuthor: boolean;
  heldForReview?: boolean;
  createdAt: string;
}

export interface LetterDetail {
  publicId: string;
  title: string;
  content: string;
  category: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  status: string;
  moderationStatus: string;
  originCountry: string | null;
  countryPreference: string | null;
  allowReplies: boolean;
  isOwn: boolean;
  isDeliveredToMe: boolean;
  savedPublicId: string | null;
  createdAt: string;
  replies: LetterReplyItem[];
}

export interface ReceiveLetterResult {
  matched: boolean;
  queuedWaiting: boolean;
  letter: {
    publicId: string;
    title: string;
    content: string;
    category: string;
    originCountry: string | null;
    createdAt: string;
  } | null;
}

export interface OpenKindnessRequestItem {
  reaction?: ReactionSummary;
  publicId: string;
  category: string;
  promptNote: string | null;
  createdAt: string;
}

export interface KindnessSummary {
  dailyPrompt: string;
  openRequestsCount: number;
  queuedMessagesCount: number;
  openRequests: OpenKindnessRequestItem[];
}

export type KindnessAppreciationType =
  | 'MADE_ME_SMILE'
  | 'NEEDED_THIS_TODAY'
  | 'THANK_YOU_STRANGER'
  | 'APPRECIATE_YOUR_WORDS';

export interface RequestKindnessResponse {
  matched: boolean;
  requestPublicId: string;
  status?: string;
  message: {
    publicId: string;
    category: string;
    content: string;
    deliveredAt: string | null;
    createdAt: string;
  } | null;
}

export interface PerspectiveQuestionSummary {
  reaction?: ReactionSummary;
  poll?: PollResult | null;
  publicId: string;
  title: string;
  context: string | null;
  category: string;
  countryPreference: string | null;
  originCountry: string | null;
  answerCount: number;
  isOwn: boolean;
  savedPublicId: string | null;
  createdAt: string;
}

export interface PerspectiveAnswerItem {
  publicId: string;
  content: string;
  authorCountry: string | null;
  isOwnAnswer: boolean;
  isAppreciatedByAuthor: boolean;
  appreciatedAt: string | null;
  appreciationNote: string | null;
  heldForReview?: boolean;
  createdAt: string;
}

export interface PerspectiveQuestionDetail {
  poll?: PollResult | null;
  publicId: string;
  title: string;
  context: string | null;
  category: string;
  countryPreference: string | null;
  originCountry: string | null;
  isOwnQuestion: boolean;
  savedPublicId: string | null;
  createdAt: string;
  answers: PerspectiveAnswerItem[];
}

export interface InboxNotificationItem {
  publicId: string;
  type: string;
  title: string;
  body: string;
  actionPath: string;
  referencePublicId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface InboxReceivedLetter {
  deliveryPublicId: string;
  deliveryStatus: string;
  deliveredAt: string;
  openedAt: string | null;
  letterPublicId: string;
  title: string;
  excerpt: string;
  category: string;
  originCountry: string | null;
  replyCount: number;
  createdAt: string;
}

export interface InboxSentLetter {
  publicId: string;
  title: string;
  category: string;
  visibility: 'PRIVATE' | 'PUBLIC';
  status: string;
  countryPreference: string | null;
  originCountry: string | null;
  replyCount: number;
  deliveryCount: number;
  createdAt: string;
}

export interface InboxReceivedKindness {
  publicId: string;
  category: string;
  content: string;
  status: string;
  appreciationType: KindnessAppreciationType | null;
  appreciatedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface InboxSentKindness {
  publicId: string;
  category: string;
  excerpt: string;
  status: string;
  appreciationType: KindnessAppreciationType | null;
  appreciatedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface InboxKindnessRequest {
  publicId: string;
  category: string;
  promptNote: string | null;
  status: string;
  createdAt: string;
}

export interface InboxOverview {
  unreadCount: number;
  notifications: InboxNotificationItem[];
  receivedLetters: InboxReceivedLetter[];
  sentLetters: InboxSentLetter[];
  receivedKindness: InboxReceivedKindness[];
  sentKindness: InboxSentKindness[];
  kindnessRequests: InboxKindnessRequest[];
}

export interface SavedMomentsResponse {
  letters: Array<{
    savedPublicId: string;
    savedAt: string;
    publicId: string;
    title: string;
    excerpt: string;
    category: string;
    originCountry: string | null;
    visibility: string;
    createdAt: string;
  }>;
  questions: Array<{
    savedPublicId: string;
    savedAt: string;
    publicId: string;
    title: string;
    context: string | null;
    category: string;
    originCountry: string | null;
    answerCount: number;
    createdAt: string;
  }>;
  kindness: Array<{
    savedPublicId: string;
    savedAt: string;
    publicId: string;
    category: string;
    content: string;
    appreciationType: string | null;
    createdAt: string;
  }>;
}

export interface ConversationSummary {
  publicId: string;
  sourceType: 'LETTER' | 'PERSPECTIVE';
  sourcePublicId: string | null;
  sourceTitle: string;
  status: 'PENDING_CONSENT' | 'ACTIVE' | 'DECLINED' | 'CLOSED';
  myAlias: string;
  otherAlias: string;
  myConsentStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  otherConsentStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  initiatedByMe: boolean;
  latestMessage: {
    excerpt: string;
    isOwn: boolean;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessageItem {
  publicId: string;
  content: string;
  isOwn: boolean;
  senderAlias: string;
  heldForReview?: boolean;
  createdAt: string;
}

export interface ConversationDetail {
  publicId: string;
  sourceType: 'LETTER' | 'PERSPECTIVE';
  sourcePublicId: string | null;
  sourceTitle: string;
  status: 'PENDING_CONSENT' | 'ACTIVE' | 'DECLINED' | 'CLOSED';
  myAlias: string;
  otherAlias: string;
  myConsentStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  otherConsentStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  initiatedByMe: boolean;
  createdAt: string;
  closedAt: string | null;
  messages: ConversationMessageItem[];
}

export type ReportTargetType =
  | 'LETTER'
  | 'LETTER_REPLY'
  | 'KINDNESS_MESSAGE'
  | 'PERSPECTIVE_QUESTION'
  | 'PERSPECTIVE_ANSWER'
  | 'CONVERSATION_MESSAGE';

export type ReportReason =
  | 'HARASSMENT'
  | 'SPAM'
  | 'SELF_HARM'
  | 'HATE_SPEECH'
  | 'PERSONAL_INFO'
  | 'INAPPROPRIATE'
  | 'OTHER';

export interface BlockEntry {
  blockPublicId: string;
  reason: string | null;
  createdAt: string;
}
