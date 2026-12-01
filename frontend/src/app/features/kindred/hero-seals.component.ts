import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, inject, input, output, viewChild } from '@angular/core';
import type { LucideIconInput } from '@lucide/angular';
import { gsap } from 'gsap';

export interface SealDoor {
  id: string;
  label: string;
  hint: string;
  icon: LucideIconInput;
  tone: 'navy' | 'wine' | 'blush';
}

/**
 * The four doors of the hero as round wax seals, two by two, each with its own little scene living inside the round
 * (a turning globe, a letter sliding out of its envelope, a beating heart, a mailbox taking a letter) and the name below.
 * Pointing at a seal lifts it a little; choosing one opens that room at once.
 */
@Component({
  selector: 'kd-hero-seals',
  standalone: true,
  imports: [],
  template: `
    <ul class="seals" #list aria-label="Open the mailroom">
      @for (door of doors(); track door.id; let i = $index) {
        <li class="seal-row" data-radius="46" [attr.data-tone]="door.tone" [attr.data-door]="door.id">
          <button
            type="button"
            class="seal"
            [attr.aria-label]="door.label + ' — ' + door.hint"
            (pointerenter)="bloom(i, true)"
            (pointerleave)="bloom(i, false)"
            (focus)="bloom(i, true)"
            (blur)="bloom(i, false)"
            (click)="choose(door.id)"
          >
            <span class="seal__stage" aria-hidden="true">
              <span class="seal__disc">
                <span class="seal__face">
                  @switch (door.id) {
                    @case ('world') {
                      <svg class="ico ico--world" viewBox="0 0 64 64">
                        <g class="w-orbit"><circle class="w-sat" cx="32" cy="8" r="3.4" /></g>
                        <circle class="w-ball" cx="32" cy="32" r="16" />
                        <ellipse class="w-mer w-mer--a" cx="32" cy="32" rx="16" ry="16" />
                        <ellipse class="w-mer w-mer--b" cx="32" cy="32" rx="16" ry="16" />
                        <path class="w-line" d="M16 32H48M19.5 23H44.5M19.5 41H44.5" />
                      </svg>
                    }
                    @case ('letters') {
                      <svg class="ico ico--letters" viewBox="0 0 64 64">
                        <path class="l-flap-open" d="M12 29L32 14L52 29Z" />
                        <g class="l-paper">
                          <rect x="19" y="20" width="26" height="24" rx="2.5" />
                          <path d="M24 26h16M24 31h16M24 36h9" />
                        </g>
                        <rect class="l-body" x="12" y="28" width="40" height="25" rx="4" />
                        <path class="l-fold" d="M13 31L32 45L51 31" />
                        <path class="l-flap" d="M12 29L32 43L52 29Z" />
                      </svg>
                    }
                    @case ('kindness') {
                      <svg class="ico ico--kind" viewBox="0 0 64 64">
                        <g transform="translate(19 46)"><path class="k-mini k-mini--1" d="M0 5C-7 0 -7 -6 -3 -6C-1.5 -6 -.5 -5 0 -3.5C.5 -5 1.5 -6 3 -6C7 -6 7 0 0 5Z" /></g>
                        <g transform="translate(32 48)"><path class="k-mini k-mini--2" d="M0 5C-7 0 -7 -6 -3 -6C-1.5 -6 -.5 -5 0 -3.5C.5 -5 1.5 -6 3 -6C7 -6 7 0 0 5Z" /></g>
                        <g transform="translate(45 46)"><path class="k-mini k-mini--3" d="M0 5C-7 0 -7 -6 -3 -6C-1.5 -6 -.5 -5 0 -3.5C.5 -5 1.5 -6 3 -6C7 -6 7 0 0 5Z" /></g>
                        <path class="k-heart" d="M32 48C13 35 14 19 25 19C29 19 31 21.5 32 24.5C33 21.5 35 19 39 19C50 19 51 35 32 48Z" />
                        <path class="k-shine" d="M22.5 25.5C22.5 23.5 24 22.5 25.5 22.5" />
                      </svg>
                    }
                    @default {
                      <svg class="ico ico--mail" viewBox="0 0 64 64">
                        <rect class="m-letter" x="25" y="5" width="16" height="11" rx="2" />
                        <path class="m-pole" d="M53 22V40" />
                        <g class="m-flag"><rect x="53" y="16" width="9" height="7" rx="1.6" /></g>
                        <rect class="m-box" x="11" y="25" width="42" height="27" rx="9" />
                        <rect class="m-slot" x="21" y="32" width="22" height="3.6" rx="1.8" />
                        <path class="m-post" d="M32 52V58" />
                      </svg>
                    }
                  }
                </span>
              </span>
            </span>
            <span class="seal__label">{{ door.label }}</span>
          </button>
        </li>
      }
    </ul>
  `,
})
export class HeroSealsComponent implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);

  readonly doors = input.required<readonly SealDoor[]>();
  readonly pick = output<string>();

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private ctx: gsap.Context | null = null;

  ngAfterViewInit(): void {
    if (this.reduced) return;
    this.zone.runOutsideAngular(() => {
      const root = this.list().nativeElement;
      this.ctx = gsap.context(() => {
        const rows = gsap.utils.toArray<HTMLElement>('.seal-row', root);
        // each seal rises into place with a little bounce, then its name and loop slide in after it
        gsap.from(rows.map((r) => r.querySelector('.seal__disc')), {
          y: 26,
          scale: 0.55,
          opacity: 0,
          rotation: () => gsap.utils.random(-14, 14),
          duration: 0.85,
          ease: 'back.out(2)',
          stagger: 0.14,
          delay: 0.35,
        });
        gsap.from(rows.map((r) => r.querySelector('.seal__label')), { opacity: 0, y: 12, duration: 0.7, ease: 'power3.out', stagger: 0.14, delay: 0.8 });
        // idle: the seals float gently, one after another
        rows.forEach((row, i) => {
          gsap.to(row.querySelector('.seal__disc'), { y: -3, duration: 2.4 + i * 0.3, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.6 + i * 0.4 });
        });
      }, root);
    });
  }

  ngOnDestroy(): void {
    this.ctx?.revert();
  }

  /** Pointing at (or focusing) a seal: it lifts a little. Nothing else moves. */
  bloom(index: number, on: boolean): void {
    if (this.reduced) return;
    const disc = this.row(index)?.querySelector('.seal__disc');
    if (!disc) return;
    this.zone.runOutsideAngular(() => {
      gsap.to(disc, { scale: on ? 1.08 : 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    });
  }

  /** Choosing a seal opens its room straight away, with no effects in between. */
  choose(id: string): void {
    this.pick.emit(id);
  }

  private row(index: number): HTMLElement | null {
    return this.list().nativeElement.children.item(index) as HTMLElement | null;
  }
}
