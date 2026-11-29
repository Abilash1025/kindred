import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  NgZone,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import {
  LucideDynamicIcon,
  LucideEarth,
  LucideFeather,
  LucideGift,
  LucideHand,
  LucideHandHeart,
  LucideInbox,
  LucideLayoutGrid,
  LucideMail,
  LucideMailOpen,
  LucidePenLine,
  LucidePin,
  LucideShieldCheck,
  LucideVenetianMask,
  type LucideIconInput,
} from '@lucide/angular';
import { filter } from 'rxjs';
import {
  type LettersSub,
  type RoomTab,
  ROOM_TABS,
  readRoomData,
  roomPath,
} from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { SessionService } from '../../core/services/session.service';
import { SheetComponent } from '../../shared/components/sheet.component';
import { RevealDirective } from '../../shared/directives/reveal.directive';
import { ComposeSheetComponent } from './compose-sheet.component';
import { FloatingNotesComponent } from './floating-notes.component';
import { GravityPileComponent } from './gravity-pile.component';
import { KindnessAskComponent } from './kindness-ask.component';
import { KindnessGiveComponent } from './kindness-give.component';
import { LetterComposerComponent } from './letter-composer.component';
import { LettersReadComponent } from './letters-read.component';
import { MailboxPanelComponent } from './mailbox-panel.component';
import { WallFeedComponent } from './wall-feed.component';
import { WorldPanelComponent } from './world-panel.component';

interface TabDef {
  id: RoomTab;
  label: string;
  hint: string;
  icon: LucideIconInput;
}

interface SubDef {
  id: LettersSub;
  label: string;
  icon: LucideIconInput;
}

const PILE_WORDS = [
  'you matter',
  'thank you, stranger',
  'proud of you',
  'breathe',
  'you’re not alone',
  'made me smile',
  'rest is allowed',
  'needed this today',
  'hello from Lagos',
  'keep going',
  'so glad you’re here',
  'one day at a time',
  'sending warmth',
  'drink some water',
];

@Component({
  selector: 'app-kindred-page',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RevealDirective,
    SheetComponent,
    ComposeSheetComponent,
    GravityPileComponent,
    FloatingNotesComponent,
    WallFeedComponent,
    LettersReadComponent,
    LetterComposerComponent,
    KindnessAskComponent,
    KindnessGiveComponent,
    WorldPanelComponent,
    MailboxPanelComponent,
    LucideDynamicIcon,
    LucideEarth,
    LucideMailOpen,
    LucideFeather,
    LucideHand,
    LucideHandHeart,
    LucidePin,
    LucideShieldCheck,
    LucideVenetianMask,
  ],
  templateUrl: './kindred-page.component.html',
})
export class KindredPageComponent implements AfterViewInit {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly zone = inject(NgZone);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  readonly room = inject(RoomService);

  readonly pileWords = PILE_WORDS;
  readonly tabs: readonly TabDef[] = [
    { id: 'wall', label: 'Wall', hint: 'Everything, mixed', icon: LucideLayoutGrid },
    { id: 'letters', label: 'Letters & kindness', hint: 'Read, write, ask, give', icon: LucideMail },
    { id: 'world', label: 'World', hint: 'Ask the world', icon: LucideEarth },
    { id: 'mailbox', label: 'Mailbox', hint: 'What came back', icon: LucideInbox },
  ];
  readonly subs: readonly SubDef[] = [
    { id: 'read', label: 'Read', icon: LucideMailOpen },
    { id: 'write', label: 'Write', icon: LucidePenLine },
    { id: 'ask', label: 'Ask for kindness', icon: LucideHandHeart },
    { id: 'give', label: 'Give kindness', icon: LucideGift },
  ];

  /** Panels mount on first visit and then stay alive so drafts survive tab switches. */
  readonly visitedTabs = signal<ReadonlySet<RoomTab>>(new Set());
  readonly visitedSubs = signal<ReadonlySet<LettersSub>>(new Set());
  readonly sheetOpen = signal(false);
  readonly sheetLabel = signal('Details');
  readonly sheetWide = signal(false);
  readonly fabShown = signal(false);
  readonly unread = computed(() => this.session.session()?.unreadNotifications ?? 0);

  private readonly roomEl = viewChild.required<ElementRef<HTMLElement>>('roomSection');
  private readonly heroEl = viewChild.required<ElementRef<HTMLElement>>('hero');
  private readonly tabsEl = viewChild.required<ElementRef<HTMLElement>>('tabStrip');
  private backgroundUrl: string | null = null;
  private firstSync = true;

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.sync());
  }

  ngAfterViewInit(): void {
    this.sync();
    this.watchFab();
  }

  selectTab(tab: RoomTab): void {
    if (tab === this.room.tab() && !this.sheetOpen()) return;
    this.room.go(tab, undefined, { replace: true });
  }

  selectSub(sub: LettersSub): void {
    if (sub === this.room.sub() && this.room.tab() === 'letters') return;
    this.room.go('letters', sub, { replace: true });
  }

  openMailroom(tab: RoomTab = 'wall', sub?: LettersSub): void {
    this.room.go(tab, sub, { scroll: true });
  }

  onTabKeydown(event: KeyboardEvent, index: number): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const jump = event.key === 'Home' ? 0 : event.key === 'End' ? ROOM_TABS.length - 1 : -1;
    if (!step && jump < 0) return;
    event.preventDefault();
    const next = jump >= 0 ? jump : (index + step + ROOM_TABS.length) % ROOM_TABS.length;
    this.selectTab(ROOM_TABS[next]);
    afterNextRender(
      () => this.tabsEl().nativeElement.querySelector<HTMLElement>(`#tab-${ROOM_TABS[next]}`)?.focus(),
      { injector: this.injector },
    );
  }

  closeSheet(): void {
    void this.router.navigateByUrl(this.backgroundUrl ?? roomPath(this.room.tab(), this.room.sub()));
  }

  private sync(): void {
    const leaf = deepest(this.router.routerState.snapshot.root);
    const data = readRoomData(leaf.data);
    // A sheet opened from the page keeps whatever tab is behind it; only a fresh deep link picks one.
    if (!data.sheet || this.firstSync) {
      this.room.applyRoute(data);
    }
    const tab = this.room.tab();
    this.visitedTabs.update((set) => (set.has(tab) ? set : new Set([...set, tab])));
    if (tab === 'letters') {
      const sub = this.room.sub();
      this.visitedSubs.update((set) => (set.has(sub) ? set : new Set([...set, sub])));
    }

    const url = this.router.url;
    const path = url.split(/[?#]/)[0];
    // A link inside a sheet (e.g. "Write a letter" on About) should land the visitor in the room;
    // closing the sheet or pressing Back returns to the exact scroll position instead.
    const leftSheetForNewPlace = this.sheetOpen() && !data.sheet && url !== this.backgroundUrl && path !== '/';

    this.sheetOpen.set(data.sheet);
    if (data.sheet) {
      this.sheetLabel.set((leaf.title ?? 'Details').replace(/\s+—\s+Kindred$/, ''));
      this.sheetWide.set(leaf.data['wide'] === true);
    } else {
      this.backgroundUrl = url;
    }

    const deepLink = this.firstSync && !data.sheet && path !== '/';
    this.firstSync = false;
    if (this.room.consumeScroll() || deepLink || leftSheetForNewPlace) {
      afterNextRender(() => this.scrollToRoom(), { injector: this.injector });
    } else if (!data.sheet) {
      afterNextRender(() => this.keepTabsInView(), { injector: this.injector });
    }
    afterNextRender(() => this.centerActiveTab(), { injector: this.injector });
  }

  private scrollToRoom(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.roomEl().nativeElement.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  /** After a tab switch deep in a long panel, bring the new panel's top under the sticky tabs. */
  private keepTabsInView(): void {
    const strip = this.tabsEl().nativeElement;
    const panel = this.roomEl().nativeElement.querySelector<HTMLElement>('.room-panel:not([hidden])');
    if (!panel) return;
    const panelTop = panel.getBoundingClientRect().top;
    const stripBottom = strip.getBoundingClientRect().bottom;
    if (panelTop < stripBottom - 4) {
      window.scrollTo({ top: window.scrollY + panelTop - stripBottom - 16, behavior: 'auto' });
    }
  }

  private centerActiveTab(): void {
    const strip = this.tabsEl().nativeElement;
    if (strip.scrollWidth <= strip.clientWidth) return;
    const active = strip.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!active) return;
    strip.scrollTo({ left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2, behavior: 'smooth' });
  }

  private watchFab(): void {
    this.zone.runOutsideAngular(() => {
      let heroVisible = true;
      let footVisible = false;
      const update = () => {
        const shown = !heroVisible && !footVisible;
        if (shown !== this.fabShown()) this.zone.run(() => this.fabShown.set(shown));
      };
      const io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.target === this.heroEl().nativeElement) heroVisible = entry.isIntersecting;
          else footVisible = entry.isIntersecting;
        }
        update();
      });
      io.observe(this.heroEl().nativeElement);
      const foot = document.querySelector('.foot');
      if (foot) io.observe(foot);
      this.destroyRef.onDestroy(() => io.disconnect());
    });
  }
}

function deepest(route: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
  let current = route;
  while (current.firstChild) current = current.firstChild;
  return current;
}
