import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideArrowRight,
  LucideBookmark,
  LucideCircleCheck,
  LucideDynamicIcon,
  LucideHeart,
  LucideHourglass,
  LucideMailOpen,
  LucidePlus,
  LucideSearch,
  LucideX,
} from '@lucide/angular';
import { LETTER_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import { nextCursor } from '../../core/kindred/wall';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { PublicLetterSummary } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

const PAGE = 12;
/** How long the envelope gets to open before the letter appears, so the animation is never cut short. */
const OPEN_MS = 1250;

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

@Component({
  selector: 'kd-letters-read',
  standalone: true,
  imports: [
    FormsModule,
    RelativeTimePipe,
    LucideDynamicIcon,
    LucideArrowRight,
    LucideBookmark,
    LucideCircleCheck,
    LucideHeart,
    LucideHourglass,
    LucideMailOpen,
    LucidePlus,
    LucideSearch,
    LucideX,
  ],
  template: `
    <div class="room-split">
      <div class="room-copy">
        <h3 class="room-h3">A letter is <em>waiting</em> for you.</h3>
        <p>Strangers write letters without knowing who will read them. Open one — it’s yours to keep, and you can write back if they said yes.</p>
        <ul class="room-ticks">
          <li><svg lucideCircleCheck class="kd-ic" [size]="22"></svg> Every letter is checked before it travels</li>
          <li><svg lucideCircleCheck class="kd-ic" [size]="22"></svg> No names, no profiles, no follower counts</li>
          <li><svg lucideCircleCheck class="kd-ic" [size]="22"></svg> Write back only if the writer allowed replies</li>
        </ul>
      </div>

      <div class="env-card">
        <button
          type="button"
          class="lt-env"
          [class.is-opening]="opening()"
          [disabled]="receiving()"
          aria-label="Open a stranger’s letter"
          (click)="receive()"
        >
          <span class="lt-env__float" aria-hidden="true">
            <span class="lt-env__glow"></span>
            <span class="lt-env__body"></span>
            <span class="lt-env__paper">
              <i></i><i></i><i></i><i></i>
              <svg lucideHeart class="kd-ic" [size]="16"></svg>
            </span>
            <span class="lt-env__front"></span>
            <span class="lt-env__flap"></span>
            <span class="lt-env__seal"><svg lucideHeart class="kd-ic" [size]="22"></svg></span>
            <span class="lt-env__sparks">
              @for (a of sparks; track a) {
                <i [style.--a.deg]="a"></i>
              }
            </span>
          </span>
          <span class="lt-env__floor" aria-hidden="true"></span>
        </button>
        <p class="lt-env__hint" [class.is-gone]="opening()">Tap the envelope to open a letter</p>
        <p class="env-card__count">
          @if (pending() > 0) {
            <b>{{ pending() }}</b> {{ pending() === 1 ? 'letter is' : 'letters are' }} waiting for a reader
          } @else {
            Letters arrive all day from everywhere
          }
        </p>
        <div class="kd-chips" role="group" aria-label="What kind of letter?">
          <button type="button" class="kd-chip" [attr.aria-pressed]="!receiveCategory()" (click)="receiveCategory.set('')">Any</button>
          @for (c of meta.metadata()?.letterCategories ?? []; track c.code) {
            <button type="button" class="kd-chip" [attr.aria-pressed]="receiveCategory() === c.code" (click)="receiveCategory.set(c.code)">
              <svg [lucideIcon]="letterIcon(c.code)" class="kd-ic" [size]="16"></svg> {{ c.label }}
            </button>
          }
        </div>
        <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="receiving()" (click)="receive()">
          <svg lucideMailOpen class="kd-ic" [size]="20"></svg> {{ receiving() ? 'Opening the mailbag…' : 'Open a stranger’s letter' }}
        </button>
        @if (waiting()) {
          <p class="kd-done" role="status">
            <svg lucideHourglass class="kd-ic" [size]="20"></svg>
            No letter matched just now. The next one will land in your mailbox — we’ll let you know.
          </p>
        }
      </div>
    </div>

    <div class="read-list">
      <div class="read-list__head">
        <h4 class="room-h4">Open letters from everywhere</h4>
        <form class="kd-search" role="search" (ngSubmit)="applyFilters()">
          <svg lucideSearch class="kd-ic" [size]="20"></svg>
          <input
            type="search"
            name="q"
            aria-label="Search open letters"
            placeholder="Search letters…"
            maxlength="80"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
          />
          @if (search()) {
            <button type="button" class="kd-search__clear" aria-label="Clear search" (click)="search.set(''); applyFilters()">
              <svg lucideX [size]="16"></svg>
            </button>
          }
        </form>
      </div>
      <div class="read-list__filters">
        <div class="kd-chips" role="group" aria-label="Filter by stamp">
          <button type="button" class="kd-chip" [attr.aria-pressed]="!category()" (click)="setCategory('')">All</button>
          @for (c of meta.metadata()?.letterCategories ?? []; track c.code) {
            <button type="button" class="kd-chip" [attr.aria-pressed]="category() === c.code" (click)="setCategory(c.code)">{{ c.label }}</button>
          }
        </div>
        <label class="kd-select">
          <span class="visually-hidden">From country</span>
          <select [ngModel]="country()" (ngModelChange)="country.set($event); applyFilters()" aria-label="Letters from country">
            <option value="ANY">From anywhere</option>
            @for (c of countries(); track c.code) {
              <option [value]="c.code">{{ c.name }}</option>
            }
          </select>
        </label>
      </div>

      @if (loading()) {
        <div class="post-grid" aria-busy="true">
          @for (s of [0, 1, 2]; track s) {
            <div class="postcard postcard--skeleton"><span></span><span></span><span></span></div>
          }
        </div>
      } @else if (letters().length === 0) {
        <div class="kd-empty">
          <p class="kd-empty__title">No open letters match that.</p>
          <p>Try another stamp or clear the search — or write the first one.</p>
          <button type="button" class="kd-btn kd-btn--ghost" (click)="room.go('letters', 'write', { replace: true })">
            <svg lucidePlus class="kd-ic" [size]="18"></svg> Write a letter
          </button>
        </div>
      } @else {
        <div class="post-grid">
          @for (letter of letters(); track letter.publicId; let i = $index) {
            <article class="postcard kd-tone-{{ (i % 4) + 1 }}">
              <button type="button" class="wall-card__hit" [attr.aria-label]="'Open letter: ' + letter.title" (click)="open(letter.publicId)"></button>
              <p class="postcard__meta">
                <svg [lucideIcon]="letterIcon(letter.category)" class="kd-ic" [size]="16"></svg>
                {{ meta.letterCategoryLabel(letter.category) }} · {{ letter.createdAt | relativeTime }}
              </p>
              <h5 class="postcard__title">{{ letter.title }}</h5>
              <p class="postcard__body">{{ letter.excerpt }}…</p>
              <p class="wall-card__foot">
                <span>{{ meta.countryName(letter.originCountry) }} · {{ letter.replyCount }} {{ letter.replyCount === 1 ? 'reply' : 'replies' }}</span>
                <span class="wall-card__acts">
                  <button
                    type="button"
                    class="wall-mini"
                    [attr.aria-pressed]="!!letter.savedPublicId"
                    [attr.aria-label]="letter.savedPublicId ? 'Remove from saved' : 'Save this letter'"
                    (click)="toggleSave(letter)"
                  >
                    <svg lucideBookmark class="kd-ic" [size]="18"></svg>
                  </button>
                  <span class="wall-card__go">Read <svg lucideArrowRight [size]="16"></svg></span>
                </span>
              </p>
            </article>
          }
        </div>
        @if (cursor()) {
          <div class="wall-more">
            <button type="button" class="kd-btn kd-btn--ghost" [disabled]="loadingMore()" (click)="loadMore()">
              {{ loadingMore() ? 'Loading…' : 'Show more letters' }}
            </button>
          </div>
        }
      }
    </div>
  `,
})
export class LettersReadComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly meta = inject(MetadataService);
  readonly room = inject(RoomService);

  readonly pending = signal(0);
  readonly receiveCategory = signal('');
  readonly receiving = signal(false);
  readonly opening = signal(false);
  readonly sparks = [-150, -105, -62, -20, 22, 64, 108, 152];
  readonly waiting = signal(false);

  readonly letters = signal<PublicLetterSummary[]>([]);
  readonly loading = signal(true);
  readonly loadingMore = signal(false);
  readonly cursor = signal<string | null>(null);
  readonly category = signal('');
  readonly country = signal('ANY');
  readonly search = signal('');
  readonly countries = computed(() => (this.meta.metadata()?.countries ?? []).filter((c) => c.code !== 'ANY'));

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch(() => null);
    void this.loadStats();
    await this.applyFilters();
  }

  letterIcon(code: string) {
    return iconFor(LETTER_ICONS, code);
  }

  setCategory(code: string): void {
    this.category.set(code);
    void this.applyFilters();
  }

  async applyFilters(): Promise<void> {
    this.loading.set(true);
    try {
      const page = await this.api.listPublicLetters(this.filters());
      this.letters.set(page);
      this.cursor.set(nextCursor(page, PAGE));
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not load letters', message: extractErrorMessage(err) });
    } finally {
      this.loading.set(false);
    }
  }

  async loadMore(): Promise<void> {
    const cursor = this.cursor();
    if (!cursor || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const page = await this.api.listPublicLetters({ ...this.filters(), cursor });
      this.letters.update((list) => [...list, ...page.filter((l) => !list.some((x) => x.publicId === l.publicId))]);
      this.cursor.set(nextCursor(page, PAGE));
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not load more letters', message: extractErrorMessage(err) });
    } finally {
      this.loadingMore.set(false);
    }
  }

  async receive(): Promise<void> {
    if (this.receiving()) return;
    this.receiving.set(true);
    this.opening.set(true);
    this.waiting.set(false);
    try {
      const [result] = await Promise.all([
        this.api.receiveLetter({
          category: this.receiveCategory() || undefined,
          countryPreference: 'ANY',
          waitIfEmpty: true,
        }),
        pause(prefersReducedMotion() ? 0 : OPEN_MS),
      ]);
      this.push.offerAfterInteraction();
      void this.loadStats();
      if (result.matched && result.letter) {
        this.toast.show({ tone: 'success', title: 'A stranger’s letter arrived', message: result.letter.title });
        await this.router.navigate(['/letters', result.letter.publicId]);
      } else {
        this.waiting.set(true);
      }
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not open the mailbag', message: extractErrorMessage(err) });
    } finally {
      this.receiving.set(false);
      this.opening.set(false);
    }
  }

  open(publicId: string): void {
    void this.router.navigate(['/letters', publicId]);
  }

  async toggleSave(letter: PublicLetterSummary): Promise<void> {
    try {
      const savedPublicId = letter.savedPublicId
        ? (await this.api.removeSavedMoment(letter.savedPublicId), null)
        : (await this.api.saveMoment('LETTER', letter.publicId)).savedPublicId;
      this.letters.update((list) => list.map((l) => (l.publicId === letter.publicId ? { ...l, savedPublicId } : l)));
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not update saved', message: extractErrorMessage(err) });
    }
  }

  private filters() {
    return {
      category: this.category() || undefined,
      country: this.country(),
      search: this.search(),
      limit: PAGE,
    };
  }

  private async loadStats(): Promise<void> {
    try {
      this.pending.set((await this.api.getLetterQueueStats()).pendingStrangerLetters);
    } catch {
      this.pending.set(0);
    }
  }
}
