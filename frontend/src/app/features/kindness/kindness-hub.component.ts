import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideHeart, LucideHeartHandshake, LucideSparkles } from '@lucide/angular';
import type { KindnessSummary } from '../../core/models/kindred.models';
import { KindredApiService } from '../../core/services/kindred-api.service';

@Component({
  selector: 'app-kindness-hub',
  standalone: true,
  imports: [RouterLink, LucideHeartHandshake, LucideHeart, LucideSparkles, LucideArrowRight],
  template: `
    <div class="container py-5" style="max-width: 60rem;">
      <div class="text-center mx-auto mb-5" style="max-width: 38rem;">
        <div class="knd-eyebrow mb-2">A Little Kindness</div>
        <h1 class="display-6 fw-bold mb-2">Real encouragement between real people</h1>
        <p class="knd-muted mb-0">
          No automated replies, no scripted positivity—only honest human messages matched quietly
          through our kindness queue.
        </p>
      </div>

      <div class="row g-4 mb-5">
        <div class="col-md-6">
          <div class="knd-card knd-card-interactive p-4 p-lg-5 h-100 d-flex flex-column">
            <div class="knd-badge-plum align-self-start mb-3">
              <svg lucideHeart [size]="15"></svg>
              <span>Receive support</span>
            </div>
            <h2 class="h3 fw-bold mb-2">I need a little kindness.</h2>
            <p class="knd-muted flex-grow-1 mb-4">
              Choose what kind of day you are carrying. If a stranger has already left words in the
              queue, they arrive immediately; otherwise, your request waits gently for the next
              kindness giver.
            </p>
            <a routerLink="/kindness/request" class="btn knd-btn-plum d-inline-flex align-items-center justify-content-center gap-2">
              <span>Request kindness</span>
              <svg lucideArrowRight [size]="17"></svg>
            </a>
          </div>
        </div>

        <div class="col-md-6">
          <div class="knd-card knd-card-interactive p-4 p-lg-5 h-100 d-flex flex-column">
            <div class="knd-badge-orange align-self-start mb-3">
              <svg lucideHeartHandshake [size]="15"></svg>
              <span>Share encouragement</span>
            </div>
            <h2 class="h3 fw-bold mb-2">I want to give kindness.</h2>
            <p class="knd-muted flex-grow-1 mb-4">
              Respond directly to someone waiting for encouragement today or leave an honest note
              in the matching queue for the next person who needs it.
            </p>
            <a routerLink="/kindness/give" class="btn knd-btn-cta d-inline-flex align-items-center justify-content-center gap-2">
              <span>Write kindness</span>
              <svg lucideArrowRight [size]="17"></svg>
            </a>
          </div>
        </div>
      </div>

      <div class="knd-card knd-bg-warm p-4 p-lg-5 border-0">
        <div class="row align-items-center g-4">
          <div class="col-md-8">
            <div class="knd-eyebrow mb-2 d-inline-flex align-items-center gap-1">
              <svg lucideSparkles [size]="14"></svg>
              <span>Daily Kindness Prompt</span>
            </div>
            <h2 class="h4 fw-bold mb-2">
              {{ summary()?.dailyPrompt || 'Write one honest sentence you wish a stranger had told you during a difficult week.' }}
            </h2>
            @if (summary(); as s) {
              <p class="small knd-muted mb-0">
                Live queue: <strong>{{ s.openRequestsCount }}</strong> waiting request(s) ·
                <strong>{{ s.queuedMessagesCount }}</strong> human kindness note(s) waiting to match
              </p>
            }
          </div>
          <div class="col-md-4 text-md-end">
            <img
              src="/images/experience-kindness.webp"
              alt="Warm stoneware teacup and folded kindness note"
              class="img-fluid rounded-3"
              style="max-height: 140px;"
            />
          </div>
        </div>
      </div>
    </div>
  `,
})
export class KindnessHubComponent implements OnInit {
  private readonly api = inject(KindredApiService);
  readonly summary = signal<KindnessSummary | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const s = await this.api.getKindnessSummary();
      this.summary.set(s);
    } catch {
      // show clean fallback prompt
    }
  }
}
