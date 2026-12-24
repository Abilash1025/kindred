import { HttpClient } from '@angular/common/http';
import { AfterViewInit, Component, DestroyRef, ElementRef, NgZone, inject, viewChild } from '@angular/core';
import { LucideHeart, LucidePenLine, LucideSend } from '@lucide/angular';
import { geoEquirectangular, geoPath } from 'd3-geo';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { firstValueFrom } from 'rxjs';
import { sampleLandDots } from '../../core/kindred/dot-map';
import { type LonLat, arcAltitude, arcPoint, orthographic } from '../../core/kindred/globe';

gsap.registerPlugin(ScrollTrigger);

const MAP_URL = 'geo/countries-110m.json';
/** The letter is written in Lisbon and opened in Manila; the reply comes back the same way. */
const FROM: LonLat = [-9.14, 38.72];
const TO: LonLat = [120.98, 14.6];
/** The way out bows a little north, the way back a little more, so the two routes do not lie on top of each other. */
const GO_BOW = -6;
const BACK_BOW = 16;
/** How high above the globe the letter flies at the middle of its trip, as a share of the radius. */
const PEAK = 0.2;
const ARC_STEPS = 72;
const DOT_COLS = 280;
const DOT_ROWS = 140;
const LAND_W = 1120;
const LAND_H = 560;
const RAD = Math.PI / 180;

interface Caption {
  kicker: string;
  text: string;
  /** Where on the timeline this line comes in and goes out (the last one stays). */
  from: number;
  to: number;
}

const CAPTIONS: readonly Caption[] = [
  { kicker: 'Lisbon', text: 'It begins with a few honest words.', from: 0, to: 3.2 },
  { kicker: 'Sealed', text: 'Checked gently, folded, and pressed in wax.', from: 3.4, to: 6.1 },
  { kicker: '11,600 km', text: 'No address. No name. Just a stranger, far away.', from: 6.3, to: 9.3 },
  { kicker: 'Manila', text: 'Someone opens it slowly, and reads every word.', from: 9.5, to: 10.9 },
  { kicker: 'Home again', text: 'A reply flies back, and only you can open it.', from: 11.1, to: 99 },
];

const LINES: readonly string[] = ['Dear stranger,', 'I almost didn’t send this.', 'Today was heavy, and I', 'needed to tell someone kind.'];

/** How the globe is turned, kept as the sines and cosines the dot loop needs. */
interface View {
  sl0: number;
  cl0: number;
  sp0: number;
  cp0: number;
}

/**
 * A letter's journey on a real globe, told as you scroll: the world turns into place while a letter is handwritten,
 * folded, sealed and sent. The camera rides along as it crosses the planet, a stranger opens it, and a heart flies home.
 * The scene sticks to the screen while one scrubbed timeline drives the globe, the paper, the envelope and the captions.
 */
@Component({
  selector: 'kd-letter-journey',
  standalone: true,
  imports: [LucideHeart, LucidePenLine, LucideSend],
  template: `
    <section class="journey" id="journey" #section aria-labelledby="journey-title">
      <div class="journey__track" #track>
        <div class="journey__stage">
          <header class="jr-head">
            <p class="kd-eyebrow"><svg lucideSend class="kd-ic" [size]="17"></svg> A letter’s journey</p>
            <h2 id="journey-title" class="jr-title">One kind letter, <em>across the world.</em></h2>
          </header>

          <div class="jr-globe" #globeBox>
            <canvas class="jr-globe__canvas" #canvas role="img" aria-label="A globe: a letter travels from Lisbon to Manila and a heart comes back"></canvas>

            <div class="jr-paper" aria-hidden="true">
              @for (line of lines; track line) {
                <p class="jr-line"><span>{{ line }}</span></p>
              }
              <svg lucidePenLine class="jr-pen" [size]="24"></svg>
            </div>

            <div class="jr-env" aria-hidden="true">
              <span class="jr-env__back"></span>
              <span class="jr-env__paper"></span>
              <span class="jr-env__front"></span>
              <span class="jr-env__flap"></span>
              <i class="jr-env__seal"><svg lucideHeart class="kd-ic" [size]="12"></svg></i>
            </div>

            <div class="jr-heart" aria-hidden="true"><svg lucideHeart class="kd-ic" [size]="26"></svg></div>
          </div>

          <div class="jr-caps">
            @for (cap of captions; track cap.kicker) {
              <p class="jr-cap">
                <small>{{ cap.kicker }}</small>
                <span class="jr-cap__mask"><b>{{ cap.text }}</b></span>
              </p>
            }
            <div class="jr-meter" aria-hidden="true"><i></i></div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class LetterJourneyComponent implements AfterViewInit {
  private readonly zone = inject(NgZone);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly lines = LINES;
  readonly captions = CAPTIONS;

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly globeBox = viewChild.required<ElementRef<HTMLElement>>('globeBox');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly section = viewChild.required<ElementRef<HTMLElement>>('section');

  /** The story's moving parts. The timeline tweens these; the draw loop reads them. */
  private readonly s = { spin: -85, zoom: 0.86, cam: 0, fly: 0, home: 0, route: 0 };
  /** sin φ, cos φ, sin λ, cos λ for every dot of land. */
  private dots = new Float32Array(0);
  private dotCount = 0;
  private g2d: CanvasRenderingContext2D | null = null;
  private size = 0;
  private dpr = 1;
  private mono = 'ui-monospace, monospace';
  private env: HTMLElement | null = null;
  private heart: HTMLElement | null = null;
  private gsapCtx: gsap.Context | null = null;
  private running = false;
  private animated = false;

  ngAfterViewInit(): void {
    const section = this.section().nativeElement;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.animated = !reduced;
    section.classList.toggle('journey--static', reduced);
    this.env = section.querySelector('.jr-env');
    this.heart = section.querySelector('.jr-heart');
    this.mono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || this.mono;
    this.g2d = this.canvas().nativeElement.getContext('2d');
    if (reduced) Object.assign(this.s, { spin: 0, zoom: 1, cam: 0.5, fly: 1, home: 1, route: 1 });

    this.zone.runOutsideAngular(() => {
      let resizeTimer: ReturnType<typeof setTimeout> | undefined;
      const ro = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this.resize(), 80);
      });
      ro.observe(this.globeBox().nativeElement);

      // The globe only repaints while it is on screen.
      const io = new IntersectionObserver(([entry]) => this.setRunning(entry.isIntersecting), { rootMargin: '120px' });
      io.observe(section);

      this.destroyRef.onDestroy(() => {
        clearTimeout(resizeTimer);
        ro.disconnect();
        io.disconnect();
        this.setRunning(false);
        this.gsapCtx?.revert();
      });

      this.resize();
      void this.loadLand();
      if (!reduced) this.build();
    });
  }

  private setRunning(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    if (on) gsap.ticker.add(this.draw);
    else gsap.ticker.remove(this.draw);
  }

  /** Reads land from the world map once and turns it into a cloud of dots on the sphere. */
  private async loadLand(): Promise<void> {
    try {
      const topology = await firstValueFrom(this.http.get<Topology>(MAP_URL));
      const collection = feature(topology, topology.objects['countries'] as GeometryCollection<{ name?: string }>) as FeatureCollection<
        Geometry,
        { name?: string }
      >;
      const features = collection.features.filter((f: Feature<Geometry, { name?: string }>) => f.properties?.name !== 'Antarctica');
      const off = document.createElement('canvas');
      off.width = LAND_W;
      off.height = LAND_H;
      const ctx = off.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      const projection = geoEquirectangular().fitSize([LAND_W, LAND_H], { type: 'Sphere' });
      ctx.fillStyle = '#000';
      ctx.beginPath();
      geoPath(projection, ctx)({ type: 'FeatureCollection', features });
      ctx.fill();
      const land = sampleLandDots(ctx.getImageData(0, 0, LAND_W, LAND_H).data, LAND_W, LAND_H, DOT_COLS, DOT_ROWS);
      const data = new Float32Array(land.length * 4);
      land.forEach((dot, i) => {
        const lam = (dot.x * 360 - 180) * RAD;
        const phi = (90 - dot.y * 180) * RAD;
        data[i * 4] = Math.sin(phi);
        data[i * 4 + 1] = Math.cos(phi);
        data[i * 4 + 2] = Math.sin(lam);
        data[i * 4 + 3] = Math.cos(lam);
      });
      this.dots = data;
      this.dotCount = land.length;
      this.draw();
    } catch (err) {
      // The journey still works without the land; the globe, the routes and the cities carry the story.
      console.warn('[kindred] journey: could not draw the land on the globe', err);
    }
  }

  private resize(): void {
    const box = this.globeBox().nativeElement;
    const css = Math.round(Math.min(box.clientWidth, box.clientHeight));
    if (!css) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = css;
    const canvas = this.canvas().nativeElement;
    canvas.width = Math.round(css * this.dpr);
    canvas.height = Math.round(css * this.dpr);
    this.draw();
  }

  /** Where the camera looks right now: it follows the letter out, and the heart back. */
  private camera(): LonLat {
    const { cam, spin } = this.s;
    const [lon, lat] = cam <= 1 ? arcPoint(FROM, TO, cam, GO_BOW) : arcPoint(TO, FROM, cam - 1, BACK_BOW);
    return [lon + spin, lat * 0.72 + 9];
  }

  private readonly draw = (): void => {
    const c = this.g2d;
    const size = this.size;
    if (!c || !size) return;
    const dpr = this.dpr;
    const R = size * 0.4 * this.s.zoom;
    const cx = size / 2;
    const cy = size / 2;
    const centre = this.camera();
    const lam0 = centre[0] * RAD;
    const phi0 = centre[1] * RAD;
    const view: View = { sl0: Math.sin(lam0), cl0: Math.cos(lam0), sp0: Math.sin(phi0), cp0: Math.cos(phi0) };

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, size, size);
    this.paintBody(c, cx, cy, R);
    this.paintGraticule(c, cx, cy, R, centre);
    this.paintLand(c, cx, cy, R, view);
    this.paintRoutes(c, cx, cy, R, centre);
    this.paintCity(c, cx, cy, R, centre, FROM, 'Lisbon', '#7a1f3d');
    this.paintCity(c, cx, cy, R, centre, TO, 'Manila', '#1f2a44');
    this.placeTravellers(R, centre);
  };

  /** The sea, a lit shoulder, a soft shade on the far edge and a halo of sky around it. */
  private paintBody(c: CanvasRenderingContext2D, cx: number, cy: number, R: number): void {
    const halo = c.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.22);
    halo.addColorStop(0, 'rgba(122, 160, 255, 0.34)');
    halo.addColorStop(0.45, 'rgba(242, 169, 190, 0.16)');
    halo.addColorStop(1, 'rgba(242, 169, 190, 0)');
    c.fillStyle = halo;
    c.beginPath();
    c.arc(cx, cy, R * 1.22, 0, Math.PI * 2);
    c.fill();

    const sea = c.createRadialGradient(cx - R * 0.32, cy - R * 0.38, R * 0.08, cx, cy, R);
    sea.addColorStop(0, '#ffffff');
    sea.addColorStop(0.55, '#eaf0fd');
    sea.addColorStop(1, '#cddaf5');
    c.fillStyle = sea;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fill();
  }

  private paintGraticule(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, centre: LonLat): void {
    c.strokeStyle = 'rgba(31, 42, 68, 0.07)';
    c.lineWidth = 1;
    const line = (points: Array<LonLat>): void => {
      let open = false;
      c.beginPath();
      for (const p of points) {
        const o = orthographic(p, centre);
        if (o.z <= 0) {
          open = false;
          continue;
        }
        const x = cx + R * o.x;
        const y = cy - R * o.y;
        if (open) c.lineTo(x, y);
        else c.moveTo(x, y);
        open = true;
      }
      c.stroke();
    };
    for (let lon = -180; lon < 180; lon += 30) {
      const pts: LonLat[] = [];
      for (let lat = -84; lat <= 84; lat += 6) pts.push([lon, lat]);
      line(pts);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts: LonLat[] = [];
      for (let lon = -180; lon <= 180; lon += 6) pts.push([lon, lat]);
      line(pts);
    }
  }

  /** Every dot of land that faces us, a touch smaller and fainter towards the rim so the ball looks round. */
  private paintLand(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, v: View): void {
    const d = this.dots;
    const base = Math.max(0.9, R * 0.0062);
    c.fillStyle = 'rgba(31, 42, 68, 0.6)';
    c.beginPath();
    for (let i = 0; i < this.dotCount; i++) {
      const sp = d[i * 4];
      const cp = d[i * 4 + 1];
      const sl = d[i * 4 + 2];
      const cl = d[i * 4 + 3];
      const dl = cl * v.cl0 + sl * v.sl0;
      const z = v.sp0 * sp + v.cp0 * cp * dl;
      if (z < 0.05) continue;
      const x = cp * (sl * v.cl0 - cl * v.sl0);
      const y = v.cp0 * sp - v.sp0 * cp * dl;
      const r = base * (0.45 + 0.55 * z);
      c.rect(cx + R * x - r, cy - R * y - r, r * 2, r * 2);
    }
    c.fill();
  }

  /** A faint guide for the whole way out, and the flown part drawn bold; the same for the way back. */
  private paintRoutes(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, centre: LonLat): void {
    const trace = (a: LonLat, b: LonLat, bow: number, upTo: number, colour: string, width: number, dash: number[]): void => {
      if (upTo <= 0) return;
      const steps = Math.max(2, Math.round(ARC_STEPS * upTo));
      let open = false;
      c.setLineDash(dash);
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.lineCap = 'round';
      c.beginPath();
      for (let k = 0; k <= steps; k++) {
        const t = (upTo * k) / steps;
        const o = orthographic(arcPoint(a, b, t, bow), centre);
        if (o.z <= 0.03) {
          open = false;
          continue;
        }
        const lift = 1 + arcAltitude(t, PEAK);
        const x = cx + R * lift * o.x;
        const y = cy - R * lift * o.y;
        if (open) c.lineTo(x, y);
        else c.moveTo(x, y);
        open = true;
      }
      c.stroke();
      c.setLineDash([]);
    };
    trace(FROM, TO, GO_BOW, 1, 'rgba(122, 31, 61, 0.28)', 1.6, [2, 6]);
    trace(FROM, TO, GO_BOW, this.s.fly, '#7a1f3d', 2.6, []);
    trace(TO, FROM, BACK_BOW, this.s.home, '#e0708f', 2.6, []);
  }

  private paintCity(c: CanvasRenderingContext2D, cx: number, cy: number, R: number, centre: LonLat, at: LonLat, name: string, colour: string): void {
    const o = orthographic(at, centre);
    if (o.z <= 0.12) return;
    const x = cx + R * o.x;
    const y = cy - R * o.y;
    const pulse = (performance.now() / 1600 + (name === 'Manila' ? 0.5 : 0)) % 1;
    c.fillStyle = colour;
    c.globalAlpha = 0.28 * (1 - pulse);
    c.beginPath();
    c.arc(x, y, 5 + pulse * 20, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(x, y, 5.5, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.beginPath();
    c.arc(x, y, 3.6, 0, Math.PI * 2);
    c.fillStyle = colour;
    c.fill();
    c.font = `500 ${Math.max(10, R * 0.045)}px ${this.mono}`;
    c.textAlign = 'center';
    c.fillStyle = 'rgba(31, 42, 68, 0.75)';
    c.fillText(name.toUpperCase(), x, y + 19);
  }

  /** The envelope and the heart ride the arcs; their place on the screen follows the turning globe. */
  private placeTravellers(R: number, centre: LonLat): void {
    if (!this.animated) return;
    const ride = (el: HTMLElement | null, a: LonLat, b: LonLat, bow: number, t: number, turn: number): void => {
      if (!el) return;
      const o = orthographic(arcPoint(a, b, t, bow), centre);
      const lift = 1 + arcAltitude(t, PEAK);
      const ahead = orthographic(arcPoint(a, b, Math.min(1, t + 0.02), bow), centre);
      const heading = (Math.atan2(-(ahead.y - o.y), ahead.x - o.x) * 180) / Math.PI;
      gsap.set(el, { x: R * lift * o.x, y: -R * lift * o.y, rotation: heading * turn * Math.sin(Math.PI * t) });
    };
    ride(this.env, FROM, TO, GO_BOW, this.s.fly, 0.4);
    ride(this.heart, TO, FROM, BACK_BOW, this.s.home, 0.15);
  }

  private build(): void {
    const root = this.section().nativeElement;
    const q = <T extends Element>(sel: string): T => root.querySelector(sel) as T;
    const paper = q<HTMLElement>('.jr-paper');
    const lineEls = gsap.utils.toArray<HTMLElement>('.jr-line span', paper);
    const pen = q<SVGElement>('.jr-pen');
    const env = q<HTMLElement>('.jr-env');
    const envPaper = q<HTMLElement>('.jr-env__paper');
    const flap = q<HTMLElement>('.jr-env__flap');
    const seal = q<HTMLElement>('.jr-env__seal');
    const heart = q<HTMLElement>('.jr-heart');
    const meter = q<HTMLElement>('.jr-meter i');
    const capEls = gsap.utils.toArray<HTMLElement>('.jr-cap', root);
    const small = (): number => (this.globeBox().nativeElement.clientWidth < 420 ? 0.34 : 0.46);
    const big = (): number => (this.globeBox().nativeElement.clientWidth < 420 ? 1.0 : 1.5);
    const s = this.s;

    this.gsapCtx = gsap.context(() => {
      gsap.set([paper, env, heart], { xPercent: -50, yPercent: -50 });
      gsap.set(env, { opacity: 0 });
      gsap.set(heart, { opacity: 0 });
      gsap.set(flap, { rotationX: 180, transformOrigin: '50% 0' });
      gsap.set(lineEls, { clipPath: 'inset(0 100% 0 0)' });
      gsap.set(pen, { opacity: 0 });
      // every caption but the first waits below its mask until its moment
      capEls.forEach((cap, i) => {
        gsap.set(cap.querySelector('b'), { yPercent: i === 0 ? 0 : 110 });
        gsap.set(cap.querySelector('small'), { opacity: i === 0 ? 1 : 0, y: i === 0 ? 0 : 8 });
      });

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: { trigger: this.track().nativeElement, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
      });

      // the world turns into place while the letter is written
      tl.to(s, { spin: 0, duration: 3.2, ease: 'power2.out' }, 0);

      // 1 · handwriting
      tl.to(pen, { opacity: 1, duration: 0.1 }, 0.1);
      lineEls.forEach((line, i) => {
        const at = 0.2 + i * 0.75;
        tl.fromTo(line, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.7, ease: 'none' }, at);
        tl.fromTo(
          pen,
          { x: () => line.offsetLeft - 4, y: () => line.offsetTop + line.offsetHeight - 22, immediateRender: false },
          { x: () => line.offsetLeft + line.offsetWidth - 4, duration: 0.7, ease: 'none' },
          at,
        );
      });
      tl.to(pen, { opacity: 0, duration: 0.2 }, 3.2);

      // 2 · fold it, slide it into an envelope, seal it
      tl.to(paper, { scaleY: 0.5, duration: 0.5 }, 3.4)
        .to(paper, { scaleY: 0.3, scaleX: 0.8, duration: 0.5 }, 3.9)
        .to(s, { zoom: 1, duration: 2.6 }, 3.4)
        .fromTo(env, { opacity: 0, scale: () => big() * 0.8 }, { opacity: 1, scale: () => big(), duration: 0.5, immediateRender: false }, 4.1)
        .to(paper, { opacity: 0, y: 26, duration: 0.4 }, 4.6)
        .fromTo(envPaper, { y: -78 }, { y: 0, duration: 0.55, ease: 'power2.in' }, 4.6)
        .to(flap, { rotationX: 0, duration: 0.5 }, 5.2)
        .fromTo(seal, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2)' }, 5.7);

      // 3 · off it goes, the camera riding along with it
      tl.to(env, { scale: () => small(), duration: 0.8 }, 6.2)
        .to(s, { fly: 1, duration: 2.2, ease: 'power1.inOut' }, 7.1)
        .to(s, { cam: 1, duration: 2.6, ease: 'power1.inOut' }, 7.0)
        .to(env, { scale: () => small() * 1.3, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 7.1);

      // 4 · a stranger opens it
      tl.to(seal, { opacity: 0, scale: 0.2, duration: 0.3 }, 9.5)
        .to(env, { scale: () => small() * 1.6, duration: 0.5 }, 9.5)
        .to(flap, { rotationX: 180, duration: 0.5 }, 9.7)
        .to(envPaper, { y: -52, duration: 0.6, ease: 'power2.out' }, 10);

      // 5 · a heart flies home
      tl.fromTo(heart, { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1, duration: 0.4 }, 11)
        .to(env, { opacity: 0, scale: 0.2, duration: 0.4 }, 11)
        .to(s, { home: 1, duration: 2.2, ease: 'power1.inOut' }, 11.5)
        .to(s, { cam: 2, duration: 2.6, ease: 'power1.inOut' }, 11.4)
        .to(heart, { scale: 2, opacity: 0, duration: 0.5 }, 13.8)
        .to({}, { duration: 0.8 });

      // the lines of story swap one for the next, each rising out of its own mask
      CAPTIONS.forEach((cap, i) => {
        const el = capEls[i];
        const text = el.querySelector('b');
        const kicker = el.querySelector('small');
        if (i > 0) {
          tl.fromTo(text, { yPercent: 110 }, { yPercent: 0, duration: 0.55, ease: 'power3.out', immediateRender: false }, cap.from);
          tl.fromTo(kicker, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', immediateRender: false }, cap.from);
        }
        if (i < CAPTIONS.length - 1) {
          tl.to(text, { yPercent: -110, duration: 0.45, ease: 'power3.in' }, cap.to);
          tl.to(kicker, { opacity: 0, duration: 0.3 }, cap.to);
        }
      });
      tl.fromTo(meter, { scaleX: 0 }, { scaleX: 1, duration: tl.duration(), ease: 'none' }, 0);
    }, root);
  }
}
