import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideBan, LucideFlag, LucideLock, LucideShieldCheck } from '@lucide/angular';

@Component({
  selector: 'app-safety-centre',
  standalone: true,
  imports: [RouterLink, LucideShieldCheck, LucideFlag, LucideBan, LucideLock],
  template: `
    <div class="container py-5" style="max-width: 56rem;">
      <div class="knd-eyebrow mb-2">Safety Centre</div>
      <h1 class="display-6 fw-bold mb-3">Keeping Kindred gentle, honest, and safe</h1>
      <p class="lead knd-muted mb-5">
        Anonymity should feel liberating—never reckless. Kindred combines clear community boundaries,
        instant user controls, and server-side moderation without turning into surveillance.
      </p>

      <div class="row g-4 mb-5">
        <div class="col-md-6">
          <div class="knd-card p-4 h-100">
            <div class="knd-badge-plum mb-3">
              <svg lucideShieldCheck [size]="15"></svg>
              <span>Mutual consent first</span>
            </div>
            <h2 class="h5 fw-bold">No unsolicited private DMs</h2>
            <p class="small knd-muted mb-0">
              Private live conversations only begin when both people explicitly accept an invitation.
              Either person can close a conversation permanently at any moment.
            </p>
          </div>
        </div>

        <div class="col-md-6">
          <div class="knd-card p-4 h-100">
            <div class="knd-badge-teal mb-3">
              <svg lucideBan [size]="15"></svg>
              <span>One-tap blocking</span>
            </div>
            <h2 class="h5 fw-bold">Block without exposing identities</h2>
            <p class="small knd-muted mb-0">
              Blocking happens silently by content reference. The blocked participant can no longer
              deliver letters, kindness notes, or conversation messages to your session.
            </p>
          </div>
        </div>

        <div class="col-md-6">
          <div class="knd-card p-4 h-100">
            <div class="knd-badge-orange mb-3">
              <svg lucideFlag [size]="15"></svg>
              <span>Community reporting</span>
            </div>
            <h2 class="h5 fw-bold">Automatic escalation protection</h2>
            <p class="small knd-muted mb-0">
              Any public letter, reply, kindness note, or answer can be reported. Content crossing
              our community report threshold is automatically hidden from public feeds pending review.
            </p>
          </div>
        </div>

        <div class="col-md-6">
          <div class="knd-card p-4 h-100">
            <div class="knd-badge-plum mb-3">
              <svg lucideLock [size]="15"></svg>
              <span>Spam &amp; PII protection</span>
            </div>
            <h2 class="h5 fw-bold">Protect your real-world privacy</h2>
            <p class="small knd-muted mb-0">
              Do not share full names, addresses, phone numbers, social handles, or financial requests.
              Automated filters block severe abuse and flag promotional spam links.
            </p>
          </div>
        </div>
      </div>

      <div class="knd-card knd-bg-warm p-4 p-lg-5 border-0">
        <h2 class="h5 fw-bold mb-2">If you or someone you know is in immediate distress</h2>
        <p class="small knd-muted mb-3">
          Kindred is a peer human connection space, not an emergency or clinical service. If you
          feel overwhelmed or unsafe, please reach out to a local crisis helpline or visit
          <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" style="color: var(--knd-plum);">
            findahelpline.com
          </a>
          to connect immediately with free, confidential support in your country.
        </p>
        <div class="d-flex flex-wrap gap-2">
          <a routerLink="/session-recovery" class="btn btn-sm knd-btn-plum">Manage my blocks &amp; session</a>
          <a routerLink="/privacy" class="btn btn-sm knd-btn-outline-plum">Read Privacy Policy</a>
        </div>
      </div>
    </div>
  `,
})
export class SafetyCentreComponent {}
