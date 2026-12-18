import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArchive, LucideBell, LucideCookie, LucideEyeOff, LucideKeyRound, LucideLockKeyhole } from '@lucide/angular';

/** What Kindout keeps, what it never asks for, and how long it keeps it. */
@Component({
  selector: 'app-privacy-policy',
  standalone: true,
  imports: [RouterLink, LucideArchive, LucideBell, LucideCookie, LucideEyeOff, LucideKeyRound, LucideLockKeyhole],
  template: `
    <div class="info">
      <header class="info__hero">
        <span class="info__mark"><svg lucideLockKeyhole class="kd-ic" [size]="30"></svg></span>
        <div>
          <p class="info__eyebrow">Privacy</p>
          <h1 class="info__title">Made to work with <em>no sign-up.</em></h1>
          <p class="info__lede">
            Kindout keeps only what it needs to deliver your letters, match kindness and hold your mailbox, and it never
            asks who you are.
          </p>
        </div>
      </header>

      <div class="info__grid">
        <section class="info-card">
          <span class="info-card__icon"><svg lucideEyeOff class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">What we never ask for</h2>
          <p class="info-card__fine">
            Your name, email address, phone number, password, social accounts or location. The country shown on a letter
            or question is the one you choose to pick; nothing is read from your device.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideCookie class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">An anonymous session, not an account</h2>
          <p class="info-card__fine">
            A random token in a secure, <code>HttpOnly</code> cookie (with a separate check against forged requests) is
            what links your browser to your mailbox. The token itself is never stored, only a one-way fingerprint of it.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideKeyRound class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Keep your mailbox</h2>
          <p class="info-card__fine">
            Without an email, clearing your browser data can cut you off from your mailbox. Keep your mailbox is how you bring it back.
            We store only its fingerprint; the code is shown to you once and works once.
            <a routerLink="/session-recovery">How Keep your mailbox works</a>.
          </p>
        </section>
        <section class="info-card">
          <span class="info-card__icon"><svg lucideBell class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Alerts are your choice</h2>
          <p class="info-card__fine">
            Browser notifications are off until you turn them on, and are only offered after something meaningful, such as
            sending a letter. Turn them off any time from your browser or the Keep your mailbox page.
          </p>
        </section>
        <section class="info-card info-card--wide">
          <span class="info-card__icon"><svg lucideArchive class="kd-ic" [size]="22"></svg></span>
          <h2 class="info-card__title">Safety records and how long we keep them</h2>
          <p class="info-card__fine">
            Moderation records are kept for a limited time and then deleted automatically. Private letters and replies are
            scoped so that only the people they were written for can ever open them.
          </p>
        </section>
      </div>

      <p class="info__foot">
        Questions about any of this? Read the <a routerLink="/safety">safety centre</a> or learn
        <a routerLink="/about">what Kindout is for</a>.
      </p>
    </div>
  `,
})
export class PrivacyPolicyComponent {}
