import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBookmark, LucideX } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { SavedMomentsResponse } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-saved-moments',
  standalone: true,
  imports: [RouterLink, RelativeTimePipe, LucideBookmark, LucideX],
  template: `
    <div class="container py-5" style="max-width: 60rem;">
      <div class="mb-4">
        <div class="knd-eyebrow mb-1">Saved Moments</div>
        <h1 class="display-6 fw-bold mb-1">Words you chose to keep</h1>
        <p class="knd-muted mb-0">
          Your personal collection of saved letters, questions, and kindness messages—tied strictly
          to your anonymous session.
        </p>
      </div>

      @if (loading()) {
        <div class="knd-card p-5 placeholder-glow">
          <span class="placeholder col-4 mb-3"></span>
          <span class="placeholder col-9"></span>
        </div>
      } @else if (totalCount() === 0) {
        <div class="knd-card knd-bg-warm p-5 text-center border-0">
          <svg lucideBookmark [size]="28" class="mb-2" style="color: var(--knd-plum);"></svg>
          <h2 class="h5 fw-bold mb-2">Nothing saved yet</h2>
          <p class="small knd-muted mb-3">
            Tap Save on any letter, kindness message, or perspective question to revisit it here.
          </p>
          <div class="d-flex justify-content-center gap-2">
            <a routerLink="/letters" class="btn btn-sm knd-btn-plum">Explore Letters</a>
            <a routerLink="/perspectives" class="btn btn-sm knd-btn-outline-plum">Explore Perspectives</a>
          </div>
        </div>
      } @else if (saved(); as s) {
        @if (s.letters.length > 0) {
          <section class="mb-5">
            <h2 class="h5 fw-bold mb-3">Saved letters ({{ s.letters.length }})</h2>
            <div class="row g-3">
              @for (item of s.letters; track item.savedPublicId) {
                <div class="col-md-6">
                  <div class="knd-letter-sheet p-4 h-100 d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <span class="knd-badge-plum">{{ meta.letterCategoryLabel(item.category) }}</span>
                      <button
                        type="button"
                        class="btn btn-sm btn-link text-muted p-0"
                        aria-label="Remove saved letter"
                        (click)="remove(item.savedPublicId)"
                      >
                        <svg lucideX [size]="15"></svg>
                      </button>
                    </div>
                    <h3 class="h6 fw-bold mb-2">
                      <a [routerLink]="['/letters', item.publicId]" class="text-decoration-none" style="color: var(--knd-plum);">
                        {{ item.title }}
                      </a>
                    </h3>
                    <p class="small knd-muted flex-grow-1 mb-2">{{ item.excerpt }}…</p>
                    <div class="small knd-muted">Saved {{ item.savedAt | relativeTime }}</div>
                  </div>
                </div>
              }
            </div>
          </section>
        }

        @if (s.questions.length > 0) {
          <section class="mb-5">
            <h2 class="h5 fw-bold mb-3">Saved questions ({{ s.questions.length }})</h2>
            <div class="row g-3">
              @for (q of s.questions; track q.savedPublicId) {
                <div class="col-md-6">
                  <div class="knd-card p-4 h-100 d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <span class="knd-badge-teal">{{ meta.perspectiveCategoryLabel(q.category) }}</span>
                      <button
                        type="button"
                        class="btn btn-sm btn-link text-muted p-0"
                        aria-label="Remove saved question"
                        (click)="remove(q.savedPublicId)"
                      >
                        <svg lucideX [size]="15"></svg>
                      </button>
                    </div>
                    <h3 class="h6 fw-bold mb-2">
                      <a [routerLink]="['/perspectives', q.publicId]" class="text-decoration-none" style="color: var(--knd-plum);">
                        {{ q.title }}
                      </a>
                    </h3>
                    <div class="small knd-muted mt-auto">{{ q.answerCount }} perspectives</div>
                  </div>
                </div>
              }
            </div>
          </section>
        }

        @if (s.kindness.length > 0) {
          <section>
            <h2 class="h5 fw-bold mb-3">Saved kindness ({{ s.kindness.length }})</h2>
            <div class="row g-3">
              @for (k of s.kindness; track k.savedPublicId) {
                <div class="col-md-6">
                  <div class="knd-card knd-bg-warm p-4 border-0 h-100">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                      <span class="knd-badge-orange">{{ meta.kindnessCategoryLabel(k.category) }}</span>
                      <button
                        type="button"
                        class="btn btn-sm btn-link text-muted p-0"
                        aria-label="Remove saved kindness"
                        (click)="remove(k.savedPublicId)"
                      >
                        <svg lucideX [size]="15"></svg>
                      </button>
                    </div>
                    <p class="mb-2" style="white-space: pre-line;">{{ k.content }}</p>
                    <div class="small knd-muted">Saved {{ k.savedAt | relativeTime }}</div>
                  </div>
                </div>
              }
            </div>
          </section>
        }
      }
    </div>
  `,
})
export class SavedMomentsComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly saved = signal<SavedMomentsResponse | null>(null);

  totalCount(): number {
    const s = this.saved();
    if (!s) return 0;
    return s.letters.length + s.questions.length + s.kindness.length;
  }

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.saved.set(await this.api.getSavedMoments());
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not load saved moments',
        message: extractErrorMessage(err),
      });
    } finally {
      this.loading.set(false);
    }
  }

  async remove(savedPublicId: string): Promise<void> {
    try {
      await this.api.removeSavedMoment(savedPublicId);
      await this.load();
      this.toast.show({ tone: 'info', title: 'Removed from Saved Moments' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Remove failed',
        message: extractErrorMessage(err),
      });
    }
  }
}
