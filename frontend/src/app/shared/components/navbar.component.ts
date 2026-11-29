import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LucideBookmark,
  LucideGlobe,
  LucideHeartHandshake,
  LucideInbox,
  LucideKeyRound,
  LucideMail,
  LucideMenu,
  LucideShieldCheck,
  LucideX,
} from '@lucide/angular';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideMail,
    LucideHeartHandshake,
    LucideGlobe,
    LucideInbox,
    LucideBookmark,
    LucideKeyRound,
    LucideShieldCheck,
    LucideMenu,
    LucideX,
  ],
  template: `
    <header class="knd-navbar sticky-top bg-white border-bottom">
      <nav class="container py-2 py-lg-3" aria-label="Main navigation">
        <div class="d-flex align-items-center justify-content-between gap-3">
          <a
            routerLink="/"
            class="text-decoration-none d-inline-flex align-items-center gap-2 knd-brand"
            (click)="closeMenu()"
          >
            <span class="knd-brand-seal" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" fill="#391A45" />
                <path
                  d="M8.5 11C8.5 8.8 12 7.5 12 10.2C12 7.5 15.5 8.8 15.5 11C15.5 14 12 16.5 12 16.5C12 16.5 8.5 14 8.5 11Z"
                  fill="#F06507"
                />
              </svg>
            </span>
            <span class="fw-bold fs-4 knd-display" style="color: var(--knd-plum);">Kindred</span>
          </a>

          <button
            type="button"
            class="btn btn-sm knd-btn-outline-plum d-lg-none d-inline-flex align-items-center gap-1"
            (click)="toggleMenu()"
            [attr.aria-expanded]="mobileOpen()"
            aria-label="Toggle navigation menu"
          >
            @if (mobileOpen()) {
              <svg lucideX [size]="18"></svg>
            } @else {
              <svg lucideMenu [size]="18"></svg>
            }
            <span>Menu</span>
          </button>

          <div class="d-none d-lg-flex align-items-center gap-1">
            <a
              routerLink="/letters"
              routerLinkActive="active"
              class="nav-link knd-nav-link d-inline-flex align-items-center gap-1"
            >
              <svg lucideMail [size]="16"></svg>
              <span>Letters</span>
            </a>
            <a
              routerLink="/kindness"
              routerLinkActive="active"
              class="nav-link knd-nav-link d-inline-flex align-items-center gap-1"
            >
              <svg lucideHeartHandshake [size]="16"></svg>
              <span>Kindness</span>
            </a>
            <a
              routerLink="/perspectives"
              routerLinkActive="active"
              class="nav-link knd-nav-link d-inline-flex align-items-center gap-1"
            >
              <svg lucideGlobe [size]="16"></svg>
              <span>Perspectives</span>
            </a>
            <a
              routerLink="/inbox"
              routerLinkActive="active"
              class="nav-link knd-nav-link d-inline-flex align-items-center gap-1"
            >
              <svg lucideInbox [size]="16"></svg>
              <span>Inbox</span>
              @if ((sessionService.session()?.unreadNotifications ?? 0) > 0) {
                <span class="knd-unread-dot">{{ sessionService.session()?.unreadNotifications }}</span>
              }
            </a>
            <a
              routerLink="/saved"
              routerLinkActive="active"
              class="nav-link knd-nav-link d-inline-flex align-items-center gap-1"
            >
              <svg lucideBookmark [size]="16"></svg>
              <span>Saved</span>
            </a>
          </div>

          <div class="d-none d-lg-flex align-items-center gap-2">
            <a
              routerLink="/session-recovery"
              class="btn btn-sm knd-btn-outline-plum d-inline-flex align-items-center gap-1"
              title="Anonymous session recovery & privacy"
            >
              <svg lucideKeyRound [size]="15"></svg>
              <span>
                @if (sessionService.session()?.hasRecoveryCode) {
                  Session backed up
                } @else {
                  Anonymous session
                }
              </span>
            </a>
            <a routerLink="/letters/write" class="btn btn-sm knd-btn-cta">Write a letter</a>
          </div>
        </div>

        @if (mobileOpen()) {
          <div class="d-lg-none pt-3 pb-2 border-top mt-3">
            <div class="d-flex flex-column gap-2">
              <a routerLink="/letters" class="knd-mobile-link" (click)="closeMenu()">
                <svg lucideMail [size]="17"></svg>
                <span>Letters Across the World</span>
              </a>
              <a routerLink="/kindness" class="knd-mobile-link" (click)="closeMenu()">
                <svg lucideHeartHandshake [size]="17"></svg>
                <span>A Little Kindness</span>
              </a>
              <a routerLink="/perspectives" class="knd-mobile-link" (click)="closeMenu()">
                <svg lucideGlobe [size]="17"></svg>
                <span>Borrow My Perspective</span>
              </a>
              <a routerLink="/inbox" class="knd-mobile-link justify-content-between" (click)="closeMenu()">
                <span class="d-inline-flex align-items-center gap-2">
                  <svg lucideInbox [size]="17"></svg>
                  <span>My Inbox</span>
                </span>
                @if ((sessionService.session()?.unreadNotifications ?? 0) > 0) {
                  <span class="knd-unread-dot">{{ sessionService.session()?.unreadNotifications }}</span>
                }
              </a>
              <a routerLink="/saved" class="knd-mobile-link" (click)="closeMenu()">
                <svg lucideBookmark [size]="17"></svg>
                <span>Saved Moments</span>
              </a>
              <a routerLink="/session-recovery" class="knd-mobile-link" (click)="closeMenu()">
                <svg lucideKeyRound [size]="17"></svg>
                <span>Session Recovery</span>
              </a>
              <a routerLink="/safety" class="knd-mobile-link" (click)="closeMenu()">
                <svg lucideShieldCheck [size]="17"></svg>
                <span>Safety Centre</span>
              </a>
              <div class="pt-2">
                <a routerLink="/letters/write" class="btn knd-btn-cta w-100" (click)="closeMenu()">
                  Write an anonymous letter
                </a>
              </div>
            </div>
          </div>
        }
      </nav>
    </header>
  `,
  styles: `
    .knd-navbar {
      border-color: var(--knd-border) !important;
      backdrop-filter: blur(8px);
      background-color: rgba(255, 255, 255, 0.96) !important;
    }

    .knd-nav-link {
      color: var(--knd-ink-muted);
      font-weight: 500;
      font-size: 0.94rem;
      padding: 0.45rem 0.8rem;
      border-radius: 999px;
      transition: background-color 0.2s ease, color 0.2s ease;
    }

    .knd-nav-link:hover,
    .knd-nav-link.active {
      color: var(--knd-plum);
      background-color: var(--knd-bg-secondary);
    }

    .knd-unread-dot {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 1.25rem;
      height: 1.25rem;
      padding-inline: 0.35rem;
      border-radius: 999px;
      background-color: var(--knd-orange);
      color: #ffffff;
      font-size: 0.72rem;
      font-weight: 700;
    }

    .knd-mobile-link {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.65rem 0.85rem;
      border-radius: 0.75rem;
      text-decoration: none;
      color: var(--knd-plum);
      font-weight: 500;
      background-color: var(--knd-bg-secondary);
    }
  `,
})
export class NavbarComponent {
  readonly sessionService = inject(SessionService);
  readonly mobileOpen = signal(false);

  toggleMenu(): void {
    this.mobileOpen.update((v) => !v);
  }

  closeMenu(): void {
    this.mobileOpen.set(false);
  }
}
