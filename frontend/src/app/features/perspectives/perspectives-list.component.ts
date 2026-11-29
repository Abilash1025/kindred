import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideBookmark, LucideGlobe, LucidePlus, LucideSearch } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { PerspectiveQuestionSummary } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-perspectives-list',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    RelativeTimePipe,
    LucideGlobe,
    LucidePlus,
    LucideBookmark,
    LucideSearch,
  ],
  template: `
    <div class="container py-5">
      <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-end gap-3 mb-4">
        <div>
          <div class="knd-eyebrow mb-1">Borrow My Perspective</div>
          <h1 class="display-6 fw-bold mb-1">Ask the world. Listen generously.</h1>
          <p class="knd-muted mb-0">
            Explore honest questions about culture, life, work, and growth—answered by real
            strangers from different backgrounds.
          </p>
        </div>
        <a routerLink="/perspectives/ask" class="btn knd-btn-cta d-inline-flex align-items-center gap-2 flex-shrink-0">
          <svg lucidePlus [size]="17"></svg>
          <span>Ask a question</span>
        </a>
      </div>

      <!-- Filters -->
      <section class="knd-card knd-bg-warm p-3 p-md-4 border-0 mb-4">
        <div class="row g-2 align-items-end">
          <div class="col-md-5">
            <label for="persp-search" class="form-label small fw-semibold">Search questions</label>
            <div class="input-group">
              <span class="input-group-text bg-white">
                <svg lucideSearch [size]="16" class="knd-muted"></svg>
              </span>
              <input
                id="persp-search"
                type="search"
                class="form-control"
                [ngModel]="search()"
                (ngModelChange)="search.set($event)"
                (keyup.enter)="loadQuestions()"
                placeholder="Search topics or curiosity..."
              />
            </div>
          </div>

          <div class="col-6 col-md-3">
            <label for="persp-cat" class="form-label small fw-semibold">Category</label>
            <select
              id="persp-cat"
              class="form-select"
              [ngModel]="category()"
              (ngModelChange)="category.set($event); loadQuestions()"
            >
              <option value="">All categories</option>
              @for (cat of meta.metadata()?.perspectiveCategories ?? []; track cat.code) {
                <option [value]="cat.code">{{ cat.label }}</option>
              }
            </select>
          </div>

          <div class="col-6 col-md-2">
            <label for="persp-country" class="form-label small fw-semibold">Country</label>
            <select
              id="persp-country"
              class="form-select"
              [ngModel]="country()"
              (ngModelChange)="country.set($event); loadQuestions()"
            >
              @for (c of meta.metadata()?.countries ?? []; track c.code) {
                <option [value]="c.code">{{ c.name }}</option>
              }
            </select>
          </div>

          <div class="col-md-2 d-grid">
            <button type="button" class="btn knd-btn-plum" (click)="loadQuestions()">
              Filter
            </button>
          </div>
        </div>
      </section>

      @if (loading()) {
        <div class="row g-4">
          @for (sk of [1, 2, 3, 4]; track sk) {
            <div class="col-md-6">
              <div class="knd-card p-4 placeholder-glow">
                <span class="placeholder col-4 mb-3"></span>
                <span class="placeholder col-11 mb-2"></span>
                <span class="placeholder col-8"></span>
              </div>
            </div>
          }
        </div>
      } @else if (questions().length === 0) {
        <div class="knd-card knd-bg-warm p-5 text-center border-0">
          <svg lucideGlobe [size]="28" class="mb-2" style="color: var(--knd-teal);"></svg>
          <h2 class="h5 fw-bold mb-2">No questions found for those filters</h2>
          <p class="small knd-muted mb-3">Reset the filters or start a new conversation with the world.</p>
          <div class="d-flex justify-content-center gap-2">
            <button type="button" class="btn btn-sm knd-btn-outline-plum" (click)="resetFilters()">
              Reset filters
            </button>
            <a routerLink="/perspectives/ask" class="btn btn-sm knd-btn-plum">Ask a question</a>
          </div>
        </div>
      } @else {
        <div class="row g-4">
          @for (q of questions(); track q.publicId) {
            <div class="col-md-6">
              <article class="knd-card knd-card-interactive p-4 h-100 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
                  <div class="d-flex align-items-center gap-2">
                    <span class="knd-badge-teal">{{ meta.perspectiveCategoryLabel(q.category) }}</span>
                    @if (q.countryPreference && q.countryPreference !== 'ANY') {
                      <span class="knd-badge-plum">
                        Seeking: {{ meta.countryName(q.countryPreference) }}
                      </span>
                    }
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm btn-link p-0"
                    [attr.aria-label]="q.savedPublicId ? 'Remove saved question' : 'Save question'"
                    (click)="toggleSave(q)"
                  >
                    <svg
                      lucideBookmark
                      [size]="16"
                      [style.color]="q.savedPublicId ? 'var(--knd-orange)' : 'var(--knd-ink-muted)'"
                      [style.fill]="q.savedPublicId ? 'var(--knd-orange)' : 'none'"
                    ></svg>
                  </button>
                </div>

                <h2 class="h5 fw-bold mb-2">
                  <a
                    [routerLink]="['/perspectives', q.publicId]"
                    class="text-decoration-none"
                    style="color: var(--knd-plum);"
                  >
                    {{ q.title }}
                  </a>
                </h2>

                @if (q.context) {
                  <p class="small knd-muted flex-grow-1 mb-3">{{ q.context.slice(0, 175) }}</p>
                } @else {
                  <div class="flex-grow-1"></div>
                }

                <div
                  class="d-flex justify-content-between align-items-center small pt-2 border-top"
                  style="border-color: var(--knd-border) !important;"
                >
                  <span class="knd-muted">
                    {{ meta.countryName(q.originCountry) }} · {{ q.createdAt | relativeTime }}
                  </span>
                  <a
                    [routerLink]="['/perspectives', q.publicId]"
                    class="fw-semibold text-decoration-none"
                    style="color: var(--knd-plum);"
                  >
                    {{ q.answerCount }} {{ q.answerCount === 1 ? 'perspective' : 'perspectives' }} →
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
export class PerspectivesListComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly questions = signal<PerspectiveQuestionSummary[]>([]);
  readonly category = signal('');
  readonly country = signal('ANY');
  readonly search = signal('');

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    await this.loadQuestions();
  }

  async loadQuestions(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.api.listQuestions({
        category: this.category() || undefined,
        country: this.country() || undefined,
        search: this.search().trim() || undefined,
      });
      this.questions.set(list);
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not load questions',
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
    void this.loadQuestions();
  }

  async toggleSave(q: PerspectiveQuestionSummary): Promise<void> {
    try {
      if (q.savedPublicId) {
        await this.api.removeSavedMoment(q.savedPublicId);
        this.questions.update((items) =>
          items.map((i) => (i.publicId === q.publicId ? { ...i, savedPublicId: null } : i)),
        );
      } else {
        const res = await this.api.saveMoment('PERSPECTIVE_QUESTION', q.publicId);
        this.questions.update((items) =>
          items.map((i) =>
            i.publicId === q.publicId ? { ...i, savedPublicId: res.savedPublicId } : i,
          ),
        );
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Save failed',
        message: extractErrorMessage(err),
      });
    }
  }
}
