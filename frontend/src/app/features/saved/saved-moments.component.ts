import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBookmark, LucideEarth, LucideHandHeart, LucideMail, LucideX } from '@lucide/angular';
import { extractErrorMessage } from '../../core/interceptors/kindred-api.interceptor';
import type { SavedMomentsResponse } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { ToastService } from '../../core/services/toast.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

/** Everything the visitor chose to keep, tied to their anonymous session. */
@Component({
  selector: 'app-saved-moments',
  standalone: true,
  imports: [RouterLink, RelativeTimePipe, LucideBookmark, LucideEarth, LucideHandHeart, LucideMail, LucideX],
  template: `
    <div class="info">
      <header class="info__hero">
        <span class="info__mark"><svg lucideBookmark class="kd-ic" [size]="30"></svg></span>
        <div>
          <p class="info__eyebrow">Saved moments</p>
          <h1 class="info__title">Words you chose <em>to keep.</em></h1>
          <p class="info__lede">
            Letters, questions and kind notes you saved. They are tied to your anonymous session, so only you can see
            them. Save a recovery key to keep them across devices.
          </p>
        </div>
      </header>

      @if (loading()) {
        <div class="info__grid" aria-busy="true">
          @for (s of [0, 1]; track s) {
            <div class="info-card info-card--skeleton"></div>
          }
        </div>
      } @else if (total() === 0) {
        <div class="info-empty">
          <span class="info-card__icon"><svg lucideBookmark class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Nothing saved yet</h2>
          <p class="info-card__fine">Tap Save on a letter, a question or a kind note and it will wait for you here.</p>
          <div class="info__acts">
            <a routerLink="/letters" class="kd-btn kd-btn--primary">Read letters</a>
            <a routerLink="/perspectives" class="kd-btn kd-btn--ghost">Browse questions</a>
          </div>
        </div>
      } @else if (saved(); as s) {
        @if (s.letters.length > 0) {
          <section class="sv">
            <h2 class="sv__title"><svg lucideMail class="kd-ic" [size]="19"></svg> Letters <small>{{ s.letters.length }}</small></h2>
            <div class="info__grid">
              @for (item of s.letters; track item.savedPublicId) {
                <article class="info-card sv-card">
                  <div class="sv-card__top">
                    <span class="info-pill">{{ meta.letterCategoryLabel(item.category) }}</span>
                    <button type="button" class="sv-card__x" aria-label="Remove this saved letter" (click)="remove(item.savedPublicId)">
                      <svg lucideX class="kd-ic" [size]="16"></svg>
                    </button>
                  </div>
                  <h3 class="sv-card__title">
                    <a [routerLink]="['/letters', item.publicId]">{{ item.title }}</a>
                  </h3>
                  <p class="info-card__fine">{{ item.excerpt }}…</p>
                  <p class="sv-card__when">Saved {{ item.savedAt | relativeTime }}</p>
                </article>
              }
            </div>
          </section>
        }

        @if (s.questions.length > 0) {
          <section class="sv">
            <h2 class="sv__title"><svg lucideEarth class="kd-ic" [size]="19"></svg> Questions <small>{{ s.questions.length }}</small></h2>
            <div class="info__grid">
              @for (q of s.questions; track q.savedPublicId) {
                <article class="info-card sv-card">
                  <div class="sv-card__top">
                    <span class="info-pill">{{ meta.perspectiveCategoryLabel(q.category) }}</span>
                    <button type="button" class="sv-card__x" aria-label="Remove this saved question" (click)="remove(q.savedPublicId)">
                      <svg lucideX class="kd-ic" [size]="16"></svg>
                    </button>
                  </div>
                  <h3 class="sv-card__title">
                    <a [routerLink]="['/perspectives', q.publicId]">{{ q.title }}</a>
                  </h3>
                  <p class="sv-card__when">{{ q.answerCount }} {{ q.answerCount === 1 ? 'answer' : 'answers' }}</p>
                </article>
              }
            </div>
          </section>
        }

        @if (s.kindness.length > 0) {
          <section class="sv">
            <h2 class="sv__title"><svg lucideHandHeart class="kd-ic" [size]="19"></svg> Kind notes <small>{{ s.kindness.length }}</small></h2>
            <div class="info__grid">
              @for (k of s.kindness; track k.savedPublicId) {
                <article class="info-card sv-card sv-card--note">
                  <div class="sv-card__top">
                    <span class="info-pill">{{ meta.kindnessCategoryLabel(k.category) }}</span>
                    <button type="button" class="sv-card__x" aria-label="Remove this saved note" (click)="remove(k.savedPublicId)">
                      <svg lucideX class="kd-ic" [size]="16"></svg>
                    </button>
                  </div>
                  <p class="sv-card__note">{{ k.content }}</p>
                  <p class="sv-card__when">Saved {{ k.savedAt | relativeTime }}</p>
                </article>
              }
            </div>
          </section>
        }
      }
    </div>
  `,
})
export class SavedMomentsComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  private readonly toast = inject(ToastService);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly saved = signal<SavedMomentsResponse | null>(null);
  readonly total = computed(() => {
    const s = this.saved();
    return s ? s.letters.length + s.questions.length + s.kindness.length : 0;
  });

  async ngOnInit(): Promise<void> {
    await this.meta.load().catch((err: unknown) => console.error('Could not load platform metadata', err));
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.saved.set(await this.api.getSavedMoments());
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not load saved moments', message: extractErrorMessage(err) });
    } finally {
      this.loading.set(false);
    }
  }

  /** Takes the item off the page straight away; the list is not reloaded. */
  async remove(savedPublicId: string): Promise<void> {
    try {
      await this.api.removeSavedMoment(savedPublicId);
      this.saved.update((s) =>
        s
          ? {
              letters: s.letters.filter((x) => x.savedPublicId !== savedPublicId),
              questions: s.questions.filter((x) => x.savedPublicId !== savedPublicId),
              kindness: s.kindness.filter((x) => x.savedPublicId !== savedPublicId),
            }
          : s,
      );
    } catch (err) {
      this.toast.show({ tone: 'danger', title: 'Could not remove it', message: extractErrorMessage(err) });
    }
  }
}
