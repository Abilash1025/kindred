import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideFeather, LucideGlobe, LucideHandHeart, LucideHeart, LucideMail } from '@lucide/angular';
import { RoomService } from '../../core/kindred/room.service';

/** What Kindred is, and why it is built the way it is. */
@Component({
  selector: 'app-about-kindred',
  standalone: true,
  imports: [RouterLink, LucideFeather, LucideGlobe, LucideHandHeart, LucideHeart, LucideMail],
  template: `
    <div class="info">
      <header class="info__hero">
        <span class="info__mark"><svg lucideHeart class="kd-ic" [size]="30"></svg></span>
        <div>
          <p class="info__eyebrow">About Kindred</p>
          <h1 class="info__title">Different lives. Shared feelings. <em>One world.</em></h1>
          <p class="info__lede">A quiet room with warm paper and honest strangers, for the moments when noise isn’t what you need.</p>
        </div>
      </header>

      <article class="info-letter">
        <p>
          Most of the internet rewards performing: profiles, follower counts, outrage, endless feeds competing for your
          attention. Kindred is built as the opposite.
        </p>
        <p>
          Take away usernames, status and algorithms, and something gentle is left. People on opposite sides of the world
          still lie awake over the same doubts, still celebrate the same small wins, and still carry wisdom shaped by
          lives nothing like yours.
        </p>
        <p>
          Every letter, every kind note and every answer here comes from a real person taking a quiet minute to speak to
          another. No one is selling you anything, and no one will ever know your name.
        </p>
        <p class="info-letter__sign">With warmth, the people who made Kindred</p>
      </article>

      <div class="info__grid info__grid--3">
        <section class="info-card">
          <span class="info-card__icon"><svg lucideMail class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Letters</h2>
          <p class="info-card__fine">Write to a stranger, or read one that was written for whoever needs it.</p>
          <button type="button" class="kd-btn kd-btn--soft" (click)="open('letters', 'write')">Write a letter</button>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideHandHeart class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Kindness</h2>
          <p class="info-card__fine">Ask for warm words on a hard day, or leave some for the next person who asks.</p>
          <button type="button" class="kd-btn kd-btn--soft" (click)="open('letters', 'give')">Give some kindness</button>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideGlobe class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Ask the world</h2>
          <p class="info-card__fine">One honest question, answered by people living in other countries.</p>
          <button type="button" class="kd-btn kd-btn--soft" (click)="open('world')">Ask a question</button>
        </section>
      </div>

      <p class="info__foot">
        <svg lucideFeather class="kd-ic" [size]="18"></svg>
        Curious how we keep this safe? Read the <a routerLink="/safety">safety centre</a> and the
        <a routerLink="/privacy">privacy page</a>.
      </p>
    </div>
  `,
})
export class AboutKindredComponent {
  private readonly room = inject(RoomService);

  open(tab: 'letters' | 'world', sub?: 'write' | 'give'): void {
    this.room.go(tab, sub);
  }
}
