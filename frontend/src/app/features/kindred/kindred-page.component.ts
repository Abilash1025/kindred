import { DOCUMENT, Location, NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import {
  LucideDynamicIcon,
  LucideEarth,
  LucideFeather,
  LucideHandHeart,
  LucideHeartHandshake,
  LucideInbox,
  LucideKeyRound,
  LucideMail,
  LucideMailOpen,
  type LucideIconInput,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { type LettersSub, type RoomTab, assertNever, readRoomData, roomPath } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { SheetComponent } from '../../shared/components/sheet.component';
import { ComposeSheetComponent } from './compose-sheet.component';
import { FloatingNotesComponent } from './floating-notes.component';
import { HeroRainComponent } from './hero-rain.component';
import { HeroSealsComponent } from './hero-seals.component';
import { KindnessAskComponent } from './kindness-ask.component';
import { KindnessGiveComponent } from './kindness-give.component';
import { LetterComposerComponent } from './letter-composer.component';
import { LetterJourneyComponent } from './letter-journey.component';
import { LettersReadComponent } from './letters-read.component';
import { MailboxPanelComponent } from './mailbox-panel.component';
import { RequestSheetComponent } from './request-sheet.component';
import { WallSectionComponent } from './wall-section.component';
import { WorldPanelComponent } from './world-panel.component';

/** One door per place in the mailroom. Letters and kindness are one door each; their two views are switched inside. */
type RailId = 'world' | 'letters' | 'kindness' | 'mailbox';

interface RailItem {
  id: RailId;
  label: string;
  hint: string;
  icon: LucideIconInput;
  /** Door colour. */
  tone: 'wine' | 'navy' | 'blush';
  tab: RoomTab;
  /** The panel view this door opens first. */
  sub?: LettersSub;
}

interface SubView {
  id: LettersSub;
  label: string;
}

const RAIL_ITEMS: readonly RailItem[] = [
  { id: 'world', label: 'Ask the world', hint: 'Questions for strangers', icon: LucideEarth, tone: 'navy', tab: 'world' },
  { id: 'letters', label: 'Letters', hint: 'Read a stranger’s letter, or write one', icon: LucideMail, tone: 'navy', tab: 'letters', sub: 'read' },
  { id: 'kindness', label: 'Kindness', hint: 'Ask for warm words, or give some', icon: LucideHandHeart, tone: 'wine', tab: 'letters', sub: 'ask' },
  { id: 'mailbox', label: 'Mailbox', hint: 'What came back to you', icon: LucideInbox, tone: 'blush', tab: 'mailbox' },
];

const LETTER_VIEWS: readonly SubView[] = [
  { id: 'read', label: 'Read' },
  { id: 'write', label: 'Write' },
];
/** Kindness has two windows, one for each way round; each one offers a button that opens the other. */
interface KindnessView {
  id: LettersSub;
  title: string;
  subtitle: string;
  /** The label and icon of the button that leads to this window from the other one. */
  label: string;
  icon: LucideIconInput;
}

const KINDNESS_VIEWS: Readonly<Record<'ask' | 'give', KindnessView>> = {
  ask: { id: 'ask', title: 'Ask for kindness', subtitle: 'Tell us what would help. A stranger answers.', label: 'Ask for kindness', icon: LucideHandHeart },
  give: { id: 'give', title: 'Give kindness', subtitle: 'Answer someone who asked for warm words.', label: 'Give kindness', icon: LucideHeartHandshake },
};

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
  'you did enough',
  'be gentle with you',
  'hi from Manila',
  'it gets lighter',
  'you were missed',
  'small steps count',
];

@Component({
  selector: 'app-kindred-page',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    SheetComponent,
    ComposeSheetComponent,
    RequestSheetComponent,
    HeroRainComponent,
    HeroSealsComponent,
    WallSectionComponent,
    LetterJourneyComponent,
    FloatingNotesComponent,
    LettersReadComponent,
    LetterComposerComponent,
    KindnessAskComponent,
    KindnessGiveComponent,
    WorldPanelComponent,
    MailboxPanelComponent,
    LucideDynamicIcon,
    LucideKeyRound,
    LucideMailOpen,
    LucideFeather,
    LucideHandHeart,
    LucideHeartHandshake,
  ],
  templateUrl: './kindred-page.component.html',
})
export class KindredPageComponent implements AfterViewInit {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  readonly room = inject(RoomService);

  /** Same breakpoint as the mobile dock / mockup shell. */
  private static readonly PHONE_QUERY = '(max-width: 560px)';

  readonly pileWords = PILE_WORDS;
  /** The four doors on the hero. */
  readonly doors = RAIL_ITEMS;

  /** Panels mount on first visit and then stay alive so drafts survive tab switches. */
  readonly visitedTabs = signal<ReadonlySet<RoomTab>>(new Set());
  readonly visitedSubs = signal<ReadonlySet<LettersSub>>(new Set());
  /** The URL says a mailroom door is open (/letters, /perspectives, /inbox, …). Seeded so a deep link does not flash Home first. */
  readonly mailroomOpen = signal(KindredPageComponent.pathIsMailroom(this.router.url));
  readonly sheetOpen = signal(false);
  readonly sheetLabel = signal('Details');
  readonly sheetWide = signal(false);
  readonly fabShown = signal(false);
  /**
   * Detail sheets and the compose sheet open on top of the mailroom; the mailroom steps aside while they do
   * (it stays mounted, so drafts and scroll state survive) instead of stacking two dialogs.
   */
  readonly roomShown = computed(() => this.mailroomOpen() && !this.sheetOpen() && !this.room.composeOpen());
  /** Phones use dedicated page sections for dock tabs; desktop keeps the door sheets. */
  readonly phoneShell = signal(
    typeof window !== 'undefined' && window.matchMedia(KindredPageComponent.PHONE_QUERY).matches,
  );
  readonly phoneAway = computed(() => this.phoneShell() && this.roomShown());
  readonly deskRoomShown = computed(() => this.roomShown() && !this.phoneShell());
  readonly hereId = computed<RailId>(() => {
    const tab = this.room.tab();
    switch (tab) {
      case 'world':
        return 'world';
      case 'mailbox':
        return 'mailbox';
      case 'letters':
        return this.room.sub() === 'ask' || this.room.sub() === 'give' ? 'kindness' : 'letters';
      case 'wall':
        return 'world';
      default:
        return assertNever(tab);
    }
  });
  readonly here = computed(() => RAIL_ITEMS.find((item) => item.id === this.hereId()) ?? RAIL_ITEMS[0]);
  readonly letterViews = LETTER_VIEWS;
  /** Kindness: the window that is open, and the button that leads to the other one. */
  private readonly kindnessNow = computed(() => (this.room.sub() === 'give' ? KINDNESS_VIEWS.give : KINDNESS_VIEWS.ask));
  readonly otherKindness = computed(() => (this.room.sub() === 'give' ? KINDNESS_VIEWS.ask : KINDNESS_VIEWS.give));
  /** Kindness shows asking and giving side by side in one window, so it keeps one title. */
  readonly title = computed(() => this.here().label);
  readonly subtitle = computed(() => this.here().hint);
  /** Ask and Give both live in the kindness window; either route shows it. */
  readonly kindnessSeen = computed(() => this.visitedSubs().has('ask') || this.visitedSubs().has('give'));
  readonly kindnessOpen = computed(() => this.room.sub() === 'ask' || this.room.sub() === 'give');

  private readonly heroEl = viewChild.required<ElementRef<HTMLElement>>('hero');
  private readonly mainEl = viewChild<ElementRef<HTMLElement>>('mmMain');
  private readonly wall = viewChild.required(WallSectionComponent);
  private backgroundUrl: string | null = null;
  private firstSync = true;
  /** True while the only history entry added since the home page is this open mailroom, so Close can simply go Back. */
  private backable = false;

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.sync());

    // Every switch of door or view starts that panel from its top.
    effect(() => {
      this.room.tab();
      this.room.sub();
      untracked(() =>
        queueMicrotask(() => {
          const main = this.mainEl()?.nativeElement;
          if (main) main.scrollTop = 0;
          if (this.phoneAway()) this.document.defaultView?.scrollTo(0, 0);
        }),
      );
    });

    effect(() => {
      this.document.documentElement.classList.toggle('kd-phone-room-on', this.phoneAway());
    });
  }

  ngAfterViewInit(): void {
    this.sync();
    this.watchFab();
    const mq = this.document.defaultView?.matchMedia(KindredPageComponent.PHONE_QUERY);
    if (!mq) return;
    const onChange = () => this.zone.run(() => this.phoneShell.set(mq.matches));
    onChange();
    mq.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => {
      mq.removeEventListener('change', onChange);
      this.document.documentElement.classList.remove('kd-phone-room-on');
    });
  }

  /** A seal on the hero: opens that door's own window. Close then simply goes Back. */
  openById(id: string): void {
    const item = RAIL_ITEMS.find((candidate) => candidate.id === id);
    if (!item) return;
    this.backable = this.router.url.split(/[?#]/)[0] === '/';
    this.room.go(item.tab, item.sub);
  }

  /** Switches between Read/Write (or Ask/Give) inside the open door. */
  pickView(view: LettersSub): void {
    if (view === this.room.sub() && this.room.tab() === 'letters') return;
    this.room.go('letters', view, { replace: true });
  }

  closeRoom(): void {
    if (this.backable) {
      this.backable = false;
      this.location.back();
      return;
    }
    void this.router.navigateByUrl('/', { replaceUrl: true });
  }

  closeSheet(): void {
    void this.router.navigateByUrl(this.backgroundUrl ?? roomPath(this.room.tab(), this.room.sub()));
  }

  /** Hero wall CTA: phones open the full wall window; desktop scrolls to the wall section. */
  browseWall(): void {
    if (window.matchMedia('(max-width: 560px)').matches) {
      this.wall().openWholeWall();
      return;
    }
    this.wall().scrollIntoView();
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
    this.sheetOpen.set(data.sheet);
    if (data.sheet) {
      this.sheetLabel.set((leaf.title ?? 'Details').replace(/\s+—\s+Kindred$/, ''));
      this.sheetWide.set(leaf.data['wide'] === true);
      this.backable = false;
    } else {
      this.backgroundUrl = url;
      // Any route other than the home page is a mailroom door, so a shared /letters link opens straight into it.
      this.mailroomOpen.set(KindredPageComponent.pathIsMailroom(path));
    }
    this.firstSync = false;

    // Something pinned from the compose sheet asks to be seen: open the wall right where it landed.
    if (this.room.consumeScroll() && !data.sheet && path === '/') {
      this.wall().expand();
    }
  }

  /** Home is only `/` (and empty); every other path under the shell is a mailroom door. */
  private static pathIsMailroom(url: string): boolean {
    const path = url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    return path !== '/';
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
