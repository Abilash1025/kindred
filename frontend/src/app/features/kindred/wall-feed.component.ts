import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  NgZone,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideArrowRight,
  LucideBookmark,
  LucideClock,
  LucideDynamicIcon,
  LucideEarth,
  LucideLifeBuoy,
  LucideMail,
  LucidePenLine,
  LucidePlus,
  LucideRefreshCw,
  LucideSend,
} from '@lucide/angular';
import { LIMITS } from '../../core/kindred/compose';
import { KINDNESS_HINTS, LETTER_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import {
  WALL_PAGE_SIZE,
  type WallItem,
  type WallKind,
  appendUnique,
  countWall,
  filterWall,
  interleaveWall,
  nextCursor,
  wallCountries,
} from '../../core/kindred/wall';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { OpenKindnessRequestItem } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { SheetComponent } from '../../shared/components/sheet.component';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

const QUESTION_PAGE_SIZE = 9;
const AUTO_LOAD_PAGES = 2;
const TILTS = [-1.4, 1, -0.6, 1.6, -1.1, 0.7];

@Component({
  selector: 'kd-wall-feed',
  standalone: true,
  imports: [
    FormsModule,
    RelativeTimePipe,
    SheetComponent,
    LucideDynamicIcon,
    LucideArrowRight,
    LucideBookmark,
    LucideClock,
    LucideEarth,
    LucideLifeBuoy,
    LucideMail,
    LucidePenLine,
    LucidePlus,
    LucideRefreshCw,
    LucideSend,
  ],
  template: `
    <div class="room-panel__intro">
      <p>Tap a letter to open it, a question to add your view, or a request to send some warmth.</p>
      <button type="button" class="kd-btn kd-btn--soft" (click)="room.openCompose()">
        <svg lucidePlus class="kd-ic" [size]="18"></svg> Add to the wall
      </button>
    </div>

    @if (!loading() && items().length > 0) {
      <div class="wall-filters" role="group" aria-label="Filter the wall">
        <div class="wall-filters__kinds">
          @for (k of kinds; track k.id) {
            <button type="button" class="wf-chip" [attr.aria-pressed]="kind() === k.id" (click)="setKind(k.id)">
              {{ k.label }} <em>{{ counts()[k.id] }}</em>
            </button>
          }
        </div>
        <label class="wf-country">
          <svg lucideEarth class="kd-ic" [size]="18"></svg>
          <span class="wf-country__sr">Country</span>
          <select [ngModel]="country()" (ngModelChange)="setCountry($event)">
            <option value="">All countries</option>
            @for (code of countries(); track code) {
              <option [value]="code">{{ meta.countryName(code) }}</option>
            }
          </select>
        </label>
      </div>
    }

    @if (loading()) {
      <div class="wall-grid" aria-busy="true" aria-label="Loading the wall">
        @for (s of skeletons; track s) {
          <div class="wall-card wall-card--skeleton" [style.--tilt.deg]="tilt(s)"><span></span><span></span><span></span></div>
        }
      </div>
    } @else if (error() && items().length === 0) {
      <div class="kd-empty">
        <p class="kd-empty__title">The wall didn’t load.</p>
        <p>{{ error() }}</p>
        <button type="button" class="kd-btn kd-btn--ghost" (click)="reload()">
          <svg lucideRefreshCw class="kd-ic" [size]="18"></svg> Try again
        </button>
      </div>
    } @else if (items().length === 0) {
      <div class="kd-empty">
        <p class="kd-empty__title">The wall is waiting for its first card.</p>
        <p>Leave a letter or ask the world something — it’ll be pinned here.</p>
        <button type="button" class="kd-btn kd-btn--primary" (click)="room.openCompose()">
          <svg lucidePenLine class="kd-ic" [size]="18"></svg> Pin the first one
        </button>
      </div>
    } @else if (visible().length === 0) {
      <div class="kd-empty">
        <p class="kd-empty__title">Nothing on the wall matches that yet.</p>
        <p>Try another kind of card or another country.</p>
        <button type="button" class="kd-btn kd-btn--ghost" (click)="resetFilters()">Show everything</button>
      </div>
    } @else {
      <div class="wall-grid">
        @for (item of visible(); track item.key + ':' + epoch(); let i = $index) {
          @switch (item.type) {
            @case ('letter') {
              <article
                class="wall-card wall-card--letter kd-tone-{{ (i % 4) + 1 }}"
                [class.is-pending]="item.pending"
                [style.--tilt.deg]="tilt(i)"
                [style.--i]="i"
              >
                <button
                  type="button"
                  class="wall-card__hit"
                  [attr.aria-label]="'Open letter: ' + item.data.title"
                  (click)="openLetter(item.data.publicId)"
                ></button>
                <span class="wall-card__stamp">
                  <svg [lucideIcon]="letterIcon(item.data.category)" class="kd-ic" [size]="26"></svg>
                  <small>{{ item.data.originCountry || 'ANY' }}</small>
                </span>
                <p class="wall-card__kind">
                  <svg lucideMail class="kd-ic" [size]="16"></svg> Letter · {{ meta.letterCategoryLabel(item.data.category) }}
                </p>
                <h3 class="wall-card__title">{{ item.data.title }}</h3>
                <p class="wall-card__hand">{{ item.data.excerpt }}…</p>
                <p class="wall-card__foot">
                  <span>{{ meta.countryName(item.data.originCountry) }} · {{ item.data.createdAt | relativeTime }}</span>
                  <span class="wall-card__acts">
                    <button
                      type="button"
                      class="wall-mini"
                      [attr.aria-pressed]="!!item.data.savedPublicId"
                      [attr.aria-label]="item.data.savedPublicId ? 'Remove from saved' : 'Save this letter'"
                      (click)="toggleSave(item)"
                    >
                      <svg lucideBookmark class="kd-ic" [size]="18"></svg>
                    </button>
                    <span class="wall-card__go">Open <svg lucideArrowRight [size]="16"></svg></span>
                  </span>
                </p>
                @if (item.pending) {
                  <span class="wall-card__pending"><svg lucideClock class="kd-ic" [size]="14"></svg> Just pinned by you</span>
                }
              </article>
            }
            @case ('question') {
              <article
                class="wall-card wall-card--question"
                [class.is-pending]="item.pending"
                [style.--tilt.deg]="tilt(i)"
                [style.--i]="i"
              >
                <button
                  type="button"
                  class="wall-card__hit"
                  [attr.aria-label]="'Open question: ' + item.data.title"
                  (click)="openQuestion(item.data.publicId)"
                ></button>
                <p class="wall-card__kind">
                  <svg lucideEarth class="kd-ic" [size]="16"></svg> Question · {{ meta.perspectiveCategoryLabel(item.data.category) }}
                </p>
                <h3 class="wall-card__title">{{ item.data.title }}</h3>
                <p class="wall-card__foot">
                  <span>asked from {{ meta.countryName(item.data.originCountry) }}</span>
                  <span class="wall-card__go">
                    {{ item.data.answerCount }} {{ item.data.answerCount === 1 ? 'answer' : 'answers' }}
                    <svg lucideArrowRight [size]="16"></svg>
                  </span>
                </p>
                @if (item.pending) {
                  <span class="wall-card__pending"><svg lucideClock class="kd-ic" [size]="14"></svg> Just asked by you</span>
                }
              </article>
            }
            @case ('request') {
              <article class="wall-card wall-card--request" [class.is-pending]="item.pending" [style.--tilt.deg]="tilt(i)"
                [style.--i]="i">
                <p class="wall-card__kind">
                  <svg lucideLifeBuoy class="kd-ic" [size]="16"></svg> Someone could use warmth
                </p>
                <p class="wall-card__note">“{{ item.data.promptNote || hint(item.data.category) }}”</p>
                <p class="wall-card__meta">
                  {{ meta.kindnessCategoryLabel(item.data.category) }} · {{ item.data.createdAt | relativeTime }}
                </p>
                @if (item.pending) {
                  <span class="wall-card__pending"><svg lucideClock class="kd-ic" [size]="14"></svg> Your request — replies land in your mailbox</span>
                } @else {
                  <button type="button" class="kd-btn kd-btn--soft" (click)="startGive(item.data)">
                    <svg lucidePenLine class="kd-ic" [size]="18"></svg> Write something kind
                  </button>
                }
              </article>
            }
          }
        }
      </div>

      <div class="wall-more" #sentinel>
        @if (hasMore()) {
          <button type="button" class="kd-btn kd-btn--ghost" [disabled]="loadingMore()" (click)="loadMore()">
            @if (loadingMore()) { Loading more… } @else { <svg lucidePlus class="kd-ic" [size]="18"></svg> Show more of the wall }
          </button>
        } @else {
          <p class="kd-fine">You’ve reached the first card ever pinned. Thank you for reading.</p>
        }
      </div>
    }

    <kd-sheet [open]="!!giving()" label="Send some warmth" (closed)="giving.set(null)">
      @if (giving(); as req) {
        <p class="kd-read__meta">
          <svg lucideLifeBuoy class="kd-ic" [size]="16"></svg>
          {{ meta.kindnessCategoryLabel(req.category) }} · {{ req.createdAt | relativeTime }}
        </p>
        <h2 class="kd-read__title">A stranger could use some warmth.</h2>
        @if (req.promptNote) {
          <p class="kd-quote">“{{ req.promptNote }}”</p>
        }
        <label class="kd-label" for="wall-give-text">Your words (they’ll never know who you are)</label>
        <textarea
          id="wall-give-text"
          class="kd-paper-input"
          rows="5"
          [maxlength]="limits.kindnessContent.max"
          placeholder="You’re doing better than you think…"
          [ngModel]="giveText()"
          (ngModelChange)="giveText.set($event); giveError.set(null)"
        ></textarea>
        @if (giveError()) {
          <p class="kd-hint" role="alert">{{ giveError() }}</p>
        }
        <div class="kd-row">
          <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="sending()" (click)="sendGive(req)">
            <svg lucideSend class="kd-ic" [size]="18"></svg> {{ sending() ? 'Sending…' : 'Send it' }}
          </button>
        </div>
      }
    </kd-sheet>
  `,
})
export class WallFeedComponent implements OnInit, AfterViewInit {
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  readonly meta = inject(MetadataService);
  readonly room = inject(RoomService);

  readonly limits = LIMITS;
  readonly skeletons = [0, 1, 2, 3, 4, 5];
  readonly items = signal<WallItem[]>([]);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly error = signal<string | null>(null);

  readonly kinds: readonly { id: WallKind; label: string }[] = [
    { id: 'all', label: 'Everything' },
    { id: 'letter', label: 'Letters' },
    { id: 'question', label: 'Questions' },
    { id: 'request', label: 'Kindness' },
  ];
  readonly kind = signal<WallKind>('all');
  readonly country = signal('');
  /** Bumped on every filter change so the cards that remain replay their entrance. */
  readonly epoch = signal(0);
  readonly visible = computed(() => filterWall(this.items(), this.kind(), this.country()));
  readonly counts = computed(() => countWall(this.items()));
  readonly countries = computed(() =>
    [...wallCountries(this.items())].sort((a, b) => this.meta.countryName(a).localeCompare(this.meta.countryName(b))),
  );

  private readonly letterCursor = signal<string | null>(null);
  private readonly questionCursor = signal<string | null>(null);
  readonly hasMore = computed(() => !!this.letterCursor() || !!this.questionCursor());

  readonly giving = signal<OpenKindnessRequestItem | null>(null);
  readonly giveText = signal('');
  readonly giveError = signal<string | null>(null);
  readonly sending = signal(false);

  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private io: IntersectionObserver | null = null;
  /** Pages fetched by scrolling alone; past this the visitor taps "Show more" so the footer stays reachable. */
  private autoLoads = 0;

  ngOnInit(): void {
    this.room.pinned$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((item) => {
      this.items.update((list) => [item, ...list.filter((existing) => existing.key !== item.key)]);
    });
    void this.reload();
  }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting && this.hasMore() && !this.loadingMore() && this.autoLoads < AUTO_LOAD_PAGES) {
            this.autoLoads++;
            this.zone.run(() => void this.loadMore());
          }
        },
        { rootMargin: '600px 0px' },
      );
    });
    this.destroyRef.onDestroy(() => this.io?.disconnect());
    this.observeSentinel();
  }

  async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.autoLoads = 0;
    try {
      await this.meta.load();
      const [letters, questions, summary] = await Promise.all([
        this.api.listPublicLetters({ limit: WALL_PAGE_SIZE }),
        this.api.listQuestions({ limit: QUESTION_PAGE_SIZE }),
        this.api.getKindnessSummary().catch(() => null),
      ]);
      this.letterCursor.set(nextCursor(letters, WALL_PAGE_SIZE));
      this.questionCursor.set(nextCursor(questions, QUESTION_PAGE_SIZE));
      this.items.set(interleaveWall(letters, questions, summary?.openRequests ?? []));
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Please check your connection and try again.'));
    } finally {
      this.loading.set(false);
      this.observeSentinel();
    }
  }

  async loadMore(): Promise<void> {
    if (this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    try {
      const lc = this.letterCursor();
      const qc = this.questionCursor();
      const [letters, questions] = await Promise.all([
        lc ? this.api.listPublicLetters({ cursor: lc, limit: WALL_PAGE_SIZE }) : Promise.resolve([]),
        qc ? this.api.listQuestions({ cursor: qc, limit: QUESTION_PAGE_SIZE }) : Promise.resolve([]),
      ]);
      if (lc) this.letterCursor.set(nextCursor(letters, WALL_PAGE_SIZE));
      if (qc) this.questionCursor.set(nextCursor(questions, QUESTION_PAGE_SIZE));
      this.items.update((list) => appendUnique(list, interleaveWall(letters, questions)));
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Couldn’t load more cards', message: extractErrorMessage(err) });
    } finally {
      this.loadingMore.set(false);
    }
  }

  setKind(kind: WallKind): void {
    if (kind === this.kind()) return;
    this.kind.set(kind);
    this.epoch.update((n) => n + 1);
  }

  setCountry(code: string): void {
    if (code === this.country()) return;
    this.country.set(code);
    this.epoch.update((n) => n + 1);
  }

  resetFilters(): void {
    this.kind.set('all');
    this.country.set('');
    this.epoch.update((n) => n + 1);
  }

  tilt(i: number): number {
    return TILTS[i % TILTS.length];
  }

  letterIcon(code: string) {
    return iconFor(LETTER_ICONS, code);
  }

  hint(code: string): string {
    return KINDNESS_HINTS[code] ?? 'A little warmth would help.';
  }

  openLetter(publicId: string): void {
    void this.router.navigate(['/letters', publicId]);
  }

  openQuestion(publicId: string): void {
    void this.router.navigate(['/perspectives', publicId]);
  }

  async toggleSave(item: WallItem): Promise<void> {
    if (item.type !== 'letter') return;
    const letter = item.data;
    try {
      const savedPublicId = letter.savedPublicId
        ? (await this.api.removeSavedMoment(letter.savedPublicId), null)
        : (await this.api.saveMoment('LETTER', letter.publicId)).savedPublicId;
      this.items.update((list) =>
        list.map((it) =>
          it.key === item.key && it.type === 'letter' ? { ...it, data: { ...it.data, savedPublicId } } : it,
        ),
      );
      this.toast.show({ tone: 'success', title: savedPublicId ? 'Saved to your line' : 'Removed from saved' }, 2500);
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not update saved', message: extractErrorMessage(err) });
    }
  }

  startGive(req: OpenKindnessRequestItem): void {
    this.giveText.set('');
    this.giveError.set(null);
    this.giving.set(req);
  }

  async sendGive(req: OpenKindnessRequestItem): Promise<void> {
    const content = this.giveText().trim();
    if (content.length < LIMITS.kindnessContent.min) {
      this.giveError.set('A few more words — at least 10 characters.');
      return;
    }
    this.sending.set(true);
    try {
      const res = await this.api.giveKindness({ category: req.category, content, requestPublicId: req.publicId });
      this.giving.set(null);
      this.items.update((list) => list.filter((it) => it.key !== `r:${req.publicId}`));
      this.push.offerAfterInteraction();
      this.toast.show({
        tone: res.heldForReview ? 'warning' : 'success',
        title: res.heldForReview ? 'Held for a gentle check' : 'Your kindness is on its way',
        message: res.heldForReview ? 'A moderator will look before it’s delivered.' : 'They’ll never know who you are.',
      });
    } catch (err) {
      this.giveError.set(extractErrorMessage(err, 'Could not send your words.'));
    } finally {
      this.sending.set(false);
    }
  }

  private observeSentinel(): void {
    afterNextRender(
      () => {
        const el = this.sentinel()?.nativeElement;
        if (!el || !this.io) return;
        this.io.disconnect();
        this.io.observe(el);
      },
      { injector: this.injector },
    );
  }
}
