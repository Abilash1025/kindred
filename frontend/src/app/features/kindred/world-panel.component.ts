import {
  Component,
  ElementRef,
  OnInit,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideArrowRight,
  LucideDynamicIcon,
  LucideEarth,
  LucideHourglass,
  LucidePlane,
  LucidePlus,
  LucideSearch,
  LucideSend,
  LucideX,
} from '@lucide/angular';
import { LIMITS, guessTopic, readTone } from '../../core/kindred/compose';
import { TOPIC_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import { nextCursor, questionItem } from '../../core/kindred/wall';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { PerspectiveQuestionSummary } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

const PAGE = 12;

@Component({
  selector: 'kd-world-panel',
  standalone: true,
  imports: [
    FormsModule,
    RelativeTimePipe,
    LucideDynamicIcon,
    LucideArrowRight,
    LucideEarth,
    LucideHourglass,
    LucidePlane,
    LucidePlus,
    LucideSearch,
    LucideSend,
    LucideX,
  ],
  template: `
    <div class="room-world">
      <div class="room-world__globe" aria-hidden="true">
        <div class="globe">
          <svg viewBox="0 0 200 200" class="globe__svg">
            <defs>
              <radialGradient id="globe-fill" cx="38%" cy="32%" r="75%">
                <stop offset="0%" stop-color="#ffffff" />
                <stop offset="55%" stop-color="#e5eefb" />
                <stop offset="100%" stop-color="#c9daf5" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="92" fill="url(#globe-fill)" />
            <g class="globe__lines" fill="none" stroke="currentColor" stroke-width="0.8">
              <ellipse cx="100" cy="100" rx="92" ry="30" />
              <ellipse cx="100" cy="100" rx="92" ry="62" />
              <line x1="8" y1="100" x2="192" y2="100" />
              <g class="globe__meridians">
                <ellipse cx="100" cy="100" rx="20" ry="92" />
                <ellipse cx="100" cy="100" rx="52" ry="92" />
                <ellipse cx="100" cy="100" rx="80" ry="92" />
              </g>
            </g>
            <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" stroke-width="1.2" />
          </svg>
          <span class="globe__pin globe__pin--1"></span>
          <span class="globe__pin globe__pin--2"></span>
          <span class="globe__pin globe__pin--3"></span>
          <span class="globe__plane"><svg lucidePlane class="kd-ic" [size]="26"></svg></span>
        </div>
        <p class="globe__caption">Questions travel to kitchens, trams and night shifts in other countries.</p>
      </div>

      <div class="room-world__main">
        <h3 class="room-h3">Ask the world. <em>Hear back from strangers.</em></h3>
        <p class="room-world__lede">One honest question, answered by people living different lives. Type it in one line — we’ll guess the topic.</p>

        <form class="kd-askbar" (ngSubmit)="ask()">
          <svg lucideEarth class="kd-ic kd-askbar__icon" [size]="26"></svg>
          <input
            #askInput
            class="kd-askbar__input"
            name="question"
            aria-label="Your question for the world"
            placeholder="Is it normal to feel lost in your twenties?"
            [maxlength]="limits.questionTitle.max"
            [ngModel]="question()"
            (ngModelChange)="onType($event)"
          />
          <button type="submit" class="kd-btn kd-btn--primary" [disabled]="asking()">
            <svg lucideSend class="kd-ic" [size]="18"></svg><span class="kd-askbar__label">{{ asking() ? 'Sending…' : 'Ask' }}</span>
          </button>
        </form>
        @if (question().trim()) {
          <div class="kd-topics" role="group" aria-label="Topic">
            @for (c of meta.metadata()?.perspectiveCategories ?? []; track c.code) {
              <button type="button" class="kd-topic" [attr.aria-pressed]="topic() === c.code" (click)="topic.set(c.code); topicManual.set(true)">
                {{ c.label }}
              </button>
            }
          </div>
          @if (showContext()) {
            <textarea
              class="kd-paper-input kd-askctx"
              rows="3"
              aria-label="A little context (optional)"
              placeholder="A little context helps strangers answer well (optional)…"
              [maxlength]="limits.questionContext.max"
              [ngModel]="context()"
              (ngModelChange)="context.set($event)"
            ></textarea>
          } @else {
            <button type="button" class="kd-link kd-askctx-toggle" (click)="showContext.set(true)">
              <svg lucidePlus [size]="15"></svg> Add a little context
            </button>
          }
        }
        @if (askError()) {
          <p class="kd-hint" role="alert">{{ askError() }}</p>
        }

        <div class="read-list__filters world-filters">
          <div class="kd-chips" role="group" aria-label="Filter questions by topic">
            <button type="button" class="kd-chip" [attr.aria-pressed]="!filterTopic()" (click)="setFilter('')">All</button>
            @for (c of meta.metadata()?.perspectiveCategories ?? []; track c.code) {
              <button type="button" class="kd-chip" [attr.aria-pressed]="filterTopic() === c.code" (click)="setFilter(c.code)">
                <svg [lucideIcon]="topicIcon(c.code)" class="kd-ic" [size]="15"></svg> {{ c.label }}
              </button>
            }
          </div>
          <form class="kd-search" role="search" (ngSubmit)="load()">
            <svg lucideSearch class="kd-ic" [size]="20"></svg>
            <input type="search" name="q" aria-label="Search questions" placeholder="Search questions…" maxlength="80" [ngModel]="search()" (ngModelChange)="search.set($event)" />
            @if (search()) {
              <button type="button" class="kd-search__clear" aria-label="Clear search" (click)="search.set(''); load()"><svg lucideX [size]="16"></svg></button>
            }
          </form>
        </div>

        @if (loading()) {
          <div class="q-grid" aria-busy="true">
            @for (s of [0, 1]; track s) {
              <div class="kd-q kd-q--skeleton"></div>
            }
          </div>
        } @else if (questions().length === 0) {
          <div class="kd-empty">
            <p class="kd-empty__title">No questions here yet.</p>
            <p>Be the first to ask — strangers love a good question.</p>
          </div>
        } @else {
          <div class="q-grid">
            @for (q of questions(); track q.publicId; let i = $index) {
              <article class="kd-q kd-tone-{{ (i % 4) + 1 }}" [class.is-mine]="q.isOwn">
                <button type="button" class="wall-card__hit" [attr.aria-label]="'Open question: ' + q.title" (click)="open(q.publicId)"></button>
                <p class="kd-q__meta">
                  <svg [lucideIcon]="topicIcon(q.category)" class="kd-ic" [size]="15"></svg>
                  {{ meta.perspectiveCategoryLabel(q.category) }} · {{ meta.countryName(q.originCountry) }}
                </p>
                <h4 class="kd-q__title">{{ q.title }}</h4>
                @if (q.context) {
                  <p class="kd-q__context">{{ q.context.length > 140 ? q.context.slice(0, 140) + '…' : q.context }}</p>
                }
                <div class="kd-q__foot">
                  @if (q.answerCount === 0) {
                    <span class="kd-fine"><svg lucideHourglass class="kd-ic" [size]="15"></svg> Waiting for its first answer</span>
                  } @else {
                    <span class="kd-fine">{{ q.answerCount }} {{ q.answerCount === 1 ? 'answer' : 'answers' }} · {{ q.createdAt | relativeTime }}</span>
                  }
                  <span class="wall-card__go">Add your view <svg lucideArrowRight [size]="16"></svg></span>
                </div>
              </article>
            }
          </div>
          @if (cursor()) {
            <div class="wall-more">
              <button type="button" class="kd-btn kd-btn--ghost" [disabled]="loadingMore()" (click)="loadMore()">
                {{ loadingMore() ? 'Loading…' : 'Show more questions' }}
              </button>
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class WorldPanelComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  private readonly session = inject(SessionService);
  private readonly room = inject(RoomService);
  readonly meta = inject(MetadataService);

  /** Focus the ask bar when opened from /perspectives/ask. */
  readonly focusAsk = input(false);
  private readonly askInput = viewChild.required<ElementRef<HTMLInputElement>>('askInput');

  readonly limits = LIMITS;
  readonly question = signal('');
  readonly context = signal('');
  readonly showContext = signal(false);
  readonly topic = signal('PERSONAL_DEVELOPMENT');
  readonly topicManual = signal(false);
  readonly asking = signal(false);
  readonly askError = signal<string | null>(null);

  readonly questions = signal<PerspectiveQuestionSummary[]>([]);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly cursor = signal<string | null>(null);
  readonly filterTopic = signal('');
  readonly search = signal('');

  constructor() {
    effect(() => {
      if (this.focusAsk()) {
        queueMicrotask(() => this.askInput().nativeElement.focus({ preventScroll: true }));
      }
    });
  }

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch(() => null);
    await this.load();
  }

  topicIcon(code: string) {
    return iconFor(TOPIC_ICONS, code);
  }

  onType(value: string): void {
    this.question.set(value);
    this.askError.set(null);
    if (!this.topicManual()) this.topic.set(guessTopic(value));
  }

  setFilter(code: string): void {
    this.filterTopic.set(code);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const page = await this.api.listQuestions(this.filters());
      this.questions.set(page);
      this.cursor.set(nextCursor(page, PAGE));
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not load questions', message: extractErrorMessage(err) });
    } finally {
      this.loading.set(false);
    }
  }

  async loadMore(): Promise<void> {
    const cursor = this.cursor();
    if (!cursor || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const page = await this.api.listQuestions({ ...this.filters(), cursor });
      this.questions.update((list) => [...list, ...page.filter((q) => !list.some((x) => x.publicId === q.publicId))]);
      this.cursor.set(nextCursor(page, PAGE));
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not load more', message: extractErrorMessage(err) });
    } finally {
      this.loadingMore.set(false);
    }
  }

  async ask(): Promise<void> {
    const raw = this.question().trim();
    const tone = readTone(raw);
    if (tone.harsh) {
      this.askError.set(tone.label);
      return;
    }
    const title = raw.endsWith('?') ? raw : `${raw}?`;
    if (title.length < LIMITS.questionTitle.min) {
      this.askError.set('Ask a full question — a few more words.');
      return;
    }
    this.asking.set(true);
    try {
      const context = this.context().trim() || undefined;
      const origin = this.session.session()?.preferredRegion ?? undefined;
      const created = await this.api.createQuestion({
        title,
        context,
        category: this.topic(),
        countryPreference: 'ANY',
        originCountry: origin,
      });
      this.push.offerAfterInteraction();
      this.question.set('');
      this.context.set('');
      this.showContext.set(false);
      this.topicManual.set(false);
      if (created.heldForReview) {
        this.toast.show({ tone: 'warning', title: 'Held for a gentle check', message: 'It’ll be visible once a moderator has read it.' });
        return;
      }
      const summary: PerspectiveQuestionSummary = {
        publicId: created.publicId,
        title: created.title,
        context: context ?? null,
        category: created.category,
        countryPreference: 'ANY',
        originCountry: origin ?? null,
        answerCount: 0,
        isOwn: true,
        savedPublicId: null,
        createdAt: created.createdAt,
      };
      this.questions.update((list) => [summary, ...list]);
      this.room.pin(questionItem(summary, true));
      this.toast.show({ tone: 'success', title: 'Your question is travelling', message: 'Answers will arrive in your mailbox.' });
      await this.router.navigate(['/perspectives', created.publicId]);
    } catch (err) {
      this.askError.set(extractErrorMessage(err, 'Could not send your question.'));
    } finally {
      this.asking.set(false);
    }
  }

  open(publicId: string): void {
    void this.router.navigate(['/perspectives', publicId]);
  }

  private filters() {
    return { category: this.filterTopic() || undefined, search: this.search(), limit: PAGE };
  }
}
