import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer class="border-top bg-white mt-5">
      <div class="container py-5">
        <div class="row g-4 justify-content-between">
          <div class="col-lg-4">
            <div class="d-flex align-items-center gap-2 mb-2">
              <span class="fw-bold fs-4 knd-display" style="color: var(--knd-plum);">Kindred</span>
              <span class="knd-badge-teal">No signup required</span>
            </div>
            <p class="knd-muted mb-3">
              Different lives. Shared feelings. One world. A calm sanctuary for anonymous letters,
              real human kindness, and thoughtful perspectives across borders.
            </p>
            <p class="small knd-muted mb-0">
              No public follower counts. No likes competition. Just words between people.
            </p>
          </div>

          <div class="col-6 col-md-4 col-lg-2">
            <h2 class="h6 fw-bold mb-3">Experiences</h2>
            <ul class="list-unstyled d-flex flex-column gap-2 small">
              <li><a routerLink="/letters" class="knd-footer-link">Letters Across the World</a></li>
              <li><a routerLink="/letters/write" class="knd-footer-link">Write a Letter</a></li>
              <li><a routerLink="/kindness" class="knd-footer-link">A Little Kindness</a></li>
              <li><a routerLink="/kindness/give" class="knd-footer-link">Give Kindness</a></li>
              <li><a routerLink="/kindness/request" class="knd-footer-link">Request Kindness</a></li>
              <li><a routerLink="/perspectives" class="knd-footer-link">Borrow My Perspective</a></li>
              <li><a routerLink="/perspectives/ask" class="knd-footer-link">Ask a Question</a></li>
            </ul>
          </div>

          <div class="col-6 col-md-4 col-lg-2">
            <h2 class="h6 fw-bold mb-3">Your Space</h2>
            <ul class="list-unstyled d-flex flex-column gap-2 small">
              <li><a routerLink="/inbox" class="knd-footer-link">My Inbox</a></li>
              <li><a routerLink="/saved" class="knd-footer-link">Saved Moments</a></li>
              <li><a routerLink="/session-recovery" class="knd-footer-link">Session Recovery</a></li>
            </ul>
          </div>

          <div class="col-12 col-md-4 col-lg-3">
            <h2 class="h6 fw-bold mb-3">Trust &amp; Safety</h2>
            <ul class="list-unstyled d-flex flex-column gap-2 small">
              <li><a routerLink="/safety" class="knd-footer-link">Safety Centre</a></li>
              <li><a routerLink="/privacy" class="knd-footer-link">Privacy Policy</a></li>
              <li><a routerLink="/about" class="knd-footer-link">About Kindred</a></li>
            </ul>
          </div>
        </div>

        <hr class="my-4" style="border-color: var(--knd-border);" />

        <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center gap-2 small knd-muted">
          <span>Kindred — Anonymous human connection without profiles or noise.</span>
          <span>Server-managed anonymous sessions · Local MySQL persistence</span>
        </div>
      </div>
    </footer>
  `,
  styles: `
    .knd-footer-link {
      color: var(--knd-ink-muted);
      text-decoration: none;
      transition: color 0.15s ease;
    }

    .knd-footer-link:hover {
      color: var(--knd-plum);
      text-decoration: underline;
    }
  `,
})
export class FooterComponent {}
