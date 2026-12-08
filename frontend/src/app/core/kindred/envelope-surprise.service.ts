import { Injectable, signal } from '@angular/core';
import { pickSurprise, type HeroCard, type Surprise } from './hero-cards';

/** Holds the open envelope message so the reveal can sit on the page root (outside the clipped rain stage). */
@Injectable({ providedIn: 'root' })
export class EnvelopeSurpriseService {
  readonly current = signal<Surprise | null>(null);

  private pool: readonly HeroCard[] = [];
  private at = 0;
  private beforeRead: (() => void) | null = null;
  /** Ignores the synthetic click that follows a touch open on phones (would hit the scrim and close). */
  private openedAt = 0;

  /**
   * Opens the next surprise from the cards on show.
   * `beforeRead` runs when the visitor opens the full letter (e.g. close the wall window first).
   */
  open(cards: readonly HeroCard[], beforeRead?: () => void): void {
    this.pool = cards;
    this.beforeRead = beforeRead ?? null;
    this.openedAt = performance.now();
    this.current.set(pickSurprise(this.pool, this.at++));
  }

  /** Opens another surprise from the same pool. */
  another(): void {
    this.openedAt = performance.now();
    this.current.set(pickSurprise(this.pool, this.at++));
  }

  /** Runs any “close the wall first” hook, then clears it. */
  prepareReadLetter(): void {
    this.beforeRead?.();
    this.beforeRead = null;
  }

  /** Backdrop taps ignore a short window so the touch that opened the reveal cannot close it. Explicit close (X / Esc) always wins. */
  close(force = false): void {
    if (!force && performance.now() - this.openedAt < 450) return;
    this.beforeRead = null;
    this.current.set(null);
  }
}
