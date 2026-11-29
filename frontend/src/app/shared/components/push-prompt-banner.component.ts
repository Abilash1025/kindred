import { Component, inject } from '@angular/core';
import { LucideBell, LucideX } from '@lucide/angular';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-push-prompt-banner',
  standalone: true,
  imports: [LucideBell, LucideX],
  template: `
    @if (pushService.promptVisible()) {
      <aside class="container mt-3" aria-label="Optional browser notification prompt">
        <div class="knd-card knd-bg-warm p-3 p-md-4 d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
          <div class="d-flex align-items-start gap-3">
            <span class="knd-badge-teal p-2 rounded-circle">
              <svg lucideBell [size]="18"></svg>
            </span>
            <div>
              <div class="fw-semibold" style="color: var(--knd-plum);">
                Want a quiet alert when a stranger replies?
              </div>
              <div class="small knd-muted">
                Optional browser notifications let you know when kindness, replies, or letters
                arrive. Even if you decline, everything stays safely inside your anonymous Inbox.
              </div>
            </div>
          </div>

          <div class="d-flex align-items-center gap-2 flex-shrink-0">
            <button
              type="button"
              class="btn btn-sm knd-btn-plum"
              [disabled]="pushService.busy()"
              (click)="onEnable()"
            >
              {{ pushService.busy() ? 'Enabling…' : 'Enable notifications' }}
            </button>
            <button
              type="button"
              class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
              (click)="pushService.dismissPrompt()"
            >
              <svg lucideX [size]="15"></svg>
              <span>Not now</span>
            </button>
          </div>
        </div>
      </aside>
    }
  `,
})
export class PushPromptBannerComponent {
  readonly pushService = inject(PushService);
  private readonly toastService = inject(ToastService);

  async onEnable(): Promise<void> {
    const res = await this.pushService.enableNotifications();
    if (res.enabled) {
      this.toastService.show({
        tone: 'success',
        title: 'Browser notifications enabled',
        message: 'We will notify you gently when someone responds to you.',
      });
    } else if (res.reason) {
      this.toastService.show({
        tone: 'info',
        title: 'Inbox alerts stay active',
        message: res.reason,
      });
    }
  }
}
