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
  LucideArrowRight,
  LucideChevronDown,
  LucideDynamicIcon,
  LucideEarth,
  LucideFeather,
  LucideGift,
  LucideHand,
  LucideHandHeart,
  LucideInbox,
  LucideKeyRound,
  LucideLayoutGrid,
  LucideMailOpen,
  LucidePenLine,
  LucidePin,
  LucideShieldCheck,
  LucideVenetianMask,
  type LucideIconInput,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { type LettersSub, type RoomTab, readRoomData, roomPath } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { KindredApiService } from '../../core/services/kindred-api.service';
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

/** One flat list of places: the letters tab's sub-views become first-class destinations. */
type RailId = Exclude<RoomTab, 'letters'> | LettersSub;

interface RailItem {
  id: RailId;
  label: string;
  hint: string;
  icon: LucideIconInput;
  tab: RoomTab;
  sub?: LettersSub;
}

interface RailGroup {
  label: string;
  items: readonly RailItem[];
}

const RAIL_GROUPS: readonly RailGroup[] = [
  {
    label: 'Browse',
    items: [
      { id: 'wall', label: 'Wall', hint: 'Everything, mixed', icon: LucideLayoutGrid, tab: 'wall' },
      { id: 'world', label: 'Ask the world', hint: 'Questions for strangers', icon: LucideEarth, tab: 'world' },
    ],
  },
  {
    label: 'Letters',
    items: [
      { id: 'read', label: 'Read a letter', hint: 'One written for a stranger', icon: LucideMailOpen, tab: 'letters', sub: 'read' },
      { id: 'write', label: 'Write a letter', hint: 'To someone who needs it', icon: LucidePenLine, tab: 'letters', sub: 'write' },
    ],
  },
  {
    label: 'Kindness',
    items: [
      { id: 'ask', label: 'Ask for kindness', hint: 'Say what would help', icon: LucideHandHeart, tab: 'letters', sub: 'ask' },
      { id: 'give', label: 'Give kindness', hint: 'Answer a request', icon: LucideGift, tab: 'letters', sub: 'give' },
    ],
  },
  {
    label: 'You',
    items: [{ id: 'mailbox', label: 'Mailbox', hint: 'What came back', icon: LucideInbox, tab: 'mailbox' }],
  },
];

const RAIL_ITEMS: readonly RailItem[] = RAIL_GROUPS.flatMap((g) => g.items);
const QUICK_IDS: readonly RailId[] = ['write', 'give', 'mailbox'];

interface PledgeDef {
  title: string;
  text: string;
  cta: string;
  link: string;
  icon: LucideIconInput;
}

const PLEDGES: readonly PledgeDef[] = [
  {
    title: 'Anonymous by design',
    text: 'No names, emails or numbers — ever. You are a stranger here, and so is everyone else.',
    cta: 'How we stay anonymous',
    link: '/safety',
    icon: LucideVenetianMask,
  },
  {
    title: 'Every word is checked',
    text: 'Letters, notes and questions are moderated for safety before anyone sees them.',
    cta: 'How checking works',
    link: '/safety',
    icon: LucideShieldCheck,
  },
  {
    title: 'Replies need your yes',
    text: 'Nobody can start a conversation with you uninvited. You choose who writes back.',
    cta: 'Your privacy',
    link: '/privacy',
    icon: LucideHand,
  },
  {
    title: 'Strangers, everywhere',
    text: 'Letters and questions cross borders every day — kindness from people you will never meet.',
    cta: 'About Kindred',
    link: '/about',
    icon: LucideEarth,
  },
];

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
    LucideArrowRight,
    LucideChevronDown,
    LucideKeyRound,
    LucideMailOpen,
    LucideFeather,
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
  private readonly api = inject(KindredApiService);
  private readonly zone = inject(NgZone);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  readonly room = inject(RoomService);

  readonly pileWords = PILE_WORDS;
  readonly pledges = PLEDGES;
  readonly railGroups = RAIL_GROUPS;
  readonly quickItems = RAIL_ITEMS.filter((item) => QUICK_IDS.includes(item.id));

  /** Panels mount on first visit and then stay alive so drafts survive tab switches. */
  readonly visitedTabs = signal<ReadonlySet<RoomTab>>(new Set());
  readonly visitedSubs = signal<ReadonlySet<LettersSub>>(new Set());
  readonly sheetOpen = signal(false);
  readonly sheetLabel = signal('Details');
  readonly sheetWide = signal(false);
  readonly fabShown = signal(false);
  readonly pickerOpen = signal(false);
  readonly unread = computed(() => this.session.session()?.unreadNotifications ?? 0);
  readonly hereId = computed<RailId>(() => {
    const tab = this.room.tab();
    return tab === 'letters' ? this.room.sub() : tab;
  });
  readonly here = computed(() => RAIL_ITEMS.find((item) => item.id === this.hereId()) ?? RAIL_ITEMS[0]);
  private readonly waiting = signal<Partial<Record<RailId, number>>>({});

  private readonly roomEl = viewChild.required<ElementRef<HTMLElement>>('roomSection');
  private readonly heroEl = viewChild.required<ElementRef<HTMLElement>>('hero');
  private readonly mobileBarEl = viewChild.required<ElementRef<HTMLElement>>('mobileBar');
  private backgroundUrl: string | null = null;
  private firstSync = true;
  /** Set by a rail click so only that navigation re-aligns the panel (not sheet closes or Back). */
  private alignAfterNav = false;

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
    void this.loadWaiting();
  }

  /** Mailbox shows unread replies; Read and Give show how many letters and requests are waiting. */
  count(id: RailId): number {
    return id === 'mailbox' ? this.unread() : (this.waiting()[id] ?? 0);
  }

  /** Every pick — including the place you are already in — shows that section from its top. */
  go(item: RailItem): void {
    this.pickerOpen.set(false);
    if (item.id === this.hereId() && !this.sheetOpen()) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      afterNextRender(() => this.showPanelStart(reduce ? 'instant' : 'smooth'), { injector: this.injector });
      return;
    }
    this.alignAfterNav = true;
    this.room.go(item.tab, item.sub, { replace: true });
  }

  openMailroom(tab: RoomTab = 'wall', sub?: LettersSub): void {
    this.room.go(tab, sub, { scroll: true });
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
    const align = this.alignAfterNav;
    this.alignAfterNav = false;
    if (this.room.consumeScroll() || deepLink || leftSheetForNewPlace) {
      afterNextRender(() => this.scrollToRoom(), { injector: this.injector });
    } else if (align && !data.sheet) {
      afterNextRender(() => this.showPanelStart(), { injector: this.injector });
    }
  }

  private async loadWaiting(): Promise<void> {
    const [letters, kindness] = await Promise.allSettled([
      this.api.getLetterQueueStats(),
      this.api.getKindnessSummary(),
    ]);
    const next: Partial<Record<RailId, number>> = {};
    if (letters.status === 'fulfilled') next.read = letters.value.pendingStrangerLetters;
    else console.warn('[kindred] rail: letter queue count unavailable', letters.reason);
    if (kindness.status === 'fulfilled') next.give = kindness.value.openRequestsCount;
    else console.warn('[kindred] rail: open kindness count unavailable', kindness.reason);
    this.waiting.set(next);
  }

  private scrollToRoom(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.roomEl().nativeElement.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  }

  /** Lines the open panel's top up just under whatever is stuck to the top of the screen. */
  private showPanelStart(behavior: ScrollBehavior = 'instant'): void {
    // The stage, not the panel: the panel's slide-in translate would skew the measurement.
    const stage = this.roomEl().nativeElement.querySelector<HTMLElement>('.room-stage');
    if (!stage) return;
    const bar = this.mobileBarEl().nativeElement;
    const pill = document.querySelector<HTMLElement>('.kd-pill');
    const stuckBottom =
      bar.offsetParent !== null ? bar.getBoundingClientRect().bottom : (pill?.getBoundingClientRect().bottom ?? 0);
    const offset = stage.getBoundingClientRect().top - stuckBottom - 16;
    if (Math.abs(offset) > 4) {
      // A switch uses 'instant' to override the page-wide smooth scrolling, which made it look like a random slide.
      window.scrollTo({ top: window.scrollY + offset, behavior });
    }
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
