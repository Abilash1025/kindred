import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight, LucideFeather, LucideInbox } from '@lucide/angular';
import { RoomService } from '../../core/kindred/room.service';
import { SessionService } from '../../core/services/session.service';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [RouterLink, LucideInbox, LucideFeather, LucideArrowRight],
  template: `
    <header class="kd-pill">
      <a class="kd-brand" routerLink="/" (click)="toTop()" aria-label="Kindout, back to top">
        <img class="kd-brand__icon" src="brand/kindred-icon.png" width="38" height="38" alt="" />
        <span class="kd-brand__copy">
          <span class="kd-brand__name">kindout</span>
          <span class="kd-brand__tag">spread kindness</span>
        </span>
      </a>
      <nav class="kd-rail" aria-label="Rooms">
        <button type="button" [class.is-on]="room.tab() === 'wall'" (click)="room.go('wall')">Wall</button>
        <button type="button" [class.is-on]="onLetters()" (click)="room.go('letters', 'read')">Letters</button>
        <button type="button" [class.is-on]="onKindness()" (click)="room.go('letters', 'ask')">Kindness</button>
        <button type="button" [class.is-on]="room.tab() === 'world'" (click)="room.go('world')">World</button>
      </nav>
      <div class="kd-pill__tools">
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
          <svg lucideFeather class="kd-ic" [size]="18"></svg>
          <span>Say something kind</span>
          <svg lucideArrowRight class="kd-ic kd-pill__go" [size]="16"></svg>
        </button>
      </div>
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

  onLetters(): boolean {
    return this.room.tab() === 'letters' && (this.room.sub() === 'read' || this.room.sub() === 'write');
  }

  onKindness(): boolean {
    return this.room.tab() === 'letters' && (this.room.sub() === 'ask' || this.room.sub() === 'give');
  }
}
