import { Injectable, signal } from '@angular/core';

export interface ToastItem {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message?: string;
  actionLabel?: string;
  actionPath?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<ToastItem[]>([]);

  show(toast: Omit<ToastItem, 'id'>, durationMs = 5500): void {
    const id = this.nextId++;
    this.toasts.update((items) => [...items.slice(-3), { ...toast, id }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  dismiss(id: number): void {
    this.toasts.update((items) => items.filter((item) => item.id !== id));
  }
}
