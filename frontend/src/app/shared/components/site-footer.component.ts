import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart } from '@lucide/angular';

@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink, LucideHeart],
  template: `
    <footer class="foot">
      <div class="kd-wrap">
        <div class="foot__row">
          <p class="foot__line"><svg lucideHeart class="kd-ic" [size]="20"></svg> Letters for anyone, anywhere.</p>
          <nav class="foot__links" aria-label="Trust and information">
            <a routerLink="/safety">Safety centre</a>
            <a routerLink="/privacy">Privacy</a>
            <a routerLink="/about">About</a>
            <a routerLink="/session-recovery">Recovery key</a>
            <a routerLink="/saved">Saved</a>
          </nav>
        </div>
        <p class="foot__mark" aria-hidden="true">kindred</p>
      </div>
    </footer>
  `,
})
export class SiteFooterComponent {}
