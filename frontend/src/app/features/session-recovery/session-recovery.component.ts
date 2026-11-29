import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideBell,
  LucideCheck,
  LucideCopy,
  LucideKeyRound,
  LucideRefreshCw,
  LucideShieldCheck,
} from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { BlockEntry, GeneratedRecoveryCode } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-session-recovery',
  standalone: true,
  imports: [
    FormsModule,
    RelativeTimePipe,
    LucideKeyRound,
    LucideCopy,
    LucideCheck,
    LucideBell,
    LucideShieldCheck,
    LucideRefreshCw,
  ],
  template: `
    <div class="container py-5" style="max-width: 56rem;">
      <div class="knd-eyebrow mb-1">Session &amp; Continuity</div>
      <h1 class="display-6 fw-bold mb-2">Anonymous session recovery</h1>
      <p class="knd-muted mb-4">
        Kindred never asks for your email or password. Instead, your inbox, sent letters, and saved
        moments belong to a cryptographic anonymous session stored in an <code>HttpOnly</code>
        cookie.
      </p>

      <div class="alert alert-warning border-0 small p-3 mb-4" style="background-color: var(--knd-bg-surface); color: var(--knd-plum);">
        <strong>Important:</strong> Clearing browser cookies or site data without first saving a
        recovery code can permanently lose access to this anonymous identity. Kindred stores only
        a cryptographic hash of your recovery code and cannot retrieve it once dismissed.
      </div>

      <div class="row g-4">
        <!-- Generate / View Status -->
        <div class="col-lg-6">
          <section class="knd-card p-4 h-100">
            <div class="d-flex align-items-center gap-2 mb-3">
              <svg lucideKeyRound [size]="18" style="color: var(--knd-plum);"></svg>
              <h2 class="h5 fw-bold mb-0">Back up this anonymous identity</h2>
            </div>

            @if (sessionService.session(); as s) {
              <div class="small knd-muted mb-3">
                <div>Session reference: <code>{{ s.sessionPublicId.slice(0, 13) }}…</code></div>
                <div>
                  Recovery code status:
                  @if (s.hasRecoveryCode) {
                    <strong style="color: var(--knd-teal);">Active ({{ s.recoveryHint }})</strong>
                  } @else {
                    <span>Not generated yet</span>
                  }
                </div>
              </div>
            }

            <button
              type="button"
              class="btn knd-btn-plum w-100 mb-3"
              [disabled]="generating()"
              (click)="onGenerateCode()"
            >
              {{ generating() ? 'Generating…' : 'Generate new recovery code' }}
            </button>

            @if (generatedCode(); as gc) {
              <div class="knd-card knd-bg-warm p-3 border-0">
                <div class="small fw-semibold mb-1" style="color: var(--knd-plum);">
                  Save this recovery code offline now:
                </div>
                <div class="d-flex align-items-center justify-content-between gap-2 bg-white p-2 px-3 rounded border mb-2">
                  <code class="fs-6 fw-bold" style="color: var(--knd-plum);">{{ gc.recoveryCode }}</code>
                  <button
                    type="button"
                    class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                    (click)="copyCode(gc.recoveryCode)"
                  >
                    @if (copied()) {
                      <svg lucideCheck [size]="14"></svg>
                      <span>Copied</span>
                    } @else {
                      <svg lucideCopy [size]="14"></svg>
                      <span>Copy</span>
                    }
                  </button>
                </div>
                <p class="small knd-muted mb-0">{{ gc.warning }}</p>
              </div>
            }
          </section>
        </div>

        <!-- Recover Existing Session -->
        <div class="col-lg-6">
          <section class="knd-card p-4 h-100">
            <div class="d-flex align-items-center gap-2 mb-3">
              <svg lucideRefreshCw [size]="18" style="color: var(--knd-teal);"></svg>
              <h2 class="h5 fw-bold mb-0">Restore a previous session</h2>
            </div>

            <p class="small knd-muted mb-3">
              Enter a recovery code you saved previously. Because recovery codes are single-use for
              safety, generate a fresh code after restoring.
            </p>

            <form (ngSubmit)="onRecover()">
              <label for="recover-input" class="form-label small fw-semibold">Recovery code</label>
              <input
                id="recover-input"
                name="recoveryCode"
                type="text"
                class="form-control mb-3 font-monospace"
                required
                minlength="12"
                [ngModel]="recoverInput()"
                (ngModelChange)="recoverInput.set($event)"
                placeholder="KND-XXXX-XXXX-XXXX-XXXX"
              />
              <button
                type="submit"
                class="btn knd-btn-cta w-100"
                [disabled]="recovering()"
              >
                {{ recovering() ? 'Restoring…' : 'Restore anonymous session' }}
              </button>
            </form>

            @if (recoverNotice()) {
              <div class="alert alert-success small mt-3 mb-0">{{ recoverNotice() }}</div>
            }
            @if (recoverError()) {
              <div class="alert alert-danger small mt-3 mb-0">{{ recoverError() }}</div>
            }
          </section>
        </div>

        <!-- Preferences & Browser Push -->
        <div class="col-lg-6">
          <section class="knd-card p-4 h-100">
            <div class="d-flex align-items-center gap-2 mb-3">
              <svg lucideBell [size]="18" style="color: var(--knd-orange);"></svg>
              <h2 class="h5 fw-bold mb-0">Region &amp; notification preferences</h2>
            </div>

            <div class="mb-3">
              <label for="pref-region" class="form-label small fw-semibold">
                Default origin region (optional)
              </label>
              <div class="d-flex gap-2">
                <select
                  id="pref-region"
                  class="form-select"
                  [ngModel]="preferredRegion()"
                  (ngModelChange)="preferredRegion.set($event)"
                >
                  <option value="">Keep unspecified</option>
                  @for (c of originOptions(); track c.code) {
                    <option [value]="c.code">{{ c.name }}</option>
                  }
                </select>
                <button
                  type="button"
                  class="btn btn-sm knd-btn-plum flex-shrink-0"
                  (click)="saveRegion()"
                >
                  Save
                </button>
              </div>
            </div>

            <hr style="border-color: var(--knd-border);" />

            <div class="d-flex justify-content-between align-items-center gap-3">
              <div>
                <div class="fw-semibold small">Browser Web Push alerts</div>
                <div class="small knd-muted">
                  Status:
                  @if (!push.supported()) {
                    Not supported in this browser
                  } @else if (push.subscribed()) {
                    Enabled on this device
                  } @else {
                    Off (Inbox always receives updates)
                  }
                </div>
              </div>
              @if (push.supported()) {
                @if (push.subscribed()) {
                  <button
                    type="button"
                    class="btn btn-sm knd-btn-outline-plum"
                    [disabled]="push.busy()"
                    (click)="push.disableNotifications()"
                  >
                    Turn off
                  </button>
                } @else {
                  <button
                    type="button"
                    class="btn btn-sm knd-btn-plum"
                    [disabled]="push.busy()"
                    (click)="enablePush()"
                  >
                    Enable
                  </button>
                }
              }
            </div>
          </section>
        </div>

        <!-- Blocks & Reset -->
        <div class="col-lg-6">
          <section class="knd-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <div class="d-flex align-items-center gap-2 mb-3">
                <svg lucideShieldCheck [size]="18" style="color: var(--knd-plum);"></svg>
                <h2 class="h5 fw-bold mb-0">Blocked participants ({{ blocks().length }})</h2>
              </div>

              @if (blocks().length === 0) {
                <p class="small knd-muted mb-3">
                  You have not blocked any anonymous participants in this session.
                </p>
              } @else {
                <div class="d-flex flex-column gap-2 mb-3">
                  @for (b of blocks(); track b.blockPublicId) {
                    <div class="d-flex justify-content-between align-items-center p-2 px-3 rounded knd-bg-warm small">
                      <div>
                        <span class="fw-semibold">Blocked participant</span>
                        <span class="knd-muted"> · {{ b.createdAt | relativeTime }}</span>
                        @if (b.reason) {
                          <div class="knd-muted">{{ b.reason }}</div>
                        }
                      </div>
                      <button
                        type="button"
                        class="btn btn-sm knd-btn-outline-plum py-0 px-2"
                        (click)="unblock(b.blockPublicId)"
                      >
                        Unblock
                      </button>
                    </div>
                  }
                </div>
              }
            </div>

            <div class="pt-3 border-top" style="border-color: var(--knd-border) !important;">
              <div class="small knd-muted mb-2">
                Want a completely clean slate on this browser?
              </div>
              <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                (click)="resetSession()"
              >
                Start fresh anonymous session
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  `,
})
export class SessionRecoveryComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly socket = inject(SocketService);
  private readonly toast = inject(ToastService);
  readonly sessionService = inject(SessionService);
  readonly push = inject(PushService);
  readonly meta = inject(MetadataService);

  readonly generating = signal(false);
  readonly generatedCode = signal<GeneratedRecoveryCode | null>(null);
  readonly copied = signal(false);

  readonly recoverInput = signal('');
  readonly recovering = signal(false);
  readonly recoverNotice = signal<string | null>(null);
  readonly recoverError = signal<string | null>(null);

  readonly preferredRegion = signal('');
  readonly blocks = signal<BlockEntry[]>([]);

  originOptions() {
    return (this.meta.metadata()?.countries ?? []).filter((c) => c.code !== 'ANY');
  }

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    await this.push.refreshStatus();
    const s = this.sessionService.session();
    if (s?.preferredRegion) {
      this.preferredRegion.set(s.preferredRegion);
    }
    await this.loadBlocks();
  }

  async loadBlocks(): Promise<void> {
    try {
      this.blocks.set(await this.api.listBlocks());
    } catch {
      // ignore
    }
  }

  async onGenerateCode(): Promise<void> {
    this.generating.set(true);
    this.copied.set(false);
    try {
      this.generatedCode.set(await this.sessionService.generateRecoveryCode());
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not generate recovery code',
        message: extractErrorMessage(err),
      });
    } finally {
      this.generating.set(false);
    }
  }

  async copyCode(code: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
    }
  }

  async onRecover(): Promise<void> {
    if (!this.recoverInput().trim()) return;

    this.recovering.set(true);
    this.recoverNotice.set(null);
    this.recoverError.set(null);

    try {
      const res = await this.sessionService.recoverWithCode(this.recoverInput().trim());
      this.recoverNotice.set(res.notice);
      this.recoverInput.set('');
      this.generatedCode.set(null);
      this.socket.reconnect();
      await this.loadBlocks();
      this.toast.show({
        tone: 'success',
        title: 'Anonymous session restored',
      });
    } catch (err) {
      this.recoverError.set(extractErrorMessage(err, 'Invalid or expired recovery code.'));
    } finally {
      this.recovering.set(false);
    }
  }

  async saveRegion(): Promise<void> {
    try {
      await this.sessionService.updatePreferences({
        preferredRegion: this.preferredRegion(),
      });
      this.toast.show({ tone: 'success', title: 'Region preference updated' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Update failed',
        message: extractErrorMessage(err),
      });
    }
  }

  async enablePush(): Promise<void> {
    const res = await this.push.enableNotifications();
    this.toast.show({
      tone: res.enabled ? 'success' : 'info',
      title: res.enabled ? 'Browser notifications enabled' : 'Inbox notifications active',
      message: res.reason,
    });
  }

  async unblock(blockPublicId: string): Promise<void> {
    try {
      await this.api.unblock(blockPublicId);
      await this.loadBlocks();
      this.toast.show({ tone: 'info', title: 'Participant unblocked' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not unblock',
        message: extractErrorMessage(err),
      });
    }
  }

  async resetSession(): Promise<void> {
    try {
      await this.sessionService.resetSession();
      this.generatedCode.set(null);
      this.socket.reconnect();
      await this.loadBlocks();
      this.toast.show({
        tone: 'info',
        title: 'Started fresh anonymous session',
      });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not reset session',
        message: extractErrorMessage(err),
      });
    }
  }
}
