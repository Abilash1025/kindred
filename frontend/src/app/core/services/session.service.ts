import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  GeneratedRecoveryCode,
  RecoverSessionResponse,
  SessionSummary,
} from '../models/kindred.models';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);

  readonly session = signal<SessionSummary | null>(null);
  readonly initialized = signal(false);

  async ensureSession(): Promise<SessionSummary> {
    const summary = await firstValueFrom(
      this.http.get<SessionSummary>('/api/session/me'),
    );
    this.syncSession(summary);
    this.initialized.set(true);
    return summary;
  }

  private syncSession(summary: SessionSummary): void {
    this.session.set(summary);
    if (summary.csrfToken && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('knd_csrf', summary.csrfToken);
    }
  }

  setUnreadCount(count: number): void {
    this.session.update((current) =>
      current ? { ...current, unreadNotifications: count } : current,
    );
  }

  async updatePreferences(payload: {
    preferredRegion?: string;
    waitingForLetter?: boolean;
  }): Promise<SessionSummary> {
    const updated = await firstValueFrom(
      this.http.patch<SessionSummary>('/api/session/preferences', payload),
    );
    this.syncSession(updated);
    return updated;
  }

  async generateRecoveryCode(): Promise<GeneratedRecoveryCode> {
    const result = await firstValueFrom(
      this.http.post<GeneratedRecoveryCode>('/api/session/recovery-code', {}),
    );
    await this.ensureSession();
    return result;
  }

  async recoverWithCode(recoveryCode: string): Promise<RecoverSessionResponse> {
    const result = await firstValueFrom(
      this.http.post<RecoverSessionResponse>('/api/session/recover', {
        recoveryCode,
      }),
    );
    this.syncSession(result.session);
    return result;
  }

  async resetSession(): Promise<void> {
    await firstValueFrom(this.http.post('/api/session/reset', {}));
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('knd_csrf');
    }
    await this.ensureSession();
  }
}
