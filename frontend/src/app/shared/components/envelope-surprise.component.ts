import { DOCUMENT } from '@angular/common';
import { Component, effect, ElementRef, inject, OnDestroy, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LucideArrowRight, LucideRefreshCw, LucideX } from '@lucide/angular';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';
import type { Surprise } from '../../core/kindred/hero-cards';

/**
 * Full-screen envelope reveal. Lives at the app root so the clipped hero rain cannot hide it on phones.
 */
@Component({
  selector: 'app-envelope-surprise',
  standalone: true,
  imports: [LucideArrowRight, LucideRefreshCw, LucideX],
  host: { '(document:keydown.escape)': 'forceClose()' },
  template: `
    @if (peek.current(); as s) {
      <div class="hr-reveal" role="dialog" aria-modal="true" aria-label="A surprise message" (click)="backdropClose()">
        <div class="hr-reveal__card" #card tabindex="-1" (click)="$event.stopPropagation()">
          <div class="hr-env" aria-hidden="true">
            <span class="hr-env__back"></span>
            <span class="hr-env__paper"></span>
            <span class="hr-env__front"></span>
            <span class="hr-env__flap"></span>
            <i class="hr-env__seal"></i>
          </div>
          <div class="hr-reveal__msg">
            <p class="hr-reveal__kicker">A little surprise from {{ s.from }}</p>
            <p class="hr-reveal__text">“{{ s.text }}”</p>
            <div class="hr-reveal__acts">
              @if (s.letterId) {
                <button type="button" class="hr-reveal__go" (click)="readLetter(s)">
                  Read the whole letter <svg lucideArrowRight class="kd-ic" [size]="17"></svg>
                </button>
              }
              <button type="button" class="hr-reveal__again" (click)="peek.another()">
                <svg lucideRefreshCw class="kd-ic" [size]="16"></svg> Another surprise
              </button>
            </div>
          </div>
          <button type="button" class="hr-reveal__x" aria-label="Close" (click)="forceClose()">
            <svg lucideX class="kd-ic" [size]="20"></svg>
          </button>
        </div>
      </div>
    }
  `,
})
export class EnvelopeSurpriseComponent implements OnDestroy {
  readonly peek = inject(EnvelopeSurpriseService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  private reveal: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = !!this.peek.current();
      queueMicrotask(() => {
        this.detachWheel();
        if (!open) return;
        this.card()?.nativeElement.focus({ preventScroll: true });
        const reveal = this.host.nativeElement.querySelector('.hr-reveal');
        if (!(reveal instanceof HTMLElement)) return;
        this.reveal = reveal;
        reveal.addEventListener('wheel', this.onBackdropWheel, { passive: false, capture: true });
      });
    });
  }

  /** Keep the page still while the letter is open. The letter itself may still scroll. */
  private readonly onBackdropWheel = (event: WheelEvent): void => {
    const reveal = this.reveal;
    if (!reveal) return;
    const goingDown = event.deltaY > 0;
    const canScroll =
      reveal.scrollHeight > reveal.clientHeight + 2 &&
      (goingDown ? reveal.scrollTop + reveal.clientHeight < reveal.scrollHeight - 1 : reveal.scrollTop > 1);
    if (canScroll) return;
    event.preventDefault();
  };

  ngOnDestroy(): void {
    this.detachWheel();
  }

  private detachWheel(): void {
    this.reveal?.removeEventListener('wheel', this.onBackdropWheel, true);
    this.reveal = null;
  }

  /** Scrim tap — blocked briefly after open so the same touch cannot dismiss it. */
  backdropClose(): void {
    this.peek.close(false);
  }

  forceClose(): void {
    this.peek.close(true);
  }

  readLetter(s: Surprise): void {
    if (!s.letterId) return;
    this.peek.prepareReadLetter();
    this.peek.close(true);
    void this.router.navigate(['/letters', s.letterId]);
  }
}
