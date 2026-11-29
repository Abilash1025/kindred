import {
  type GeoPath,
  type GeoPermissibleObjects,
  geoContains,
  geoDistance,
  geoGraticule10,
  geoInterpolate,
  geoOrthographic,
  geoPath,
} from 'd3-geo';
import type { Feature, Geometry } from 'geojson';
import { COUNTRY_CENTRE } from '../../../core/kindred/country-geo';
import { rotationFor, shortestTurn } from '../../../core/kindred/world';

export interface GlobeCountry {
  /** ISO alpha-2, or null for places the platform has no code for. */
  code: string | null;
  name: string;
  feature: Feature<Geometry>;
}

export interface GlobePalette {
  seaLight: string;
  seaDeep: string;
  land: string;
  border: string;
  active: string;
  hover: string;
  selected: string;
  pin: string;
  glow: string;
  night: string;
}

export interface GlobeHover {
  code: string;
  /** Pointer position inside the canvas, in CSS pixels. */
  x: number;
  y: number;
}

export interface GlobeHandlers {
  onHover: (hover: GlobeHover | null) => void;
  onPick: (code: string) => void;
}

interface Arc {
  from: readonly [number, number];
  to: readonly [number, number];
  start: number;
  duration: number;
}

interface Tween {
  from: [number, number];
  to: [number, number];
  start: number;
  duration: number;
}

const DEG_PER_MS = 0.006;
const TAP_SLOP = 6;
const TAP_MS = 500;
const MAX_ARCS = 3;
const ARC_MS = 2600;
const TURN_MS = 1100;

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Hashes a code to 0..1 so each pin pulses on its own beat. */
function beat(code: string): number {
  let h = 0;
  for (let i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) % 997;
  return h / 997;
}

/**
 * A spinning orthographic globe drawn on a canvas. It owns its own loop, pointer handling and cleanup,
 * and knows nothing about Angular, so the component around it stays tiny.
 */
export class GlobeEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly projection = geoOrthographic().clipAngle(90).precision(0.6);
  private readonly path: GeoPath<unknown, GeoPermissibleObjects>;
  private readonly sphere = { type: 'Sphere' } as const;
  private readonly graticule = geoGraticule10();
  private readonly byCode = new Map<string, GlobeCountry>();

  private width = 0;
  private height = 0;
  private radius = 0;
  private dpr = 1;

  private rotation: [number, number] = [-20, -18];
  private velocity = 0;
  private tween: Tween | null = null;

  private counts: ReadonlyMap<string, number> = new Map();
  private selected = '';
  private hovered = '';

  private arcs: Arc[] = [];
  private lastArcAt = 0;

  private dragging = false;
  private dragMoved = 0;
  private dragStart = 0;
  private lastX = 0;
  private lastY = 0;
  private lastMoveAt = 0;
  private pendingHover: { x: number; y: number } | null = null;

  private raf = 0;
  private lastFrame = 0;
  private visible = true;
  private running = false;
  private readonly observer: IntersectionObserver | null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly countries: readonly GlobeCountry[],
    private readonly palette: GlobePalette,
    private readonly reducedMotion: boolean,
    private readonly handlers: GlobeHandlers,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available in this browser.');
    this.ctx = ctx;
    this.path = geoPath(this.projection, ctx);
    for (const c of countries) if (c.code) this.byCode.set(c.code, c);

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('pointerleave', this.onLeave);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => {
            this.visible = entry.isIntersecting;
            this.sync();
          });
    this.observer?.observe(canvas);
    if (!this.observer) this.sync();
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.radius = Math.min(width, height) / 2 - Math.max(6, Math.min(width, height) * 0.045);
    this.projection.scale(this.radius).translate([width / 2, height / 2]);
    this.draw(performance.now());
  }

  setCounts(counts: ReadonlyMap<string, number>): void {
    this.counts = counts;
    this.requestFrame();
  }

  setSelected(code: string): void {
    if (code === this.selected) return;
    this.selected = code;
    const centre = code ? COUNTRY_CENTRE[code] : undefined;
    if (!centre) {
      this.requestFrame();
      return;
    }
    const [lambda, phi] = rotationFor(centre[0], centre[1]);
    this.velocity = 0;
    if (this.reducedMotion) {
      this.rotation = [lambda, phi];
      this.requestFrame();
      return;
    }
    this.tween = {
      from: [...this.rotation],
      to: [this.rotation[0] + shortestTurn(this.rotation[0], lambda), phi],
      start: performance.now(),
      duration: TURN_MS,
    };
    this.sync();
  }

  destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.observer?.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  // ───────── loop ─────────

  private readonly onVisibility = (): void => this.sync();

  private get animated(): boolean {
    return !this.reducedMotion;
  }

  private sync(): void {
    const shouldRun = this.visible && !document.hidden && this.animated;
    if (shouldRun && !this.running) {
      this.running = true;
      this.lastFrame = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else if (!shouldRun) {
      this.running = false;
      cancelAnimationFrame(this.raf);
      if (this.visible) this.requestFrame();
    }
  }

  /** One-off redraw for reduced-motion mode, where there is no running loop. */
  private requestFrame(): void {
    if (this.running) return;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((t) => this.draw(t));
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(50, now - this.lastFrame);
    this.lastFrame = now;
    this.advance(now, dt);
    this.draw(now);
    this.raf = requestAnimationFrame(this.frame);
  };

  private advance(now: number, dt: number): void {
    if (this.tween) {
      const t = Math.min(1, (now - this.tween.start) / this.tween.duration);
      const e = easeInOut(t);
      this.rotation = [
        this.tween.from[0] + (this.tween.to[0] - this.tween.from[0]) * e,
        this.tween.from[1] + (this.tween.to[1] - this.tween.from[1]) * e,
      ];
      if (t >= 1) this.tween = null;
    } else if (!this.dragging) {
      if (Math.abs(this.velocity) > 0.002) {
        this.rotation[0] += this.velocity * dt;
        this.velocity *= 0.94 ** (dt / 16);
      } else if (!this.hovered && !this.selected) {
        this.rotation[0] += DEG_PER_MS * dt;
      }
    }
    this.rotation[0] = ((this.rotation[0] + 540) % 360) - 180;

    if (this.pendingHover) {
      const { x, y } = this.pendingHover;
      this.pendingHover = null;
      this.updateHover(x, y);
    }
    this.spawnArcs(now);
  }

  // ───────── drawing ─────────

  private draw(now: number): void {
    const { ctx, width, height, radius, palette } = this;
    if (width === 0 || radius <= 0) return;
    const cx = width / 2;
    const cy = height / 2;

    this.projection.rotate([this.rotation[0], this.rotation[1], 0]);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // soft atmosphere
    const halo = ctx.createRadialGradient(cx, cy, radius * 0.97, cx, cy, radius * 1.05);
    halo.addColorStop(0, palette.glow);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // sea
    const sea = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.4, radius * 0.1, cx, cy, radius);
    sea.addColorStop(0, palette.seaLight);
    sea.addColorStop(1, palette.seaDeep);
    ctx.fillStyle = sea;
    ctx.beginPath();
    this.path(this.sphere);
    ctx.fill();

    // graticule
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    this.path(this.graticule);
    ctx.stroke();

    this.drawLand();
    this.drawCountry(this.selected, palette.selected, true);
    this.drawCountry(this.hovered && this.hovered !== this.selected ? this.hovered : '', palette.hover, true);

    // night side, then a bright rim
    // the light circle sits fully inside the dark one, so the gradient never extends past the globe
    const shade = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, radius * 0.1, cx, cy, radius * 1.02);
    shade.addColorStop(0, 'rgba(255,255,255,0.16)');
    shade.addColorStop(0.6, 'rgba(255,255,255,0)');
    shade.addColorStop(1, palette.night);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    this.drawArcs(now);
    this.drawPins(now);

    ctx.strokeStyle = 'rgba(31,42,68,0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawLand(): void {
    const { ctx, palette } = this;
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = palette.border;

    ctx.fillStyle = palette.land;
    ctx.beginPath();
    for (const c of this.countries) if (!c.code || !this.counts.has(c.code)) this.path(c.feature);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.active;
    ctx.beginPath();
    for (const c of this.countries) if (c.code && this.counts.has(c.code)) this.path(c.feature);
    ctx.fill();
    ctx.stroke();
  }

  private drawCountry(code: string, fill: string, outline: boolean): void {
    const country = code ? this.byCode.get(code) : undefined;
    if (!country) return;
    const { ctx } = this;
    ctx.fillStyle = fill;
    ctx.beginPath();
    this.path(country.feature);
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  private isFront(lng: number, lat: number): boolean {
    return geoDistance([lng, lat], [-this.rotation[0], -this.rotation[1]]) < Math.PI / 2 - 0.04;
  }

  private drawPins(now: number): void {
    const { ctx, palette } = this;
    for (const [code, count] of this.counts) {
      const centre = COUNTRY_CENTRE[code];
      if (!centre || !this.isFront(centre[1], centre[0])) continue;
      const point = this.projection([centre[1], centre[0]]);
      if (!point) continue;
      const [x, y] = point;
      const r = this.pinRadius(count);
      const selected = code === this.selected;

      if (this.animated) {
        const phase = ((now / 1800 + beat(code)) % 1 + 1) % 1;
        ctx.strokeStyle = palette.pin;
        ctx.globalAlpha = (1 - phase) * 0.55;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r + phase * 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = selected ? '#fff' : palette.pin;
      ctx.strokeStyle = selected ? palette.pin : '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private pinRadius(count: number): number {
    return 3.4 + Math.min(4.2, Math.log2(count + 1) * 1.1);
  }

  private spawnArcs(now: number): void {
    if (!this.animated) return;
    this.arcs = this.arcs.filter((a) => now - a.start < a.duration + 500);
    if (this.arcs.length >= MAX_ARCS || now - this.lastArcAt < 900) return;
    const codes = [...this.counts.keys()].filter((c) => COUNTRY_CENTRE[c]);
    if (codes.length < 2) return;
    const a = codes[Math.floor(Math.random() * codes.length)];
    let b = codes[Math.floor(Math.random() * codes.length)];
    if (a === b) b = codes[(codes.indexOf(a) + 1) % codes.length];
    const from = COUNTRY_CENTRE[a];
    const to = COUNTRY_CENTRE[b];
    this.arcs.push({ from: [from[1], from[0]], to: [to[1], to[0]], start: now, duration: ARC_MS });
    this.lastArcAt = now;
  }

  /** A question travelling the short way round the world. */
  private drawArcs(now: number): void {
    const { ctx, palette } = this;
    for (const arc of this.arcs) {
      const p = (now - arc.start) / arc.duration;
      const head = easeInOut(Math.min(1, Math.max(0, p)));
      const tail = Math.max(0, head - 0.4);
      const fade = p > 1 ? Math.max(0, 1 - (p - 1) * 2) : 1;
      const interpolate = geoInterpolate(arc.from as [number, number], arc.to as [number, number]);
      const steps = 28;
      const coordinates: [number, number][] = [];
      for (let i = 0; i <= steps; i++) coordinates.push(interpolate(tail + ((head - tail) * i) / steps));

      ctx.globalAlpha = 0.85 * fade;
      ctx.strokeStyle = palette.pin;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      this.path({ type: 'LineString', coordinates });
      ctx.stroke();

      const tip = coordinates[coordinates.length - 1];
      const point = this.isFront(tip[0], tip[1]) ? this.projection(tip) : null;
      if (point) {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = palette.pin;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(point[0], point[1], 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ───────── pointer ─────────

  private local(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    this.dragging = true;
    this.dragMoved = 0;
    this.dragStart = performance.now();
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.lastMoveAt = this.dragStart;
    this.velocity = 0;
    this.tween = null;
    this.canvas.setPointerCapture(event.pointerId);
    this.canvas.classList.add('is-grabbing');
  };

  private readonly onMove = (event: PointerEvent): void => {
    if (!this.dragging) {
      if (event.pointerType === 'mouse') {
        const { x, y } = this.local(event);
        this.pendingHover = { x, y };
        if (!this.running) this.updateHover(x, y);
      }
      return;
    }
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    const now = performance.now();
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    const k = 57.3 / Math.max(1, this.radius);
    this.rotation[0] += dx * k;
    // touch keeps vertical drags for page scrolling, so only mouse and pen tilt the globe
    if (event.pointerType !== 'touch') {
      this.rotation[1] = Math.max(-75, Math.min(75, this.rotation[1] - dy * k));
    }
    const dt = Math.max(1, now - this.lastMoveAt);
    this.velocity = this.velocity * 0.6 + ((dx * k) / dt) * 0.4;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.lastMoveAt = now;
    this.hovered = '';
    this.handlers.onHover(null);
    if (!this.running) this.requestFrame();
  };

  private readonly onUp = (event: PointerEvent): void => {
    if (!this.dragging) return;
    this.endDrag(event);
    const isTap = this.dragMoved < TAP_SLOP && performance.now() - this.dragStart < TAP_MS;
    if (!isTap) return;
    this.velocity = 0;
    const { x, y } = this.local(event);
    const code = this.hit(x, y);
    if (code) this.handlers.onPick(code);
  };

  private readonly onCancel = (event: PointerEvent): void => {
    if (this.dragging) this.endDrag(event);
  };

  private readonly onLeave = (): void => {
    this.pendingHover = null;
    if (this.hovered) {
      this.hovered = '';
      this.canvas.style.cursor = '';
      this.handlers.onHover(null);
      this.requestFrame();
    }
  };

  private endDrag(event: PointerEvent): void {
    this.dragging = false;
    this.canvas.classList.remove('is-grabbing');
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (performance.now() - this.lastMoveAt > 90) this.velocity = 0;
  }

  private updateHover(x: number, y: number): void {
    const code = this.hit(x, y);
    if (code === (this.hovered || null)) {
      if (code) this.handlers.onHover({ code, x, y });
      return;
    }
    this.hovered = code ?? '';
    this.canvas.style.cursor = code ? 'pointer' : '';
    this.handlers.onHover(code ? { code, x, y } : null);
    this.requestFrame();
  }

  /** The country under a point: a pin wins over land so small countries stay clickable. */
  private hit(x: number, y: number): string | null {
    this.projection.rotate([this.rotation[0], this.rotation[1], 0]);
    let best: { code: string; d: number } | null = null;
    for (const [code, count] of this.counts) {
      const centre = COUNTRY_CENTRE[code];
      if (!centre || !this.isFront(centre[1], centre[0])) continue;
      const point = this.projection([centre[1], centre[0]]);
      if (!point) continue;
      const d = Math.hypot(point[0] - x, point[1] - y);
      if (d <= this.pinRadius(count) + 7 && (!best || d < best.d)) best = { code, d };
    }
    if (best) return best.code;

    if (Math.hypot(x - this.width / 2, y - this.height / 2) > this.radius) return null;
    const lonLat = this.projection.invert?.([x, y]);
    if (!lonLat || Number.isNaN(lonLat[0])) return null;
    for (const c of this.countries) {
      if (c.code && geoContains(c.feature, lonLat)) return c.code;
    }
    return null;
  }
}
