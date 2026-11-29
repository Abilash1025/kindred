import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideBookmark,
  LucideFeather,
  LucideMail,
  LucideSearch,
  LucideSparkles,
} from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { PublicLetterSummary, ReceiveLetterResult } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-letters-list',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    RelativeTimePipe,
    LucideMail,
    LucideFeather,
    LucideBookmark,
    LucideSearch,
    LucideSparkles,
  ],
  template: `
    <div class="container py-5">
      <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-end gap-3 mb-4">
        <div>
          <div class="knd-eyebrow mb-1">Letters Across the World</div>
          <h1 class="display-6 fw-bold mb-1">Open letters &amp; quiet correspondence</h1>
          <p class="knd-muted mb-0">
            Receive an anonymous letter waiting in the stranger queue, or read open letters shared
            with the world.
          </p>
        </div>
        <a routerLink="/letters/write" class="btn knd-btn-cta d-inline-flex align-items-center gap-2 flex-shrink-0">
          <svg lucideFeather [size]="17"></svg>
          <span>Write a letter</span>
        </a>
      </div>

      <!-- Stranger Delivery Queue Card -->
      <section class="knd-card knd-bg-warm p-4 p-lg-5 mb-5 border-0">
        <div class="row align-items-center g-4">
          <div class="col-lg-6">
            <div class="knd-badge-plum mb-2">
              <svg lucideMail [size]="14"></svg>
              <span>Private Stranger Mailbox</span>
            </div>
            <h2 class="h4 fw-bold mb-2">Open a letter waiting for someone</h2>
            <p class="small knd-muted mb-2">
              @if (pendingStrangerCount() > 0) {
                <span>
                  There {{ pendingStrangerCount() === 1 ? 'is' : 'are' }} currently
                  <strong>{{ pendingStrangerCount() }}</strong> undelivered stranger letter(s)
                  waiting in the delivery queue.
                </span>
              } @else {
                <span>
                  The delivery queue is currently quiet. Request a match to wait in line for the next
                  real stranger who sends a private letter.
                </span>
              }
            </p>
          </div>

          <div class="col-lg-6">
            <div class="row g-2 align-items-end">
              <div class="col-sm-5">
                <label for="recv-cat" class="form-label small fw-semibold mb-1">Topic (optional)</label>
                <select
                  id="recv-cat"
                  class="form-select form-select-sm"
                  [ngModel]="receiveCategory()"
                  (ngModelChange)="receiveCategory.set($event)"
                >
                  <option value="">Any topic</option>
                  @for (cat of meta.metadata()?.letterCategories ?? []; track cat.code) {
                    <option [value]="cat.code">{{ cat.label }}</option>
                  }
                </select>
              </div>
              <div class="col-sm-4">
                <label for="recv-country" class="form-label small fw-semibold mb-1">Origin</label>
                <select
                  id="recv-country"
                  class="form-select form-select-sm"
                  [ngModel]="receiveCountry()"
                  (ngModelChange)="receiveCountry.set($event)"
                >
                  @for (country of meta.metadata()?.countries ?? []; track country.code) {
                    <option [value]="country.code">{{ country.name }}</option>
                  }
                </select>
              </div>
              <div class="col-sm-3 d-grid">
                <button
                  type="button"
                  class="btn btn-sm knd-btn-plum"
                  [disabled]="receiving()"
                  (click)="onReceiveStrangerLetter()"
                >
                  {{ receiving() ? 'Opening…' : 'Open one' }}
                </button>
              </div>
            </div>

            @if (receiveResult(); as rr) {
              @if (!rr.matched) {
                <div class="alert alert-light border mt-3 mb-0 small">
                  No undelivered private letter matched right now. Your session is now waiting in the
                  queue so the next matching letter arrives directly in your
                  <a routerLink="/inbox" style="color: var(--knd-plum);">Inbox</a>.
                </div>
              }
            }
          </div>
        </div>
      </section>

      <!-- Public Letters Filters -->
      <section class="mb-4">
        <div class="row g-2 align-items-end">
          <div class="col-md-5">
            <label for="filter-search" class="form-label small fw-semibold">Search public letters</label>
            <div class="input-group">
              <span class="input-group-text bg-white">
                <svg lucideSearch [size]="16" class="knd-muted"></svg>
              </span>
              <input
                id="filter-search"
                type="search"
                class="form-control"
                [ngModel]="search()"
                (ngModelChange)="search.set($event)"
                (keyup.enter)="loadPublicLetters()"
                placeholder="Search title or words..."
              />
            </div>
          </div>

          <div class="col-6 col-md-3">
            <label for="filter-category" class="form-label small fw-semibold">Category</label>
            <select
              id="filter-category"
              class="form-select"
              [ngModel]="category()"
              (ngModelChange)="category.set($event); loadPublicLetters()"
            >
              <option value="">All categories</option>
              @for (cat of meta.metadata()?.letterCategories ?? []; track cat.code) {
                <option [value]="cat.code">{{ cat.label }}</option>
              }
            </select>
          </div>

          <div class="col-6 col-md-2">
            <label for="filter-country" class="form-label small fw-semibold">Country</label>
            <select
              id="filter-country"
              class="form-select"
              [ngModel]="country()"
              (ngModelChange)="country.set($event); loadPublicLetters()"
            >
              @for (c of meta.metadata()?.countries ?? []; track c.code) {
                <option [value]="c.code">{{ c.name }}</option>
              }
            </select>
          </div>

          <div class="col-md-2 d-grid">
            <button type="button" class="btn knd-btn-outline-plum" (click)="loadPublicLetters()">
              Apply filters
            </button>
          </div>
        </div>
      </section>

      <!-- Public Letters Grid -->
      @if (loading()) {
        <div class="row g-4">
          @for (item of [1, 2, 3, 4, 5, 6]; track item) {
            <div class="col-md-6 col-lg-4">
              <div class="knd-card p-4 placeholder-glow">
                <span class="placeholder col-4 mb-3"></span>
                <span class="placeholder col-10 mb-2"></span>
                <span class="placeholder col-12 mb-1"></span>
                <span class="placeholder col-8"></span>
              </div>
            </div>
          }
        </div>
      } @else if (letters().length === 0) {
        <div class="knd-card knd-bg-warm p-5 text-center">
          <svg lucideSparkles [size]="28" class="mb-2" style="color: var(--knd-plum);"></svg>
          <h2 class="h5 fw-bold mb-2">No public letters match those filters</h2>
          <p class="small knd-muted mb-3">
            Try clearing your filters or write an open letter for others to discover.
          </p>
          <div class="d-flex justify-content-center gap-2">
            <button type="button" class="btn btn-sm knd-btn-outline-plum" (click)="resetFilters()">
              Reset filters
            </button>
            <a routerLink="/letters/write" class="btn btn-sm knd-btn-plum">Write a letter</a>
          </div>
        </div>
      } @else {
        <div class="row g-4">
          @for (letter of letters(); track letter.publicId) {
            <div class="col-md-6 col-lg-4">
              <article class="knd-letter-sheet p-4 h-100 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
                  <span class="knd-badge-plum">{{ meta.letterCategoryLabel(letter.category) }}</span>
                  <div class="d-flex align-items-center gap-2">
                    <span class="small knd-muted">{{ letter.createdAt | relativeTime }}</span>
                    <button
                      type="button"
                      class="btn btn-sm btn-link p-0"
                      [attr.aria-label]="letter.savedPublicId ? 'Remove saved letter' : 'Save letter'"
                      (click)="toggleSave(letter)"
                    >
                      <svg
                        lucideBookmark
                        [size]="16"
                        [style.color]="letter.savedPublicId ? 'var(--knd-orange)' : 'var(--knd-ink-muted)'"
                        [style.fill]="letter.savedPublicId ? 'var(--knd-orange)' : 'none'"
                      ></svg>
                    </button>
                  </div>
                </div>

                <h2 class="h5 fw-bold mb-2">
                  <a
                    [routerLink]="['/letters', letter.publicId]"
                    class="text-decoration-none"
                    style="color: var(--knd-plum);"
                  >
                    {{ letter.title }}
                  </a>
                </h2>

                <p class="small knd-muted flex-grow-1 mb-3">{{ letter.excerpt }}…</p>

                <div
                  class="d-flex justify-content-between align-items-center small pt-2 border-top"
                  style="border-color: var(--knd-border) !important;"
                >
                  <span class="knd-muted">
                    {{ meta.countryName(letter.originCountry) }} · {{ letter.replyCount }}
                    {{ letter.replyCount === 1 ? 'reply' : 'replies' }}
                  </span>
                  <a
                    [routerLink]="['/letters', letter.publicId]"
                    class="fw-semibold text-decoration-none"
                    style="color: var(--knd-teal);"
                  >
                    Read →
                  </a>
                </div>
              </article>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class LettersListComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly letters = signal<PublicLetterSummary[]>([]);
  readonly pendingStrangerCount = signal(0);

  readonly category = signal('');
  readonly country = signal('ANY');
  readonly search = signal('');

  readonly receiveCategory = signal('');
  readonly receiveCountry = signal('ANY');
  readonly receiving = signal(false);
  readonly receiveResult = signal<ReceiveLetterResult | null>(null);

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    await Promise.all([this.loadPublicLetters(), this.loadQueueStats()]);
  }

  async loadQueueStats(): Promise<void> {
    try {
      const stats = await this.api.getLetterQueueStats();
      this.pendingStrangerCount.set(stats.pendingStrangerLetters);
    } catch {
      // ignore quietly
    }
  }

  async loadPublicLetters(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.api.listPublicLetters({
        category: this.category() || undefined,
        country: this.country() || undefined,
        search: this.search().trim() || undefined,
      });
      this.letters.set(list);
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not load letters',
        message: extractErrorMessage(err),
      });
    } finally {
      this.loading.set(false);
    }
  }

  resetFilters(): void {
    this.category.set('');
    this.country.set('ANY');
    this.search.set('');
    void this.loadPublicLetters();
  }

  async onReceiveStrangerLetter(): Promise<void> {
    this.receiving.set(true);
    this.receiveResult.set(null);
    try {
      const result = await this.api.receiveLetter({
        category: this.receiveCategory() || undefined,
        countryPreference: this.receiveCountry() || 'ANY',
        waitIfEmpty: true,
      });
      this.receiveResult.set(result);
      await this.loadQueueStats();
      this.push.offerAfterInteraction();

      if (result.matched && result.letter) {
        this.toast.show({
          tone: 'success',
          title: 'A stranger’s letter arrived',
          message: result.letter.title,
        });
        await this.router.navigate(['/letters', result.letter.publicId]);
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not check queue',
        message: extractErrorMessage(err),
      });
    } finally {
      this.receiving.set(false);
    }
  }

  async toggleSave(letter: PublicLetterSummary): Promise<void> {
    try {
      if (letter.savedPublicId) {
        await this.api.removeSavedMoment(letter.savedPublicId);
        this.letters.update((items) =>
          items.map((i) => (i.publicId === letter.publicId ? { ...i, savedPublicId: null } : i)),
        );
      } else {
        const res = await this.api.saveMoment('LETTER', letter.publicId);
        this.letters.update((items) =>
          items.map((i) =>
            i.publicId === letter.publicId ? { ...i, savedPublicId: res.savedPublicId } : i,
          ),
        );
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not update Saved Moments',
        message: extractErrorMessage(err),
      });
    }
  }
}
