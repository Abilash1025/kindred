import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart } from '@lucide/angular';
import { DEMO_MODE } from '../../core/demo/demo-mode';

/**
 * A slim footer made like a postmark: a calm plaque with the name, the links, and a round cancellation mark whose
 * ring of words turns slowly around a beating heart.
 */
@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink, LucideHeart],
  template: `
    <footer class="foot">
      <div class="kd-wrap">
        <div class="foot__plaque">
          <a class="foot__brand" routerLink="/" aria-label="Kindout, home">
            <span class="foot__name">kindout</span>
            <small>Letters for anyone, anywhere.</small>
          </a>
          <nav class="foot__links" aria-label="Trust and information">
            <a routerLink="/safety">Safety</a>
            <a routerLink="/privacy">Privacy</a>
            <a routerLink="/about">About</a>
            <a routerLink="/session-recovery">Keep your mailbox</a>
            <a routerLink="/saved">Saved</a>
          </nav>
          <span class="foot__postmark" aria-hidden="true">
            <svg class="foot__ring" viewBox="0 0 100 100">
              <defs><path id="foot-ring-path" d="M50 50m-39 0a39 39 0 1 1 78 0a39 39 0 1 1-78 0" /></defs>
              <text textLength="240" lengthAdjust="spacing"><textPath href="#foot-ring-path">KINDOUT · WORDS THAT LAND · SENT WITH CARE · </textPath></text>
            </svg>
            <svg lucideHeart class="kd-ic foot__heart" [size]="20"></svg>
          </span>
        </div>
        @if (demo) {
          <p class="foot__demo">Demo preview · sample letters and requests · nothing you write is saved or sent</p>
        }
      </div>
    </footer>
  `,
})
export class SiteFooterComponent {
  /** The Pages build runs on sample data; the footer says so. */
  readonly demo = DEMO_MODE;
}
