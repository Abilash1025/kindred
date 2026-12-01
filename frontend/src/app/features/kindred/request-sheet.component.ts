import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon, LucideHandHeart, LucidePenLine, LucideSend } from '@lucide/angular';
import { LIMITS, readTone } from '../../core/kindred/compose';
import { KINDNESS_HINTS, KINDNESS_ICONS, iconFor } from '../../core/kindred/icons';
import { RoomService } from '../../core/kindred/room.service';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { SheetComponent } from '../../shared/components/sheet.component';

/** One kindness request, on its own: tapping a request on the wall opens just that person's ask. */
@Component({
  selector: 'kd-request-sheet',
  standalone: true,
  imports: [FormsModule, SheetComponent, LucideDynamicIcon, LucideHandHeart, LucidePenLine, LucideSend],
  template: `
    <kd-sheet [open]="!!room.requestOpen()" label="A stranger asked for kindness" (closed)="room.closeRequest()">
      @if (req(); as r) {
        <div class="rq">
          <p class="rq__eyebrow"><svg lucideHandHeart class="kd-ic" [size]="17"></svg> A stranger could use some warmth</p>
          <figure class="rq__card">
            <figcaption class="rq__cat">
              <svg [lucideIcon]="icon()" class="kd-ic" [size]="20"></svg> {{ meta.kindnessCategoryLabel(r.category) }}
            </figcaption>
            <blockquote class="rq__note">“{{ r.promptNote || hint() }}”</blockquote>
            <p class="rq__fine">Anonymous · they will never know who wrote back.</p>
          </figure>

          @if (writing()) {
            <div class="rq__write">
              <label class="kd-label" for="rq-text">Your words to this stranger</label>
              <textarea
                id="rq-text"
                class="kd-paper-input"
                rows="5"
                [maxlength]="limits.kindnessContent.max"
                placeholder="You’re doing better than you think…"
                [ngModel]="text()"
                (ngModelChange)="text.set($event); error.set(null)"
              ></textarea>
              @if (error()) {
                <p class="kd-hint" role="alert">{{ error() }}</p>
              }
              <button type="button" class="kd-btn kd-btn--primary kd-btn--big" [disabled]="sending()" (click)="send()">
                <svg lucideSend class="kd-ic" [size]="18"></svg> {{ sending() ? 'Sending…' : 'Send it' }}
              </button>
            </div>
          } @else {
            <button type="button" class="kd-btn kd-btn--primary kd-btn--big" (click)="writing.set(true)">
              <svg lucidePenLine class="kd-ic" [size]="19"></svg> Write something kind
            </button>
          }
        </div>
      }
    </kd-sheet>
  `,
})
export class RequestSheetComponent {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly room = inject(RoomService);
  readonly meta = inject(MetadataService);

  readonly limits = LIMITS;
  readonly writing = signal(false);
  readonly text = signal('');
  readonly error = signal<string | null>(null);
  readonly sending = signal(false);

  /** Kept after the window closes so its content does not vanish mid-fade. */
  readonly req = computed(() => this.room.requestOpen());
  readonly icon = computed(() => iconFor(KINDNESS_ICONS, this.req()?.category ?? ''));
  readonly hint = computed(() => KINDNESS_HINTS[this.req()?.category ?? ''] ?? 'A little warmth would help.');

  constructor() {
    effect(() => {
      if (!this.room.requestOpen()) return;
      untracked(() => {
        void this.meta.load().catch(() => null);
        this.writing.set(false);
        this.text.set('');
        this.error.set(null);
      });
    });
  }

  async send(): Promise<void> {
    const r = this.req();
    if (!r) return;
    const content = this.text().trim();
    const tone = readTone(content);
    if (tone.harsh) {
      this.error.set(tone.label);
      return;
    }
    if (content.length < LIMITS.kindnessContent.min) {
      this.error.set('A few more words — at least 10 characters.');
      return;
    }
    this.sending.set(true);
    try {
      const res = await this.api.giveKindness({ category: r.category, content, requestPublicId: r.publicId });
      this.push.offerAfterInteraction();
      this.toast.show({
        tone: res.heldForReview ? 'warning' : 'success',
        title: res.heldForReview ? 'Held for a gentle check' : 'Your words just landed',
        message: 'They’ll never know who you are.',
      });
      this.room.closeRequest();
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Could not send your words.'));
    } finally {
      this.sending.set(false);
    }
  }
}
