import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideGlobe } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-ask-question',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideGlobe],
  template: `
    <div class="container py-5" style="max-width: 48rem;">
      <a routerLink="/perspectives" class="small text-decoration-none knd-muted">
        ← Back to Borrow My Perspective
      </a>
      <div class="knd-eyebrow mt-2 mb-1">Ask a Question</div>
      <h1 class="display-6 fw-bold mb-2">Borrow someone else’s lens on life</h1>
      <p class="knd-muted mb-4">
        Publish an open question anonymously. Answers gather gently beneath your question, and you
        can privately appreciate helpful voices or invite mutual conversation.
      </p>

      <form class="knd-card p-4 p-lg-5" (ngSubmit)="submit()">
        <div class="mb-3">
          <label for="q-title" class="form-label fw-semibold small">Your question</label>
          <input
            id="q-title"
            name="title"
            type="text"
            class="form-control"
            required
            minlength="8"
            maxlength="180"
            [ngModel]="title()"
            (ngModelChange)="title.set($event)"
            placeholder="e.g. How do families in your country welcome adulthood?"
          />
        </div>

        <div class="mb-3">
          <label for="q-context" class="form-label fw-semibold small">
            Context or curiosity behind your question (optional)
          </label>
          <textarea
            id="q-context"
            name="context"
            class="form-control"
            rows="4"
            maxlength="2000"
            [ngModel]="context()"
            (ngModelChange)="context.set($event)"
            placeholder="Share why this question matters to you..."
          ></textarea>
        </div>

        <div class="row g-3 mb-4">
          <div class="col-md-4">
            <label for="q-cat" class="form-label fw-semibold small">Category</label>
            <select
              id="q-cat"
              name="category"
              class="form-select"
              [ngModel]="category()"
              (ngModelChange)="category.set($event)"
            >
              @for (cat of meta.metadata()?.perspectiveCategories ?? []; track cat.code) {
                <option [value]="cat.code">{{ cat.label }}</option>
              }
            </select>
          </div>

          <div class="col-md-4">
            <label for="q-origin" class="form-label fw-semibold small">Your region (optional)</label>
            <select
              id="q-origin"
              name="originCountry"
              class="form-select"
              [ngModel]="originCountry()"
              (ngModelChange)="originCountry.set($event)"
            >
              <option value="">Unspecified</option>
              @for (c of originOptions(); track c.code) {
                <option [value]="c.code">{{ c.name }}</option>
              }
            </select>
          </div>

          <div class="col-md-4">
            <label for="q-pref" class="form-label fw-semibold small">Country preference</label>
            <select
              id="q-pref"
              name="countryPreference"
              class="form-select"
              [ngModel]="countryPreference()"
              (ngModelChange)="countryPreference.set($event)"
            >
              @for (c of meta.metadata()?.countries ?? []; track c.code) {
                <option [value]="c.code">{{ c.name }}</option>
              }
            </select>
          </div>
        </div>

        @if (errorMsg()) {
          <div class="alert alert-danger small">{{ errorMsg() }}</div>
        }

        <div class="d-flex justify-content-end">
          <button
            type="submit"
            class="btn knd-btn-cta d-inline-flex align-items-center gap-2"
            [disabled]="submitting()"
          >
            <svg lucideGlobe [size]="16"></svg>
            <span>{{ submitting() ? 'Publishing…' : 'Publish question' }}</span>
          </button>
        </div>
      </form>
    </div>
  `,
})
export class AskQuestionComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly push = inject(PushService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly title = signal('');
  readonly context = signal('');
  readonly category = signal('CULTURE');
  readonly originCountry = signal('');
  readonly countryPreference = signal('ANY');
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);

  originOptions() {
    return (this.meta.metadata()?.countries ?? []).filter((c) => c.code !== 'ANY');
  }

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    const pref = this.session.session()?.preferredRegion;
    if (pref) {
      this.originCountry.set(pref);
    }
  }

  async submit(): Promise<void> {
    if (this.title().trim().length < 8) {
      this.errorMsg.set('Please enter a question of at least 8 characters.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set(null);

    try {
      const created = await this.api.createQuestion({
        title: this.title().trim(),
        context: this.context().trim() || undefined,
        category: this.category(),
        countryPreference: this.countryPreference(),
        originCountry: this.originCountry() || undefined,
      });

      this.push.offerAfterInteraction();
      this.toast.show({
        tone: created.heldForReview ? 'warning' : 'success',
        title: created.heldForReview
          ? 'Question held for safety review'
          : 'Question published',
      });

      await this.router.navigate(['/perspectives', created.publicId]);
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not publish question.'));
    } finally {
      this.submitting.set(false);
    }
  }
}
