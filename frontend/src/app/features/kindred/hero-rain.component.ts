import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  OnDestroy,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideEarth, LucideHandHeart, LucideMail, LucideMapPin, LucidePlus } from '@lucide/angular';
import { gsap } from 'gsap';
import Matter from 'matter-js';
import { EnvelopeSurpriseService } from '../../core/kindred/envelope-surprise.service';
import {
  type HeroCard,
  type HeroKind,
  buildHeroQueue,
  clip,
  filterHeroCards,
  searchWords,
  isRealCard,
  shuffled,
  trimPartialWord,
} from '../../core/kindred/hero-cards';
import { assertNever } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { iconSvg } from '../../core/kindred/svg-icon';
import { letterToCard, questionToCard, requestToCard } from '../../core/kindred/wall-cards';
import type { OpenKindnessRequestItem, PerspectiveQuestionSummary, PublicLetterSummary } from '../../core/models/kindred.models';
import type { WallItem } from '../../core/kindred/wall';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';

const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Sleeping, Events } = Matter;

/** Physics always advances in equal steps, so the motion is the same on a 60 Hz and a 144 Hz screen. */
const STEP_MS = 1000 / 60;
const MAX_REAL = 40;
const MAX_REAL_TALL = 100;
const MAX_BODIES = 64;
const MAX_BODIES_TALL = 120;
/** Rough area one falling thing takes up (cards and words together, with gaps), used to size the heap to the stage. */
const AREA_PER_BODY = 11000;
const FLOW_MAX = 36;
/** Things may start a little over the seals' edge; the seals then turn them aside. It keeps the narrow gaps usable. */
const SEAL_OVERLAP_PX = 30;
const FLOW_MAX_NARROW = 10;
/** On a phone the doors are plain icons and labels with nothing to land on, so cards fall behind them and pile on the floor. */
const FLOW_MAX_BARE = 14;
/** Share of the hero rain that is already lying around when the page opens, so the stage is never bare at the top. */
const FLOW_PREFILL = 0.8;
/** On a narrow stage the doors leave no free side, so things pile up quickly: fewer lie around, keeping open sky for new ones to fall through. */
const FLOW_PREFILL_NARROW = 0.45;
/** With bare doors the pile is behind them, so a little more lies around. */
const FLOW_PREFILL_BARE = 0.6;
const FLOW_NARROW_PX = 520;
/** Phones, upright or sideways: the doors have no box, and cards fall through them. The same query drives the door styles in kd-home.css. */
const BARE_DOORS_QUERY = '(max-width: 560px), (max-width: 900px) and (max-height: 520px)';
/** The heap starts this full: that share of its cards is already lying on the floor when it scrolls into view. */
const PREFILL = 0.78;
/** When the wall holds few cards, each is drawn up to this much bigger so the area still looks full. */
const MAX_CARD_SCALE = 1.45;
const TAP_SLOP_PX = 8;
const TAP_MAX_MS = 500;
/** Heap only: live cards stop above the caught row, so that row stays visible. */
const GROUND_LIFT = 74;

interface RainItem {
  node: HTMLElement;
  body: Matter.Body;
  card: HeroCard;
  w: number;
  h: number;
}

/**
 * Hero rain: real letters, questions and kindness requests from the wall fall as small cards and pile up,
 * mixed with short kind words. Tap a card to open it, tap an envelope to open a surprise message,
 * and on desktop grab and throw anything.
 */
@Component({
  selector: 'kd-hero-rain',
  standalone: true,
  imports: [LucidePlus, LucideMail],
  template: `
    <div class="hr" [class.hr--flow]="variant() === 'flow'" #field>
      @if (variant() === 'heap') {
        <div class="hr__land" aria-hidden="true">
          <div class="hr-land hr-land--letter">
            <span>Gratitude</span>
            <b>A small note, still warm.</b>
          </div>
          <div class="hr-land hr-land--word hr-land--blush">you matter</div>
          <div class="hr-land hr-land--bubble"><svg lucideMail class="kd-ic" [size]="18"></svg></div>
          <div class="hr-land hr-land--word hr-land--navy">be gentle</div>
          <div class="hr-land hr-land--word hr-land--sky">keep going</div>
          <div class="hr-land hr-land--letter hr-land--ask">
            <span>Question</span>
            <b>How did you know it was time?</b>
          </div>
        </div>
      }
      <div class="hr__bodies" #layer aria-hidden="true"></div>
      @if (variant() === 'heap') {
        <div class="hr__top">
          <button class="hr__word" type="button" (click)="dropWord()">
            <svg lucidePlus class="kd-ic" [size]="17"></svg> Drop a kind word
          </button>
        </div>
      }
      <!-- the falling cards are for the eyes; this list is the same content for keyboards and screen readers -->
      <ul class="hr__sr" aria-label="Letters, questions and requests on the wall">
        @for (card of realCards(); track card.id) {
          <li>
            <button type="button" (click)="open(card)">{{ describe(card) }}</button>
          </li>
        }
        <li>
          <button type="button" (click)="surpriseMe()">Open a surprise envelope</button>
        </li>
      </ul>
      <ng-content />
    </div>
    @if (variant() === 'heap') {
      <div class="hr__bar">
        <p class="hr__live">
          <i aria-hidden="true"></i>
          @if (status() === 'ready') {
            Real words from real strangers · tap a card or an envelope
          } @else if (status() === 'loading') {
            Gathering the latest letters…
          } @else if (status() === 'empty') {
            Nothing like that on the wall yet · try other words or another filter
          } @else {
            The wall is quiet right now · kind words keep falling
          }
        </p>
      </div>
    }
  `,
})
export class HeroRainComponent implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly room = inject(RoomService);
  private readonly envelopes = inject(EnvelopeSurpriseService);
  private readonly api = inject(KindredApiService);
  private readonly meta = inject(MetadataService);
  private readonly destroyRef = inject(DestroyRef);

  readonly words = input.required<readonly string[]>();
  /**
   * 'heap' fills a wide stage and piles up on the floor; 'flow' is the lighter rain beside the hero doors,
   * which lands on whatever matches `solids` (the door cabinet) as well as on the floor.
   */
  readonly variant = input<'heap' | 'flow'>('heap');
  /** CSS selector of page elements the falling things rest on (flow only). */
  readonly solids = input('');
  /** Heap only: which kind of real card falls. Anything but 'all' makes the heap show just those. */
  readonly kind = input<HeroKind>('all');
  /** Heap only: a country code to show only that country's letters and questions. */
  readonly country = input('');
  /** Heap only: words to look for in the cards; only cards containing all of them fall. */
  readonly query = input('');
  /** Heap only: the taller wall opened by See more, with more cards falling. */
  readonly tall = input(false);

  readonly status = signal<'loading' | 'ready' | 'quiet' | 'empty'>('loading');
  readonly realCards = signal<readonly HeroCard[]>([]);

  private readonly field = viewChild.required<ElementRef<HTMLElement>>('field');
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('layer');

  private readonly canHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  private readonly reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private engine: Matter.Engine | null = null;
  private landCtx: gsap.Context | null = null;
  private items: RainItem[] = [];
  private walls: Matter.Body[] = [];
  private cardOf = new WeakMap<HTMLElement, HeroCard>();
  private queue: HeroCard[] = [];
  private queueAt = 0;
  private wordAt = 0;
  private loaded = false;
  private loadSerial = 0;
  /** Flow only: the horizontal span the seals take up, so things fall to either side of it in turn. */
  private gap: { l: number; r: number } | null = null;
  private sideTick = 0;
  /** Height of the stage the walls were last built for: the seam where new cards start when See more makes it taller. */
  private stageH = 0;
  /** How many normal-size things would fill the stage, and how much bigger than normal they are drawn right now. */
  private areaBodies = 0;
  private cardScale = 1;
  private seen = false;
  private maxBodies = 46;
  private visible = false;
  private started = false;
  private frame = 0;
  private lastTime = 0;
  private acc = 0;
  private trickle: ReturnType<typeof setInterval> | undefined;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private cleanups: Array<() => void> = [];
  /** True while the heap is being fast-forwarded onto the floor, so those cards do not play a landing. */
  private settling = false;
  private landed = new WeakSet<Matter.Body>();

  constructor() {
    this.room.pinned$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((item) => {
      if (this.variant() !== 'heap') return;
      const card = this.fromWall(item);
      if (card) this.zone.runOutsideAngular(() => this.drop(card, true));
    });

    // A new filter empties the heap and lets the matching cards fall again.
    effect(() => {
      this.kind();
      this.country();
      this.query();
      untracked(() => {
        if (this.variant() === 'heap' && this.loaded) void this.refilter();
      });
    });

    // See more / Show less: the stage changes height, so the floor moves and more (or fewer) cards belong on it.
    effect(() => {
      const tall = this.tall();
      untracked(() => {
        if (this.variant() === 'heap' && this.loaded) this.resizeStage(tall);
      });
    });
  }

  ngAfterViewInit(): void {
    void this.loadCards();
    this.zone.runOutsideAngular(() => {
      // The heap is built before it is seen, so it is already full (not empty and waiting) when it scrolls into view.
      if (this.variant() === 'heap') this.timers.push(setTimeout(() => this.start(), 0));
      const io = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible && !this.started) this.start();
        if (this.visible) {
          this.loop();
          this.firstSight();
        }
      });
      io.observe(this.field().nativeElement);
      this.cleanups.push(() => io.disconnect());
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    clearInterval(this.trickle);
    this.timers.forEach(clearTimeout);
    this.cleanups.forEach((fn) => fn());
    this.landCtx?.revert();
    if (this.engine) {
      Composite.clear(this.engine.world, false);
      Engine.clear(this.engine);
    }
    this.items = [];
  }

  /** Spoken or read form of a card, used by the keyboard list. */
  describe(card: HeroCard): string {
    switch (card.kind) {
      case 'letter':
        return `Open letter: ${card.title}, from ${card.place}`;
      case 'question':
        return `Open question: ${card.title}, from ${card.place}`;
      case 'request':
        return `Someone could use warmth: ${card.note}`;
      case 'word':
        return card.text;
      case 'bubble':
        return 'Envelope';
      default:
        return assertNever(card);
    }
  }

  open(card: HeroCard): void {
    this.zone.run(() => {
      switch (card.kind) {
        case 'letter':
          void this.router.navigate(['/letters', card.id]);
          break;
        case 'question':
          void this.router.navigate(['/perspectives', card.id]);
          break;
        case 'request':
          this.room.openRequest({ publicId: card.id, category: card.category, promptNote: card.promptNote });
          break;
        case 'bubble':
          this.surpriseMe();
          break;
        case 'word':
          break;
        default:
          assertNever(card);
      }
    });
  }

  /** Opens an envelope: shows a message on the page root so the clipped rain stage cannot hide it. */
  surpriseMe(): void {
    this.zone.run(() => this.envelopes.open(this.realCards()));
  }

  dropWord(): void {
    this.zone.runOutsideAngular(() => {
      const list = this.words();
      const text = list[this.wordAt++ % Math.max(list.length, 1)] ?? 'you matter';
      this.drop({ kind: 'word', id: `drop-${Date.now()}`, text }, true);
    });
  }

  private async loadCards(announce = true): Promise<void> {
    const serial = ++this.loadSerial;
    try {
      await this.meta.load();
      const wall = await this.fetchWall();
      // A newer filter was picked while this one was loading: its answer is the one that counts.
      if (serial !== this.loadSerial) return;
      const real = filterHeroCards(
        [
          ...wall.letters.map<HeroCard>((l) => this.letterCard(l)),
          ...wall.questions.map<HeroCard>((q) => this.questionCard(q)),
          ...wall.openRequests.slice(0, this.tall() ? 20 : 8).map<HeroCard>((r) => this.requestCard(r)),
        ],
        this.kind(),
        this.country(),
        this.query(),
      );
      this.setQueue(shuffled(real).slice(0, this.tall() ? MAX_REAL_TALL : MAX_REAL), announce);
    } catch (err) {
      if (serial !== this.loadSerial) return;
      console.warn('[kindred] hero rain: wall cards unavailable, showing kind words only', err);
      this.setQueue([], announce);
    } finally {
      if (serial === this.loadSerial) this.loaded = true;
    }
  }

  /** The unfiltered wall comes from the shared snapshot; a filter or a tall wall asks for exactly what it needs. */
  private async fetchWall(): Promise<WallSnapshot> {
    const kind = this.kind();
    const country = this.country();
    const searching = searchWords(this.query()).length > 0;
    if (this.variant() === 'flow' || (kind === 'all' && !country && !this.tall() && !searching)) return wallSnapshot(this.api);
    // A search looks through as many cards as the tall wall holds, so a word is found even if its card is not on show.
    const tall = this.tall() || searching;
    const [letters, questions, summary] = await Promise.all([
      kind === 'all' || kind === 'letter' ? this.api.listPublicLetters({ limit: tall ? 50 : 24, country }) : [],
      kind === 'all' || kind === 'question' ? this.api.listQuestions({ limit: tall ? 30 : 12, country }) : [],
      (kind === 'all' || kind === 'request') && !country ? this.api.getKindnessSummary().catch(() => null) : null,
    ]);
    return { letters, questions, openRequests: summary?.openRequests ?? [] };
  }

  /** Clears the heap and drops the cards that match the new filter. */
  private async refilter(): Promise<void> {
    this.status.set('loading');
    await this.loadCards(false);
    this.zone.runOutsideAngular(() => {
      this.clearItems();
      if (!this.started || this.queue.length === 0) return;
      if (this.reducedMotion) {
        this.settleStill(Math.min(this.queue.length, this.maxBodies));
        return;
      }
      this.prefill();
      this.burst(Math.round(this.maxBodies * 0.18), 350);
    });
  }

  private clearItems(): void {
    if (!this.engine) return;
    for (const item of this.items) {
      Composite.remove(this.engine.world, item.body);
      item.node.classList.add('is-leaving');
      this.timers.push(setTimeout(() => item.node.remove(), 420));
    }
    this.items = [];
    this.queueAt = 0;
  }

  /**
   * The heap grew or shrank. The stage changes height at once. When it grows, the cards already there stay put, part of
   * the new room is filled with cards that are already lying on the new floor (never blank white), and the rest
   * pour out quickly from the seam where the old floor was, so they are seen falling while the visitor scrolls down.
   */
  private resizeStage(tall: boolean): void {
    this.timers.push(
      setTimeout(() => {
        this.zone.runOutsideAngular(() => {
          if (!this.engine) return;
          const seam = this.stageH;
          this.measure();
          this.buildWalls();
          if (!tall) {
            this.wakeAll();
            this.clearItems();
          }
          if (this.reducedMotion) {
            this.settleStill(Math.max(0, Math.round(this.maxBodies * PREFILL) - this.items.length));
            return;
          }
          this.prefill(tall ? 0.45 : PREFILL);
          if (tall) this.burst(Math.round(this.maxBodies * 0.3), 80, seam, 55);
        });
      }, 30),
    );
    // A bigger (or smaller) set of real cards is fetched in the background for the cards that keep falling afterwards.
    void this.loadCards(false);
  }

  private letterCard(l: Parameters<typeof letterToCard>[1]): HeroCard {
    return letterToCard(this.meta, l);
  }

  private questionCard(q: Parameters<typeof questionToCard>[1]): HeroCard {
    return questionToCard(this.meta, q);
  }

  private requestCard(r: Parameters<typeof requestToCard>[1]): HeroCard {
    return requestToCard(this.meta, r);
  }

  /** announce lets cards that arrive late join the rain straight away; a filter change drops them itself. */
  private setQueue(real: readonly HeroCard[], announce = true): void {
    this.realCards.set(real);
    const filtered = this.kind() !== 'all' || !!this.country() || searchWords(this.query()).length > 0;
    this.status.set(real.length > 0 ? 'ready' : filtered ? 'empty' : 'quiet');
    const wordCards = this.words().map<HeroCard>((text, i) => ({ kind: 'word', id: `w${i}`, text }));
    this.queue = buildHeroQueue(real, shuffled(wordCards), filtered);
    this.applyDensity();
    if (!announce || !this.started || this.queue.length === 0) return;
    if (this.reducedMotion) {
      this.zone.runOutsideAngular(() => this.settleStill(Math.min(this.queue.length, this.maxBodies)));
    } else if (this.variant() === 'heap') {
      this.zone.runOutsideAngular(() => this.prefill());
    } else {
      // Cards arrived after the first words had already started falling: let them join straight away.
      this.zone.runOutsideAngular(() => this.burst(Math.round(this.maxBodies * 0.6), 0));
    }
  }

  private fromWall(item: WallItem): HeroCard | null {
    switch (item.type) {
      case 'letter':
        return this.letterCard(item.data);
      case 'question':
        return this.questionCard(item.data);
      case 'request':
        return this.requestCard(item.data);
      default:
        return assertNever(item);
    }
  }

  private start(): void {
    this.started = true;
    this.engine = Engine.create({
      gravity: { x: 0, y: 1, scale: 0.001 },
      enableSleeping: true,
      positionIterations: 8,
      velocityIterations: 6,
    });
    this.measure();
    this.applyDensity();
    this.buildWalls();
    this.wireInput();

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        this.measure();
        this.buildWalls();
        this.wakeAll();
      }, 150);
    });
    ro.observe(this.field().nativeElement);
    this.cleanups.push(() => ro.disconnect());
    if (this.solids()) {
      // Fonts and entrance animations settle after the first frame, so re-measure what the cards land on once they have.
      for (const delay of [1400, 3200]) {
        this.timers.push(
          setTimeout(() => {
            this.buildWalls();
            this.wakeAll();
          }, delay),
        );
      }
    }

    if (this.reducedMotion) {
      this.settleStill(Math.min(this.queue.length || this.words().length, this.maxBodies));
      return;
    }

    if (this.variant() === 'heap') {
      this.prefill();
    } else {
      this.prefillFlow();
      this.burst(Math.round(this.maxBodies * 0.2), 250);
    }
    // After the first burst a new item lands every moment, so the heap keeps living and recycling.
    this.trickle = setInterval(
      () => {
        if (this.visible && !this.document.hidden) this.drop(this.nextCard(), false);
      },
      this.variant() === 'flow' ? 1100 : 1700,
    );
  }

  /** The heap is sized to the stage: a wide screen gets more things falling than a phone. */
  private measure(): void {
    const el = this.field().nativeElement;
    if (this.variant() === 'flow') {
      // A light rain beside the doors: few things, so the cabinet stays the star and the copy stays readable.
      this.maxBodies = this.bareDoors() ? FLOW_MAX_BARE : el.clientWidth < FLOW_NARROW_PX ? FLOW_MAX_NARROW : FLOW_MAX;
      return;
    }
    this.areaBodies = Math.min(this.tall() ? MAX_BODIES_TALL : MAX_BODIES, Math.max(20, Math.round((el.clientWidth * el.clientHeight) / AREA_PER_BODY)));
    this.maxBodies = this.scaledBodies();
  }

  /** Bigger cards need fewer of them to cover the same ground. */
  private scaledBodies(): number {
    return Math.max(8, Math.round(this.areaBodies / (this.cardScale * this.cardScale)));
  }

  /**
   * Heap only: few cards on the wall (a narrow filter, a quiet day) are drawn bigger, in proportion to how few there are,
   * so the stage still reads as full instead of a handful of small cards.
   */
  private applyDensity(): void {
    if (this.variant() !== 'heap' || this.areaBodies === 0) return;
    const el = this.field().nativeElement;
    const want = this.areaBodies * PREFILL;
    const have = this.queue.length;
    const scale = have === 0 || have >= want ? 1 : Math.min(MAX_CARD_SCALE, Math.sqrt(want / have));
    this.cardScale = scale > 1.03 ? scale : 1;
    el.style.fontSize = '';
    if (this.cardScale > 1) el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * this.cardScale).toFixed(2)}px`;
    this.maxBodies = this.scaledBodies();
  }

  /** Reduced motion: put things straight onto the heap without showing them fall. */
  private settleStill(count: number): void {
    if (!this.engine) return;
    this.settling = true;
    for (let i = 0; i < count; i++) this.drop(this.nextCard(), false, -100 - i * 60);
    for (let i = 0; i < 900; i++) Engine.update(this.engine, STEP_MS);
    this.settling = false;
    this.render(0);
  }

  /** Heap: lays cards on the floor already settled, up to the prefilled share of the stage. Nothing is seen falling. */
  private prefill(share = PREFILL): void {
    if (!this.engine || this.queue.length === 0) return;
    const need = Math.round(this.maxBodies * share) - this.items.length;
    if (need <= 0) return;
    const field = this.field().nativeElement;
    const perRow = Math.max(2, Math.floor(field.clientWidth / 175));
    // They start stacked just above the floor, so they only have a short way to settle.
    const floor = field.clientHeight - 70 - this.floorLift();
    for (let i = 0; i < need; i++) this.drop(this.nextCard(), false, floor - Math.floor(i / perRow) * 100 - rand(0, 24), i);
    this.settle();
  }

  /** Hero rain: scatters most of the things across the stage and lets them settle, so every part of it is already full. */
  private prefillFlow(): void {
    if (!this.engine) return;
    const field = this.field().nativeElement;
    const share = this.bareDoors() ? FLOW_PREFILL_BARE : field.clientWidth < FLOW_NARROW_PX ? FLOW_PREFILL_NARROW : FLOW_PREFILL;
    const need = Math.round(this.maxBodies * share) - this.items.length;
    const height = field.clientHeight;
    for (let i = 0; i < need; i++) this.drop(this.nextCard(), false, rand(30, height * 0.7), i);
    this.settle();
  }

  /** Runs the physics ahead until everything is asleep on the floor, so the heap appears already at rest. */
  private settle(): void {
    if (!this.engine) return;
    this.settling = true;
    for (let i = 0; i < 2400; i++) {
      Engine.update(this.engine, STEP_MS);
      if (i % 20 === 19 && this.items.every((it) => it.body.isSleeping)) break;
    }
    this.settling = false;
    this.render(0);
  }

  /** The first time the heap scrolls into view, a few more cards drop in on top of what is already there. */
  private firstSight(): void {
    if (this.seen) return;
    this.seen = true;
    if (this.variant() !== 'heap' || this.reducedMotion) return;
    this.playLanding();
    this.burst(Math.max(4, Math.round(this.maxBodies * 0.22)), 250);
  }

  /** Drops cards one after another. With a seam they start there and are thrown down fast instead of drifting in from the top. */
  private burst(count: number, delay: number, seam?: number, every = 110): void {
    for (let i = 0; i < count; i++) {
      this.timers.push(
        setTimeout(() => {
          if (seam === undefined) this.drop(this.nextCard(), false);
          else this.drop(this.nextCard(), false, seam + rand(-6, 22), -1, true);
        }, delay + i * every),
      );
    }
  }

  /** Walks the mixed queue forever, preferring things that are not already on screen. */
  private nextCard(): HeroCard {
    if (this.queue.length === 0) {
      const list = this.words();
      const text = list[this.wordAt++ % Math.max(list.length, 1)] ?? 'you matter';
      return { kind: 'word', id: `fallback-${this.wordAt}`, text };
    }
    const onScreen = new Set(this.items.map((i) => i.card.id));
    for (let tries = 0; tries < this.queue.length; tries++) {
      const card = this.queue[this.queueAt++ % this.queue.length];
      if (!onScreen.has(card.id)) return card;
    }
    return this.queue[this.queueAt++ % this.queue.length];
  }

  private buildWalls(): void {
    if (!this.engine) return;
    const el = this.field().nativeElement;
    Composite.remove(this.engine.world, this.walls);
    const w = el.clientWidth;
    const h = el.clientHeight;
    this.stageH = h;
    const lift = this.floorLift();
    const opts = { isStatic: true, friction: 0.7 };
    this.walls = [
      Bodies.rectangle(w / 2, h - lift + 60, w * 3, 120, opts),
      Bodies.rectangle(-60, h / 2, 120, h * 6, opts),
      Bodies.rectangle(w + 60, h / 2, 120, h * 6, opts),
      ...this.solidBodies(el),
    ];
    Composite.add(this.engine.world, this.walls);
    const solids = this.walls.slice(3);
    this.gap = solids.length
      ? { l: Math.min(...solids.map((s) => s.bounds.min.x)), r: Math.max(...solids.map((s) => s.bounds.max.x)) }
      : null;
  }

  /** True on phones, where the doors have no box and nothing to land on. */
  private bareDoors(): boolean {
    return this.document.defaultView?.matchMedia(BARE_DOORS_QUERY).matches ?? false;
  }

  /** Page elements (the door cabinet) that falling things land on, measured in the stage's own coordinates. */
  private solidBodies(field: HTMLElement): Matter.Body[] {
    const selector = this.solids();
    // On a phone the doors are bare icons: cards fall freely behind them to the floor of the stage.
    if (!selector || this.bareDoors()) return [];
    const origin = field.getBoundingClientRect();
    const bodies: Matter.Body[] = [];
    for (const target of this.document.querySelectorAll<HTMLElement>(selector)) {
      const rect = target.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      bodies.push(
        Bodies.rectangle(
          rect.left - origin.left + rect.width / 2,
          rect.top - origin.top + rect.height / 2,
          rect.width,
          rect.height,
          { isStatic: true, friction: 0.5, chamfer: { radius: Math.min(Number(target.dataset['radius'] ?? 16), rect.width / 2 - 1, rect.height / 2 - 1) } },
        ),
      );
    }
    return bodies;
  }

  /** Sleeping bodies would hang in the air once what held them up is gone, so wake everything. */
  private wakeAll(): void {
    for (const { body } of this.items) {
      this.landed.delete(body);
      Sleeping.set(body, false);
    }
  }

  /** Heap cards rest on a paper shelf; the hero rain still lands on the bottom edge of its stage. */
  private floorLift(): number {
    return this.variant() === 'heap' ? GROUND_LIFT : 0;
  }

  /** The caught row drops in with the same fall as the pile, then presses flat where it lands. */
  private playLanding(): void {
    const root = this.field().nativeElement.querySelector('.hr__land');
    if (!root) return;
    const bits = root.querySelectorAll<HTMLElement>('.hr-land');
    this.landCtx?.revert();
    this.landCtx = gsap.context(() => {
      bits.forEach((el, i) => {
        const rot = [-12, 8, -6, 11, -7, 5][i] ?? 0;
        const drop = 0.2 + i * 0.11;
        gsap.fromTo(
          el,
          { y: -140, opacity: 0, rotation: rot * 0.35 },
          { y: 0, opacity: 1, rotation: rot, duration: 0.78, delay: drop, ease: 'power2.in' },
        );
        gsap.fromTo(
          el,
          { scaleX: 1.06, scaleY: 0.84 },
          { scaleX: 1, scaleY: 1, duration: 0.34, delay: drop + 0.78, ease: 'back.out(2.4)', transformOrigin: '50% 100%' },
        );
      });
    }, root);
  }

  /** A card that actually falls into view presses into the shelf, then settles. Prefill skips this. */
  private onLand = (item: RainItem): void => {
    if (this.settling || this.reducedMotion || this.landed.has(item.body)) return;
    this.landed.add(item.body);
    const face = item.node.querySelector('.hr-in');
    if (!face) return;
    gsap.fromTo(
      face,
      { scaleX: 1.05, scaleY: 0.88 },
      { scaleX: 1, scaleY: 1, duration: 0.32, ease: 'back.out(2.2)', transformOrigin: '50% 100%', overwrite: 'auto', onComplete: () => gsap.set(face, { clearProps: 'transform' }) },
    );
  };

  /** Where a new thing appears. In the hero it alternates left and right of the seals so both sides fill evenly. */
  private spawnX(nodeW: number, w: number): number {
    const lo = Math.min(nodeW / 2 + 8, w / 2);
    const hi = Math.max(w - nodeW / 2 - 8, w / 2);
    const g = this.gap;
    // On a phone the doors are not solid: things fall across the full width, behind the doors, down to the floor.
    if (this.variant() === 'flow' && g && w >= FLOW_NARROW_PX) {
      const left: [number, number] = [lo, Math.min(hi, g.l - nodeW / 2 + SEAL_OVERLAP_PX)];
      const right: [number, number] = [Math.max(lo, g.r + nodeW / 2 - SEAL_OVERLAP_PX), hi];
      const fits = (s: [number, number]): boolean => s[1] - s[0] >= 30;
      const leftTurn = this.sideTick++ % 2 === 0;
      const first = leftTurn ? left : right;
      const second = leftTurn ? right : left;
      const span = fits(first) ? first : fits(second) ? second : null;
      if (span) return rand(span[0], span[1]);
    }
    return rand(lo, hi);
  }

  private drop(card: HeroCard, mine: boolean, y = -140, laid = -1, thrown = false): Matter.Body | null {
    if (!this.engine) return null;
    const node = this.build(card);
    if (mine) node.classList.add('is-mine');
    this.layer().nativeElement.append(node);
    const w = this.field().nativeElement.clientWidth;
    const nodeW = node.offsetWidth;
    const nodeH = node.offsetHeight;
    const x = this.spawnX(nodeW, w);
    // cards that are laid straight onto the heap fade in one after another instead of all at once
    if (laid >= 0) (node.firstElementChild as HTMLElement | null)?.style.setProperty('animation-delay', `${Math.min(laid, 40) * 18}ms`);

    let body: Matter.Body;
    if (card.kind === 'bubble') {
      body = Bodies.circle(x, y, nodeW / 2, { restitution: 0.45, friction: 0.3, sleepThreshold: 50 });
    } else if (card.kind === 'word') {
      body = Bodies.rectangle(x, y, nodeW, nodeH, {
        chamfer: { radius: nodeH / 2 },
        restitution: 0.3,
        friction: 0.45,
        angle: rand(-0.7, 0.7),
        sleepThreshold: 50,
      });
    } else {
      body = Bodies.rectangle(x, y, nodeW, nodeH, {
        chamfer: { radius: 12 },
        restitution: 0.18,
        friction: 0.55,
        frictionAir: 0.014,
        angle: rand(-0.26, 0.26),
        sleepThreshold: 50,
      });
    }
    Body.setAngularVelocity(body, rand(-0.02, 0.02));
    if (mine) Body.setVelocity(body, { x: rand(-2, 2), y: 7 });
    else if (thrown) Body.setVelocity(body, { x: rand(-1.5, 1.5), y: rand(9, 13) });
    Composite.add(this.engine.world, body);
    const item: RainItem = { node, body, card, w: nodeW, h: nodeH };
    Events.on(body, 'sleepStart', () => this.onLand(item));
    this.items.push(item);
    this.cardOf.set(node, card);

    if (this.items.length > this.maxBodies) this.retire(this.items[0]);
    if (this.reducedMotion) this.render(0);
    return body;
  }

  /** Fades a thing out and lets everything above it settle down into the gap. */
  private retire(item: RainItem, popped = false): void {
    if (!this.engine) return;
    this.items = this.items.filter((i) => i !== item);
    Events.off(item.body, 'sleepStart');
    const face = item.node.querySelector('.hr-in');
    if (face) gsap.killTweensOf(face);
    Composite.remove(this.engine.world, item.body);
    item.node.classList.add(popped ? 'is-popped' : 'is-leaving');
    this.timers.push(setTimeout(() => item.node.remove(), 420));
    this.wakeAll();
  }

  private build(card: HeroCard): HTMLElement {
    const doc = this.document;
    const node = doc.createElement('div');
    const inner = doc.createElement('div');
    inner.className = 'hr-in';
    node.append(inner);
    const text = (tag: string, cls: string, value: string): HTMLElement => {
      const el = doc.createElement(tag);
      el.className = cls;
      el.textContent = value;
      return el;
    };
    const kindLine = (icon: Parameters<typeof iconSvg>[1], label: string): HTMLElement => {
      const top = doc.createElement('span');
      top.className = 'hr-kind';
      top.append(iconSvg(doc, icon, 12), doc.createTextNode(label));
      return top;
    };
    const pinLine = (place: string): HTMLElement => {
      const foot = doc.createElement('span');
      foot.className = 'hr-foot';
      foot.append(iconSvg(doc, LucideMapPin, 12), doc.createTextNode(place));
      return foot;
    };

    switch (card.kind) {
      case 'letter':
        node.className = 'hr-card hr-card--letter';
        inner.append(kindLine(LucideMail, card.stamp), text('b', 'hr-title', card.title), text('p', 'hr-hand', card.excerpt), pinLine(card.place));
        inner.append(text('i', 'hr-go', 'Tap to read'));
        break;
      case 'question': {
        node.className = 'hr-card hr-card--question';
        const answers = `${card.answers} ${card.answers === 1 ? 'answer' : 'answers'}`;
        inner.append(kindLine(LucideEarth, 'Question'), text('b', 'hr-title hr-title--q', card.title), pinLine(`${card.place} · ${answers}`));
        inner.append(text('i', 'hr-go', 'Tap to answer'));
        break;
      }
      case 'request':
        node.className = 'hr-card hr-card--request';
        inner.append(kindLine(LucideHandHeart, 'Could use warmth'), text('p', 'hr-hand hr-hand--big', `“${card.note}”`), text('span', 'hr-foot', card.label));
        inner.append(text('i', 'hr-go', 'Tap to send some'));
        break;
      case 'word': {
        const h = hash(card.text);
        node.className = `hr-card hr-word hr-tone--${(h % 5) + 1}${h % 3 === 0 ? ' hr-word--serif' : ''}`;
        inner.textContent = card.text;
        break;
      }
      case 'bubble':
        node.className = `hr-card hr-bubble hr-tone--${(hash(card.id) % 5) + 1}`;
        inner.append(iconSvg(doc, LucideMail, 22));
        break;
      default:
        assertNever(card);
    }
    if (isRealCard(card)) node.dataset['real'] = 'true';
    return node;
  }

  private loop = (): void => {
    cancelAnimationFrame(this.frame);
    if (this.reducedMotion) return;
    const tick = (time: number) => {
      if (!this.visible || !this.engine) return;
      this.acc += this.lastTime ? Math.min(time - this.lastTime, 64) : STEP_MS;
      this.lastTime = time;
      let steps = 0;
      while (this.acc >= STEP_MS && steps < 4) {
        Engine.update(this.engine, STEP_MS);
        this.acc -= STEP_MS;
        steps++;
      }
      if (steps === 4) this.acc = 0;
      this.render(this.acc / STEP_MS);
      this.frame = requestAnimationFrame(tick);
    };
    this.lastTime = 0;
    this.acc = 0;
    this.frame = requestAnimationFrame(tick);
  };

  /** Draws each thing a little ahead of its last physics step, so the motion stays smooth between steps. */
  private render(alpha: number): void {
    for (const { node, body, w, h } of this.items) {
      const ahead = body.isSleeping ? 0 : alpha;
      const x = body.position.x + body.velocity.x * ahead;
      const y = body.position.y + body.velocity.y * ahead;
      const angle = body.angle + body.angularVelocity * ahead;
      node.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0) rotate(${angle}rad)`;
    }
  }

  /** Desktop: grab and throw. Everyone: a tap (not a drag) on a card opens it. */
  private wireInput(): void {
    if (!this.engine) return;
    const el = this.field().nativeElement;

    if (this.canHover) {
      const mouse = Mouse.create(el);
      const wheel = (mouse as unknown as { mousewheel: EventListener }).mousewheel;
      mouse.element.removeEventListener('wheel', wheel);
      mouse.element.removeEventListener('DOMMouseScroll', wheel);
      const constraint = MouseConstraint.create(this.engine, {
        mouse,
        constraint: { stiffness: 0.18, render: { visible: false } } as Matter.IConstraintDefinition,
      });
      Composite.add(this.engine.world, constraint);
      Events.on(constraint, 'startdrag', () => el.classList.add('is-dragging'));
      Events.on(constraint, 'enddrag', () => el.classList.remove('is-dragging'));
    }

    let down: { x: number; y: number; t: number; card: HeroCard | null } | null = null;
    const onDown = (event: PointerEvent) => {
      const hit = (event.target as HTMLElement | null)?.closest<HTMLElement>('.hr-card');
      down = { x: event.clientX, y: event.clientY, t: performance.now(), card: hit ? (this.cardOf.get(hit) ?? null) : null };
    };
    const onUp = (event: PointerEvent) => {
      const start = down;
      down = null;
      if (!start?.card) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      // Phones: a little finger drift is normal; envelopes get a looser tap so they still open.
      const slop = start.card.kind === 'bubble' ? TAP_SLOP_PX * 2.5 : TAP_SLOP_PX;
      if (moved > slop || performance.now() - start.t > TAP_MAX_MS) return;
      if (start.card.kind === 'word') {
        this.bump(start.card);
        return;
      }
      // Envelopes burst away and open the surprise (the reveal lives on the page root, so it stays visible).
      if (start.card.kind === 'bubble') {
        event.preventDefault();
        const item = this.items.find((i) => i.card === start.card);
        if (item) this.retire(item, true);
      }
      this.open(start.card);
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    this.cleanups.push(() => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    });
  }

  /** A tapped kind word hops, so touch screens still get the playful throw. */
  private bump(card: HeroCard): void {
    const item = this.items.find((i) => i.card === card);
    if (!item) return;
    Sleeping.set(item.body, false);
    Body.setVelocity(item.body, { x: rand(-5, 5), y: -12 });
  }
}

/** The hero rain and the wall heap show the same wall, so one fetch serves both while it is fresh. */
const SNAPSHOT_TTL_MS = 30_000;

interface WallSnapshot {
  letters: PublicLetterSummary[];
  questions: PerspectiveQuestionSummary[];
  openRequests: OpenKindnessRequestItem[];
}

async function fetchWallSnapshot(api: KindredApiService): Promise<WallSnapshot> {
  const [letters, questions, summary] = await Promise.all([
    api.listPublicLetters({ limit: 24 }),
    api.listQuestions({ limit: 12 }),
    api.getKindnessSummary().catch(() => null),
  ]);
  return { letters, questions, openRequests: summary?.openRequests ?? [] };
}

let snapshotCache: { at: number; promise: Promise<WallSnapshot> } | null = null;

function wallSnapshot(api: KindredApiService): Promise<WallSnapshot> {
  if (!snapshotCache || Date.now() - snapshotCache.at > SNAPSHOT_TTL_MS) {
    const promise = fetchWallSnapshot(api);
    const entry = { at: Date.now(), promise };
    snapshotCache = entry;
    // A failed fetch must not be served again: let the next caller try fresh.
    promise.catch(() => {
      if (snapshotCache === entry) snapshotCache = null;
    });
  }
  return snapshotCache.promise;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}
