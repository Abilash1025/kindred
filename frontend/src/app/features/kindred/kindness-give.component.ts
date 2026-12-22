import { Component, computed, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideDynamicIcon,
  LucideHeart,
  LucidePenLine,
  LucideRefreshCw,
  LucideSend,
  LucideX,
} from '@lucide/angular';
import { LIMITS, readTone } from '../../core/kindred/compose';
import { KINDNESS_HINTS, KINDNESS_ICONS, iconFor } from '../../core/kindred/icons';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { KindnessSummary, OpenKindnessRequestItem } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'kd-kindness-give',
  standalone: true,
  imports: [FormsModule, RelativeTimePipe, LucideDynamicIcon, LucideHeart, LucidePenLine, LucideRefreshCw, LucideSend, LucideX],
  template: `
    <h3 class="room-h3 room-h3--center">
      @if (requests().length > 0) {
        {{ requests().length === 1 ? 'A stranger asked' : requests().length + ' strangers asked' }} for <em>a little warmth.</em>
      } @else {
        Leave warmth for <em>whoever asks next.</em>
      }
    </h3>

    @if (summary(); as s) {
      <p class="kd-give__prompt"><svg lucideHeart class="kd-ic" [size]="18"></svg> Today’s prompt: {{ s.dailyPrompt }}</p>
    }

    @if (loading()) {
      <div class="kd-give__cards" aria-busy="true">
        @for (s of [0, 1, 2]; track s) {
          <div class="kd-req kd-req--skeleton"></div>
        }
      </div>
    } @else if (requests().length > 0) {
      <select class="room-search" aria-label="Filter kindness requests" [value]="categoryFilter()" (change)="categoryFilter.set($any($event.target).value)">
        <option value="">All kinds of support</option>
        @for (code of categories(); track code) {
          <option [value]="code">{{ meta.kindnessCategoryLabel(code) }}</option>
        }
      </select>
      <div class="kd-give__cards">
        @for (req of visibleRequests(); track req.publicId; let i = $index) {
          <div class="kd-req kd-tone-{{ (i % 4) + 1 }}" [class.is-flipped]="writingFor() === req.publicId">
            <div class="kd-req__inner">
              <div class="kd-req__face kd-req__front" [attr.aria-hidden]="writingFor() === req.publicId">
                <p class="kd-req__cat">
                  <svg [lucideIcon]="kindIcon(req.category)" class="kd-ic" [size]="16"></svg> {{ meta.kindnessCategoryLabel(req.category) }}
                </p>
                <p class="kd-req__note">“{{ req.promptNote || hint(req.category) }}”</p>
                <p class="kd-req__when">asked {{ req.createdAt | relativeTime }}</p>
                <button type="button" class="kd-btn kd-btn--soft" [tabindex]="writingFor() === req.publicId ? -1 : 0" (click)="startWriting(req)">
                  <svg lucidePenLine class="kd-ic" [size]="18"></svg> Write something kind
                </button>
              </div>
              <div class="kd-req__face kd-req__back" [attr.aria-hidden]="writingFor() !== req.publicId">
                @if (writingFor() === req.publicId) {
                  <label class="kd-label" [for]="'give-' + req.publicId">To this stranger</label>
                  <textarea
                    class="kd-paper-input"
                    rows="4"
                    [id]="'give-' + req.publicId"
                    [maxlength]="limits.kindnessContent.max"
                    placeholder="You’re doing better than you think…"
                    [ngModel]="text()"
                    (ngModelChange)="text.set($event); error.set(null)"
                  ></textarea>
                  @if (error()) {
                    <p class="kd-hint" role="alert">{{ error() }}</p>
                  }
                  <div class="kd-row">
                    <button type="button" class="kd-btn kd-btn--primary" [disabled]="sending()" (click)="send(req)">
                      <svg lucideSend class="kd-ic" [size]="17"></svg> {{ sending() ? 'Sending…' : 'Send' }}
                    </button>
                    <button type="button" class="kd-link" (click)="writingFor.set(null)"><svg lucideX [size]="15"></svg> Cancel</button>
                  </div>
                }
              </div>
            </div>
          </div>
        }
      </div>
    }

    <div class="kd-give__refresh">
      <button type="button" class="kd-link" (click)="refresh()"><svg lucideRefreshCw [size]="15"></svg> Check for new requests</button>
    </div>
  `,
})
export class KindnessGiveComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly meta = inject(MetadataService);

  readonly limits = LIMITS;
  readonly summary = signal<KindnessSummary | null>(null);
  readonly requests = signal<OpenKindnessRequestItem[]>([]);
  readonly categoryFilter=signal('');
  readonly categories=computed(()=>Array.from(new Set(this.requests().map(r=>r.category))));
  readonly visibleRequests=computed(()=>this.categories().includes(this.categoryFilter()) ?
    this.requests().filter(req=>req.category===this.categoryFilter()) : this.requests());
  readonly loading = signal(true);
  readonly writingFor = signal<string | null>(null);
  readonly text = signal('');
  readonly error = signal<string | null>(null);
  readonly sending = signal(false);

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch(() => null);
    await this.refresh();
  }

  kindIcon(code: string) {
    return iconFor(KINDNESS_ICONS, code);
  }

  hint(code: string): string {
    return KINDNESS_HINTS[code] ?? 'A little warmth would help.';
  }

  async refresh(): Promise<void> {
    this.loading.set(true);
    try {
      const summary = await this.api.getKindnessSummary();
      this.summary.set(summary);
      this.requests.set(summary.openRequests);
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not load requests', message: extractErrorMessage(err) });
    } finally {
      this.loading.set(false);
    }
  }

  startWriting(req: OpenKindnessRequestItem): void {
    this.text.set('');
    this.error.set(null);
    this.writingFor.set(req.publicId);
  }

  async send(req: OpenKindnessRequestItem): Promise<void> {
    const problem = this.check(this.text());
    if (problem) {
      this.error.set(problem);
      return;
    }
    if (await this.give(req.category, this.text().trim(), req.publicId)) {
      this.writingFor.set(null);
      this.requests.update((list) => list.filter((r) => r.publicId !== req.publicId));
    }
  }

  private check(value: string): string | null {
    const tone = readTone(value);
    if (tone.harsh) return tone.label;
    return value.trim().length < LIMITS.kindnessContent.min ? 'A few more words — at least 10 characters.' : null;
  }

  private async give(category: string, content: string, requestPublicId?: string): Promise<boolean> {
    this.sending.set(true);
    try {
      const res = await this.api.giveKindness({ category, content, requestPublicId });
      this.push.offerAfterInteraction();
      this.toast.show({
        tone: res.heldForReview ? 'warning' : 'success',
        title: res.heldForReview
          ? 'Held for a gentle check'
          : res.deliveredImmediately
            ? 'Delivered — it just landed'
            : 'Waiting in the queue for the next person',
        message: 'They’ll never know who you are.',
      });
      return true;
    } catch (err) {
      this.error.set(extractErrorMessage(err, 'Could not send your words.'));
      return false;
    } finally {
      this.sending.set(false);
    }
  }
}
