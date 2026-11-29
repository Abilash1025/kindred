import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideBookmark,
  LucideFlag,
  LucideLock,
  LucideMessageCircle,
  LucideSend,
} from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { LetterDetail, ReportTargetType } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { ToastService } from '../../core/services/toast.service';
import { ReportBlockModalComponent } from '../../shared/components/report-block-modal.component';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-letter-detail',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    RelativeTimePipe,
    ReportBlockModalComponent,
    LucideBookmark,
    LucideFlag,
    LucideMessageCircle,
    LucideSend,
    LucideLock,
  ],
  template: `
    <div class="container py-5" style="max-width: 52rem;">
      <div class="mb-4 d-flex justify-content-between align-items-center">
        <a routerLink="/letters" class="small text-decoration-none knd-muted knd-back">← Back to Letters</a>
        <a routerLink="/inbox" class="small text-decoration-none" style="color: var(--knd-plum);">
          My Inbox →
        </a>
      </div>

      @if (loading()) {
        <div class="knd-letter-sheet p-5 placeholder-glow">
          <span class="placeholder col-4 mb-3"></span>
          <span class="placeholder col-8 mb-4"></span>
          <span class="placeholder col-12 mb-2"></span>
          <span class="placeholder col-11 mb-2"></span>
          <span class="placeholder col-9"></span>
        </div>
      } @else if (errorMsg()) {
        <div class="knd-card knd-bg-warm p-5 text-center">
          <h1 class="h5 fw-bold mb-2">Letter unavailable</h1>
          <p class="small knd-muted mb-3">{{ errorMsg() }}</p>
          <a routerLink="/letters" class="btn btn-sm knd-btn-plum">Return to Letters</a>
        </div>
      } @else if (letter(); as item) {
        <article class="knd-letter-sheet p-4 p-lg-5 mb-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="knd-badge-plum">{{ meta.letterCategoryLabel(item.category) }}</span>
              @if (item.visibility === 'PRIVATE') {
                <span class="knd-badge-teal">
                  <svg lucideLock [size]="12"></svg>
                  <span>Private correspondence</span>
                </span>
              }
              <span class="small knd-muted">{{ meta.countryName(item.originCountry) }}</span>
            </div>

            <div class="d-flex align-items-center gap-2">
              <button
                type="button"
                class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                (click)="toggleSave()"
              >
                <svg
                  lucideBookmark
                  [size]="14"
                  [style.fill]="item.savedPublicId ? 'var(--knd-orange)' : 'none'"
                  [style.color]="item.savedPublicId ? 'var(--knd-orange)' : 'currentColor'"
                ></svg>
                <span>{{ item.savedPublicId ? 'Saved' : 'Save' }}</span>
              </button>

              @if (!item.isOwn) {
                <button
                  type="button"
                  class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                  (click)="openSafetyModal('LETTER', item.publicId)"
                >
                  <svg lucideFlag [size]="14"></svg>
                  <span>Safety</span>
                </button>
              }
            </div>
          </div>

          <p class="knd-handwritten mb-2">Dear stranger,</p>
          <h1 class="h2 fw-bold mb-4">{{ item.title }}</h1>

          <div class="knd-letter-body mb-4" style="white-space: pre-line;">{{ item.content }}</div>

          <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 pt-3 border-top" style="border-color: var(--knd-border) !important;">
            <span class="knd-handwritten">Sent {{ item.createdAt | relativeTime }}</span>

            @if (!item.isOwn && (item.visibility === 'PUBLIC' || item.isDeliveredToMe)) {
              <button
                type="button"
                class="btn btn-sm knd-btn-plum d-inline-flex align-items-center gap-1"
                [disabled]="inviting()"
                (click)="inviteConversation()"
              >
                <svg lucideMessageCircle [size]="15"></svg>
                <span>Invite to private conversation</span>
              </button>
            }
          </div>
        </article>

        <!-- Replies Section -->
        <section class="mb-4">
          <h2 class="h5 fw-bold mb-3">
            Replies ({{ item.replies.length }})
          </h2>

          @if (item.replies.length === 0) {
            <div class="knd-card knd-bg-warm p-4 text-center mb-4">
              <p class="small knd-muted mb-0">
                No replies yet. Write a thoughtful response below if this letter moved you.
              </p>
            </div>
          } @else {
            <div class="d-flex flex-column gap-3 mb-4">
              @for (reply of item.replies; track reply.publicId) {
                <div class="knd-card p-4">
                  <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                    <div class="d-flex align-items-center gap-2">
                      <span class="knd-badge-teal">
                        @if (reply.isOwn) {
                          You
                        } @else if (reply.isFromLetterAuthor) {
                          Letter Writer
                        } @else {
                          Kindred Reader
                        }
                      </span>
                      <span class="small knd-muted">{{ reply.createdAt | relativeTime }}</span>
                    </div>

                    <div class="d-flex align-items-center gap-2">
                      @if (!reply.isOwn && item.isOwn) {
                        <button
                          type="button"
                          class="btn btn-sm knd-btn-outline-plum py-1 px-2"
                          (click)="inviteConversation(reply.publicId)"
                        >
                          Invite to chat
                        </button>
                      }
                      @if (!reply.isOwn) {
                        <button
                          type="button"
                          class="btn btn-sm btn-link p-1 text-muted"
                          aria-label="Report or block reply author"
                          (click)="openSafetyModal('LETTER_REPLY', reply.publicId)"
                        >
                          <svg lucideFlag [size]="14"></svg>
                        </button>
                      }
                    </div>
                  </div>
                  <p class="mb-0 small" style="white-space: pre-line;">{{ reply.content }}</p>
                </div>
              }
            </div>
          }

          @if (item.allowReplies) {
            <form class="knd-card knd-bg-warm p-4 border-0" (ngSubmit)="submitReply()">
              <label for="letter-reply" class="form-label fw-semibold small">
                Send an anonymous reply
              </label>
              <textarea
                id="letter-reply"
                name="replyContent"
                class="form-control mb-3"
                rows="4"
                minlength="5"
                maxlength="3000"
                required
                [ngModel]="replyText()"
                (ngModelChange)="replyText.set($event)"
                placeholder="Write a gentle, human reply..."
              ></textarea>
              <div class="d-flex justify-content-between align-items-center">
                <span class="small knd-muted">Private &amp; moderated against spam</span>
                <button
                  type="submit"
                  class="btn btn-sm knd-btn-cta d-inline-flex align-items-center gap-1"
                  [disabled]="replying()"
                >
                  <svg lucideSend [size]="14"></svg>
                  <span>{{ replying() ? 'Sending…' : 'Send reply' }}</span>
                </button>
              </div>
            </form>
          } @else {
            <div class="small knd-muted fst-italic">
              The author turned off replies for this letter.
            </div>
          }
        </section>
      }

      <app-report-block-modal
        [open]="safetyOpen()"
        [targetType]="safetyTargetType()"
        [targetPublicId]="safetyTargetId()"
        (closed)="onSafetyClosed($event)"
      />
    </div>
  `,
})
export class LetterDetailComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly push = inject(PushService);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly letter = signal<LetterDetail | null>(null);
  readonly errorMsg = signal<string | null>(null);

  readonly replyText = signal('');
  readonly replying = signal(false);
  readonly inviting = signal(false);

  readonly safetyOpen = signal(false);
  readonly safetyTargetType = signal<ReportTargetType>('LETTER');
  readonly safetyTargetId = signal('');

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    this.route.paramMap.subscribe((params) => {
      const publicId = params.get('publicId');
      if (publicId) {
        void this.loadLetter(publicId);
      }
    });
  }

  async loadLetter(publicId: string): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      const detail = await this.api.getLetterDetail(publicId);
      this.letter.set(detail);
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not load this letter.'));
    } finally {
      this.loading.set(false);
    }
  }

  async toggleSave(): Promise<void> {
    const current = this.letter();
    if (!current) return;

    try {
      if (current.savedPublicId) {
        await this.api.removeSavedMoment(current.savedPublicId);
        this.letter.set({ ...current, savedPublicId: null });
      } else {
        const res = await this.api.saveMoment('LETTER', current.publicId);
        this.letter.set({ ...current, savedPublicId: res.savedPublicId });
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Save failed',
        message: extractErrorMessage(err),
      });
    }
  }

  async submitReply(): Promise<void> {
    const current = this.letter();
    if (!current || this.replyText().trim().length < 5) {
      return;
    }

    this.replying.set(true);
    try {
      const created = await this.api.replyToLetter(current.publicId, {
        content: this.replyText().trim(),
      });
      this.replyText.set('');
      this.push.offerAfterInteraction();

      if (created.heldForReview) {
        this.toast.show({
          tone: 'warning',
          title: 'Reply held for safety review',
        });
      } else {
        this.letter.set({
          ...current,
          replies: [...current.replies, created],
        });
        this.toast.show({
          tone: 'success',
          title: 'Reply sent',
        });
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not send reply',
        message: extractErrorMessage(err),
      });
    } finally {
      this.replying.set(false);
    }
  }

  async inviteConversation(replyPublicId?: string): Promise<void> {
    const current = this.letter();
    if (!current) return;

    this.inviting.set(true);
    try {
      const res = await this.api.requestConversation({
        sourceType: 'LETTER',
        sourcePublicId: current.publicId,
        targetItemPublicId: replyPublicId,
      });
      this.push.offerAfterInteraction();
      this.toast.show({
        tone: 'success',
        title: res.alreadyExists ? 'Conversation already exists' : 'Private invitation sent',
        message: 'Live messages unlock once the other person consents.',
        actionLabel: 'Open Inbox',
        actionPath: `/inbox?conversation=${res.publicId}`,
      });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not send invitation',
        message: extractErrorMessage(err),
      });
    } finally {
      this.inviting.set(false);
    }
  }

  openSafetyModal(type: ReportTargetType, publicId: string): void {
    this.safetyTargetType.set(type);
    this.safetyTargetId.set(publicId);
    this.safetyOpen.set(true);
  }

  onSafetyClosed(result: { blocked?: boolean; reported?: boolean }): void {
    this.safetyOpen.set(false);
    if (result.blocked) {
      void this.router.navigate(['/letters']);
    }
  }
}
