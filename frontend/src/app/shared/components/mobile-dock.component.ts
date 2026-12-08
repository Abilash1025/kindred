import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { LucideEarth, LucideHandHeart, LucideHome, LucideInbox, LucideMail } from '@lucide/angular';
import { filter, map, startWith } from 'rxjs';
import { RoomService } from '../../core/kindred/room.service';

type DockId = 'home' | 'letters' | 'kindness' | 'world' | 'mailbox';

/** Phone-only bottom tabs from the mobile mockup: Home, Letters, Kindness, World, Mailbox. */
@Component({
  selector: 'app-mobile-dock',
  standalone: true,
  imports: [LucideHome, LucideMail, LucideHandHeart, LucideEarth, LucideInbox],
  template: `
    <nav class="kd-dock" aria-label="Main">
      <button type="button" class="kd-dock__item" [class.is-on]="active() === 'home'" [attr.aria-current]="active() === 'home' ? 'page' : null" (click)="go('home')">
        <svg lucideHome class="kd-ic" [size]="22"></svg><span>Home</span>
      </button>
      <button type="button" class="kd-dock__item" [class.is-on]="active() === 'letters'" [attr.aria-current]="active() === 'letters' ? 'page' : null" (click)="go('letters')">
        <svg lucideMail class="kd-ic" [size]="22"></svg><span>Letters</span>
      </button>
      <button type="button" class="kd-dock__item" [class.is-on]="active() === 'kindness'" [attr.aria-current]="active() === 'kindness' ? 'page' : null" (click)="go('kindness')">
        <svg lucideHandHeart class="kd-ic" [size]="22"></svg><span>Kindness</span>
      </button>
      <button type="button" class="kd-dock__item" [class.is-on]="active() === 'world'" [attr.aria-current]="active() === 'world' ? 'page' : null" (click)="go('world')">
        <svg lucideEarth class="kd-ic" [size]="22"></svg><span>World</span>
      </button>
      <button type="button" class="kd-dock__item" [class.is-on]="active() === 'mailbox'" [attr.aria-current]="active() === 'mailbox' ? 'page' : null" (click)="go('mailbox')">
        <svg lucideInbox class="kd-ic" [size]="22"></svg><span>Mailbox</span>
      </button>
    </nav>
  `,
})
export class MobileDockComponent {
  private readonly router = inject(Router);
  private readonly room = inject(RoomService);

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(() => this.router.url.split(/[?#]/)[0]),
      startWith(this.router.url.split(/[?#]/)[0]),
    ),
    { initialValue: '/' },
  );

  readonly active = computed<DockId>(() => {
    const path = this.path() ?? '/';
    if (path === '/' || path === '') return 'home';
    const tab = this.room.tab();
    if (tab === 'world') return 'world';
    if (tab === 'mailbox') return 'mailbox';
    if (tab === 'letters') {
      const sub = this.room.sub();
      return sub === 'ask' || sub === 'give' ? 'kindness' : 'letters';
    }
    return 'home';
  });

  go(id: DockId): void {
    switch (id) {
      case 'home':
        void this.router.navigateByUrl('/');
        break;
      case 'letters':
        this.room.go('letters', 'read', { scroll: true });
        break;
      case 'kindness':
        this.room.go('letters', 'ask', { scroll: true });
        break;
      case 'world':
        this.room.go('world', undefined, { scroll: true });
        break;
      case 'mailbox':
        this.room.go('mailbox', undefined, { scroll: true });
        break;
      default: {
        const _exhaustive: never = id;
        void _exhaustive;
        break;
      }
    }
  }
}
