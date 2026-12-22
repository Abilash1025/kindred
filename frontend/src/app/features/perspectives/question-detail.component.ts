import { Component, ElementRef, OnInit, inject, signal } from '@angular/core';
import { PollComponent } from '../../shared/components/poll.component';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LucideArrowDown,
  LucideBookmark,
  LucideCheck,
  LucideFlag,
  LucideHeart,
  LucideSend,
} from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type {
  PerspectiveAnswerItem,
  PerspectiveQuestionDetail,
  ReportTargetType,
} from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { PushService } from '../../core/services/push.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ReportBlockModalComponent } from '../../shared/components/report-block-modal.component';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-question-detail',
  standalone: true,
  imports: [
    FormsModule,
    PollComponent,
    RouterLink,
    RelativeTimePipe,
    ReportBlockModalComponent,
    LucideArrowDown,
    LucideBookmark,
    LucideFlag,
    LucideHeart,
    LucideSend,
    LucideCheck,
  ],
  template: `
    <div class="container py-2 qd" style="max-width: 52rem;">
      <div class="mb-4">
        <a routerLink="/perspectives" class="small text-decoration-none knd-muted knd-back">
          ← Back to Perspectives
        </a>
      </div>

      @if (loading()) {
        <div class="knd-card p-5 placeholder-glow">
          <span class="placeholder col-4 mb-3"></span>
          <span class="placeholder col-9 mb-3"></span>
          <span class="placeholder col-12"></span>
        </div>
      } @else if (errorMsg()) {
        <div class="knd-card knd-bg-warm p-5 text-center border-0">
          <h1 class="h5 fw-bold mb-2">Question unavailable</h1>
          <p class="small knd-muted mb-3">{{ errorMsg() }}</p>
          <a routerLink="/perspectives" class="btn btn-sm knd-btn-plum">Return to Perspectives</a>
        </div>
      } @else if (question(); as q) {
        <article class="knd-card p-4 p-lg-5 mb-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="knd-badge-teal">{{ meta.perspectiveCategoryLabel(q.category) }}</span>
              <span class="small knd-muted">{{ meta.countryName(q.originCountry) }}</span>
              <span class="small knd-muted">· {{ q.createdAt | relativeTime }}</span>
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
                  [style.fill]="q.savedPublicId ? 'var(--knd-orange)' : 'none'"
                  [style.color]="q.savedPublicId ? 'var(--knd-orange)' : 'currentColor'"
                ></svg>
                <span>{{ q.savedPublicId ? 'Saved' : 'Save' }}</span>
              </button>
              @if (!q.isOwnQuestion) {
                <button
                  type="button"
                  class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                  (click)="openSafety('PERSPECTIVE_QUESTION', q.publicId)"
                >
                  <svg lucideFlag [size]="14"></svg>
                  <span>Safety</span>
                </button>
              }
            </div>
          </div>

          <h1 class="h2 fw-bold mb-3">{{ q.title }}</h1>
          @if (q.poll) { <kd-poll [publicId]="q.publicId" [poll]="q.poll" /> }
          @if (q.context) {
            <p class="knd-muted mb-0" style="white-space: pre-line;">{{ q.context }}</p>
          }
        </article>

        <!-- right under the question: answer it now, or read what others said first -->
        <div class="qd-bar">
          <button type="button" class="kd-btn kd-btn--primary" (click)="goReply()">
            <svg lucideSend class="kd-ic" [size]="18"></svg> Add your view
          </button>
          <button type="button" class="kd-btn kd-btn--ghost" (click)="goPerspectives()">
            {{ q.answers.length === 0 ? 'No views yet' : q.answers.length + (q.answers.length === 1 ? ' view' : ' views') }}
            <svg lucideArrowDown class="kd-ic" [size]="16"></svg>
          </button>
        </div>

        <!-- Grouped Answers -->
        <section class="mb-4" id="qd-views">
          <h2 class="h5 fw-bold mb-3">
            Perspectives ({{ q.answers.length }})
          </h2>

          @if (q.answers.length === 0) {
            <div class="knd-card knd-bg-warm p-4 text-center mb-4 border-0">
              <p class="small knd-muted mb-0">
                No answers yet. Share how this looks from your corner of the world.
              </p>
            </div>
          } @else {
            <div class="d-flex flex-column gap-3 mb-4">
              @for (ans of q.answers; track ans.publicId) {
                <div class="knd-card p-4">
                  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <div class="d-flex align-items-center gap-2">
                      <span class="knd-badge-plum">
                        {{ ans.isOwnAnswer ? 'Your perspective' : meta.countryName(ans.authorCountry) }}
                      </span>
                      <span class="small knd-muted">{{ ans.createdAt | relativeTime }}</span>
                      @if (ans.isAppreciatedByAuthor) {
                        <span class="knd-badge-orange">
                          <svg lucideHeart [size]="12"></svg>
                          <span>Appreciated by asker</span>
                        </span>
                      }
                    </div>

                    @if (!ans.isOwnAnswer) {
                      <button
                        type="button"
                        class="btn btn-sm btn-link p-1 text-muted"
                        aria-label="Report or block answer author"
                        (click)="openSafety('PERSPECTIVE_ANSWER', ans.publicId)"
                      >
                        <svg lucideFlag [size]="14"></svg>
                      </button>
                    }
                  </div>

                  <p class="mb-3" style="white-space: pre-line;">{{ ans.content }}</p>

                  @if (ans.appreciationNote) {
                    <div class="knd-card knd-bg-warm p-2 px-3 border-0 small mb-3">
                      <strong>Private note from asker:</strong> {{ ans.appreciationNote }}
                    </div>
                  }

                  <div class="d-flex flex-wrap align-items-center gap-2">
                    @if (q.isOwnQuestion && !ans.isOwnAnswer && !ans.isAppreciatedByAuthor) {
                      <button
                        type="button"
                        class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
                        (click)="appreciateAnswer(ans)"
                      >
                        <svg lucideHeart [size]="13"></svg>
                        <span>Appreciate privately</span>
                      </button>
                    } @else if (ans.isAppreciatedByAuthor) {
                      <span class="small knd-muted d-inline-flex align-items-center gap-1">
                        <svg lucideCheck [size]="13"></svg>
                        <span>Thanked</span>
                      </span>
                    }
                  </div>
                </div>
              }
            </div>
          }

          <!-- Answer Form -->
          <form class="knd-card knd-bg-warm p-4 border-0" id="qd-reply" (ngSubmit)="submitAnswer()">
            <h3 class="h6 fw-bold mb-3">Borrow your perspective</h3>
            <div class="mb-3">
              <label for="ans-content" class="form-label small fw-semibold">Your response</label>
              <textarea
                id="ans-content"
                name="content"
                class="form-control"
                rows="4"
                required
                minlength="12"
                maxlength="3500"
                [ngModel]="answerText()"
                (ngModelChange)="answerText.set($event)"
                placeholder="Share an honest reflection or lived experience..."
              ></textarea>
            </div>

            <div class="row g-2 align-items-end">
              <div class="col-sm-6">
                <label for="ans-country" class="form-label small fw-semibold">
                  Country/region label (optional)
                </label>
                <select
                  id="ans-country"
                  name="authorCountry"
                  class="form-select form-select-sm"
                  [ngModel]="authorCountry()"
                  (ngModelChange)="authorCountry.set($event)"
                >
                  <option value="">Keep unspecified</option>
                  @for (c of originOptions(); track c.code) {
                    <option [value]="c.code">{{ c.name }}</option>
                  }
                </select>
              </div>
              <div class="col-sm-6 d-flex justify-content-sm-end">
                <button
                  type="submit"
                  class="btn btn-sm knd-btn-cta d-inline-flex align-items-center gap-1"
                  [disabled]="submittingAnswer()"
                >
                  <svg lucideSend [size]="14"></svg>
                  <span>{{ submittingAnswer() ? 'Posting…' : 'Share perspective' }}</span>
                </button>
              </div>
            </div>
          </form>
        </section>
      }

      <app-report-block-modal
        [open]="safetyOpen()"
        [targetType]="safetyType()"
        [targetPublicId]="safetyTargetId()"
        (closed)="onSafetyClosed($event)"
      />
    </div>
  `,
})
export class QuestionDetailComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly push = inject(PushService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly question = signal<PerspectiveQuestionDetail | null>(null);
  readonly errorMsg = signal<string | null>(null);

  readonly answerText = signal('');
  readonly authorCountry = signal('');
  readonly submittingAnswer = signal(false);

  readonly safetyOpen = signal(false);
  readonly safetyType = signal<ReportTargetType>('PERSPECTIVE_QUESTION');
  readonly safetyTargetId = signal('');

  originOptions() {
    return (this.meta.metadata()?.countries ?? []).filter((c) => c.code !== 'ANY');
  }

  async ngOnInit(): Promise<void> {
    await this.meta.load();
    const pref = this.session.session()?.preferredRegion;
    if (pref) {
      this.authorCountry.set(pref);
    }

    this.route.paramMap.subscribe((params) => {
      const publicId = params.get('publicId');
      if (publicId) {
        void this.loadQuestion(publicId);
      }
    });
  }

  async loadQuestion(publicId: string): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      this.question.set(await this.api.getQuestionDetail(publicId));
    } catch (err) {
      this.errorMsg.set(extractErrorMessage(err, 'Could not load question.'));
    } finally {
      this.loading.set(false);
    }
  }

  /** Scrolls the sheet down to the reply form and puts the cursor in it. */
  goReply(): void {
    this.scrollTo('qd-reply', () => {
      const field = this.host.nativeElement.querySelector('#ans-content');
      if (field instanceof HTMLTextAreaElement) field.focus({ preventScroll: true });
    });
  }

  goPerspectives(): void {
    this.scrollTo('qd-views');
  }

  private scrollTo(id: string, then?: () => void): void {
    const target = this.host.nativeElement.querySelector('#' + id);
    if (!(target instanceof HTMLElement)) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (then) setTimeout(then, reduce ? 0 : 450);
  }

  async submitAnswer(): Promise<void> {
    const q = this.question();
    if (!q || this.answerText().trim().length < 12) {
      this.toast.show({
        tone: 'warning',
        title: 'Write a little more',
        message: 'Answers should be at least 12 characters.',
      });
      return;
    }

    this.submittingAnswer.set(true);
    try {
      const created = await this.api.addAnswer(q.publicId, {
        content: this.answerText().trim(),
        authorCountry: this.authorCountry() || undefined,
      });
      this.answerText.set('');
      this.push.offerAfterInteraction();

      if (created.heldForReview) {
        this.toast.show({
          tone: 'warning',
          title: 'Answer held for safety review',
        });
      } else {
        this.question.set({
          ...q,
          answers: [...q.answers, created],
        });
        this.toast.show({ tone: 'success', title: 'Perspective shared' });
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Could not post answer',
        message: extractErrorMessage(err),
      });
    } finally {
      this.submittingAnswer.set(false);
    }
  }

  async appreciateAnswer(ans: PerspectiveAnswerItem): Promise<void> {
    const q = this.question();
    if (!q) return;

    try {
      const updated = await this.api.appreciateAnswer(
        ans.publicId,
        'Thank you for sharing your perspective.',
      );
      this.question.set({
        ...q,
        answers: q.answers.map((item) =>
          item.publicId === ans.publicId
            ? {
                ...item,
                isAppreciatedByAuthor: updated.isAppreciatedByAuthor,
                appreciatedAt: updated.appreciatedAt,
                appreciationNote: updated.appreciationNote,
              }
            : item,
        ),
      });
      this.toast.show({ tone: 'success', title: 'Private appreciation sent' });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Action failed',
        message: extractErrorMessage(err),
      });
    }
  }

  async toggleSave(): Promise<void> {
    const q = this.question();
    if (!q) return;

    try {
      if (q.savedPublicId) {
        await this.api.removeSavedMoment(q.savedPublicId);
        this.question.set({ ...q, savedPublicId: null });
      } else {
        const res = await this.api.saveMoment('PERSPECTIVE_QUESTION', q.publicId);
        this.question.set({ ...q, savedPublicId: res.savedPublicId });
      }
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Save failed',
        message: extractErrorMessage(err),
      });
    }
  }

  openSafety(type: ReportTargetType, publicId: string): void {
    this.safetyType.set(type);
    this.safetyTargetId.set(publicId);
    this.safetyOpen.set(true);
  }

  onSafetyClosed(result: { blocked?: boolean }): void {
    this.safetyOpen.set(false);
    if (result.blocked) {
      const q = this.question();
      if (this.safetyType() === 'PERSPECTIVE_QUESTION') {
        void this.router.navigate(['/perspectives']);
      } else if (q) {
        void this.loadQuestion(q.publicId);
      }
    }
  }
}
