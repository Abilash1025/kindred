import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideBell,
  LucideCheck,
  LucideChevronDown,
  LucideCopy,
  LucideEarth,
  LucideKeyRound,
  LucideLock,
  LucideRefreshCw,
  LucideShieldCheck,
  LucideTriangleAlert,
} from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { BlockEntry, GeneratedRecoveryCode } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { SocketService } from '../../core/services/socket.service';
import { ToastService } from '../../core/services/toast.service';
import { CountryPickerComponent } from '../../shared/components/country-picker.component';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

type KeyMode = 'make' | 'use';

/** What a key looks like before one has been made: a prefix and four hidden groups. */
const HIDDEN_GROUPS: readonly string[] = ['KND', '••••', '••••', '••••', '••••'];

/** The whole story in three short beats. */
const STEPS: readonly string[] = ['Make a key', 'Keep it where only you look', 'Paste it on any new device'];

/**
 * Recovery key. One vault card does the two jobs (make a key, or use one); everything else lives in a quiet
 * "more" area underneath so the page stays simple.
 */
@Component({
  selector: 'app-session-recovery',
  standalone: true,
  imports: [
    FormsModule,
    RelativeTimePipe,
    CountryPickerComponent,
    LucideKeyRound,
    LucideCopy,
    LucideCheck,
    LucideBell,
    LucideEarth,
    LucideLock,
    LucideChevronDown,
    LucideShieldCheck,
    LucideRefreshCw,
    LucideTriangleAlert,
  ],
  template: `
    <div class="info rk">
      <header class="rk-head">
        <p class="info__eyebrow">No email. No password.</p>
        <h1 class="info__title">Keep your <em>mailbox</em></h1>
        <p class="rk-head__lede">
          Kindout gives you an anonymous mailbox without signup. Save your secret key privately to restore your letters, saved posts and conversations on another device. Each key works once. Creating a replacement cancels the previous key.
        </p>
      </header>

      <section class="rk-card" [attr.data-mode]="mode()" aria-label="Keep your mailbox">
        <div class="rk-card__top">
          <div class="rk-switch" role="tablist" aria-label="What would you like to do?">
            <span class="rk-switch__thumb" aria-hidden="true"></span>
            <button type="button" role="tab" [attr.aria-selected]="mode() === 'make'" (click)="mode.set('make')">
              Make a key
            </button>
            <button type="button" role="tab" [attr.aria-selected]="mode() === 'use'" (click)="mode.set('use')">
              Use a key
            </button>
          </div>
          @if (sessionService.session(); as s) {
            @if (s.hasRecoveryCode) {
              <span class="rk-pill rk-pill--on"><svg lucideCheck class="kd-ic" [size]="14"></svg> Key active {{ s.recoveryHint }}</span>
            } @else {
              <span class="rk-pill">No key yet</span>
            }
          }
        </div>

        <div class="rk-card__body">
          <svg lucideKeyRound class="rk-card__watermark kd-ic" [size]="220" aria-hidden="true"></svg>

          @if (mode() === 'make') {
            <div class="rk-key" [class.is-live]="!!generatedCode()" role="status" aria-live="polite">
              @for (part of groups(); track $index) {
                <span class="rk-key__tile" [style.--i]="$index">{{ part }}</span>
              }
            </div>

            @if (generatedCode(); as gc) {
              <p class="rk-card__hint rk-card__hint--warn">
                <svg lucideTriangleAlert class="kd-ic" [size]="17"></svg>
                Shown once. Copy it somewhere only you look.
              </p>
              <div class="rk-card__acts">
                <button type="button" class="rk-btn rk-btn--light" (click)="copyCode(gc.recoveryCode)">
                  @if (copied()) {
                    <svg lucideCheck class="kd-ic" [size]="18"></svg> Copied
                  } @else {
                    <svg lucideCopy class="kd-ic" [size]="18"></svg> Copy key
                  }
                </button>
                <button type="button" class="rk-btn rk-btn--line" [disabled]="generating()" (click)="onGenerateCode()">
                  Make another
                </button>
              </div>
            } @else {
              <p class="rk-card__hint">
                <svg lucideLock class="kd-ic" [size]="17"></svg>
                We keep only a scrambled fingerprint, so nobody, not even us, can read it back.
              </p>
              <div class="rk-card__acts">
                <button type="button" class="rk-btn rk-btn--light" [disabled]="generating()" (click)="onGenerateCode()">
                  <svg lucideKeyRound class="kd-ic" [size]="18"></svg> {{ generating() ? 'Making it…' : 'Make my key' }}
                </button>
              </div>
            }
          } @else {
            <form class="rk-use" (ngSubmit)="onRecover()">
              <label class="rk-use__label" for="recover-input">Paste your key</label>
              <input
                id="recover-input"
                name="recoveryCode"
                type="text"
                class="rk-use__input"
                required
                minlength="12"
                autocomplete="off"
                spellcheck="false"
                [ngModel]="recoverInput()"
                (ngModelChange)="recoverInput.set($event)"
                placeholder="KND-XXXX-XXXX-XXXX-XXXX"
              />
              <p class="rk-card__hint">A key works once. Make a fresh one after you restore.</p>
              <div class="rk-card__acts">
                <button type="submit" class="rk-btn rk-btn--light" [disabled]="recovering() || !recoverInput().trim()">
                  <svg lucideRefreshCw class="kd-ic" [size]="18"></svg> {{ recovering() ? 'Restoring…' : 'Restore my mailbox' }}
                </button>
              </div>
              @if (recoverNotice()) {
                <p class="rk-msg rk-msg--ok" role="status">{{ recoverNotice() }}</p>
              }
              @if (recoverError()) {
                <p class="rk-msg rk-msg--bad" role="alert">{{ recoverError() }}</p>
              }
            </form>
          }
        </div>

        <div class="rk-card__stub">
          <span>{{ mode() === 'make' ? 'Shown once' : 'Works once' }}</span>
          @if (sessionService.session(); as s) {
            <span>Session {{ s.sessionPublicId.slice(0, 8) }}</span>
          }
        </div>
      </section>

      <ol class="rk-steps" aria-label="How it works">
        @for (step of steps; track step; let i = $index) {
          <li><b>{{ i + 1 }}</b> {{ step }}</li>
        }
      </ol>

      <p class="rk-warn">
        <svg lucideTriangleAlert class="kd-ic" [size]="18"></svg>
        Clear your browser data before saving a key and this mailbox is gone for good. We cannot bring it back.
      </p>

      <div class="rk-more">
        <details class="rk-row">
          <summary>
            <svg lucideEarth class="kd-ic" [size]="19"></svg>
            <span class="rk-row__name">Your country</span>
            <span class="rk-row__state">{{ savedRegion() || 'Not set' }}</span>
            <svg lucideChevronDown class="kd-ic rk-row__chev" [size]="18"></svg>
          </summary>
          <div class="rk-row__body">
            <p class="info-card__fine">The default “writing from” country on your letters and questions.</p>
            <div class="info-row">
              <kd-country-picker label="Your country" placeholder="Your country…" [value]="preferredRegion()" (valueChange)="preferredRegion.set($event)" />
              <button type="button" class="kd-btn kd-btn--soft" [disabled]="!preferredRegion()" (click)="saveRegion()">Save</button>
            </div>
          </div>
        </details>

        <details class="rk-row">
          <summary>
            <svg lucideBell class="kd-ic" [size]="19"></svg>
            <span class="rk-row__name">Alerts</span>
            <span class="rk-row__state">{{ !push.supported() ? 'Unavailable' : push.subscribed() ? 'On' : 'Off' }}</span>
            <svg lucideChevronDown class="kd-ic rk-row__chev" [size]="18"></svg>
          </summary>
          <div class="rk-row__body">
            <p class="info-card__fine">
              @if (!push.supported()) {
                This browser can’t show alerts. Replies still land in your mailbox.
              } @else if (push.subscribed()) {
                Alerts are on for this device.
              } @else {
                Replies always land in your mailbox; alerts just tell you sooner.
              }
            </p>
            @if (push.supported()) {
              @if (push.subscribed()) {
                <button type="button" class="kd-btn kd-btn--ghost" [disabled]="push.busy()" (click)="push.disableNotifications()">Turn alerts off</button>
              } @else {
                <button type="button" class="kd-btn kd-btn--soft" [disabled]="push.busy()" (click)="enablePush()">Turn alerts on</button>
              }
            }
          </div>
        </details>

        <details class="rk-row">
          <summary>
            <svg lucideShieldCheck class="kd-ic" [size]="19"></svg>
            <span class="rk-row__name">Blocked &amp; start over</span>
            <span class="rk-row__state">{{ blocks().length }} blocked</span>
            <svg lucideChevronDown class="kd-ic rk-row__chev" [size]="18"></svg>
          </summary>
          <div class="rk-row__body">
            @if (blocks().length === 0) {
              <p class="info-card__fine">You have not blocked anyone in this session.</p>
            } @else {
              <ul class="info-list">
                @for (b of blocks(); track b.blockPublicId) {
                  <li>
                    <span>
                      <strong>Blocked stranger</strong> · {{ b.createdAt | relativeTime }}
                      @if (b.reason) {
                        <small>{{ b.reason }}</small>
                      }
                    </span>
                    <button type="button" class="kd-btn kd-btn--ghost" (click)="unblock(b.blockPublicId)">Unblock</button>
                  </li>
                }
              </ul>
            }

            <div class="info-danger">
              <div>
                <strong>Start over on this browser</strong>
                <p class="info-card__fine">Forgets this mailbox here and begins a brand new anonymous session. Save a key first if you want the old one back.</p>
              </div>
              @if (confirmReset()) {
                <div class="info-danger__acts">
                  <button type="button" class="kd-btn kd-btn--danger" (click)="resetSession()">Yes, start over</button>
                  <button type="button" class="kd-btn kd-btn--ghost" (click)="confirmReset.set(false)">Keep it</button>
                </div>
              } @else {
                <button type="button" class="kd-btn kd-btn--ghost" (click)="confirmReset.set(true)">Start fresh</button>
              }
            </div>
          </div>
        </details>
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

  readonly steps = STEPS;
  readonly mode = signal<KeyMode>('make');
  readonly generating = signal(false);
  readonly generatedCode = signal<GeneratedRecoveryCode | null>(null);
  readonly copied = signal(false);

  /** The key split into its groups, or hidden placeholders until one is made. */
  readonly groups = computed<readonly string[]>(() => {
    const code = this.generatedCode()?.recoveryCode;
    return code ? code.split('-') : HIDDEN_GROUPS;
  });

  readonly recoverInput = signal('');
  readonly recovering = signal(false);
  readonly recoverNotice = signal<string | null>(null);
  readonly recoverError = signal<string | null>(null);

  readonly preferredRegion = signal('');
  readonly savedRegion = computed(() => this.sessionService.session()?.preferredRegion ?? '');
  readonly blocks = signal<BlockEntry[]>([]);
  readonly confirmReset = signal(false);

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch((err: unknown) => console.error('Could not load platform metadata', err));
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
    } catch (err) {
      console.warn('[kindred] could not load the blocked list', err);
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
        title: 'Could not keep your mailbox',
        message: extractErrorMessage(err),
      });
    } finally {
      this.generating.set(false);
    }
  }

  async copyCode(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
    } catch (err) {
      console.warn('[kindred] clipboard unavailable', err);
      this.toast.show({ tone: 'warning', title: 'Could not copy', message: 'Select the key and copy it by hand.' });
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
      this.toast.show({ tone: 'success', title: 'Your mailbox is back' });
    } catch (err) {
      this.recoverError.set(extractErrorMessage(err, 'That key is not valid, or it was already used.'));
    } finally {
      this.recovering.set(false);
    }
  }

  async saveRegion(): Promise<void> {
    try {
      await this.sessionService.updatePreferences({ preferredRegion: this.preferredRegion() });
      this.toast.show({ tone: 'success', title: 'Country saved' });
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not save', message: extractErrorMessage(err) });
    }
  }

  async enablePush(): Promise<void> {
    const res = await this.push.enableNotifications();
    this.toast.show({
      tone: res.enabled ? 'success' : 'info',
      title: res.enabled ? 'Alerts are on' : 'Replies still land in your mailbox',
      message: res.reason,
    });
  }

  async unblock(blockPublicId: string): Promise<void> {
    try {
      await this.api.unblock(blockPublicId);
      await this.loadBlocks();
      this.toast.show({ tone: 'info', title: 'Unblocked' });
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not unblock', message: extractErrorMessage(err) });
    }
  }

  async resetSession(): Promise<void> {
    try {
      await this.sessionService.resetSession();
      this.generatedCode.set(null);
      this.confirmReset.set(false);
      this.socket.reconnect();
      await this.loadBlocks();
      this.toast.show({ tone: 'info', title: 'Started fresh' });
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not start over', message: extractErrorMessage(err) });
    }
  }
}
