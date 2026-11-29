import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideFeather, LucideGlobe, LucideLock } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-write-letter',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideFeather, LucideLock, LucideGlobe],
  template: `
    <div class="container py-5" style="max-width: 52rem;">
      <div class="mb-4">
        <a routerLink="/letters" class="small text-decoration-none knd-muted">← Back to Letters</a>
        <div class="knd-eyebrow mt-2 mb-1">Write a Letter</div>
        <h1 class="display-6 fw-bold mb-2">Put honest words on quiet paper</h1>
        <p class="knd-muted mb-0">
          Your real identity is never attached. Choose whether this letter travels privately to one
          stranger in the delivery queue or sits openly in the public reading room.
        </p>
      </div>

      <form class="knd-letter-sheet p-4 p-lg-5" (ngSubmit)="submit()">
        <p class="knd-handwritten mb-3">Dear stranger, across the world—</p>

        <div class="mb-3">
          <label for="letter-title" class="form-label fw-semibold small">Letter title</label>
          <input
            id="letter-title"
            name="title"
            type="text"
            class="form-control"
            required
            minlength="3"
            maxlength="140"
            [ngModel]="title()"
            (ngModelChange)="title.set($event)"
            placeholder="e.g. To someone wondering if things get lighter"
          />
        </div>

        <div class="mb-3">
          <label for="letter-content" class="form-label fw-semibold small">Your letter</label>
          <textarea
            id="letter-content"
            name="content"
            class="form-control"
            rows="8"
            required
            minlength="20"
            maxlength="5000"
            [ngModel]="content()"
            (ngModelChange)="content.set($event)"
            placeholder="Write what you feel comfortable sharing—a thought from your week, encouragement, or reflection. Avoid sharing personal contact info."
          ></textarea>
          <div class="form-text text-end">{{ content().length }} / 5000</div>
        </div>

        <div class="row g-3 mb-3">
          <div class="col-md-4">
            <label for="letter-category" class="form-label fw-semibold small">Category</label>
            <select
              id="letter-category"
              name="category"
              class="form-select"
              [ngModel]="category()"
              (ngModelChange)="category.set($event)"
            >
              @for (cat of meta.metadata()?.letterCategories ?? []; track cat.code) {
                <option [value]="cat.code">{{ cat.label }}</option>
              }
            </select>
          </div>

          <div class="col-md-4">
            <label for="letter-origin" class="form-label fw-semibold small">
              Where are you writing from? (optional)
            </label>
            <select
              id="letter-origin"
              name="originCountry"
              class="form-select"
              [ngModel]="originCountry()"
              (ngModelChange)="originCountry.set($event)"
            >
              <option value="">Keep unspecified</option>
              @for (c of originOptions(); track c.code) {
                <option [value]="c.code">{{ c.name }}</option>
              }
            </select>
          </div>

          <div class="col-md-4">
            <label for="letter-pref" class="form-label fw-semibold small">
              Destination preference
            </label>
            <select
              id="letter-pref"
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

        <div class="mb-3">
          <span class="form-label fw-semibold small d-block mb-2">Delivery mode</span>
          <div class="row g-2">
            <div class="col-sm-6">
              <button
                type="button"
                class="btn w-100 text-start p-3 rounded-3 border"
                [class.border-2]="visibility() === 'PRIVATE'"
                [style.borderColor]="visibility() === 'PRIVATE' ? 'var(--knd-plum)' : 'var(--knd-border)'"
                [style.backgroundColor]="visibility() === 'PRIVATE' ? 'var(--knd-bg-warm)' : '#ffffff'"
                (click)="visibility.set('PRIVATE')"
              >
                <div class="d-flex align-items-center gap-2 fw-semibold" style="color: var(--knd-plum);">
                  <svg lucideLock [size]="16"></svg>
                  <span>Private stranger letter</span>
                </div>
                <div class="small knd-muted mt-1">
                  Delivered to one stranger through the matching queue. Only you and the recipient
                  can read it.
                </div>
              </button>
            </div>
            <div class="col-sm-6">
              <button
                type="button"
                class="btn w-100 text-start p-3 rounded-3 border"
                [class.border-2]="visibility() === 'PUBLIC'"
                [style.borderColor]="visibility() === 'PUBLIC' ? 'var(--knd-teal)' : 'var(--knd-border)'"
                [style.backgroundColor]="visibility() === 'PUBLIC' ? 'var(--knd-bg-warm)' : '#ffffff'"
                (click)="visibility.set('PUBLIC')"
              >
                <div class="d-flex align-items-center gap-2 fw-semibold" style="color: var(--knd-teal);">
                  <svg lucideGlobe [size]="16"></svg>
                  <span>Public open letter</span>
                </div>
                <div class="small knd-muted mt-1">
                  Appears in the Public Letters room so visitors worldwide can read and respond.
                </div>
              </button>
            </div>
          </div>
        </div>

        <div class="form-check mb-4">
          <input
            id="allow-replies"
            name="allowReplies"
            type="checkbox"
            class="form-check-input"
            [ngModel]="allowReplies()"
            (ngModelChange)="allowReplies.set($event)"
          />
          <label for="allow-replies" class="form-check-label small">
            Allow recipients to reply anonymously to this letter
          </label>
        </div>

        @if (errorMsg()) {
          <div class="alert alert-danger small">{{ errorMsg() }}</div>
        }

        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 pt-2">
          <span class="knd-handwritten">Warmly, an anonymous voice</span>
          <button
            type="submit"
            class="btn knd-btn-cta d-inline-flex align-items-center gap-2"
            [disabled]="submitting()"
          >
            <svg lucideFeather [size]="17"></svg>
            <span>{{ submitting() ? 'Sending letter…' : 'Send letter' }}</span>
          </button>
        </div>
      </form>
    </div>
  `,
})
export class WriteLetterComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly push = inject(PushService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly title = signal('');
  readonly content = signal('');
  readonly category = signal('HOPE');
  readonly visibility = signal<'PRIVATE' | 'PUBLIC'>('PRIVATE');
  readonly countryPreference = signal('ANY');
  readonly originCountry = signal('');
  readonly allowReplies = signal(true);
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
    if (this.title().trim().length < 3 || this.content().trim().length < 20) {
      this.errorMsg.set('Please add a title (3+ characters) and at least 20 characters in your letter.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set(null);

    try {
      const created = await this.api.createLetter({
        title: this.title().trim(),
        content: this.content().trim(),
        category: this.category(),
        visibility: this.visibility(),
        countryPreference: this.countryPreference(),
        originCountry: this.originCountry() || undefined,
        allowReplies: this.allowReplies(),
      });

      this.push.offerAfterInteraction();

      if (created.heldForReview) {
        this.toast.show({
          tone: 'warning',
          title: 'Letter held for safety review',
          message: 'It contained phrases or links that need moderation before appearing.',
        });
        await this.router.navigate(['/inbox']);
        return;
      }

      this.toast.show({
        tone: 'success',
        title:
          this.visibility() === 'PUBLIC'
            ? 'Your open letter is live'
            : created.deliveredImmediately
              ? 'Delivered to a waiting stranger'
              : 'Placed in the stranger delivery queue',
        message: 'Any replies will appear privately in your Inbox.',
      });

      await this.router.navigate(['/letters', created.publicId]);
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not send letter.'));
    } finally {
      this.submitting.set(false);
    }
  }
}
