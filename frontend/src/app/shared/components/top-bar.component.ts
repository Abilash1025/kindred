import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideArrowRight, LucideFeather, LucideInbox } from '@lucide/angular';
import { RoomService } from '../../core/kindred/room.service';
import { SessionService } from '../../core/services/session.service';

type HomeSection = 'home' | 'wall' | 'journey' | 'notes';

const HOME_SECTIONS: ReadonlyArray<{ id: HomeSection; label: string; title: string }> = [
  { id: 'home', label: 'Home', title: 'Home' },
  { id: 'wall', label: 'Wall', title: 'Right now on the wall' },
  { id: 'journey', label: 'Journey', title: 'A letter’s journey' },
  { id: 'notes', label: 'Kindness', title: 'A little kindness' },
];

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [RouterLink, LucideInbox, LucideFeather, LucideArrowRight],
  template: `
    <header class="kd-pill">
      <a class="kd-brand" routerLink="/" (click)="goSection('home')" aria-label="Kindout, back to top">
        <img class="kd-brand__icon" src="brand/kindred-icon.png" width="38" height="38" alt="" />
        <span class="kd-brand__copy">
          <span class="kd-brand__name">kindout</span>
          <span class="kd-brand__tag">spread kindness</span>
        </span>
      </a>
      <nav class="kd-rail" aria-label="Homepage sections">
        @for (section of sections; track section.id) {
          <button
            type="button"
            [class.is-on]="active() === section.id"
            [attr.aria-current]="active() === section.id ? 'true' : null"
            [attr.title]="section.title"
            (click)="goSection(section.id)"
          >
            {{ section.label }}
          </button>
        }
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
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  readonly unread = computed(() => this.session.session()?.unreadNotifications ?? 0);
  readonly sections = HOME_SECTIONS;
  readonly active = signal<HomeSection>('home');

  constructor() {
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view) return;
      const onScroll = () => this.syncActive();
      view.addEventListener('scroll', onScroll, { passive: true });
      view.addEventListener('resize', onScroll);
      this.syncActive();
      this.destroyRef.onDestroy(() => {
        view.removeEventListener('scroll', onScroll);
        view.removeEventListener('resize', onScroll);
      });
    });
  }

  goSection(id: HomeSection): void {
    const path = this.router.url.split(/[?#]/)[0] || '/';
    const scroll = () => {
      this.active.set(id);
      this.scrollTo(id);
    };
    if (path !== '/') {
      void this.router.navigateByUrl('/').then(() => {
        this.document.defaultView?.requestAnimationFrame(() => scroll());
      });
      return;
    }
    scroll();
  }

  private scrollTo(id: HomeSection): void {
    const view = this.document.defaultView;
    if (!view) return;
    const reduce = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduce ? 'instant' : 'smooth';
    switch (id) {
      case 'home':
        view.scrollTo({ top: 0, behavior });
        return;
      case 'wall':
      case 'journey':
      case 'notes': {
        const target = this.document.getElementById(id);
        target?.scrollIntoView({ behavior, block: 'start' });
        return;
      }
      default: {
        const _exhaustive: never = id;
        void _exhaustive;
      }
    }
  }

  private syncActive(): void {
    const view = this.document.defaultView;
    if (!view) return;
    if (view.scrollY < 48) {
      this.active.set('home');
      return;
    }
    const rail = this.document.querySelector('.kd-rail');
    const headerLine = (rail?.getBoundingClientRect().bottom ?? 80) + 28;
    const line = Math.max(headerLine, view.innerHeight * 0.48);
    let current: HomeSection = 'home';
    for (const section of HOME_SECTIONS) {
      if (section.id === 'home') continue;
      const el = this.document.getElementById(section.id);
      if (!el) continue;
      if (el.getBoundingClientRect().top <= line) current = section.id;
    }
    this.active.set(current);
  }
}
