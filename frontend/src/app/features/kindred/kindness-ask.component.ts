import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideArrowRight,
  LucideBookmark,
  LucideDynamicIcon,
  LucideFlag,
  LucideSailboat,
  LucideSend,
} from '@lucide/angular';
import { LIMITS, readTone } from '../../core/kindred/compose';
import { KINDNESS_HINTS, KINDNESS_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import { requestItem } from '../../core/kindred/wall';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { KindnessAppreciationType, RequestKindnessResponse } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { ReportBlockModalComponent } from '../../shared/components/report-block-modal.component';

export const APPRECIATIONS: ReadonlyArray<{ type: KindnessAppreciationType; label: string }> = [
  { type: 'MADE_ME_SMILE', label: 'This made me smile.' },
  { type: 'NEEDED_THIS_TODAY', label: 'I needed this today.' },
  { type: 'THANK_YOU_STRANGER', label: 'Thank you, stranger.' },
  { type: 'APPRECIATE_YOUR_WORDS', label: 'I appreciate your words.' },
];

@Component({
  selector: 'kd-kindness-ask',
  standalone: true,
  imports: [
    FormsModule,
    ReportBlockModalComponent,
    LucideDynamicIcon,
    LucideArrowRight,
    LucideBookmark,
    LucideFlag,
    LucideSailboat,
    LucideSend,
  ],
  template: `
    <h3 class="room-h3 room-h3--center">What kind of kindness <em>would help today?</em></h3>

    @if (response(); as res) {
      @if (res.matched && res.message; as msg) {
        <div class="kd-mood__reply">
          <p class="kd-read__meta">
            <svg [lucideIcon]="kindIcon(msg.category)" class="kd-ic" [size]="16"></svg>
            A stranger wrote this for you · {{ meta.kindnessCategoryLabel(msg.category) }}
          </p>
          <div class="kd-read__paper">{{ msg.content }}</div>
          <p class="kd-read__ask">Tell them it landed — no names, no counts:</p>
          <div class="kd-reacts">
            @for (a of appreciations; track a.type) {
              <button
                type="button"
                class="kd-react"
                [attr.aria-pressed]="appreciated() === a.type"
                [disabled]="!!appreciated() || appreciating()"
                (click)="appreciate(msg.publicId, a.type)"
              >
                {{ a.label }}
              </button>
            }
          </div>
          <div class="kd-row kd-row--actions">
            <button type="button" class="kd-btn kd-btn--ghost" [disabled]="saved()" (click)="save(msg.publicId)">
              <svg lucideBookmark class="kd-ic" [size]="18"></svg> {{ saved() ? 'Saved to your line' : 'Keep it' }}
            </button>
            <button type="button" class="kd-link" (click)="safetyOpen.set(true)">
              <svg lucideFlag [size]="15"></svg> Report or block
            </button>
            <button type="button" class="kd-link" (click)="reset()">Ask again <svg lucideArrowRight [size]="15"></svg></button>
          </div>
          <app-report-block-modal
            [open]="safetyOpen()"
            targetType="KINDNESS_MESSAGE"
            [targetPublicId]="msg.publicId"
            (closed)="safetyOpen.set(false)"
          />
        </div>
      } @else {
        <div class="kd-mood__sent" role="status">
          <span class="kd-mood__boat"><svg lucideSailboat class="kd-ic" [size]="42"></svg></span>
          <div>
            <p class="kd-mood__sent-title">Your request is out there.</p>
            <p class="kd-mood__sent-text">
              A stranger is writing to you <span class="kd-typing"><i></i><i></i><i></i></span> — their words will land in your mailbox.
            </p>
            <div class="kd-row">
              <button type="button" class="kd-btn kd-btn--soft" (click)="room.go('mailbox', undefined, { replace: true })">Open my mailbox</button>
              <button type="button" class="kd-link" (click)="reset()">Ask for something else</button>
            </div>
          </div>
        </div>
      }
    } @else if (!category()) {
      <div class="kd-mood__tokens">
        @for (c of meta.metadata()?.kindnessCategories ?? []; track c.code; let i = $index) {
          <button type="button" class="kd-token kd-tone-{{ (i % 4) + 1 }}" (click)="category.set(c.code)">
            <svg [lucideIcon]="kindIcon(c.code)" class="kd-ic" [size]="34"></svg>
            <strong>{{ c.label }}</strong>
            <span>{{ hint(c.code) }}</span>
          </button>
        }
      </div>
    } @else {
      <div class="kd-mood__more">
        <p class="kd-mood__picked">
          <svg [lucideIcon]="kindIcon(category()!)" class="kd-ic" [size]="28"></svg>
          <span>{{ meta.kindnessCategoryLabel(category()!) }}</span>
          <button type="button" class="kd-btn kd-btn--soft kd-mood__change" (click)="category.set(null)">Change</button>
        </p>
        <label class="kd-label" for="ask-note">Anything you’d like them to know? <small>(optional)</small></label>
        <textarea
          id="ask-note"
          class="kd-paper-input"
          rows="4"
          [maxlength]="limits.kindnessNote.max"
          placeholder="Rough week. Could use a little…"
          [ngModel]="note()"
          (ngModelChange)="note.set($event)"
        ></textarea>
        <p class="kd-fine">{{ note().length }} / {{ limits.kindnessNote.max }} · never shown with anything that identifies you</p>
        @if (error()) {
          <p class="kd-hint" role="alert">{{ error() }}</p>
        }
        <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="sending()" (click)="send()">
          <svg lucideSend class="kd-ic" [size]="19"></svg> {{ sending() ? 'Sending…' : 'Ask for kindness' }}
        </button>
      </div>
    }

    @if (!response()) {
      <div class="kd-give__queue kn-queue">
        <div>
          <p class="kd-give__queue-title">Leave a note in the queue</p>
          <p class="kd-fine">
            It goes to the next stranger who asks for this kind of kindness.
            @if (queuedCount() !== null) {
              {{ queuedCount() }} notes are already waiting.
            }
          </p>
        </div>
        <div class="kd-chips" role="group" aria-label="Kind of kindness">
          @for (c of meta.metadata()?.kindnessCategories ?? []; track c.code) {
            <button type="button" class="kd-chip" [attr.aria-pressed]="queueCategory() === c.code" (click)="queueCategory.set(c.code)">
              <svg [lucideIcon]="kindIcon(c.code)" class="kd-ic" [size]="16"></svg> {{ c.label }}
            </button>
          }
        </div>
        <textarea
          class="kd-paper-input"
          rows="3"
          aria-label="A note for whoever asks next"
          [maxlength]="limits.kindnessContent.max"
          placeholder="Whoever reads this: you are allowed to rest."
          [ngModel]="queueText()"
          (ngModelChange)="queueText.set($event); queueError.set(null)"
        ></textarea>
        @if (queueError()) {
          <p class="kd-hint" role="alert">{{ queueError() }}</p>
        }
        <div class="kd-row">
          <button type="button" class="kd-btn kd-btn--primary" [disabled]="queueSending()" (click)="sendToQueue()">
            <svg lucideSend class="kd-ic" [size]="17"></svg> {{ queueSending() ? 'Sending…' : 'Leave it in the queue' }}
          </button>
        </div>
      </div>
    }
  `,
})
export class KindnessAskComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly meta = inject(MetadataService);
  readonly room = inject(RoomService);

  readonly limits = LIMITS;
  readonly appreciations = APPRECIATIONS;
  readonly category = signal<string | null>(null);
  readonly note = signal('');
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly response = signal<RequestKindnessResponse | null>(null);
  readonly appreciated = signal<KindnessAppreciationType | null>(null);
  readonly appreciating = signal(false);
  readonly saved = signal(false);
  readonly safetyOpen = signal(false);
  readonly queueCategory = signal('GENERAL_ENCOURAGEMENT');
  readonly queueText = signal('');
  readonly queueError = signal<string | null>(null);
  readonly queueSending = signal(false);
  readonly queuedCount = signal<number | null>(null);

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch(() => null);
    try {
      const summary = await this.api.getKindnessSummary();
      this.queuedCount.set(summary.queuedMessagesCount);
    } catch {
      this.queuedCount.set(null);
    }
  }

  kindIcon(code: string) {
    return iconFor(KINDNESS_ICONS, code);
  }

  hint(code: string): string {
    return KINDNESS_HINTS[code] ?? '';
  }

  async send(): Promise<void> {
    const category = this.category();
    if (!category) return;
    this.sending.set(true);
    this.error.set(null);
    try {
      const promptNote = this.note().trim() || undefined;
      const res = await this.api.requestKindness({ category, promptNote });
      this.response.set(res);
      this.push.offerAfterInteraction();
      if (!res.matched) {
        this.room.pin(
          requestItem(
            { publicId: res.requestPublicId, category, promptNote: promptNote ?? null, createdAt: new Date().toISOString() },
            true,
          ),
        );
      }
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Could not send your request.'));
    } finally {
      this.sending.set(false);
    }
  }

  async sendToQueue(): Promise<void> {
    const tone = readTone(this.queueText());
    if (tone.harsh) {
      this.queueError.set(tone.label);
      return;
    }
    if (this.queueText().trim().length < LIMITS.kindnessContent.min) {
      this.queueError.set('A few more words — at least 10 characters.');
      return;
    }
    this.queueSending.set(true);
    this.queueError.set(null);
    try {
      const res = await this.api.giveKindness({
        category: this.queueCategory(),
        content: this.queueText().trim(),
      });
      this.push.offerAfterInteraction();
      this.queueText.set('');
      this.queuedCount.update((n) => (n === null ? 1 : n + 1));
      this.toast.show({
        tone: res.heldForReview ? 'warning' : 'success',
        title: res.heldForReview
          ? 'Held for a gentle check'
          : res.deliveredImmediately
            ? 'Delivered — it just landed'
            : 'Waiting in the queue for the next person',
        message: 'They’ll never know who you are.',
      });
    } catch (err) {
      this.queueError.set(extractErrorMessage(err, 'Could not send your words.'));
    } finally {
      this.queueSending.set(false);
    }
  }

  async appreciate(publicId: string, type: KindnessAppreciationType): Promise<void> {
    this.appreciating.set(true);
    try {
      await this.api.appreciateKindness(publicId, type);
      this.appreciated.set(type);
      this.toast.show({ tone: 'success', title: 'They’ll know it landed', message: 'No names, no counts — just that.' });
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not send that', message: extractErrorMessage(err) });
    } finally {
      this.appreciating.set(false);
    }
  }

  async save(publicId: string): Promise<void> {
    try {
      await this.api.saveMoment('KINDNESS_MESSAGE', publicId);
      this.saved.set(true);
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not save', message: extractErrorMessage(err) });
    }
  }

  reset(): void {
    this.response.set(null);
    this.category.set(null);
    this.note.set('');
    this.appreciated.set(null);
    this.saved.set(false);
  }
}
