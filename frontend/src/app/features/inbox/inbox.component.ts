import { Component, OnDestroy, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LucideBell,
  LucideBookmark,
  LucideCheck,
  LucideFlag,
  LucideInbox,
  LucideLock,
  LucideRefreshCw,
  LucideSend,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type {
  ConversationDetail,
  ConversationSummary,
  InboxOverview,
  KindnessAppreciationType,
  ReportTargetType,
} from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { ReportBlockModalComponent } from '../../shared/components/report-block-modal.component';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

type InboxTab = 'ALERTS' | 'LETTERS' | 'KINDNESS' | 'CONVERSATIONS';

interface TabInfo {
  id: InboxTab;
  label: string;
  count: number;
  hot: boolean;
}

const APPRECIATION_LABELS: Array<{ type: KindnessAppreciationType; label: string }> = [
  { type: 'MADE_ME_SMILE', label: 'This made me smile.' },
  { type: 'NEEDED_THIS_TODAY', label: 'I needed this today.' },
  { type: 'THANK_YOU_STRANGER', label: 'Thank you, stranger.' },
  { type: 'APPRECIATE_YOUR_WORDS', label: 'I appreciate your words.' },
];

@Component({
  selector: 'app-inbox',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    RelativeTimePipe,
    ReportBlockModalComponent,
    LucideInbox,
    LucideBell,
    LucideCheck,
    LucideSend,
    LucideFlag,
    LucideBookmark,
    LucideRefreshCw,
    LucideLock,
  ],
  template: `
    <div [class]="embedded() ? 'knd-inbox--embedded' : 'container py-5'">
      <div class="mbx-head">
        @if (embedded()) {
          <div class="mbx-hello">
            <h3 class="room-h3">What <em>came back</em> to you.</h3>
            <p class="mbx-hello__line" [class.is-hot]="(overview()?.unreadCount ?? 0) > 0">
              <i aria-hidden="true"></i>{{ statusLine() }}
            </p>
          </div>
        } @else {
          <div>
            <div class="knd-eyebrow mb-1">My Inbox</div>
            <h1 class="display-6 fw-bold mb-1">Your anonymous mailbox &amp; conversations</h1>
            <p class="knd-muted mb-0">
              Persistent across refreshes via your server-managed anonymous session.
              <a routerLink="/session-recovery" style="color: var(--knd-plum);">Back up with a recovery code →</a>
            </p>
          </div>
        }

        <div class="mbx-head__acts">
          @if (push.supported() && !push.subscribed()) {
            <button
              type="button"
              class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
              [disabled]="push.busy()"
              (click)="enablePush()"
            >
              <svg lucideBell [size]="14"></svg>
              <span>{{ push.busy() ? 'Enabling…' : 'Enable browser alerts' }}</span>
            </button>
          }
          <button
            type="button"
            class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
            (click)="loadAll()"
          >
            <svg lucideRefreshCw [size]="14"></svg>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <input type="search" class="room-search" aria-label="Search mailbox" placeholder="Search this section" [value]="search()" (input)="search.set($any($event.target).value)"/>
      <div class="mbx-tabs" role="tablist" aria-label="Mailbox sections">
        @for (tab of tabs(); track tab.id) {
          <button
            type="button"
            role="tab"
            class="mbx-tab"
            [class.is-on]="activeTab() === tab.id"
            [attr.aria-selected]="activeTab() === tab.id"
            (click)="activeTab.set(tab.id)"
          >
            {{ tab.label }}
            @if (tab.count > 0) {
              <b class="mbx-tab__n" [class.is-hot]="tab.hot">{{ tab.count }}</b>
            }
          </button>
        }
      </div>

      @if (loading()) {
        <div class="knd-card p-5 placeholder-glow">
          <span class="placeholder col-4 mb-3"></span>
          <span class="placeholder col-9 mb-2"></span>
          <span class="placeholder col-7"></span>
        </div>
      } @else {
        <!-- TAB 1: ALERTS -->
        @if (activeTab() === 'ALERTS') {
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h5 fw-bold mb-0">Inbox notifications</h2>
            @if ((overview()?.unreadCount ?? 0) > 0) {
              <button
                type="button"
                class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                (click)="markAllRead()"
              >
                <svg lucideCheck [size]="14"></svg>
                <span>Mark all read</span>
              </button>
            }
          </div>

          @if ((results()?.notifications?.length ?? 0) === 0) {
            <div class="knd-card knd-bg-warm p-5 text-center border-0">
              <svg lucideInbox [size]="28" class="mb-2" style="color: var(--knd-plum);"></svg>
              <h3 class="h5 fw-bold mb-2">{{ search().trim() ? 'No matching alerts' : 'Your inbox is quiet' }}</h3>
              <p class="small knd-muted mb-3">
                Write a letter, ask a question, or ask for kindness—replies and matches arrive here.
              </p>
              <a routerLink="/letters/write" class="btn btn-sm knd-btn-cta">Write a letter</a>
            </div>
          } @else {
            <div class="d-flex flex-column gap-2">
              @for (n of results()!.notifications; track n.publicId) {
                <div
                  class="knd-card p-3 p-md-4 d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3"
                  [class.knd-bg-warm]="!n.isRead"
                >
                  <div>
                    <div class="d-flex align-items-center gap-2 mb-1">
                      @if (!n.isRead) {
                        <span class="knd-badge-orange">New</span>
                      }
                      <strong style="color: var(--knd-plum);">{{ n.title }}</strong>
                      <span class="small knd-muted">· {{ n.createdAt | relativeTime }}</span>
                    </div>
                    <p class="small knd-muted mb-0">{{ n.body }}</p>
                  </div>
                  <div class="d-flex align-items-center gap-2 flex-shrink-0">
                    <a
                      [routerLink]="n.actionPath.split('?')[0]"
                      class="btn btn-sm knd-btn-plum"
                      (click)="onOpenNotification(n.publicId, n.actionPath)"
                    >
                      Open
                    </a>
                    @if (!n.isRead) {
                      <button
                        type="button"
                        class="btn btn-sm knd-btn-outline-plum"
                        (click)="markRead(n.publicId)"
                      >
                        Mark read
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }
        }

        <!-- TAB 2: LETTERS -->
        @if (activeTab() === 'LETTERS') {
          <div class="row g-4">
            <div class="col-lg-6">
              <h2 class="h5 fw-bold mb-3">Received letters</h2>
              @if ((results()?.receivedLetters?.length ?? 0) === 0) {
                <div class="knd-card knd-bg-warm p-4 text-center border-0">
                  <p class="small knd-muted mb-2">{{ search().trim() ? 'No matching received letters.' : 'No delivered stranger letters yet.' }}</p>
                  <a routerLink="/letters" class="btn btn-sm knd-btn-plum">Open a waiting letter</a>
                </div>
              } @else {
                <div class="d-flex flex-column gap-3">
                  @for (rl of results()!.receivedLetters; track rl.deliveryPublicId) {
                    <div class="knd-letter-sheet p-4">
                      <div class="d-flex justify-content-between align-items-center mb-2">
                        <span class="knd-badge-plum">{{ meta.letterCategoryLabel(rl.category) }}</span>
                        <span class="small knd-muted">{{ rl.deliveredAt | relativeTime }}</span>
                      </div>
                      <h3 class="h6 fw-bold mb-1">{{ rl.title }}</h3>
                      <p class="small knd-muted mb-2">{{ rl.excerpt }}…</p>
                      <div class="d-flex justify-content-between align-items-center small">
                        <span class="knd-muted">{{ meta.countryName(rl.originCountry) }}</span>
                        <a [routerLink]="['/letters', rl.letterPublicId]" class="fw-semibold" style="color: var(--knd-teal);">
                          Read &amp; reply →
                        </a>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>

            <div class="col-lg-6">
              <h2 class="h5 fw-bold mb-3">Letters you wrote</h2>
              @if ((results()?.sentLetters?.length ?? 0) === 0) {
                <div class="knd-card knd-bg-warm p-4 text-center border-0">
                  <p class="small knd-muted mb-2">You haven’t written a letter from this session yet.</p>
                  <a routerLink="/letters/write" class="btn btn-sm knd-btn-cta">Write a letter</a>
                </div>
              } @else {
                <div class="d-flex flex-column gap-3">
                  @for (sl of results()!.sentLetters; track sl.publicId) {
                    <div class="knd-card p-4">
                      <div class="d-flex justify-content-between align-items-center mb-2">
                        <span class="knd-badge-teal">{{ sl.status.replaceAll('_', ' ') }}</span>
                        <span class="small knd-muted">{{ sl.createdAt | relativeTime }}</span>
                      </div>
                      <h3 class="h6 fw-bold mb-1">{{ sl.title }}</h3>
                      <div class="d-flex justify-content-between align-items-center small mt-2">
                        <span class="knd-muted">
                          {{ sl.visibility }} · {{ sl.replyCount }} replies
                        </span>
                        <a [routerLink]="['/letters', sl.publicId]" class="fw-semibold" style="color: var(--knd-plum);">
                          View →
                        </a>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        }

        <!-- TAB 3: KINDNESS -->
        @if (activeTab() === 'KINDNESS') {
          <div class="row g-4">
            <div class="col-lg-7">
              <h2 class="h5 fw-bold mb-3">Kindness received</h2>
              @if ((results()?.receivedKindness?.length ?? 0) === 0) {
                <div class="knd-card knd-bg-warm p-4 text-center border-0">
                  <p class="small knd-muted mb-2">No kindness notes received yet.</p>
                  <a routerLink="/kindness/request" class="btn btn-sm knd-btn-plum">Request a little kindness</a>
                </div>
              } @else {
                <div class="d-flex flex-column gap-3">
                  @for (rk of results()!.receivedKindness; track rk.publicId) {
                    <div class="knd-letter-sheet p-4">
                      <div class="d-flex justify-content-between align-items-center mb-2">
                        <span class="knd-badge-orange">{{ meta.kindnessCategoryLabel(rk.category) }}</span>
                        <div class="d-flex gap-2">
                          <button
                            type="button"
                            class="btn btn-sm btn-link p-1 text-muted"
                            aria-label="Save kindness note"
                            (click)="saveKindness(rk.publicId)"
                          >
                            <svg lucideBookmark [size]="15"></svg>
                          </button>
                          <button
                            type="button"
                            class="btn btn-sm btn-link p-1 text-muted"
                            aria-label="Report or block sender"
                            (click)="openSafety('KINDNESS_MESSAGE', rk.publicId)"
                          >
                            <svg lucideFlag [size]="15"></svg>
                          </button>
                        </div>
                      </div>
                      <p class="mb-3" style="white-space: pre-line;">{{ rk.content }}</p>

                      @if (rk.appreciationType) {
                        <span class="knd-badge-teal">
                          <svg lucideCheck [size]="13"></svg>
                          <span>Appreciated: {{ appreciationText(rk.appreciationType) }}</span>
                        </span>
                      } @else {
                        <div class="d-flex flex-wrap gap-2">
                          @for (ap of appreciationLabels; track ap.type) {
                            <button
                              type="button"
                              class="btn btn-sm knd-btn-outline-plum py-1 px-2"
                              (click)="sendKindnessAppreciation(rk.publicId, ap.type)"
                            >
                              {{ ap.label }}
                            </button>
                          }
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>

            <div class="col-lg-5">
              <h2 class="h5 fw-bold mb-3">Kindness you sent &amp; open requests</h2>
              <div class="d-flex flex-column gap-3">
                @for (sk of results()?.sentKindness ?? []; track sk.publicId) {
                  <div class="knd-card p-3">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <span class="knd-badge-plum">{{ sk.status }}</span>
                      <span class="small knd-muted">{{ sk.createdAt | relativeTime }}</span>
                    </div>
                    <p class="small mb-1">{{ sk.excerpt }}</p>
                    @if (sk.appreciationType) {
                      <div class="small fw-semibold" style="color: var(--knd-teal);">
                        Recipient responded: “{{ appreciationText(sk.appreciationType) }}”
                      </div>
                    }
                  </div>
                }

                @for (req of results()?.kindnessRequests ?? []; track req.publicId) {
                  <div class="knd-card knd-bg-warm p-3 border-0">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <span class="knd-badge-teal">Request · {{ req.status }}</span>
                      <span class="small knd-muted">{{ req.createdAt | relativeTime }}</span>
                    </div>
                    <div class="small knd-muted">
                      {{ meta.kindnessCategoryLabel(req.category) }}
                      @if (req.promptNote) {
                        — {{ req.promptNote }}
                      }
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <!-- TAB 4: MUTUAL-CONSENT CONVERSATIONS -->
        @if (activeTab() === 'CONVERSATIONS') {
          <div class="row g-4">
            <div class="col-lg-4">
              <h2 class="h5 fw-bold mb-3">Conversations</h2>
              @if (matchingChats().length === 0) {
                <div class="knd-card knd-bg-warm p-4 text-center border-0">
                  <p class="small knd-muted mb-0">
                    Nothing here yet. Replies to your letters and questions arrive in the other tabs.
                  </p>
                </div>
              } @else {
                <div class="d-flex flex-column gap-2">
                  @for (c of matchingChats(); track c.publicId) {
                    <button
                      type="button"
                      class="btn text-start p-3 rounded-3 border bg-white"
                      [class.border-2]="selectedConversation()?.publicId === c.publicId"
                      [style.borderColor]="selectedConversation()?.publicId === c.publicId ? 'var(--knd-plum)' : 'var(--knd-border)'"
                      (click)="openConversation(c.publicId)"
                    >
                      <div class="d-flex justify-content-between align-items-center mb-1">
                        <span class="knd-badge-teal">{{ c.status.replaceAll('_', ' ') }}</span>
                        <span class="small knd-muted">{{ c.updatedAt | relativeTime }}</span>
                      </div>
                      <div class="fw-semibold small" style="color: var(--knd-plum);">
                        {{ c.sourceTitle }}
                      </div>
                      <div class="small knd-muted text-truncate">
                        {{ c.latestMessage?.excerpt || 'Tap to view invitation or messages' }}
                      </div>
                    </button>
                  }
                </div>
              }
            </div>

            <div class="col-lg-8">
              @if (selectedConversation(); as conv) {
                <div class="knd-card p-4">
                  <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 pb-3 border-bottom mb-3" style="border-color: var(--knd-border) !important;">
                    <div>
                      <div class="knd-badge-plum mb-1">
                        <svg lucideLock [size]="12"></svg>
                        <span>You are {{ conv.myAlias }} · Talking with {{ conv.otherAlias }}</span>
                      </div>
                      <h3 class="h5 fw-bold mb-0">{{ conv.sourceTitle }}</h3>
                    </div>

                    @if (conv.status === 'ACTIVE') {
                      <button
                        type="button"
                        class="btn btn-sm knd-btn-outline-plum"
                        (click)="closeConversation(conv.publicId)"
                      >
                        Close conversation
                      </button>
                    }
                  </div>

                  @if (conv.status === 'PENDING_CONSENT') {
                    <div class="knd-card knd-bg-warm p-4 border-0 text-center">
                      @if (conv.myConsentStatus === 'PENDING') {
                        <h4 class="h6 fw-bold mb-2">Would you like to open this private conversation?</h4>
                        <p class="small knd-muted mb-3">
                          Your identity stays completely anonymous. Messages are only enabled if you
                          consent.
                        </p>
                        <div class="d-flex justify-content-center gap-2">
                          <button
                            type="button"
                            class="btn btn-sm knd-btn-cta"
                            (click)="respondConversation(conv.publicId, true)"
                          >
                            Accept &amp; open chat
                          </button>
                          <button
                            type="button"
                            class="btn btn-sm knd-btn-outline-plum"
                            (click)="respondConversation(conv.publicId, false)"
                          >
                            Decline
                          </button>
                        </div>
                      } @else {
                        <p class="small knd-muted mb-0">
                          Waiting for {{ conv.otherAlias }} to accept your invitation. You will be
                          notified once mutual consent is established.
                        </p>
                      }
                    </div>
                  } @else if (conv.status === 'DECLINED' || conv.status === 'CLOSED') {
                    <div class="alert alert-light border small">
                      This conversation is {{ conv.status.toLowerCase() }}.
                    </div>
                  }

                  @if (conv.messages.length > 0) {
                    <div class="d-flex flex-column gap-2 my-3" style="max-height: 24rem; overflow-y: auto;">
                      @for (m of conv.messages; track m.publicId) {
                        <div
                          class="p-3 rounded-3"
                          [class.align-self-end]="m.isOwn"
                          [class.align-self-start]="!m.isOwn"
                          [style.backgroundColor]="m.isOwn ? 'var(--knd-plum)' : 'var(--knd-bg-warm)'"
                          [style.color]="m.isOwn ? '#ffffff' : 'var(--knd-ink)'"
                          style="max-width: 82%;"
                        >
                          <div class="d-flex justify-content-between align-items-center gap-3 mb-1">
                            <span class="small fw-semibold">{{ m.isOwn ? 'You' : m.senderAlias }}</span>
                            <div class="d-flex align-items-center gap-2">
                              <span class="small" [style.opacity]="0.75">{{ m.createdAt | relativeTime }}</span>
                              @if (!m.isOwn) {
                                <button
                                  type="button"
                                  class="btn btn-sm btn-link p-0 text-muted"
                                  aria-label="Report or block message sender"
                                  (click)="openSafety('CONVERSATION_MESSAGE', m.publicId)"
                                >
                                  <svg lucideFlag [size]="12"></svg>
                                </button>
                              }
                            </div>
                          </div>
                          <div class="small" style="white-space: pre-line;">{{ m.content }}</div>
                        </div>
                      }
                    </div>
                  }

                  @if (conv.status === 'ACTIVE') {
                    <form class="d-flex gap-2 mt-3" (ngSubmit)="sendChatMessage()">
                      <input
                        type="text"
                        name="chatMessage"
                        class="form-control"
                        maxlength="2500"
                        [ngModel]="chatInput()"
                        (ngModelChange)="chatInput.set($event)"
                        placeholder="Write an anonymous message..."
                      />
                      <button
                        type="submit"
                        class="btn knd-btn-cta d-inline-flex align-items-center gap-1 flex-shrink-0"
                        [disabled]="sendingChat()"
                      >
                        <svg lucideSend [size]="15"></svg>
                        <span>Send</span>
                      </button>
                    </form>
                  }
                </div>
              } @else {
                <div class="knd-card knd-bg-warm p-5 text-center border-0">
                  <p class="small knd-muted mb-0">
                    Select a conversation on the left to review consent status or exchange messages.
                  </p>
                </div>
              }
            </div>
          </div>
        }
      }

      <app-report-block-modal
        [open]="safetyOpen()"
        [targetType]="safetyType()"
        [targetPublicId]="safetyTargetId()"
        (closed)="onSafetyClosed($event)"
      />
    </div>
  `,
})
export class InboxComponent implements OnInit, OnDestroy {
  private readonly api = inject(KindredApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionService);
  private readonly socket = inject(SocketService);
  private readonly toast = inject(ToastService);
  readonly push = inject(PushService);
  readonly meta = inject(MetadataService);

  /** Rendered inside the one-page Mailbox tab rather than as its own page. */
  readonly embedded = input(false);

  readonly appreciationLabels = APPRECIATION_LABELS;
  readonly activeTab = signal<InboxTab>('ALERTS');
  readonly loading = signal(true);
  readonly overview = signal<InboxOverview | null>(null);
  readonly search=signal('');
  private readonly term=computed(()=>this.search().trim().toLocaleLowerCase());
  readonly results=computed(()=>{
    const o=this.overview();
    const q=this.term();
    if(!q || !o) return o;
    const matches=(...fields:unknown[])=>fields.join(' ').toLocaleLowerCase().includes(q);
    return {...o,
      notifications:o.notifications.filter(n=>matches(n.title,n.body)),
      receivedLetters:o.receivedLetters.filter(l=>matches(l.title,l.excerpt,this.meta.letterCategoryLabel(l.category))),
      sentLetters:o.sentLetters.filter(l=>matches(l.title,l.visibility,l.status)),
      receivedKindness:o.receivedKindness.filter(k=>matches(k.content,this.meta.kindnessCategoryLabel(k.category))),
      sentKindness:o.sentKindness.filter(k=>matches(k.excerpt,k.status)),
      kindnessRequests:o.kindnessRequests.filter(r=>matches(r.promptNote,this.meta.kindnessCategoryLabel(r.category)))
    };
  });
  readonly matchingChats=computed(()=>this.conversations().filter(c=>
    [c.sourceTitle,c.latestMessage?.excerpt].join(' ').toLocaleLowerCase().includes(this.term())
  ));
  readonly conversations = signal<ConversationSummary[]>([]);

  /** The four sections, with how many things wait in each (unread only for alerts). */
  readonly tabs = computed<readonly TabInfo[]>(() => {
    const o = this.overview();
    return [
      { id: 'ALERTS', label: 'Alerts', count: o?.unreadCount ?? 0, hot: true },
      { id: 'LETTERS', label: 'Letters', count: (o?.receivedLetters?.length ?? 0) + (o?.sentLetters?.length ?? 0), hot: false },
      { id: 'KINDNESS', label: 'Kindness', count: o?.receivedKindness?.length ?? 0, hot: false },
      { id: 'CONVERSATIONS', label: 'Conversations', count: this.conversations().length, hot: false },
    ];
  });
  /** One friendly sentence about what is waiting. */
  readonly statusLine = computed(() => {
    if (this.loading()) return 'Checking your mailbox…';
    const unread = this.overview()?.unreadCount ?? 0;
    if (unread === 0) return 'You are all caught up.';
    return `${unread} new ${unread === 1 ? 'alert' : 'alerts'} waiting for you.`;
  });
  readonly selectedConversation = signal<ConversationDetail | null>(null);
  readonly chatInput = signal('');
  readonly sendingChat = signal(false);

  readonly safetyOpen = signal(false);
  readonly safetyType = signal<ReportTargetType>('KINDNESS_MESSAGE');
  readonly safetyTargetId = signal('');

  private readonly subs = new Subscription();

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    await this.loadAll();

    this.subs.add(
      this.route.queryParamMap.subscribe((params) => {
        const convId = params.get('conversation');
        if (convId) {
          this.activeTab.set('CONVERSATIONS');
          void this.openConversation(convId);
        }
      }),
    );

    this.subs.add(
      this.socket.notification$.subscribe(() => {
        void this.loadAll();
      }),
    );

    this.subs.add(
      this.socket.conversationMessage$.subscribe((msg) => {
        const current = this.selectedConversation();
        if (current && current.publicId === msg.conversationPublicId) {
          this.selectedConversation.set({
            ...current,
            messages: [...current.messages, msg],
          });
        }
        void this.refreshConversations();
      }),
    );

    this.subs.add(
      this.socket.conversationStatus$.subscribe((ev) => {
        const current = this.selectedConversation();
        if (current && current.publicId === ev.conversationPublicId) {
          void this.openConversation(current.publicId);
        }
        void this.refreshConversations();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  async loadAll(): Promise<void> {
    this.loading.set(true);
    try {
      const [inboxData, convs] = await Promise.all([
        this.api.getInbox(),
        this.api.listConversations(),
      ]);
      this.overview.set(inboxData);
      this.conversations.set(convs);
      this.session.setUnreadCount(inboxData.unreadCount);
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not load inbox',
        message: extractErrorMessage(err),
      });
    } finally {
      this.loading.set(false);
    }
  }

  async refreshConversations(): Promise<void> {
    try {
      this.conversations.set(await this.api.listConversations());
    } catch {
      // ignore
    }
  }

  async markRead(publicId: string): Promise<void> {
    try {
      const res = await this.api.markNotificationRead(publicId);
      this.session.setUnreadCount(res.unreadCount);
      this.overview.update((ov) =>
        ov
          ? {
              ...ov,
              unreadCount: res.unreadCount,
              notifications: ov.notifications.map((n) =>
                n.publicId === publicId ? { ...n, isRead: true } : n,
              ),
            }
          : ov,
      );
    } catch {
      // ignore
    }
  }

  async onOpenNotification(publicId: string, actionPath: string): Promise<void> {
    await this.markRead(publicId);
    const convMatch = actionPath.match(/conversation=([0-9a-fA-F-]+)/);
    if (convMatch) {
      this.activeTab.set('CONVERSATIONS');
      await this.openConversation(convMatch[1]);
    }
  }

  async markAllRead(): Promise<void> {
    try {
      await this.api.markAllNotificationsRead();
      this.session.setUnreadCount(0);
      this.overview.update((ov) =>
        ov
          ? {
              ...ov,
              unreadCount: 0,
              notifications: ov.notifications.map((n) => ({ ...n, isRead: true })),
            }
          : ov,
      );
    } catch {
      // ignore
    }
  }

  appreciationText(type: KindnessAppreciationType): string {
    return APPRECIATION_LABELS.find((a) => a.type === type)?.label ?? type;
  }

  async sendKindnessAppreciation(
    publicId: string,
    type: KindnessAppreciationType,
  ): Promise<void> {
    try {
      const res = await this.api.appreciateKindness(publicId, type);
      this.overview.update((ov) =>
        ov
          ? {
              ...ov,
              receivedKindness: ov.receivedKindness.map((k) =>
                k.publicId === publicId
                  ? { ...k, appreciationType: res.appreciationType, appreciatedAt: res.appreciatedAt }
                  : k,
              ),
            }
          : ov,
      );
      this.toast.show({ tone: 'success', title: 'Appreciation sent' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not send appreciation',
        message: extractErrorMessage(err),
      });
    }
  }

  async saveKindness(publicId: string): Promise<void> {
    try {
      await this.api.saveMoment('KINDNESS_MESSAGE', publicId);
      this.toast.show({ tone: 'success', title: 'Saved to Saved Moments' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Save failed',
        message: extractErrorMessage(err),
      });
    }
  }

  async openConversation(publicId: string): Promise<void> {
    try {
      const detail = await this.api.getConversationDetail(publicId);
      this.selectedConversation.set(detail);
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not open conversation',
        message: extractErrorMessage(err),
      });
    }
  }

  async respondConversation(publicId: string, accept: boolean): Promise<void> {
    try {
      await this.api.respondConversation(publicId, accept);
      await Promise.all([this.openConversation(publicId), this.refreshConversations()]);
      this.toast.show({
        tone: 'success',
        title: accept ? 'Private conversation opened' : 'Invitation declined',
      });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Response failed',
        message: extractErrorMessage(err),
      });
    }
  }

  async sendChatMessage(): Promise<void> {
    const conv = this.selectedConversation();
    const content = this.chatInput().trim();
    if (!conv || !content) return;

    this.sendingChat.set(true);
    try {
      const msg = await this.api.sendConversationMessage(conv.publicId, content);
      this.chatInput.set('');
      if (msg.heldForReview) {
        this.toast.show({ tone: 'warning', title: 'Message held for safety review' });
      } else {
        this.selectedConversation.set({
          ...conv,
          messages: [...conv.messages, msg],
        });
      }
      void this.refreshConversations();
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not send message',
        message: extractErrorMessage(err),
      });
    } finally {
      this.sendingChat.set(false);
    }
  }

  async closeConversation(publicId: string): Promise<void> {
    try {
      await this.api.closeConversation(publicId);
      await Promise.all([this.openConversation(publicId), this.refreshConversations()]);
      this.toast.show({ tone: 'info', title: 'Conversation closed' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not close conversation',
        message: extractErrorMessage(err),
      });
    }
  }

  async enablePush(): Promise<void> {
    const res = await this.push.enableNotifications();
    this.toast.show({
      tone: res.enabled ? 'success' : 'info',
      title: res.enabled ? 'Browser notifications enabled' : 'Inbox alerts active',
      message: res.reason,
    });
  }

  openSafety(type: ReportTargetType, publicId: string): void {
    this.safetyType.set(type);
    this.safetyTargetId.set(publicId);
    this.safetyOpen.set(true);
  }

  onSafetyClosed(result: { blocked?: boolean }): void {
    this.safetyOpen.set(false);
    if (result.blocked) {
      this.selectedConversation.set(null);
      void this.loadAll();
    }
  }
}
