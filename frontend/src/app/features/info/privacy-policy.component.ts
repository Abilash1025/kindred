import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-privacy-policy',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="container py-5" style="max-width: 54rem;">
      <div class="knd-eyebrow mb-2">Privacy Policy</div>
      <h1 class="display-6 fw-bold mb-3">Designed for true signup-free anonymity</h1>
      <p class="lead knd-muted mb-4">
        Kindred collects the minimum technical state needed to deliver letters, match kindness, and
        maintain your anonymous inbox—without asking who you are.
      </p>

      <div class="d-flex flex-column gap-4">
        <section class="knd-card p-4">
          <h2 class="h5 fw-bold">1. What we do not collect</h2>
          <p class="small knd-muted mb-0">
            Kindred never asks for your name, email address, phone number, password, social media
            account, or real-time GPS location. Any country or region label you display on a letter
            or question is completely optional and chosen manually by you.
          </p>
        </section>

        <section class="knd-card p-4">
          <h2 class="h5 fw-bold">2. Anonymous session cookies &amp; CSRF protection</h2>
          <p class="small knd-muted mb-0">
            Your anonymous identity is maintained using a server-managed random session token stored
            in an <code>HttpOnly</code> cookie (plus a separate CSRF verification token). The raw
            session token is never stored in plain text in our database—only its cryptographic HMAC
            hash is persisted.
          </p>
        </section>

        <section class="knd-card p-4">
          <h2 class="h5 fw-bold">3. Recovery codes &amp; clearing browser data</h2>
          <p class="small knd-muted mb-0">
            Because Kindred holds no email address, clearing your browser cookies without generating
            a recovery code can permanently sever access to your anonymous inbox and saved moments.
            When you create a recovery code, only its cryptographic hash is stored in MySQL; the
            plain code is shown to you once and is single-use upon restoration.
          </p>
        </section>

        <section class="knd-card p-4">
          <h2 class="h5 fw-bold">4. Optional Web Push subscriptions</h2>
          <p class="small knd-muted mb-0">
            Browser push notifications are entirely opt-in and only offered after a meaningful
            action. Push endpoint credentials can be revoked at any time from your browser or from
            the <a routerLink="/session-recovery" style="color: var(--knd-plum);">Session Recovery</a> page.
          </p>
        </section>

        <section class="knd-card p-4">
          <h2 class="h5 fw-bold">5. Retention &amp; safety records</h2>
          <p class="small knd-muted mb-0">
            Moderation audit records carry bounded retention windows and are purged automatically
            when expired. Private letters, replies, and mutual-consent conversations are strictly
            scoped so only their authorized participants can ever retrieve them.
          </p>
        </section>
      </div>
    </div>
  `,
})
export class PrivacyPolicyComponent {}
