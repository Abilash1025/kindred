import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideHeartHandshake, LucideSend, LucideSparkles } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { KindnessSummary, OpenKindnessRequestItem } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-give-kindness',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    RelativeTimePipe,
    LucideHeartHandshake,
    LucideSend,
    LucideSparkles,
  ],
  template: `
    <div class="container py-5" style="max-width: 52rem;">
      <a routerLink="/kindness" class="small text-decoration-none knd-muted">← Back to Kindness</a>
      <div class="knd-eyebrow mt-2 mb-1">Give Kindness</div>
      <h1 class="display-6 fw-bold mb-2">I want to give kindness.</h1>
      <p class="knd-muted mb-4">
        Write an encouraging message for someone having a quiet or heavy day. Respond directly to
        an open request below or place your words in the matching queue.
      </p>

      @if (summary()?.openRequests?.length) {
        <section class="mb-4">
          <h2 class="h6 fw-bold mb-2">People currently waiting for kindness</h2>
          <div class="row g-3">
            @for (req of summary()!.openRequests; track req.publicId) {
              <div class="col-md-6">
                <button
                  type="button"
                  class="btn w-100 text-start p-3 rounded-3 border bg-white h-100"
                  [class.border-2]="selectedRequest()?.publicId === req.publicId"
                  [style.borderColor]="selectedRequest()?.publicId === req.publicId ? 'var(--knd-orange)' : 'var(--knd-border)'"
                  (click)="selectRequest(req)"
                >
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="knd-badge-plum">{{ meta.kindnessCategoryLabel(req.category) }}</span>
                    <span class="small knd-muted">{{ req.createdAt | relativeTime }}</span>
                  </div>
                  <p class="small mb-0 mt-2" style="color: var(--knd-ink);">
                    {{ req.promptNote || 'Someone asked for gentle encouragement in this category.' }}
                  </p>
                </button>
              </div>
            }
          </div>
          @if (selectedRequest()) {
            <button
              type="button"
              class="btn btn-sm btn-link px-0 mt-2 small"
              style="color: var(--knd-teal);"
              (click)="clearSelectedRequest()"
            >
              Send to general matching queue instead
            </button>
          }
        </section>
      }

      @if (sentResult(); as sr) {
        <div class="knd-card knd-bg-warm p-4 p-lg-5 border-0">
          <div class="knd-badge-teal mb-3">
            <svg lucideHeartHandshake [size]="15"></svg>
            <span>Kindness submitted</span>
          </div>
          <h2 class="h4 fw-bold mb-2">
            {{ sr.deliveredImmediately ? 'Matched and delivered to a stranger!' : 'Placed gently into the matching queue' }}
          </h2>
          <p class="knd-muted mb-4">
            @if (sr.heldForReview) {
              Your message was held for safety review before delivery.
            } @else if (sr.deliveredImmediately) {
              Your words arrived directly in someone’s anonymous inbox. If they send an
              appreciation note back, you’ll see it in your Inbox.
            } @else {
              Your message is waiting in the queue and will automatically match the next real
              person seeking encouragement.
            }
          </p>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-sm knd-btn-cta" (click)="resetForm()">
              Send another kindness note
            </button>
            <a routerLink="/inbox" class="btn btn-sm knd-btn-outline-plum">Check My Inbox</a>
          </div>
        </div>
      } @else {
        <form class="knd-letter-sheet p-4 p-lg-5" (ngSubmit)="submit()">
          @if (summary()?.dailyPrompt; as prompt) {
            <div class="knd-card knd-bg-warm p-3 border-0 mb-4 small">
              <div class="fw-semibold d-flex align-items-center gap-1 mb-1" style="color: var(--knd-plum);">
                <svg lucideSparkles [size]="14"></svg>
                <span>Need inspiration?</span>
              </div>
              <span class="knd-muted">{{ prompt }}</span>
            </div>
          }

          <div class="mb-3">
            <label for="give-category" class="form-label fw-semibold small">Category</label>
            <select
              id="give-category"
              name="category"
              class="form-select"
              [ngModel]="category()"
              (ngModelChange)="category.set($event)"
            >
              @for (cat of meta.metadata()?.kindnessCategories ?? []; track cat.code) {
                <option [value]="cat.code">{{ cat.label }}</option>
              }
            </select>
          </div>

          <div class="mb-3">
            <label for="give-content" class="form-label fw-semibold small">
              Your encouraging message
            </label>
            <textarea
              id="give-content"
              name="content"
              class="form-control"
              rows="6"
              required
              minlength="10"
              maxlength="2000"
              [ngModel]="content()"
              (ngModelChange)="content.set($event)"
              placeholder="Write something warm, grounded, and genuine..."
            ></textarea>
            <div class="form-text text-end">{{ content().length }} / 2000</div>
          </div>

          @if (errorMsg()) {
            <div class="alert alert-danger small">{{ errorMsg() }}</div>
          }

          <div class="d-flex justify-content-between align-items-center">
            <span class="knd-handwritten">With kindness, from afar</span>
            <button
              type="submit"
              class="btn knd-btn-cta d-inline-flex align-items-center gap-2"
              [disabled]="submitting()"
            >
              <svg lucideSend [size]="16"></svg>
              <span>{{ submitting() ? 'Sending…' : 'Send kindness' }}</span>
            </button>
          </div>
        </form>
      }
    </div>
  `,
})
export class GiveKindnessComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly push = inject(PushService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly summary = signal<KindnessSummary | null>(null);
  readonly selectedRequest = signal<OpenKindnessRequestItem | null>(null);
  readonly category = signal('GENERAL_ENCOURAGEMENT');
  readonly content = signal('');
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly sentResult = signal<{
    deliveredImmediately: boolean;
    heldForReview: boolean;
  } | null>(null);

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    await this.refreshSummary();
  }

  async refreshSummary(): Promise<void> {
    try {
      this.summary.set(await this.api.getKindnessSummary());
    } catch {
      // ignore
    }
  }

  selectRequest(req: OpenKindnessRequestItem): void {
    this.selectedRequest.set(req);
    this.category.set(req.category);
  }

  clearSelectedRequest(): void {
    this.selectedRequest.set(null);
  }

  async submit(): Promise<void> {
    if (this.content().trim().length < 10) {
      this.errorMsg.set('Please write at least 10 characters of encouragement.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set(null);

    try {
      const res = await this.api.giveKindness({
        category: this.category(),
        content: this.content().trim(),
        requestPublicId: this.selectedRequest()?.publicId,
      });
      this.sentResult.set({
        deliveredImmediately: res.deliveredImmediately,
        heldForReview: res.heldForReview,
      });
      this.push.offerAfterInteraction();
      this.toast.show({
        tone: 'success',
        title: res.deliveredImmediately ? 'Kindness delivered' : 'Kindness queued',
      });
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not send kindness.'));
    } finally {
      this.submitting.set(false);
    }
  }

  resetForm(): void {
    this.content.set('');
    this.selectedRequest.set(null);
    this.sentResult.set(null);
    void this.refreshSummary();
  }
}
