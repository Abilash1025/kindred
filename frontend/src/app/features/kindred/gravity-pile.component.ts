import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  LucideEarth,
  LucideHeart,
  LucideMail,
  LucidePlus,
  LucideSun,
  type LucideIcon,
} from '@lucide/angular';
import Matter from 'matter-js';

const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Query, Events } = Matter;

const ROUND_ICONS: readonly LucideIcon[] = [LucideHeart, LucideSun, LucideMail, LucideEarth, LucideMail];
const MAX_BODIES = 52;
const SVG_NS = 'http://www.w3.org/2000/svg';

interface PileItem {
  node: HTMLElement;
  body: Matter.Body;
  w: number;
  h: number;
}

/** Hero "gravity pile": kind words fall in, collide, and can be grabbed and thrown. */
@Component({
  selector: 'kd-gravity-pile',
  standalone: true,
  imports: [LucidePlus],
  template: `
    <div class="k-pile" #field>
      <div class="k-pile__bodies" #layer aria-hidden="true"></div>
      <div class="k-pile__ui">
        <button class="k-btn" type="button" (click)="drop()">
          <svg lucidePlus class="kd-ic" [size]="18"></svg> Drop a kind word
        </button>
      </div>
    </div>
  `,
})
export class GravityPileComponent implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);

  readonly words = input.required<readonly string[]>();
  readonly total = input(17);

  private readonly field = viewChild.required<ElementRef<HTMLElement>>('field');
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('layer');

  readonly canHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  private readonly reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private engine: Matter.Engine | null = null;
  private items: PileItem[] = [];
  private walls: Matter.Body[] = [];
  private visible = false;
  private started = false;
  private dropIndex = 0;
  private frame = 0;
  private lastTime = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private cleanups: Array<() => void> = [];

  ngAfterViewInit(): void {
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

  drop(): void {
    if (!this.started) return;
    this.zone.runOutsideAngular(() => {
      const body = this.spawn(this.dropIndex++, -80);
      if (body) Body.setVelocity(body, { x: rand(-4, 4), y: 6 });
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.timers.forEach(clearTimeout);
    this.cleanups.forEach((fn) => fn());
    if (this.engine) {
      Composite.clear(this.engine.world, false);
      Engine.clear(this.engine);
    }
    this.items = [];
  }

  private get isSmall(): boolean {
    return window.matchMedia('(max-width: 900px)').matches;
  }

  private start(): void {
    this.started = true;
    this.engine = Engine.create({ gravity: { x: 0, y: 1.1, scale: 0.001 } });
    this.buildWalls();
    // `total` suits a ~600px field; wider fields (the pile runs to the screen edge) get more words.
    const widthFactor = Math.min(Math.max(this.field().nativeElement.clientWidth / 600, 0.6), 1.6);
    const count = Math.min(Math.round(this.total() * widthFactor), MAX_BODIES - 6);

    if (this.reducedMotion) {
      for (let i = 0; i < count; i++) this.spawn(i, -100 - i * 90);
      for (let i = 0; i < 600; i++) Engine.update(this.engine, 1000 / 60);
      this.render();
    } else {
      for (let i = 0; i < count; i++) {
        this.timers.push(setTimeout(() => this.spawn(i, -100), 300 + i * 110));
      }
    }
    this.dropIndex = count;
    this.wireInput();

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => this.buildWalls(), 150);
    });
    ro.observe(this.field().nativeElement);
    this.cleanups.push(() => ro.disconnect());

    if (!this.reducedMotion) this.wireScrollKick();
  }

  private buildWalls(): void {
    if (!this.engine) return;
    const el = this.field().nativeElement;
    Composite.remove(this.engine.world, this.walls);
    const w = el.clientWidth;
    const h = el.clientHeight;
    const opts = { isStatic: true, friction: 0.6 };
    this.walls = [
      Bodies.rectangle(w / 2, h + 60, w * 3, 120, opts),
      Bodies.rectangle(-60, h / 2, 120, h * 6, opts),
      Bodies.rectangle(w + 60, h / 2, 120, h * 6, opts),
    ];
    Composite.add(this.engine.world, this.walls);
  }

  private spawn(index: number, y: number): Matter.Body | null {
    if (!this.engine) return null;
    const layer = this.layer().nativeElement;
    const w = this.field().nativeElement.clientWidth;
    const scale = this.isSmall ? 0.72 : 1;
    const tone = (index % 5) + 1;
    const node = this.document.createElement('div');
    let body: Matter.Body;

    if (index % 5 === 4) {
      // Envelopes are every fifth body, so they need their own colour cycle or they would all share one tone.
      const envelopeTone = (Math.floor(index / 5) % 5) + 1;
      const size = Math.round(66 * scale);
      node.className = `k-body k-body--round k-tone--${envelopeTone}`;
      node.style.width = node.style.height = `${size}px`;
      node.append(iconSvg(this.document, ROUND_ICONS[index % ROUND_ICONS.length], Math.round(28 * scale)));
      layer.append(node);
      body = Bodies.circle(rand(w * 0.15, w * 0.85), y, size / 2, { restitution: 0.55, friction: 0.3 });
    } else {
      const words = this.words();
      const serif = index % 3 === 2;
      node.className = `k-body k-body--pill k-tone--${tone}${serif ? ' k-body--serif' : ''}${index % 7 === 6 ? ' k-body--ink' : ''}`;
      node.textContent = words[index % words.length] ?? '';
      node.style.height = `${Math.round(42 * scale)}px`;
      node.style.fontSize = `${Math.round((serif ? 19 : 15) * scale)}px`;
      layer.append(node);
      const bh = node.offsetHeight;
      body = Bodies.rectangle(rand(w * 0.15, w * 0.85), y, node.offsetWidth, bh, {
        chamfer: { radius: bh / 2 },
        restitution: 0.35,
        friction: 0.4,
        angle: rand(-0.5, 0.5),
      });
    }

    Composite.add(this.engine.world, body);
    this.items.push({ node, body, w: node.offsetWidth, h: node.offsetHeight });
    if (this.items.length > MAX_BODIES) {
      const old = this.items.shift();
      if (old) {
        Composite.remove(this.engine.world, old.body);
        old.node.classList.add('is-leaving');
        this.timers.push(setTimeout(() => old.node.remove(), 300));
      }
    }
    return body;
  }

  private loop = (): void => {
    cancelAnimationFrame(this.frame);
    const tick = (time: number) => {
      if (!this.visible || !this.engine) return;
      const delta = this.lastTime ? Math.min(time - this.lastTime, 32) : 16;
      this.lastTime = time;
      Engine.update(this.engine, delta);
      this.render();
      this.frame = requestAnimationFrame(tick);
    };
    this.lastTime = 0;
    this.frame = requestAnimationFrame(tick);
  };

  private render(): void {
    for (const { node, body, w, h } of this.items) {
      node.style.transform = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`;
    }
  }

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
    } else {
      const onDown = (event: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const hit = Query.point(
          this.items.map((i) => i.body),
          { x: event.clientX - rect.left, y: event.clientY - rect.top },
        )[0];
        if (hit) Body.setVelocity(hit, { x: rand(-6, 6), y: -18 });
      };
      el.addEventListener('pointerdown', onDown);
      this.cleanups.push(() => el.removeEventListener('pointerdown', onDown));
    }
  }

  /** A fast scroll flick nudges the pile, like shaking a jar. */
  private wireScrollKick(): void {
    let lastY = window.scrollY;
    let lastT = performance.now();
    let lastKick = 0;
    const onScroll = () => {
      const now = performance.now();
      const v = ((window.scrollY - lastY) / Math.max(now - lastT, 1)) * 1000;
      lastY = window.scrollY;
      lastT = now;
      const speed = Math.abs(v);
      if (!this.visible || speed < 1200 || now - lastKick < 180) return;
      lastKick = now;
      const kick = Math.min(speed / 4000, 1);
      this.items.forEach(({ body }) =>
        Body.setVelocity(body, { x: body.velocity.x + rand(-3, 3) * kick, y: -14 * kick }),
      );
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    this.cleanups.push(() => window.removeEventListener('scroll', onScroll));
  }
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** Builds a Lucide icon as real SVG nodes (no innerHTML). */
function iconSvg(doc: Document, icon: LucideIcon, size: number): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  const attrs: Record<string, string> = {
    viewBox: '0 0 24 24',
    width: String(size),
    height: String(size),
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    class: 'kd-ic',
  };
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
  for (const [tag, nodeAttrs] of icon.icon.node) {
    const child = doc.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(nodeAttrs)) child.setAttribute(key, String(value));
    svg.append(child);
  }
  return svg;
}
