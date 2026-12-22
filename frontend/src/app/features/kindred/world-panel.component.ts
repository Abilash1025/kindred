import { WorldDraft, QuestionFormatComponent } from './question-format.component';
import {
  Component,
  ElementRef,
  OnInit,
  computed,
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
  LucideMapPin,
  LucidePlus,
  LucideSearch,
  LucideSend,
  LucideX,
} from '@lucide/angular';
import { LIMITS, guessTopic, readTone } from '../../core/kindred/compose';
import { TOPIC_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import { nextCursor, questionItem } from '../../core/kindred/wall';
import {
  type CountryCount,
  countryOptions,
  searchCountries,
  toCountMap,
  totalQuestions,
} from '../../core/kindred/world';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { PerspectiveQuestionSummary } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { CountryPickerComponent } from '../../shared/components/country-picker.component';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { WorldGlobeComponent } from './globe/world-globe.component';

const PAGE = 12;

@Component({
  selector: 'kd-world-panel',
  standalone: true,
  imports: [
    QuestionFormatComponent,
    FormsModule,
    CountryPickerComponent,
    RelativeTimePipe,
    WorldGlobeComponent,
    LucideDynamicIcon,
    LucideArrowRight,
    LucideEarth,
    LucideHourglass,
    LucideMapPin,
    LucidePlus,
    LucideSearch,
    LucideSend,
    LucideX,
  ],
  template: `
    <div class="ask" [hidden]="browse()">
      <form class="question-editor" (ngSubmit)="ask()" novalidate>
        <div class="editor-fields">
          <label for="ask-title" class="field-title">Your question</label>
          <textarea id="ask-title" #askInput class="question-input" rows="2" name="question"
            aria-label="Your question for the world" placeholder="What small thing made your day better?"
            [maxlength]="limits.questionTitle.max" [ngModel]="question()"
            (ngModelChange)="onType($event)"></textarea>
          <p class="counter">{{question().length}} / {{limits.questionTitle.max}}</p>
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
                  name="context"
                  [ngModel]="context()"
                  (ngModelChange)="context.set($event)"
                ></textarea>
              } @else {
                <button type="button" class="kd-link kd-askctx-toggle" (click)="showContext.set(true)">
                  <svg lucidePlus [size]="15"></svg> Add a little context
                </button>
              }
            }

          <h3 class="field-title">How can people answer?</h3>
          <kd-question-format [value]="answerFormat" />
                  <div class="ask__fields">
          <div class="ask__field ask__field--from">

            <div>
              <p class="ask__label" id="ask-from-label">Where are you asking from?</p>
              <kd-country-picker
                label="Your country"
                placeholder="Your country…"
                [required]="true"
                [remember]="true"
                [invalid]="originMissing()"
                [value]="origin()"
                (valueChange)="setOrigin($event)"
              />
              <p class="ask__fine">Strangers see only the country, never anything more.</p>
            </div>
          </div>
          <div class="ask__field">

            <div>
              <p class="ask__label" id="ask-to-label">Who should answer?</p>
              <kd-country-picker label="Who should answer" placeholder="Anywhere in the world" [anywhere]="true" [value]="audience()" (valueChange)="audience.set($event)" />
              <p class="ask__fine">Pick a country to hear from people living there.</p>
            </div>
          </div>
        </div>


        </div>
        <aside class="question-preview" aria-label="Question preview">
          <div class="preview-sheet">
            <span class="preview-tag">Wall preview</span>
            <h3>{{ question().trim() || 'Your question will appear here' }}</h3>
            @if(context().trim()) { <p>{{context()}}</p> }
            @if(answerFormat.options; as options) {
              <p>{{answerFormat.multiple ? 'Select all that apply' : 'Choose one'}}</p>
              @for (option of options; track $index) {
                <div class="preview-option"><i [class.multi]="answerFormat.multiple"></i>{{option}}</div>
              } @empty {
                <p>Enter your choices to see them here.</p>
              }
            } @else {
              <div class="preview-option">Write a reply…</div>
            }
            <p class="preview-place"><svg lucideEarth [size]="15"></svg>
              {{origin() ? 'From ' + meta.countryName(origin()) : 'Anonymous'}}
              · {{audience() && audience()!=='ANY' ? meta.countryName(audience()) : 'Worldwide'}}
            </p>
          </div>
          @if (askError()) { <p class="kd-hint" role="alert">{{ askError() }}</p> }
          <button type="submit" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="asking()">
            <svg lucideSend class="kd-ic" [size]="18"></svg>
            {{ asking() ? 'Sending…' : answerFormat.options ? 'Post poll' : 'Post question' }}
          </button>
          <p class="fine-print">Your name stays private. Questions are checked before they appear.</p>
        </aside>
      </form>
    </div>

    <div class="room-world" [hidden]="!browse()">
      <div class="room-world__globe">
        @defer (on viewport; prefetch on idle) {
          <kd-world-globe [counts]="counts()" [selected]="country()" (pick)="setCountry($event)" />
        } @placeholder {
          <div class="wg wg--placeholder" aria-hidden="true"></div>
        }
        <p class="globe__caption" aria-live="polite">{{ caption() }}</p>
      </div>
      <div class="room-world__main">
        <div class="world-where" #results>
          <p class="world-where__label"><svg lucideMapPin class="kd-ic" [size]="17"></svg> Browse by country</p>
          <div class="world-where__row">
            <div class="world-combo" (focusout)="onComboFocusOut($event)">
              <label class="kd-search world-combo__box">
                <svg lucideSearch class="kd-ic" [size]="20"></svg>
                <input
                  type="text"
                  name="country"
                  role="combobox"
                  autocomplete="off"
                  aria-label="Search a country"
                  aria-autocomplete="list"
                  aria-controls="world-country-list"
                  [attr.aria-expanded]="comboOpen()"
                  [attr.aria-activedescendant]="comboOpen() && suggestions().length ? 'world-country-' + suggestions()[activeIndex()].code : null"
                  placeholder="Search a country…"
                  maxlength="40"
                  [ngModel]="countryQuery()"
                  (ngModelChange)="onCountryType($event)"
                  (focus)="comboOpen.set(true)"
                  (keydown.arrowdown)="moveActive(1, $event)"
                  (keydown.arrowup)="moveActive(-1, $event)"
                  (keydown.enter)="pickActive($event)"
                  (keydown.escape)="comboOpen.set(false)"
                />
              </label>
              @if (comboOpen()) {
                <ul class="world-combo__list" id="world-country-list" role="listbox" aria-label="Countries">
                  @for (o of suggestions(); track o.code; let i = $index) {
                    <li
                      role="option"
                      [id]="'world-country-' + o.code"
                      [attr.aria-selected]="i === activeIndex()"
                      [class.is-active]="i === activeIndex()"
                    >
                      <button type="button" tabindex="-1" (mousedown)="$event.preventDefault()" (click)="setCountry(o.code)">
                        <span>{{ o.name }}</span>
                        <em [class.is-quiet]="o.count === 0">{{ o.count > 0 ? o.count : '—' }}</em>
                      </button>
                    </li>
                  } @empty {
                    <li class="world-combo__empty">No country matches “{{ countryQuery() }}”.</li>
                  }
                </ul>
              }
            </div>
            @if (topCountries().length) {
              <div class="kd-chips world-where__top" role="group" aria-label="Countries with the most questions">
                @for (o of topCountries(); track o.code) {
                  <button type="button" class="kd-chip" [attr.aria-pressed]="country() === o.code" (click)="setCountry(country() === o.code ? '' : o.code)">
                    {{ o.name }} <em class="world-where__n">{{ o.count }}</em>
                  </button>
                }
              </div>
            }
          </div>
          @if (country()) {
            <p class="world-picked">
              <svg lucideMapPin class="kd-ic" [size]="16"></svg>
              Questions from or for <b>{{ meta.countryName(country()) }}</b>
              <button type="button" class="world-picked__x" aria-label="Show every country again" (click)="setCountry('')">
                <svg lucideX [size]="15"></svg> Clear
              </button>
            </p>
          }
        </div>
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
            @if (country()) {
              <p class="kd-empty__title">No questions from {{ meta.countryName(country()) }} yet.</p>
              <p>Ask one above and it will be the first to land there, or <button type="button" class="kd-link" (click)="setCountry('')">look at every country</button>.</p>
            } @else {
              <p class="kd-empty__title">No questions here yet.</p>
              <p>Be the first to ask — strangers love a good question.</p>
            }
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
  private readonly room = inject(RoomService);
  readonly meta = inject(MetadataService);

  /** Focus the ask bar when opened from /perspectives/ask. */
  readonly focusAsk = input(false);
  readonly browse=input(false);
  private readonly askInput = viewChild.required<ElementRef<HTMLTextAreaElement>>('askInput');

  readonly limits = LIMITS;
  private readonly draft=inject(WorldDraft);
  readonly question=this.draft.question;
  readonly context = this.draft.context;
  readonly showContext = this.draft.showContext;
  readonly topic = this.draft.topic;
  readonly topicManual = this.draft.topicManual;
  readonly asking = signal(false);
  readonly askError = signal<string | null>(null);
  /** The asker's own country: required, and remembered after the first time. */
  readonly origin = this.draft.origin;
  /** Who should answer: a country code, or ANY. */
  readonly audience = this.draft.audience;
  readonly originMissing = signal(false);

  readonly questions = signal<PerspectiveQuestionSummary[]>([]);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly cursor = signal<string | null>(null);
  readonly filterTopic = signal('');
  readonly search = signal('');

  readonly country = signal('');
  readonly countryQuery = signal('');
  readonly comboOpen = signal(false);
  readonly activeIndex = signal(0);
  private readonly countryRows = signal<CountryCount[]>([]);
  readonly counts = computed(() => toCountMap(this.countryRows()));
  private readonly options = computed(() => countryOptions(this.meta.metadata()?.countries ?? [], this.counts()));
  readonly suggestions = computed(() => searchCountries(this.options(), this.countryQuery()));
  readonly topCountries = computed(() => this.options().filter((o) => o.count > 0).slice(0, 6));
  readonly caption = computed(() => {
    const code = this.country();
    if (code) return `Showing questions from ${this.meta.countryName(code)}.`;
    const total = totalQuestions(this.counts());
    if (total === 0) return 'Questions travel to kitchens, trams and night shifts in other countries.';
    const places = this.counts().size;
    return `${total} ${total === 1 ? 'question' : 'questions'} from ${places} ${places === 1 ? 'country' : 'countries'}. Spin the globe and tap a glowing one.`;
  });
  private readonly results = viewChild<ElementRef<HTMLElement>>('results');

  constructor() {
    effect(() => {
      if (this.focusAsk()) {
        queueMicrotask(() => this.askInput().nativeElement.focus({ preventScroll: true }));
      }
    });
  }

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch((err: unknown) => console.error('Could not load platform metadata', err));
    await Promise.all([this.load(), this.loadCountries()]);
  }

  topicIcon(code: string) {
    return iconFor(TOPIC_ICONS, code);
  }

  setOrigin(code: string): void {
    this.origin.set(code);
    this.originMissing.set(false);
    this.askError.set(null);
  }

  onType(value: string): void {
    value=value.replace(/[\r\n]+/g,' ');
    this.question.set(value);
    this.askError.set(null);
    if (!this.topicManual()) this.topic.set(guessTopic(value));
  }

  async loadCountries(): Promise<void> {
    try {
      this.countryRows.set(await this.api.countQuestionCountries());
    } catch (err) {
      // the globe just stays quiet; the country search and the list still work
      console.error('Could not load question counts by country', err);
    }
  }

  setCountry(code: string): void {
    this.country.set(code);
    this.countryQuery.set('');
    this.activeIndex.set(0);
    this.comboOpen.set(false);
    void this.load();
    if (code && window.matchMedia('(max-width: 900px)').matches) {
      this.results()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  onCountryType(value: string): void {
    this.countryQuery.set(value);
    this.activeIndex.set(0);
    this.comboOpen.set(true);
  }

  moveActive(step: number, event: Event): void {
    event.preventDefault();
    this.comboOpen.set(true);
    const count = this.suggestions().length;
    if (count > 0) this.activeIndex.update((i) => (i + step + count) % count);
  }

  pickActive(event: Event): void {
    const choice = this.suggestions()[this.activeIndex()];
    if (!this.comboOpen() || !choice) return;
    event.preventDefault();
    this.setCountry(choice.code);
  }

  onComboFocusOut(event: FocusEvent): void {
    const box = event.currentTarget as HTMLElement;
    if (!box.contains(event.relatedTarget as Node | null)) this.comboOpen.set(false);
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

  readonly answerFormat = this.draft.answerFormat;

  async ask(): Promise<void> {
    if (this.asking()) return;
    const issue=this.answerFormat.validate();
    if(issue){ this.askError.set(issue);return; }
    const raw = this.question().trim();
    const tone = readTone(raw);
    if (tone.harsh) {
      this.askError.set(tone.label);
      return;
    }
    if (!this.origin()) {
      this.originMissing.set(true);
      this.askError.set('Choose your country first — strangers see where a question comes from.');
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
      const origin = this.origin();
      const audience = this.audience();
      const created = await this.api.createQuestion({
        options:this.answerFormat.options, multiple:this.answerFormat.multiple,
        title,
        context,
        category: this.topic(),
        countryPreference: audience,
        originCountry: origin,
      });
      this.push.offerAfterInteraction();
      this.answerFormat.reset();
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
        poll: created.poll,
        title: created.title,
        context: context ?? null,
        category: created.category,
        countryPreference: audience,
        originCountry: origin,
        answerCount: 0,
        isOwn: true,
        savedPublicId: null,
        createdAt: created.createdAt,
      };
      this.questions.update((list) => [summary, ...list]);
      this.bumpCountry(origin);
      this.room.pin(questionItem(summary, true));
      const to = audience === 'ANY' ? 'anyone, anywhere' : this.meta.countryName(audience);
      this.toast.show({
        tone: 'success',
        title: `Sent from ${this.meta.countryName(origin)} to ${to}`,
        message: 'Answers will arrive in your mailbox.',
      });
    } catch (err) {
      this.askError.set(extractErrorMessage(err, 'Could not send your question.'));
    } finally {
      this.asking.set(false);
    }
  }

  private bumpCountry(code: string): void {
    this.countryRows.update((rows) =>
      rows.some((r) => r.country === code)
        ? rows.map((r) => (r.country === code ? { ...r, count: r.count + 1 } : r))
        : [...rows, { country: code, count: 1 }],
    );
  }

  open(publicId: string): void {
    void this.router.navigate(['/perspectives', publicId]);
  }

  private filters() {
    return { category: this.filterTopic() || undefined, country: this.country() || undefined, search: this.search(), limit: PAGE };
  }
}
