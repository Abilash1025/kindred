import { Component, ElementRef, inject, input, signal } from '@angular/core';
import { LucideArrowRight, LucideMailOpen } from '@lucide/angular';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { HeroRainComponent } from './hero-rain.component';
import { WallWindowComponent } from './wall-window.component';

/**
 * "Right now on the wall": a wall of falling cards that never changes size. The full grid opens in its own window.
 */
@Component({
  selector: 'kd-wall-section',
  standalone: true,
  imports: [HeroRainComponent, RevealDirective, WallWindowComponent, LucideArrowRight, LucideMailOpen],
  template: `
    <section class="kd-section wallrow" id="wall">
      <div class="kd-wrap wallrow__head" kdReveal>
        <p class="kd-eyebrow"><svg lucideMailOpen class="kd-ic" [size]="17"></svg> Right now on the wall</p>
        <h2 class="kd-h2">Kind things, falling in <em>from everywhere.</em></h2>
        <p class="kd-lede">Real letters, questions and requests from strangers. Tap a card to open it, or grab it and throw it.</p>
      </div>

      <div class="heap">
        <kd-hero-rain variant="heap" [words]="words()" />
      </div>

      <div class="heap__foot">
        <button type="button" class="heap__more" aria-haspopup="dialog" (click)="windowOpen.set(true)">
          <span>Open the whole wall</span>
          <svg lucideArrowRight class="kd-ic" [size]="18"></svg>
        </button>
      </div>

      <kd-wall-window [(open)]="windowOpen" [words]="words()" />
    </section>
  `,
})
export class WallSectionComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly words = input.required<readonly string[]>();
  readonly windowOpen = signal(false);

  /** Opens the full wall window (used by the phone hero CTA). */
  openWholeWall(): void {
    this.windowOpen.set(true);
  }

  /** Brings the section into view (used after the visitor pins something, so they see it land). */
  expand(): void {
    this.scrollIntoView();
  }

  scrollIntoView(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = window.scrollY + this.host.nativeElement.getBoundingClientRect().top - 90;
    window.scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' });
  }
}
