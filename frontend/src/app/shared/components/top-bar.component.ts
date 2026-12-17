import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideFeather, LucideInbox, LucideKeyRound } from '@lucide/angular';
import { RoomService } from '../../core/kindred/room.service';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [RouterLink, LucideInbox, LucideFeather, LucideKeyRound],
  template: `
    <header class="kd-pill">
      <a class="kd-brand" routerLink="/" (click)="toTop()" aria-label="Kindred, back to top">
        <img class="kd-brand__icon" src="brand/kindred-icon.png" width="38" height="38" alt="" />
        <span class="kd-brand__name">kindred</span>
      </a>
      <a class="top-key" routerLink="/session-recovery" aria-label="Recovery key: get your mailbox back on any device">
        <svg lucideKeyRound class="kd-ic" [size]="19"></svg><span>Recovery key</span>
      </a>
      <button
        type="button"
        class="top-mail"
        [attr.aria-label]="unread() > 0 ? 'Open your mailbox, ' + unread() + ' unread' : 'Open your mailbox'"
        (click)="room.go('mailbox', undefined, { scroll: true })"
      >
        <svg lucideInbox class="kd-ic" [size]="22"></svg>
        @if (unread() > 0) {
          <b class="kd-badge">{{ unread() > 99 ? '99+' : unread() }}</b>
        }
      </button>
      <button type="button" class="kd-pill__cta" (click)="room.openCompose()">
        <svg lucideFeather class="kd-ic" [size]="19"></svg><span>Say something kind</span>
      </button>
    </header>
  `,
})
export class TopBarComponent {
  readonly room = inject(RoomService);
  private readonly session = inject(SessionService);
  readonly unread = computed(() => this.session.session()?.unreadNotifications ?? 0);

  toTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
