import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideBan,
  LucideFlag,
  LucideHeartHandshake,
  LucideKeyRound,
  LucideLock,
  LucideScanSearch,
  LucideShieldCheck,
  LucideVenetianMask,
} from '@lucide/angular';

/** The safety promises in plain words, and where to go if someone needs help right now. */
@Component({
  selector: 'app-safety-centre',
  standalone: true,
  imports: [
    RouterLink,
    LucideBan,
    LucideFlag,
    LucideHeartHandshake,
    LucideKeyRound,
    LucideLock,
    LucideScanSearch,
    LucideShieldCheck,
    LucideVenetianMask,
  ],
  template: `
    <div class="info">
      <header class="info__hero">
        <span class="info__mark"><svg lucideShieldCheck class="kd-ic" [size]="30"></svg></span>
        <div>
          <p class="info__eyebrow">Safety centre</p>
          <h1 class="info__title">Gentle, honest, and <em>safe.</em></h1>
          <p class="info__lede">
            Being anonymous should feel freeing, never reckless. Kindout pairs clear boundaries with tools that are always
            one tap away, and checks every word before a stranger reads it.
          </p>
        </div>
      </header>

      <div class="info__grid info__grid--3">
        <section class="info-card">
          <span class="info-card__icon"><svg lucideVenetianMask class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Nobody can find you</h2>
          <p class="info-card__fine">
            No names, emails or phone numbers are ever asked for. Strangers see a country at most, and only because you
            chose to show it.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideScanSearch class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Every word is checked</h2>
          <p class="info-card__fine">
            Letters, notes, questions and replies are screened for abuse and spam before they travel. Anything unclear is
            held for a person to read.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideLock class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Replies stay private</h2>
          <p class="info-card__fine">
            There are no direct messages. A reply to something you sent lands only in your own mailbox, and no one sees
            your name, number or address.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideBan class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Block with one tap</h2>
          <p class="info-card__fine">
            Block a stranger from any reply. They can no longer send you letters, kindness notes or replies, and they are
            never told. You can undo it any time under Keep your mailbox.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideFlag class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Report what is wrong</h2>
          <p class="info-card__fine">
            Any public letter, reply, kindness note or answer can be reported. Once enough people report something it is
            hidden from the wall until a moderator has looked at it.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideHeartHandshake class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Please keep it kind</h2>
          <p class="info-card__fine">
            Don’t share full names, addresses, phone numbers, social handles or money requests. Harsh or hateful words are
            stopped before they send.
          </p>
        </section>
      </div>

      <section class="info-help">
        <h2 class="info-help__title">If you or someone you know is in immediate distress</h2>
        <p class="info-card__fine">
          Kindout is a place for kind words between strangers, not an emergency or clinical service. If you feel
          overwhelmed or unsafe, please contact a local crisis line, or visit
          <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a> for free,
          confidential support in your country.
        </p>
        <div class="info__acts">
          <a routerLink="/session-recovery" class="kd-btn kd-btn--primary"><svg lucideKeyRound class="kd-ic" [size]="18"></svg> Manage blocks &amp; your mailbox</a>
          <a routerLink="/privacy" class="kd-btn kd-btn--ghost">Read the privacy page</a>
        </div>
      </section>
    </div>
  `,
})
export class SafetyCentreComponent {}
