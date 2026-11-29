import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  OnDestroy,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  LucideArrowDown,
  LucideArrowRight,
  LucideEarth,
  LucideHandHeart,
  LucideMail,
  LucideMapPin,
  LucidePlus,
  LucideRefreshCw,
  LucideX,
} from '@lucide/angular';
import Matter from 'matter-js';
import {
  type HeroCard,
  type Surprise,
  clip,
  isRealCard,
  mixHeroQueue,
  pickSurprise,
  shuffled,
  trimPartialWord,
} from '../../core/kindred/hero-cards';
import { KINDNESS_HINTS } from '../../core/kindred/icons';
import { assertNever } from '../../core/kindred/room';
import { RoomService } from '../../core/kindred/room.service';
import { iconSvg } from '../../core/kindred/svg-icon';
import type { WallItem } from '../../core/kindred/wall';
import { KindredApiService } from '../../core/services/kindred-api.service';
import { MetadataService } from '../../core/services/metadata.service';

const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Sleeping, Events } = Matter;

/** Physics always advances in equal steps, so the motion is the same on a 60 Hz and a 144 Hz screen. */
const STEP_MS = 1000 / 60;
const MAX_REAL = 40;
/** Rough area one falling thing takes up (cards and words together, with gaps), used to size the heap to the stage. */
const AREA_PER_BODY = 11000;
const TAP_SLOP_PX = 8;
const TAP_MAX_MS = 500;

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
  imports: [LucideArrowDown, LucideArrowRight, LucidePlus, LucideRefreshCw, LucideX],
  host: { '(document:keydown.escape)': 'closeSurprise()' },
  template: `
    <div class="hr" #field>
      <div class="hr__bodies" #layer aria-hidden="true"></div>
      <div class="hr__top">
        <button class="hr__word" type="button" (click)="dropWord()">
          <svg lucidePlus class="kd-ic" [size]="17"></svg> Drop a kind word
        </button>
      </div>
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
    </div>
    <div class="hr__bar">
      <button class="hr__browse" type="button" (click)="browse.emit()">
        Browse all letters in the mailroom <svg lucideArrowDown class="kd-ic" [size]="18"></svg>
      </button>
      <p class="hr__live">
        <i aria-hidden="true"></i>
        @if (status() === 'ready') {
          Real words from real strangers · tap a card or an envelope
        } @else if (status() === 'loading') {
          Gathering the latest letters…
        } @else {
          The wall is quiet right now · kind words keep falling
        }
      </p>
    </div>

    @if (surprise(); as s) {
      <div class="hr-reveal" role="dialog" aria-modal="true" aria-label="A surprise message" (click)="closeSurprise()">
        <div class="hr-reveal__card" #revealCard tabindex="-1" (click)="$event.stopPropagation()">
          <div class="hr-env" aria-hidden="true">
            <span class="hr-env__back"></span>
            <span class="hr-env__paper"></span>
            <span class="hr-env__front"></span>
            <span class="hr-env__flap"></span>
            <i class="hr-env__seal"></i>
          </div>
          <div class="hr-reveal__msg">
            <p class="hr-reveal__kicker">A little surprise from {{ s.from }}</p>
            <p class="hr-reveal__text">“{{ s.text }}”</p>
            <div class="hr-reveal__acts">
              @if (s.letterId) {
                <button type="button" class="hr-reveal__go" (click)="openSurpriseLetter(s)">
                  Read the whole letter <svg lucideArrowRight class="kd-ic" [size]="17"></svg>
                </button>
              }
              <button type="button" class="hr-reveal__again" (click)="surpriseMe()">
                <svg lucideRefreshCw class="kd-ic" [size]="16"></svg> Another surprise
              </button>
            </div>
          </div>
          <button type="button" class="hr-reveal__x" aria-label="Close" (click)="closeSurprise()">
            <svg lucideX class="kd-ic" [size]="20"></svg>
          </button>
        </div>
      </div>
    }
  `,
})
export class HeroRainComponent implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly room = inject(RoomService);
  private readonly api = inject(KindredApiService);
  private readonly meta = inject(MetadataService);
  private readonly destroyRef = inject(DestroyRef);

  readonly words = input.required<readonly string[]>();
  /** The visitor asked to see the whole mailroom (the button under the rain). */
  readonly browse = output<void>();

  readonly status = signal<'loading' | 'ready' | 'quiet'>('loading');
  readonly realCards = signal<readonly HeroCard[]>([]);
  readonly surprise = signal<Surprise | null>(null);

  private readonly field = viewChild.required<ElementRef<HTMLElement>>('field');
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('layer');
  private readonly revealCard = viewChild<ElementRef<HTMLElement>>('revealCard');

  private readonly canHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  private readonly reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private engine: Matter.Engine | null = null;
  private items: RainItem[] = [];
  private walls: Matter.Body[] = [];
  private cardOf = new WeakMap<HTMLElement, HeroCard>();
  private queue: HeroCard[] = [];
  private queueAt = 0;
  private wordAt = 0;
  private surpriseAt = 0;
  private maxBodies = 46;
  private visible = false;
  private started = false;
  private frame = 0;
  private lastTime = 0;
  private acc = 0;
  private trickle: ReturnType<typeof setInterval> | undefined;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private cleanups: Array<() => void> = [];

  constructor() {
    this.room.pinned$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((item) => {
      const card = this.fromWall(item);
      if (card) this.zone.runOutsideAngular(() => this.drop(card, true));
    });
  }

  ngAfterViewInit(): void {
    void this.loadCards();
    this.zone.runOutsideAngular(() => {
      const io = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible && !this.started) this.start();
        if (this.visible) this.loop();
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
          this.room.go('letters', 'give', { scroll: true });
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

  /** Opens an envelope: shows a message straight away instead of sending the visitor somewhere else. */
  surpriseMe(): void {
    this.zone.run(() => {
      this.surprise.set(pickSurprise(this.realCards(), this.surpriseAt++));
      // Focus moves into the message once it exists, so keyboard users land on it and Esc closes it.
      this.timers.push(setTimeout(() => this.revealCard()?.nativeElement.focus({ preventScroll: true }), 60));
    });
  }

  closeSurprise(): void {
    if (this.surprise()) this.zone.run(() => this.surprise.set(null));
  }

  openSurpriseLetter(s: Surprise): void {
    if (!s.letterId) return;
    this.surprise.set(null);
    void this.router.navigate(['/letters', s.letterId]);
  }

  dropWord(): void {
    this.zone.runOutsideAngular(() => {
      const list = this.words();
      const text = list[this.wordAt++ % Math.max(list.length, 1)] ?? 'you matter';
      this.drop({ kind: 'word', id: `drop-${Date.now()}`, text }, true);
    });
  }

  private async loadCards(): Promise<void> {
    try {
      await this.meta.load();
      const [letters, questions, summary] = await Promise.all([
        this.api.listPublicLetters({ limit: 24 }),
        this.api.listQuestions({ limit: 12 }),
        this.api.getKindnessSummary().catch(() => null),
      ]);
      const real: HeroCard[] = [
        ...letters.map<HeroCard>((l) => this.letterCard(l)),
        ...questions.map<HeroCard>((q) => this.questionCard(q)),
        ...(summary?.openRequests ?? []).slice(0, 8).map<HeroCard>((r) => this.requestCard(r)),
      ];
      this.setQueue(shuffled(real).slice(0, MAX_REAL));
    } catch (err) {
      console.warn('[kindred] hero rain: wall cards unavailable, showing kind words only', err);
      this.setQueue([]);
    }
  }

  private letterCard(l: {
    publicId: string;
    title: string;
    excerpt: string;
    category: string;
    originCountry: string | null;
  }): HeroCard {
    return {
      kind: 'letter',
      id: l.publicId,
      title: clip(l.title, 36),
      excerpt: clip(l.excerpt, 70),
      body: trimPartialWord(clip(l.excerpt, 260)),
      stamp: this.meta.letterCategoryLabel(l.category),
      place: this.meta.countryName(l.originCountry),
    };
  }

  private questionCard(q: { publicId: string; title: string; answerCount: number; originCountry: string | null }): HeroCard {
    return {
      kind: 'question',
      id: q.publicId,
      title: clip(q.title, 62),
      answers: q.answerCount,
      place: this.meta.countryName(q.originCountry),
    };
  }

  private requestCard(r: { publicId: string; category: string; promptNote: string | null }): HeroCard {
    return {
      kind: 'request',
      id: r.publicId,
      note: clip(r.promptNote || KINDNESS_HINTS[r.category] || 'A little warmth would help.', 74),
      label: this.meta.kindnessCategoryLabel(r.category),
    };
  }

  private setQueue(real: readonly HeroCard[]): void {
    this.realCards.set(real);
    this.status.set(real.length > 0 ? 'ready' : 'quiet');
    const wordCards = this.words().map<HeroCard>((text, i) => ({ kind: 'word', id: `w${i}`, text }));
    this.queue = mixHeroQueue(real, shuffled(wordCards));
    if (!this.started || this.queue.length === 0) return;
    if (this.reducedMotion) {
      this.zone.runOutsideAngular(() => this.settleStill(Math.min(this.queue.length, this.maxBodies)));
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

    if (this.reducedMotion) {
      this.settleStill(Math.min(this.queue.length || this.words().length, this.maxBodies));
      return;
    }

    this.burst(Math.round(this.maxBodies * 0.85), 250);
    // After the first burst a new item lands every moment, so the heap keeps living and recycling.
    this.trickle = setInterval(() => {
      if (this.visible && !this.document.hidden) this.drop(this.nextCard(), false);
    }, 1700);
  }

  /** The heap is sized to the stage: a wide screen gets more things falling than a phone. */
  private measure(): void {
    const el = this.field().nativeElement;
    this.maxBodies = Math.min(64, Math.max(20, Math.round((el.clientWidth * el.clientHeight) / AREA_PER_BODY)));
  }

  /** Reduced motion: put things straight onto the heap without showing them fall. */
  private settleStill(count: number): void {
    if (!this.engine) return;
    for (let i = 0; i < count; i++) this.drop(this.nextCard(), false, -100 - i * 60);
    for (let i = 0; i < 900; i++) Engine.update(this.engine, STEP_MS);
    this.render(0);
  }

  private burst(count: number, delay: number): void {
    for (let i = 0; i < count; i++) {
      this.timers.push(setTimeout(() => this.drop(this.nextCard(), false), delay + i * 110));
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
    const opts = { isStatic: true, friction: 0.7 };
    this.walls = [
      Bodies.rectangle(w / 2, h + 60, w * 3, 120, opts),
      Bodies.rectangle(-60, h / 2, 120, h * 6, opts),
      Bodies.rectangle(w + 60, h / 2, 120, h * 6, opts),
    ];
    Composite.add(this.engine.world, this.walls);
  }

  /** Sleeping bodies would hang in the air once what held them up is gone, so wake everything. */
  private wakeAll(): void {
    for (const { body } of this.items) Sleeping.set(body, false);
  }

  private drop(card: HeroCard, mine: boolean, y = -140): Matter.Body | null {
    if (!this.engine) return null;
    const node = this.build(card);
    if (mine) node.classList.add('is-mine');
    this.layer().nativeElement.append(node);
    const w = this.field().nativeElement.clientWidth;
    const nodeW = node.offsetWidth;
    const nodeH = node.offsetHeight;
    const x = rand(Math.min(nodeW / 2 + 8, w / 2), Math.max(w - nodeW / 2 - 8, w / 2));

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
    Composite.add(this.engine.world, body);
    const item: RainItem = { node, body, card, w: nodeW, h: nodeH };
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
        inner.append(iconSvg(doc, LucideMail, 22), text('i', 'hr-go hr-go--bubble', 'Open me'));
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
      if (moved > TAP_SLOP_PX || performance.now() - start.t > TAP_MAX_MS) return;
      if (start.card.kind === 'word') {
        this.bump(start.card);
        return;
      }
      if (start.card.kind === 'bubble') {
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

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}
