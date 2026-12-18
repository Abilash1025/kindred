import { DOCUMENT } from '@angular/common';
import { Component, effect, ElementRef, HostListener, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideBan, LucideFlag, LucideX } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { ReportReason, ReportTargetType } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-report-block-modal',
  standalone: true,
  imports: [FormsModule, LucideFlag, LucideBan, LucideX],
  template: `
    @if (open()) {
      <div
        class="knd-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="safety-modal-title"
        (click)="onBackdropClick($event)"
      >
        <div class="knd-card bg-white p-4 knd-modal-panel" (click)="$event.stopPropagation()">
          <div class="d-flex align-items-center justify-content-between mb-3">
            <h2 id="safety-modal-title" class="h5 fw-bold mb-0">Report or block safely</h2>
            <button
              type="button"
              class="btn btn-sm btn-link text-muted p-1"
              aria-label="Close safety dialog"
              (click)="close()"
            >
              <svg lucideX [size]="18"></svg>
            </button>
          </div>

          <p class="small knd-muted mb-3">
            Your identity remains completely anonymous. Blocking prevents future deliveries,
            replies, or conversations with this participant.
          </p>

          <div class="btn-group w-100 mb-3" role="group" aria-label="Safety action choice">
            <button
              type="button"
              class="btn btn-sm"
              [class.knd-btn-plum]="mode() === 'REPORT'"
              [class.knd-btn-outline-plum]="mode() !== 'REPORT'"
              (click)="mode.set('REPORT')"
            >
              <svg lucideFlag [size]="14" class="me-1"></svg>
              Report content
            </button>
            <button
              type="button"
              class="btn btn-sm"
              [class.knd-btn-plum]="mode() === 'BLOCK'"
              [class.knd-btn-outline-plum]="mode() !== 'BLOCK'"
              (click)="mode.set('BLOCK')"
            >
              <svg lucideBan [size]="14" class="me-1"></svg>
              Block participant
            </button>
          </div>

          @if (mode() === 'REPORT') {
            <div class="mb-3">
              <label for="report-reason" class="form-label small fw-semibold">Reason</label>
              <select
                id="report-reason"
                class="form-select"
                [ngModel]="reason()"
                (ngModelChange)="reason.set($event)"
              >
                <option value="HARASSMENT">Harassment or hostility</option>
                <option value="SPAM">Spam or promotional links</option>
                <option value="PERSONAL_INFO">Contains personal/contact info</option>
                <option value="HATE_SPEECH">Hate or discrimination</option>
                <option value="SELF_HARM">Self-harm or urgent distress</option>
                <option value="INAPPROPRIATE">Inappropriate content</option>
                <option value="OTHER">Other safety concern</option>
              </select>
            </div>
            <div class="mb-3">
              <label for="report-details" class="form-label small fw-semibold">
                Additional context (optional)
              </label>
              <textarea
                id="report-details"
                class="form-control"
                rows="3"
                maxlength="500"
                [ngModel]="details()"
                (ngModelChange)="details.set($event)"
                placeholder="Share anything that helps our safety review..."
              ></textarea>
            </div>
          } @else {
            <div class="mb-3">
              <label for="block-reason" class="form-label small fw-semibold">
                Optional private note (only visible to you)
              </label>
              <input
                id="block-reason"
                type="text"
                class="form-control"
                maxlength="160"
                [ngModel]="blockReason()"
                (ngModelChange)="blockReason.set($event)"
                placeholder="e.g. Did not wish to continue contact"
              />
            </div>
          }

          @if (errorMsg()) {
            <div class="alert alert-danger small py-2">{{ errorMsg() }}</div>
          }

          <div class="d-flex justify-content-end gap-2 mt-3">
            <button type="button" class="btn btn-sm knd-btn-outline-plum" (click)="close()">
              Cancel
            </button>
            <button
              type="button"
              class="btn btn-sm knd-btn-cta"
              [disabled]="submitting()"
              (click)="submit()"
            >
              @if (submitting()) {
                Submitting…
              } @else if (mode() === 'REPORT') {
                Submit report
              } @else {
                Block participant
              }
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .knd-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1090;
      background-color: rgba(36, 25, 40, 0.45);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      overflow-y: auto;
      padding: 72px 1rem 2rem;
    }

    .knd-modal-panel {
      width: 100%;
      max-width: 28rem;
      margin-bottom: auto;
      box-shadow: 0 20px 50px rgba(57, 26, 69, 0.2);
    }
  `,
})
export class ReportBlockModalComponent {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private backdrop: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = this.open();
      queueMicrotask(() => {
        this.detachWheel();
        if (!open) return;
        const backdrop = this.host.nativeElement.querySelector('.knd-modal-backdrop');
        if (!(backdrop instanceof HTMLElement)) return;
        this.backdrop = backdrop;
        backdrop.addEventListener('wheel', this.onBackdropWheel, { passive: false, capture: true });
      });
    });
  }

  readonly open = input<boolean>(false);
  readonly targetType = input<ReportTargetType>('LETTER');
  readonly targetPublicId = input<string>('');
  readonly closed = output<{ blocked?: boolean; reported?: boolean }>();

  readonly mode = signal<'REPORT' | 'BLOCK'>('REPORT');
  readonly reason = signal<ReportReason>('INAPPROPRIATE');
  readonly details = signal('');
  readonly blockReason = signal('');
  readonly submitting = signal(false);
  readonly errorMsg = signal<string | null>(null);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) {
      this.close();
    }
  }

  /** Keep the page still while this dialog is open. The form may still scroll. */
  private readonly onBackdropWheel = (event: WheelEvent): void => {
    const backdrop = this.backdrop;
    if (!backdrop) return;
    const goingDown = event.deltaY > 0;
    const canScroll =
      backdrop.scrollHeight > backdrop.clientHeight + 2 &&
      (goingDown ? backdrop.scrollTop + backdrop.clientHeight < backdrop.scrollHeight - 1 : backdrop.scrollTop > 1);
    if (canScroll) return;
    event.preventDefault();
  };

  private detachWheel(): void {
    this.backdrop?.removeEventListener('wheel', this.onBackdropWheel, true);
    this.backdrop = null;
  }

  onBackdropClick(_event: MouseEvent): void {
    this.close();
  }

  close(result: { blocked?: boolean; reported?: boolean } = {}): void {
    this.errorMsg.set(null);
    this.closed.emit(result);
  }

  async submit(): Promise<void> {
    if (!this.targetPublicId()) {
      return;
    }
    this.submitting.set(true);
    this.errorMsg.set(null);

    try {
      if (this.mode() === 'REPORT') {
        const res = await this.api.submitReport({
          targetType: this.targetType(),
          targetPublicId: this.targetPublicId(),
          reason: this.reason(),
          details: this.details().trim() || undefined,
        });
        this.toast.show({
          tone: 'success',
          title: 'Report received',
          message: res.escalated
            ? 'This item reached the safety threshold and has been hidden for review.'
            : 'Thank you for helping keep Kindout gentle and safe.',
        });
        this.details.set('');
        this.close({ reported: true });
      } else {
        await this.api.blockByContent({
          targetType: this.targetType(),
          targetPublicId: this.targetPublicId(),
          reason: this.blockReason().trim() || undefined,
        });
        this.toast.show({
          tone: 'success',
          title: 'Participant blocked',
          message: 'They can no longer reach you or appear in your feeds.',
        });
        this.blockReason.set('');
        this.close({ blocked: true });
      }
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not complete safety action.'));
    } finally {
      this.submitting.set(false);
    }
  }
}
