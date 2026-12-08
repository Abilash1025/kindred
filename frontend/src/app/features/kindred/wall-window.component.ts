import { Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { LucideArrowUp, LucideDynamicIcon, LucideEarth, LucideHandHeart, LucideMail, LucideMailOpen, LucideMapPin, LucideRefreshCw } from '@lucide/angular';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';
import { type HeroCard, type HeroKind, buildHeroQueue, filterHeroCards, searchWords, shuffled } from '../../core/kindred/hero-cards';
import { assertNever } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { letterToCard, questionToCard, requestToCard } from '../../core/kindred/wall-cards';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { CountryPickerComponent } from '../../shared/components/country-picker.component';
import { SheetComponent } from '../../shared/components/sheet.component';
import { WALL_KINDS } from './wall-kinds';
import { WallSearchComponent } from './wall-search.component';

type LoadState = 'loading' | 'ready' | 'error';

const LETTER_LIMIT = 50;
const QUESTION_LIMIT = 30;

/**
 * The whole wall in one window, the same size as the four doors: every letter, question and kindness request as a
 * grid of big, medium and small cards, with kind words and envelopes between them. It has the same filters as the wall
 * on the page, and a pill that stays on screen to go back.
 */
@Component({
  selector: 'kd-wall-window',
  standalone: true,
  imports: [
    SheetComponent,
    CountryPickerComponent,
    WallSearchComponent,
    LucideDynamicIcon,
    LucideArrowUp,
    LucideEarth,
    LucideHandHeart,
    LucideMail,
    LucideMailOpen,
    LucideMapPin,
    LucideRefreshCw,
  ],
  template: `
    <kd-sheet [xl]="true" [open]="open()" label="The wall" (closed)="open.set(false)">
      <div class="mm" data-tone="navy">
        <header class="mm__head">
          <span class="mm__mark" aria-hidden="true"><svg lucideMailOpen class="kd-ic" [size]="22"></svg></span>
          <div class="mm__titles">
            <h2 class="mm__title">The wall</h2>
            <p class="mm__sub">{{ subtitle() }}</p>
          </div>
        </header>

        <div class="mm__main ww">
          <div class="ww__filters">
            <div class="kd-chips" role="group" aria-label="What is on the wall">
              @for (k of kinds; track k.id) {
                <button type="button" class="kd-chip" [attr.aria-pressed]="kind() === k.id" (click)="kind.set(k.id)">
                  <svg [lucideIcon]="k.icon" class="kd-ic" [size]="16"></svg> {{ k.label }}
                </button>
              }
            </div>
            <div class="ww__fields">
              <kd-wall-search class="ww__search" [(value)]="query" />
              <div class="ww__country">
                <kd-country-picker
                  label="Show only one country"
                  placeholder="Every country"
                  anywhereLabel="Every country"
                  [anywhere]="true"
                  [value]="picked()"
                  (valueChange)="picked.set($event)"
                />
              </div>
            </div>
          </div>

          @switch (state()) {
            @case ('loading') {
              <div class="ww__grid" aria-busy="true">
                @for (n of skeletons; track n) {
                  <span class="ww-card ww-card--skeleton" [style.height.px]="90 + (n % 4) * 34"></span>
                }
              </div>
            }
            @case ('error') {
              <div class="ww__empty">
                <p>The wall could not be reached just now.</p>
                <button type="button" class="kd-btn kd-btn--ghost" (click)="load()">
                  <svg lucideRefreshCw class="kd-ic" [size]="17"></svg> Try again
                </button>
              </div>
            }
            @case ('ready') {
              @if (count() === 0) {
                <div class="ww__empty">
                  <p>{{ searching() ? 'No card says that yet. Try other words, or clear the search.' : 'Nothing matches that yet. Try another kind, or every country.' }}</p>
                </div>
              } @else {
                <div class="ww__grid">
                  @for (item of items(); track item.id) {
                    @switch (item.kind) {
                      @case ('letter') {
                        <button type="button" class="ww-card ww-card--letter" (click)="openCard(item)">
                          <span class="hr-kind"><svg lucideMail class="kd-ic" [size]="13"></svg> {{ item.stamp }}</span>
                          <b class="ww-title">{{ item.title }}</b>
                          <span class="ww-hand">{{ item.body }}</span>
                          <span class="hr-foot"><svg lucideMapPin class="kd-ic" [size]="13"></svg> {{ item.place }}</span>
                        </button>
                      }
                      @case ('question') {
                        <button type="button" class="ww-card ww-card--question" (click)="openCard(item)">
                          <span class="hr-kind"><svg lucideEarth class="kd-ic" [size]="13"></svg> Question</span>
                          <b class="ww-title ww-title--q">{{ item.title }}</b>
                          <span class="hr-foot"><svg lucideMapPin class="kd-ic" [size]="13"></svg> {{ item.place }} · {{ item.answers }} {{ item.answers === 1 ? 'answer' : 'answers' }}</span>
                        </button>
                      }
                      @case ('request') {
                        <button type="button" class="ww-card ww-card--request" (click)="openCard(item)">
                          <span class="hr-kind"><svg lucideHandHeart class="kd-ic" [size]="13"></svg> Could use warmth</span>
                          <span class="ww-hand ww-hand--big">“{{ item.note }}”</span>
                          <span class="hr-foot">{{ item.label }}</span>
                        </button>
                      }
                      @case ('word') {
                        <span class="ww-word" [attr.data-tone]="tone(item.id)">{{ item.text }}</span>
                      }
                      @case ('bubble') {
                        <button
                          type="button"
                          class="ww-bubble"
                          [attr.data-tone]="tone(item.id)"
                          aria-label="Open a surprise envelope"
                          (click)="openEnvelope()"
                        >
                          <svg lucideMail class="kd-ic" [size]="22"></svg>
                        </button>
                      }
                      @default {
                        <span hidden>{{ unreachable(item) }}</span>
                      }
                    }
                  }
                </div>
              }
            }
          }

          <div class="ww__foot">
            <button type="button" class="ww__pill" (click)="open.set(false)">
              <span>Back to the wall <em>· {{ count() }} {{ count() === 1 ? 'card' : 'cards' }}</em></span>
              <b aria-hidden="true"><svg lucideArrowUp class="kd-ic" [size]="18"></svg></b>
            </button>
          </div>
        </div>
      </div>
    </kd-sheet>
  `,
})
export class WallWindowComponent {
  private readonly api = inject(KindredApiService);
  private readonly meta = inject(MetadataService);
  private readonly router = inject(Router);
  private readonly room = inject(RoomService);
  private readonly envelopes = inject(EnvelopeSurpriseService);

  readonly open = model(false);
  /** The same two filters as the wall on the page: changing one here changes it there. */
  readonly kind = model<HeroKind>('all');
  readonly picked = model('');
  /** Words to find on the cards; searching never fetches again, it looks through what is already here. */
  readonly query = model('');
  readonly words = input.required<readonly string[]>();

  readonly kinds = WALL_KINDS;
  readonly skeletons = Array.from({ length: 12 }, (_, i) => i);
  readonly state = signal<LoadState>('loading');
  /** Every real card for the kind and country picked, in a steady order. */
  private readonly real = signal<readonly HeroCard[]>([]);
  private readonly wordCards = signal<readonly HeroCard[]>([]);
  readonly searching = computed(() => searchWords(this.query()).length > 0);
  /** The cards that say what was searched for. */
  private readonly found = computed(() => filterHeroCards(this.real(), 'all', '', this.query()));
  readonly count = computed(() => this.found().length);
  /** With any filter or search only the matching cards show; with none they are mixed with kind words and envelopes. */
  private readonly narrowed = computed(() => this.kind() !== 'all' || (this.picked() !== '' && this.picked() !== 'ANY') || this.searching());
  readonly items = computed<readonly HeroCard[]>(() => buildHeroQueue(this.found(), this.wordCards(), this.narrowed()));
  readonly subtitle = computed(() => {
    if (this.state() !== 'ready') return 'Letters, questions and kind requests from strangers';
    if (this.count() === 0) return this.searching() ? 'No card says that yet' : 'Nothing here for this filter yet';
    if (!this.searching()) return `${this.count()} on the wall right now`;
    return `${this.count()} ${this.count() === 1 ? 'card says' : 'cards say'} “${this.query()}”`;
  });

  private serial = 0;

  constructor() {
    // Opening the window, or changing a filter while it is open, fetches the matching cards.
    effect(() => {
      if (!this.open()) return;
      this.kind();
      this.picked();
      untracked(() => void this.load());
    });
  }

  async load(): Promise<void> {
    const serial = ++this.serial;
    const kind = this.kind();
    const country = this.picked() === 'ANY' ? '' : this.picked();
    this.state.set('loading');
    try {
      await this.meta.load();
      const [letters, questions, summary] = await Promise.all([
        kind === 'all' || kind === 'letter' ? this.api.listPublicLetters({ limit: LETTER_LIMIT, country }) : [],
        kind === 'all' || kind === 'question' ? this.api.listQuestions({ limit: QUESTION_LIMIT, country }) : [],
        (kind === 'all' || kind === 'request') && !country ? this.api.getKindnessSummary().catch(() => null) : null,
      ]);
      // A newer filter was picked while this one was loading: its answer is the one that counts.
      if (serial !== this.serial) return;
      const real = filterHeroCards(
        [
          ...letters.map((l) => letterToCard(this.meta, l)),
          ...questions.map((q) => questionToCard(this.meta, q)),
          ...(summary?.openRequests ?? []).map((r) => requestToCard(this.meta, r)),
        ],
        kind,
        country,
      );
      this.wordCards.set(shuffled(this.words().map<HeroCard>((text, i) => ({ kind: 'word', id: `w${i}`, text }))));
      this.real.set(shuffled(real));
      this.state.set('ready');
    } catch (err) {
      if (serial !== this.serial) return;
      console.warn('[kindred] the whole wall could not be loaded', err);
      this.state.set('error');
    }
  }

  /** A card opens its own window; the wall steps aside so the two do not stack. */
  openCard(card: HeroCard): void {
    switch (card.kind) {
      case 'letter':
        this.open.set(false);
        void this.router.navigate(['/letters', card.id]);
        break;
      case 'question':
        this.open.set(false);
        void this.router.navigate(['/perspectives', card.id]);
        break;
      case 'request':
        this.open.set(false);
        this.room.openRequest({ publicId: card.id, category: card.category, promptNote: card.promptNote });
        break;
      case 'word':
      case 'bubble':
        break;
      default:
        assertNever(card);
    }
  }

  /** Envelope icons in the grid open the same surprise reveal as the falling rain. */
  openEnvelope(): void {
    this.envelopes.open(this.found(), () => this.open.set(false));
  }

  /** One of five colours, the same every time for the same word. */
  tone(id: string): number {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return (h % 5) + 1;
  }

  protected unreachable(card: never): never {
    return assertNever(card);
  }
}
