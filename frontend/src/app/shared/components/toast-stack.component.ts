import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBell, LucideCheck, LucideInfo, LucideX } from '@lucide/angular';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-stack',
  standalone: true,
  imports: [RouterLink, LucideBell, LucideCheck, LucideInfo, LucideX],
  template: `
    @if (toastService.toasts().length > 0) {
      <div
        class="knd-toast-container"
        aria-live="polite"
        aria-atomic="true"
      >
        @for (toast of toastService.toasts(); track toast.id) {
          <div class="knd-card p-3 shadow-sm knd-toast-card" [class]="'tone-' + toast.tone">
            <div class="d-flex align-items-start justify-content-between gap-2">
              <div class="d-flex align-items-start gap-2">
                <span class="mt-1 flex-shrink-0">
                  @switch (toast.tone) {
                    @case ('success') {
                      <svg lucideCheck [size]="18" style="color: var(--knd-teal);"></svg>
                    }
                    @case ('info') {
                      <svg lucideBell [size]="18" style="color: var(--knd-orange);"></svg>
                    }
                    @default {
                      <svg lucideInfo [size]="18" style="color: var(--knd-plum);"></svg>
                    }
                  }
                </span>
                <div>
                  <div class="fw-semibold small" style="color: var(--knd-plum);">{{ toast.title }}</div>
                  @if (toast.message) {
                    <div class="small knd-muted mt-1">{{ toast.message }}</div>
                  }
                  @if (toast.actionPath) {
                    <a
                      [routerLink]="toast.actionPath"
                      class="small fw-semibold d-inline-block mt-1"
                      style="color: var(--knd-orange); text-decoration: none;"
                      (click)="toastService.dismiss(toast.id)"
                    >
                      {{ toast.actionLabel || 'View' }} →
                    </a>
                  }
                </div>
              </div>
              <button
                type="button"
                class="btn btn-sm btn-link p-0 text-muted"
                aria-label="Dismiss notification"
                (click)="toastService.dismiss(toast.id)"
              >
                <svg lucideX [size]="16"></svg>
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .knd-toast-container {
      position: fixed;
      bottom: 1.25rem;
      right: 1.25rem;
      z-index: 1080;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      max-width: 22rem;
      width: calc(100vw - 2.5rem);
    }

    .knd-toast-card {
      border-left: 4px solid var(--knd-plum);
      background-color: #ffffff;
    }

    .knd-toast-card.tone-info {
      border-left-color: var(--knd-orange);
    }

    .knd-toast-card.tone-success {
      border-left-color: var(--knd-teal);
    }

    .knd-toast-card.tone-warning {
      border-left-color: #a8456a;
    }

    .knd-toast-card.tone-danger {
      border-left-color: #9b1c3a;
    }
  `,
})
export class ToastStackComponent {
  readonly toastService = inject(ToastService);
}
