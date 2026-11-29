import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight,
  LucideFeather,
  LucideGlobe,
  LucideHeartHandshake,
  LucideKeyRound,
  LucideLock,
  LucideMail,
  LucideShieldCheck,
  LucideSparkles,
} from '@lucide/angular';
import type {
  KindnessSummary,
  PerspectiveQuestionSummary,
  PublicLetterSummary,
} from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    RelativeTimePipe,
    LucideArrowRight,
    LucideMail,
    LucideHeartHandshake,
    LucideGlobe,
    LucideShieldCheck,
    LucideKeyRound,
    LucideLock,
    LucideFeather,
    LucideSparkles,
  ],
  template: `
    <!-- 1. Hero Section (One Viewport Composition) -->
    <section class="knd-hero bg-white border-bottom" style="border-color: var(--knd-border) !important;">
      <div class="container py-5 py-lg-6">
        <div class="row align-items-center g-5">
          <div class="col-lg-6 knd-reveal">
            <div class="d-inline-flex align-items-center gap-2 mb-3">
              <span class="knd-badge-plum">
                <svg lucideLock [size]="14"></svg>
                <span>Kindred · No signup required</span>
              </span>
            </div>

            <p class="knd-handwritten mb-2">Different lives. Shared feelings. One world.</p>

            <h1 class="display-4 fw-bold mb-3 knd-hero-title">
              The world is full of people you haven't met yet.
            </h1>

            <p class="lead knd-muted mb-4" style="max-width: 34rem;">
              Sometimes, a stranger has exactly the words you need to hear. Exchange thoughtful
              anonymous letters, share genuine kindness, and explore everyday perspectives—without
              profiles, followers, or accounts.
            </p>

            <div class="d-flex flex-wrap align-items-center gap-3">
              <a routerLink="/letters" class="btn knd-btn-cta d-inline-flex align-items-center gap-2">
                <span>Find a connection</span>
                <svg lucideArrowRight [size]="18"></svg>
              </a>
              <a routerLink="/letters/write" class="btn knd-btn-outline-plum d-inline-flex align-items-center gap-2">
                <svg lucideFeather [size]="17"></svg>
                <span>Write a letter</span>
              </a>
            </div>
          </div>

          <div class="col-lg-6 knd-reveal knd-reveal-delay-1">
            <figure class="knd-hero-visual mb-0">
              <picture>
                <source srcset="/images/hero-stationery.webp" type="image/webp" />
                <img
                  src="/images/hero-stationery.png"
                  alt="Folded cream stationery with a deep plum wax seal and fountain pen"
                  class="img-fluid rounded-4 border"
                  style="border-color: var(--knd-border) !important;"
                  width="960"
                  height="720"
                />
              </picture>
            </figure>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. Three Experiences -->
    <section class="knd-section-pad bg-white">
      <div class="container">
        <div class="text-center mx-auto mb-5" style="max-width: 38rem;">
          <div class="knd-eyebrow mb-2">Three Quiet Experiences</div>
          <h2 class="h2 fw-bold mb-2">Meaningful human connection, at an unhurried pace</h2>
          <p class="knd-muted mb-0">
            Choose how you want to show up today—send a letter into the world, comfort someone, or
            borrow another perspective.
          </p>
        </div>

        <div class="row g-4">
          <div class="col-md-4">
            <article class="knd-card knd-card-interactive h-100 p-4 d-flex flex-column">
              <div class="mb-3 overflow-hidden rounded-3">
                <picture>
                  <source srcset="/images/experience-letters.webp" type="image/webp" />
                  <img
                    src="/images/experience-letters.png"
                    alt="Envelope with postmark and plum wax seal"
                    class="img-fluid w-100"
                    width="720"
                    height="540"
                    loading="lazy"
                  />
                </picture>
              </div>
              <div class="knd-badge-plum align-self-start mb-2">
                <svg lucideMail [size]="14"></svg>
                <span>Slow correspondence</span>
              </div>
              <h3 class="h4 fw-bold mb-2">Letters Across the World</h3>
              <p class="knd-muted small flex-grow-1">
                Write a private or public letter, choose an optional country preference, or open an
                envelope waiting in the stranger delivery queue.
              </p>
              <a
                routerLink="/letters"
                class="fw-semibold small d-inline-flex align-items-center gap-1 text-decoration-none mt-2"
                style="color: var(--knd-plum);"
              >
                <span>Open Letters</span>
                <svg lucideArrowRight [size]="15"></svg>
              </a>
            </article>
          </div>

          <div class="col-md-4">
            <article class="knd-card knd-card-interactive h-100 p-4 d-flex flex-column">
              <div class="mb-3 overflow-hidden rounded-3">
                <picture>
                  <source srcset="/images/experience-kindness.webp" type="image/webp" />
                  <img
                    src="/images/experience-kindness.png"
                    alt="Warm terracotta cup and folded encouragement note"
                    class="img-fluid w-100"
                    width="720"
                    height="540"
                    loading="lazy"
                  />
                </picture>
              </div>
              <div class="knd-badge-orange align-self-start mb-2">
                <svg lucideHeartHandshake [size]="14"></svg>
                <span>Human encouragement</span>
              </div>
              <h3 class="h4 fw-bold mb-2">A Little Kindness</h3>
              <p class="knd-muted small flex-grow-1">
                Ask for gentle encouragement on a difficult day or leave real human words in the
                matching queue—never automated or fabricated.
              </p>
              <a
                routerLink="/kindness"
                class="fw-semibold small d-inline-flex align-items-center gap-1 text-decoration-none mt-2"
                style="color: var(--knd-plum);"
              >
                <span>Give or receive kindness</span>
                <svg lucideArrowRight [size]="15"></svg>
              </a>
            </article>
          </div>

          <div class="col-md-4">
            <article class="knd-card knd-card-interactive h-100 p-4 d-flex flex-column">
              <div class="mb-3 overflow-hidden rounded-3">
                <picture>
                  <source srcset="/images/experience-perspectives.webp" type="image/webp" />
                  <img
                    src="/images/experience-perspectives.png"
                    alt="Two open journals with a compass divider"
                    class="img-fluid w-100"
                    width="720"
                    height="540"
                    loading="lazy"
                  />
                </picture>
              </div>
              <div class="knd-badge-teal align-self-start mb-2">
                <svg lucideGlobe [size]="14"></svg>
                <span>Global curiosity</span>
              </div>
              <h3 class="h4 fw-bold mb-2">Borrow My Perspective</h3>
              <p class="knd-muted small flex-grow-1">
                Ask honest questions about life, culture, work, and relationships, read grounded
                answers from around the world, and thank contributors privately.
              </p>
              <a
                routerLink="/perspectives"
                class="fw-semibold small d-inline-flex align-items-center gap-1 text-decoration-none mt-2"
                style="color: var(--knd-plum);"
              >
                <span>Explore perspectives</span>
                <svg lucideArrowRight [size]="15"></svg>
              </a>
            </article>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Daily Kindness Prompt -->
    <section class="knd-section-pad knd-bg-warm border-top border-bottom" style="border-color: var(--knd-border) !important;">
      <div class="container">
        <div class="knd-card bg-white p-4 p-lg-5">
          <div class="row align-items-center g-4">
            <div class="col-lg-8">
              <div class="knd-eyebrow mb-2 d-inline-flex align-items-center gap-1">
                <svg lucideSparkles [size]="14"></svg>
                <span>Today’s Kindness Prompt</span>
              </div>
              <h2 class="h3 fw-bold mb-2">
                {{ kindnessSummary()?.dailyPrompt || 'Write one honest sentence you wish a stranger had told you during a difficult week.' }}
              </h2>
              <p class="knd-muted mb-0">
                @if (kindnessSummary(); as ks) {
                  <span>
                    {{ ks.openRequestsCount }} open human request(s) waiting ·
                    {{ ks.queuedMessagesCount }} encouraging note(s) ready in the queue.
                  </span>
                } @else {
                  <span>Every note on Kindred is written by a real person—never generated or scripted.</span>
                }
              </p>
            </div>
            <div class="col-lg-4 d-flex flex-wrap justify-content-lg-end gap-2">
              <a routerLink="/kindness/give" class="btn knd-btn-cta">Give kindness</a>
              <a routerLink="/kindness/request" class="btn knd-btn-outline-plum">I need kindness</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Latest Public Letters -->
    <section class="knd-section-pad bg-white">
      <div class="container">
        <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <div class="knd-eyebrow mb-1">Open Mailbox</div>
            <h2 class="h2 fw-bold mb-0">Latest public letters</h2>
          </div>
          <a routerLink="/letters" class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1">
            <span>Browse all letters</span>
            <svg lucideArrowRight [size]="15"></svg>
          </a>
        </div>

        @if (loading()) {
          <div class="row g-4">
            @for (skeleton of [1, 2, 3]; track skeleton) {
              <div class="col-md-4">
                <div class="knd-card p-4 h-100 placeholder-glow">
                  <span class="placeholder col-4 mb-3 rounded-pill"></span>
                  <span class="placeholder col-10 mb-2"></span>
                  <span class="placeholder col-12 mb-1"></span>
                  <span class="placeholder col-9"></span>
                </div>
              </div>
            }
          </div>
        } @else if (letters().length === 0) {
          <div class="knd-card knd-bg-warm p-5 text-center">
            <p class="h5 fw-bold mb-2">No public letters yet</p>
            <p class="knd-muted mb-3">
              Be the first stranger to leave an open letter for the world to read.
            </p>
            <a routerLink="/letters/write" class="btn knd-btn-plum">Write the first letter</a>
          </div>
        } @else {
          <div class="row g-4">
            @for (letter of letters(); track letter.publicId) {
              <div class="col-md-4">
                <article class="knd-letter-sheet p-4 h-100 d-flex flex-column">
                  <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
                    <span class="knd-badge-plum">{{ meta.letterCategoryLabel(letter.category) }}</span>
                    <span class="small knd-muted">{{ letter.createdAt | relativeTime }}</span>
                  </div>
                  <h3 class="h5 fw-bold mb-2">
                    <a
                      [routerLink]="['/letters', letter.publicId]"
                      class="text-decoration-none"
                      style="color: var(--knd-plum);"
                    >
                      {{ letter.title }}
                    </a>
                  </h3>
                  <p class="small knd-muted flex-grow-1 mb-3">{{ letter.excerpt }}…</p>
                  <div class="d-flex justify-content-between align-items-center small pt-2 border-top" style="border-color: var(--knd-border) !important;">
                    <span class="knd-muted">{{ meta.countryName(letter.originCountry) }}</span>
                    <a
                      [routerLink]="['/letters', letter.publicId]"
                      class="fw-semibold text-decoration-none"
                      style="color: var(--knd-teal);"
                    >
                      Read letter →
                    </a>
                  </div>
                </article>
              </div>
            }
          </div>
        }
      </div>
    </section>

    <!-- 5. Questions From Around the World -->
    <section class="knd-section-pad knd-bg-warm border-top" style="border-color: var(--knd-border) !important;">
      <div class="container">
        <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <div class="knd-eyebrow mb-1">Borrow My Perspective</div>
            <h2 class="h2 fw-bold mb-0">Questions from around the world</h2>
          </div>
          <div class="d-flex gap-2">
            <a routerLink="/perspectives/ask" class="btn btn-sm knd-btn-plum">Ask a question</a>
            <a routerLink="/perspectives" class="btn btn-sm knd-btn-outline-plum">See all</a>
          </div>
        </div>

        @if (loading()) {
          <div class="row g-4">
            @for (skeleton of [1, 2, 3]; track skeleton) {
              <div class="col-md-4">
                <div class="knd-card p-4 h-100 placeholder-glow">
                  <span class="placeholder col-5 mb-3 rounded-pill"></span>
                  <span class="placeholder col-11 mb-2"></span>
                  <span class="placeholder col-8"></span>
                </div>
              </div>
            }
          </div>
        } @else if (questions().length === 0) {
          <div class="knd-card bg-white p-5 text-center">
            <p class="h5 fw-bold mb-2">No public questions yet</p>
            <p class="knd-muted mb-3">Ask a thoughtful question to invite grounded perspectives across cultures.</p>
            <a routerLink="/perspectives/ask" class="btn knd-btn-plum">Ask the first question</a>
          </div>
        } @else {
          <div class="row g-4">
            @for (q of questions(); track q.publicId) {
              <div class="col-md-4">
                <article class="knd-card knd-card-interactive bg-white p-4 h-100 d-flex flex-column">
                  <div class="d-flex justify-content-between align-items-center gap-2 mb-3">
                    <span class="knd-badge-teal">{{ meta.perspectiveCategoryLabel(q.category) }}</span>
                    <span class="small knd-muted">{{ q.answerCount }} answers</span>
                  </div>
                  <h3 class="h5 fw-bold mb-2">
                    <a
                      [routerLink]="['/perspectives', q.publicId]"
                      class="text-decoration-none"
                      style="color: var(--knd-plum);"
                    >
                      {{ q.title }}
                    </a>
                  </h3>
                  @if (q.context) {
                    <p class="small knd-muted flex-grow-1 mb-3">{{ q.context.slice(0, 140) }}…</p>
                  } @else {
                    <div class="flex-grow-1"></div>
                  }
                  <div class="d-flex justify-content-between align-items-center small pt-2 border-top" style="border-color: var(--knd-border) !important;">
                    <span class="knd-muted">{{ meta.countryName(q.originCountry) }}</span>
                    <a
                      [routerLink]="['/perspectives', q.publicId]"
                      class="fw-semibold text-decoration-none"
                      style="color: var(--knd-plum);"
                    >
                      Share perspective →
                    </a>
                  </div>
                </article>
              </div>
            }
          </div>
        }
      </div>
    </section>

    <!-- 6. How Kindred Works -->
    <section class="knd-section-pad bg-white">
      <div class="container">
        <div class="text-center mx-auto mb-5" style="max-width: 36rem;">
          <div class="knd-eyebrow mb-2">How Kindred Works</div>
          <h2 class="h2 fw-bold mb-0">Built for anonymity without sacrificing continuity</h2>
        </div>

        <div class="row g-4">
          <div class="col-md-4">
            <div class="knd-card knd-bg-warm p-4 h-100 border-0">
              <div class="knd-badge-plum mb-3">1 · Arrive freely</div>
              <h3 class="h5 fw-bold mb-2">No signup or profile</h3>
              <p class="small knd-muted mb-0">
                Kindred issues a private, server-managed anonymous session in an HttpOnly cookie the
                moment you arrive—never asking for email, phone, or password.
              </p>
            </div>
          </div>
          <div class="col-md-4">
            <div class="knd-card knd-bg-warm p-4 h-100 border-0">
              <div class="knd-badge-teal mb-3">2 · Connect with consent</div>
              <h3 class="h5 fw-bold mb-2">Letters, kindness &amp; replies</h3>
              <p class="small knd-muted mb-0">
                Everything arrives in your private Inbox. Two people only enter a live anonymous
                conversation when both explicitly consent.
              </p>
            </div>
          </div>
          <div class="col-md-4">
            <div class="knd-card knd-bg-warm p-4 h-100 border-0">
              <div class="knd-badge-orange mb-3">3 · Keep your access safe</div>
              <h3 class="h5 fw-bold mb-2">Optional recovery code</h3>
              <p class="small knd-muted mb-0">
                Generate a single-use cryptographic recovery code anytime so clearing browser data
                or switching devices won’t lose your Inbox or Saved Moments.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. Privacy & Safety Promise -->
    <section class="knd-section-pad knd-bg-surface">
      <div class="container">
        <div class="row align-items-center g-4">
          <div class="col-lg-8">
            <div class="d-inline-flex align-items-center gap-2 knd-badge-teal mb-3">
              <svg lucideShieldCheck [size]="15"></svg>
              <span>Privacy &amp; Safety Architecture</span>
            </div>
            <h2 class="h3 fw-bold mb-2">Protected from spam, leaks, and unwanted contact</h2>
            <p class="knd-muted mb-0">
              Internal database IDs are never exposed. Recovery tokens are stored solely as hashes.
              Every experience supports instant blocking, community reporting, and automated spam
              filtering—without exposing who anyone is.
            </p>
          </div>
          <div class="col-lg-4 d-flex flex-wrap justify-content-lg-end gap-2">
            <a routerLink="/safety" class="btn knd-btn-plum">Safety Centre</a>
            <a routerLink="/privacy" class="btn knd-btn-outline-plum">Privacy Policy</a>
            <a routerLink="/session-recovery" class="btn knd-btn-outline-plum d-inline-flex align-items-center gap-1">
              <svg lucideKeyRound [size]="15"></svg>
              <span>Recovery code</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .knd-hero-title {
      line-height: 1.12;
      letter-spacing: -0.03em;
    }

    .knd-hero-visual img {
      box-shadow: var(--knd-shadow-md);
    }
  `,
})
export class HomeComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  readonly meta = inject(MetadataService);

  readonly loading = signal(true);
  readonly letters = signal<PublicLetterSummary[]>([]);
  readonly questions = signal<PerspectiveQuestionSummary[]>([]);
  readonly kindnessSummary = signal<KindnessSummary | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      await this.meta.load();
      const [allLetters, allQuestions, ks] = await Promise.all([
        this.api.listPublicLetters(),
        this.api.listQuestions(),
        this.api.getKindnessSummary(),
      ]);
      this.letters.set(allLetters.slice(0, 3));
      this.questions.set(allQuestions.slice(0, 3));
      this.kindnessSummary.set(ks);
    } catch {
      // Render clean empty states gracefully if backend is temporarily unreachable
    } finally {
      this.loading.set(false);
    }
  }
}
