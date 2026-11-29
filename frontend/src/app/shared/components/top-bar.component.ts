import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideFeather, LucideHeart, LucideInbox } from '@lucide/angular';
import { RoomService } from '../../core/kindred/room.service';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [RouterLink, LucideHeart, LucideInbox, LucideFeather],
  template: `
    <header class="kd-pill">
      <a class="kd-brand" routerLink="/" (click)="toTop()" aria-label="Kindred, back to top">
        <span class="kd-brand__mark wall-pin" aria-hidden="true"><svg lucideHeart class="kd-ic" [size]="20"></svg></span>
        <span class="kd-brand__name">kindred</span>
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
