import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideBookmark, LucideCheck, LucideFlag, LucideHeart } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type {
  KindnessAppreciationType,
  RequestKindnessResponse,
} from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { ReportBlockModalComponent } from '../../shared/components/report-block-modal.component';

const APPRECIATION_CHOICES: Array<{ type: KindnessAppreciationType; label: string }> = [
  { type: 'MADE_ME_SMILE', label: 'This made me smile.' },
  { type: 'NEEDED_THIS_TODAY', label: 'I needed this today.' },
  { type: 'THANK_YOU_STRANGER', label: 'Thank you, stranger.' },
  { type: 'APPRECIATE_YOUR_WORDS', label: 'I appreciate your words.' },
];

@Component({
  selector: 'app-request-kindness',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ReportBlockModalComponent,
    LucideHeart,
    LucideCheck,
    LucideBookmark,
    LucideFlag,
  ],
  template: `
    <div class="container py-5" style="max-width: 48rem;">
      <a routerLink="/kindness" class="small text-decoration-none knd-muted">← Back to Kindness</a>
      <div class="knd-eyebrow mt-2 mb-1">Request Kindness</div>
      <h1 class="display-6 fw-bold mb-2">I need a little kindness.</h1>
      <p class="knd-muted mb-4">
        Select what fits your moment. If a matching human note is waiting in our queue, you will
        receive it right away. Otherwise your request stays open for a stranger to answer, and
        arrives in your Inbox.
      </p>

      @if (!response()) {
        <form class="knd-card p-4 p-lg-5" (ngSubmit)="submit()">
          <div class="mb-4">
            <span class="form-label fw-semibold small d-block mb-2">What would help today?</span>
            <div class="row g-2">
              @for (cat of meta.metadata()?.kindnessCategories ?? []; track cat.code) {
                <div class="col-sm-6">
                  <button
                    type="button"
                    class="btn w-100 text-start p-3 rounded-3 border"
                    [class.border-2]="category() === cat.code"
                    [style.borderColor]="category() === cat.code ? 'var(--knd-plum)' : 'var(--knd-border)'"
                    [style.backgroundColor]="category() === cat.code ? 'var(--knd-bg-warm)' : '#ffffff'"
                    (click)="category.set(cat.code)"
                  >
                    <span class="fw-semibold small" style="color: var(--knd-plum);">{{ cat.label }}</span>
                  </button>
                </div>
              }
            </div>
          </div>

          <div class="mb-4">
            <label for="kindness-note" class="form-label fw-semibold small">
              Share a short note for the stranger (optional)
            </label>
            <textarea
              id="kindness-note"
              name="promptNote"
              class="form-control"
              rows="3"
              maxlength="400"
              [ngModel]="promptNote()"
              (ngModelChange)="promptNote.set($event)"
              placeholder="e.g. Starting a new chapter and feeling a little nervous today."
            ></textarea>
            <div class="form-text text-end">{{ promptNote().length }} / 400</div>
          </div>

          @if (errorMsg()) {
            <div class="alert alert-danger small">{{ errorMsg() }}</div>
          }

          <button
            type="submit"
            class="btn knd-btn-cta d-inline-flex align-items-center gap-2"
            [disabled]="submitting()"
          >
            <svg lucideHeart [size]="17"></svg>
            <span>{{ submitting() ? 'Checking queue…' : 'Ask for kindness' }}</span>
          </button>
        </form>
      } @else if (response(); as res) {
        @if (res.matched && res.message; as msg) {
          <div class="knd-letter-sheet p-4 p-lg-5 mb-4">
            <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
              <span class="knd-badge-orange">From a stranger across the world</span>
              <div class="d-flex gap-2">
                <button
                  type="button"
                  class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                  [disabled]="saved()"
                  (click)="saveMessage(msg.publicId)"
                >
                  <svg lucideBookmark [size]="14"></svg>
                  <span>{{ saved() ? 'Saved' : 'Save' }}</span>
                </button>
                <button
                  type="button"
                  class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                  (click)="safetyOpen.set(true)"
                >
                  <svg lucideFlag [size]="14"></svg>
                  <span>Safety</span>
                </button>
              </div>
            </div>

            <p class="knd-handwritten mb-2">A note left for you:</p>
            <p class="fs-5 mb-4" style="white-space: pre-line; color: var(--knd-plum);">
              {{ msg.content }}
            </p>

            <div class="pt-3 border-top" style="border-color: var(--knd-border) !important;">
              <div class="small fw-semibold mb-2">Send anonymous appreciation back:</div>
              @if (appreciatedLabel()) {
                <div class="knd-badge-teal">
                  <svg lucideCheck [size]="14"></svg>
                  <span>Sent: “{{ appreciatedLabel() }}”</span>
                </div>
              } @else {
                <div class="d-flex flex-wrap gap-2">
                  @for (choice of appreciationChoices; track choice.type) {
                    <button
                      type="button"
                      class="btn btn-sm knd-btn-outline-plum"
                      [disabled]="appreciating()"
                      (click)="sendAppreciation(msg.publicId, choice)"
                    >
                      {{ choice.label }}
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <app-report-block-modal
            [open]="safetyOpen()"
            targetType="KINDNESS_MESSAGE"
            [targetPublicId]="msg.publicId"
            (closed)="safetyOpen.set(false)"
          />
        } @else {
          <div class="knd-card knd-bg-warm p-4 p-lg-5 border-0">
            <h2 class="h4 fw-bold mb-2">Your request is waiting in the human queue</h2>
            <p class="knd-muted mb-3">
              There wasn’t an unmatched note in this category right at this moment—and Kindred
              never fabricates automated messages. The very next stranger who visits to give
              kindness will see your request, and their real words will land in your
              <a routerLink="/inbox" style="color: var(--knd-plum);">Inbox</a>.
            </p>
            <div class="d-flex flex-wrap gap-2">
              <a routerLink="/inbox" class="btn btn-sm knd-btn-plum">Go to My Inbox</a>
              <button type="button" class="btn btn-sm knd-btn-outline-plum" (click)="response.set(null)">
                Submit another request
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class RequestKindnessComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly push = inject(PushService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly appreciationChoices = APPRECIATION_CHOICES;
  readonly category = signal('GENERAL_ENCOURAGEMENT');
  readonly promptNote = signal('');
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly response = signal<RequestKindnessResponse | null>(null);
  readonly appreciating = signal(false);
  readonly appreciatedLabel = signal<string | null>(null);
  readonly saved = signal(false);
  readonly safetyOpen = signal(false);

  async ngOnInit(): Promise<void> {
    await this.meta.load();
  }

  async submit(): Promise<void> {
    this.submitting.set(true);
    this.errorMsg.set(null);

    try {
      const res = await this.api.requestKindness({
        category: this.category(),
        promptNote: this.promptNote().trim() || undefined,
      });
      this.response.set(res);
      this.push.offerAfterInteraction();
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not submit request.'));
    } finally {
      this.submitting.set(false);
    }
  }

  async sendAppreciation(
    publicId: string,
    choice: { type: KindnessAppreciationType; label: string },
  ): Promise<void> {
    this.appreciating.set(true);
    try {
      await this.api.appreciateKindness(publicId, choice.type);
      this.appreciatedLabel.set(choice.label);
      this.toast.show({
        tone: 'success',
        title: 'Appreciation sent',
        message: 'The stranger who wrote this note has been notified.',
      });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not send appreciation',
        message: extractErrorMessage(err),
      });
    } finally {
      this.appreciating.set(false);
    }
  }

  async saveMessage(publicId: string): Promise<void> {
    try {
      await this.api.saveMoment('KINDNESS_MESSAGE', publicId);
      this.saved.set(true);
      this.toast.show({ tone: 'success', title: 'Saved to Saved Moments' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not save',
        message: extractErrorMessage(err),
      });
    }
  }
}
