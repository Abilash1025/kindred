import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { LucideArrowRight, LucideDynamicIcon, LucideMailOpen } from '@lucide/angular';
import type { HeroKind } from '../../core/kindred/hero-cards';
import { CountryPickerComponent } from '../../shared/components/country-picker.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { HeroRainComponent } from './hero-rain.component';
import { WallSearchComponent } from './wall-search.component';
import { WALL_KINDS } from './wall-kinds';
import { WallWindowComponent } from './wall-window.component';

/**
 * "Right now on the wall": filters above a wall of falling cards that never changes size. Everything else on the wall
 * (every card, laid out in a grid) opens in its own window, the same size as the four doors.
 */
@Component({
  selector: 'kd-wall-section',
  standalone: true,
  imports: [HeroRainComponent, WallSearchComponent, CountryPickerComponent, RevealDirective, WallWindowComponent, LucideArrowRight, LucideDynamicIcon, LucideMailOpen],
  template: `
    <section class="kd-section wallrow" id="wall">
      <div class="kd-wrap wallrow__head" kdReveal>
        <p class="kd-eyebrow"><svg lucideMailOpen class="kd-ic" [size]="17"></svg> Right now on the wall</p>
        <h2 class="kd-h2">Kind things, falling in <em>from everywhere.</em></h2>
        <p class="kd-lede">Real letters, questions and requests from strangers. Choose what falls, then tap a card to open it or grab it and throw it.</p>
      </div>

      <div class="kd-wrap" kdReveal>
        <div class="wallfilter" role="search" aria-label="Choose what falls">
          <div class="kd-chips wallfilter__kinds" role="group" aria-label="What falls">
            @for (k of kinds; track k.id) {
              <button type="button" class="kd-chip" [attr.aria-pressed]="kind() === k.id" (click)="kind.set(k.id)">
                <svg [lucideIcon]="k.icon" class="kd-ic" [size]="16"></svg> {{ k.label }}
              </button>
            }
          </div>
          <div class="wallfilter__fields">
            <kd-wall-search class="wallfilter__search" [(value)]="query" />
            <div class="wallfilter__country">
              <kd-country-picker
                label="Show only one country"
                placeholder="Every country"
                anywhereLabel="Every country"
                [anywhere]="true"
                [value]="picked()"
                (valueChange)="picked.set($event)"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="heap">
        <kd-hero-rain variant="heap" [words]="words()" [kind]="kind()" [country]="country()" [query]="query()" />
      </div>

      <div class="heap__foot">
        <button type="button" class="heap__more" aria-haspopup="dialog" (click)="windowOpen.set(true)">
          <span>Open the whole wall</span>
          <svg lucideArrowRight class="kd-ic" [size]="18"></svg>
        </button>
      </div>

      <kd-wall-window [(open)]="windowOpen" [(kind)]="kind" [(picked)]="picked" [(query)]="query" [words]="words()" />
    </section>
  `,
})
export class WallSectionComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly words = input.required<readonly string[]>();

  readonly kinds = WALL_KINDS;
  readonly kind = signal<HeroKind>('all');
  /** What the picker holds: '' (nothing yet), 'ANY' (every country) or a country code. */
  readonly picked = signal('');
  /** Words the visitor is looking for on the wall ('' shows everything). */
  readonly query = signal('');
  /** The country the wall filters by; '' means every country. */
  readonly country = computed(() => (this.picked() === 'ANY' ? '' : this.picked()));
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
