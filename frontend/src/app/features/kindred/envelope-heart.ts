import { makeStationery } from './envelope-paper';

// The logical canvas is independent of the CSS size and device pixel ratio.
const W = 900,
  H = 600,
  CX = 450,
  CY = 320;
const TAU = Math.PI * 2;
const foregroundDepth = 95;
const { sin, cos, abs, PI } = Math;
const silhouette =
  'M0 -87 C-86 -255 -235 -125 -194 -12 C-166 68 -66 110 0 190 C66 110 166 68 194 -12 C235 -125 86 -255 0 -87Z';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (t: number) => t * t * (3 - 2 * t);
type Point = { x: number; y: number };

interface Letter extends Point {
  z: number;
  width: number;
  color: number;
  // The envelope's local horizontal and vertical axes on the curved surface.
  u: number[];
  v: number[];
  phase: number;
}

// Sample the heart perimeter by arc length, then wrap concentric rows of
// envelopes over a convex surface. Use a stable order so neighbouring folds
// never swap abruptly as the viewpoint changes.
function buildHeart(): Letter[] {
  const outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  outline.setAttribute('d', silhouette);
  const length = outline.getTotalLength();
  const letters: Letter[] = [];
  let seed = 384;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const colors = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 0, 4, 1, 5, 6, 6];
  const rows = [
    // radius, number of letters, width, depth
    [1, 61, 38, 0],
    [0.96, 48, 46, 32],
    [0.88, 38, 54, 54],
    [0.76, 28, 60, 78],
    [0.59, 20, 68, 98],
    [0.4, 15, 68, 111],
    [0.21, 8, 72, 121],
  ];
  for (const [radius, count, size, depth] of rows) {
    const offset = rand();
    for (let i = 0; i < count; i++) {
      const d = ((i + offset + 0.26 * rand()) / count) * length;
      const p = outline.getPointAtLength(d);
      const a = outline.getPointAtLength(d - 5);
      const b = outline.getPointAtLength(d + 5);
      const theta = Math.atan2(b.y - a.y, b.x - a.x) + PI / 2;
      const nx = cos(theta),
        ny = sin(theta);
      const r = radius + (rand() - 0.5) * 0.042;
      const slope = Math.min(1.37, radius ** 2 * 1.32 + 0.27 * (rand() - 0.5));
      const tangent = (t: number) => {
        const projection = nx * cos(t) + ny * sin(t);
        const shift = projection * (cos(slope) - 1);
        return [cos(t) + shift * nx, sin(t) + shift * ny, -projection * sin(slope)];
      };
      const rot = (rand() - 0.5) * 1.27;
      const color = colors[Math.floor(rand() * colors.length)];
      letters.push({
        x: p.x * r,
        y: p.y * r,
        z: depth + rand() * 6,
        width: size * (0.84 + rand() * 0.46) * (p.y > 168 ? 0.65 : 1),
        color: p.y > 168 ? 2 : color,
        u: tangent(rot),
        v: tangent(rot + PI / 2),
        phase: rand() * TAU,
      });
    }
  }
  // Larger envelopes in the foreground give the eye a few clear focal points.
  const front = [
    [-97, -66, 68, -0.32, 5],
    [116, -17, 55, 0.42, 5],
    [64, -73, 72, 0.32, 0],
    [-85, 32, 56, 0.36, 1],
    [-4, 60, 68, -0.42, 6],
    [-34, -18, 87, 0.23, 0],
    [87, 37, 53, -0.57, 2],
    [34, 1, 100, -0.41, 5],
  ];
  for (const [x, y, width, angle, color] of front) {
    letters.push({
      x,
      y,
      z: 135,
      width,
      color,
      u: [cos(angle), sin(angle), 0],
      v: [-sin(angle), cos(angle), 0],
      phase: rand() * TAU,
    });
  }
  return letters;
}

// Each loop starts underneath a button, enters the heart and returns on
// a second arc. Evaluate the paths once, not on each frame.
function buildTracks() {
  const paths = [
    'M96 89 C17 113 72 206 286 219 C345 188 224 37 96 89',
    'M800 89 C876 121 823 191 622 216 C575 190 708 48 800 89',
    'M106 540 C-10 416 245 453 333 375 C361 483 136 430 106 540',
    'M796 540 C913 411 656 458 570 376 C532 490 776 428 796 540',
  ];
  return paths.map((d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    const len = path.getTotalLength();
    return Array.from({ length: 240 }, (_, i) => path.getPointAtLength((i * len) / 240));
  });
}

export class EnvelopeHeart {
  private readonly letters = buildHeart();
  private readonly paper = makeStationery();
  private readonly tracks = buildTracks();
  private readonly outline = new Path2D(silhouette);
  private readonly emphasis = [0, 0, 0, 0];
  private readonly travel = [0, 0.36, 0.19, 0.67];
  private readonly tilt = { x: 0, y: 0 };
  private time = 0;
  private burstAt = -10;
  private size = 1;
  private frame = 0;
  private previous = 0;
  private readonly observer: ResizeObserver;
  private readonly controller = new AbortController();
  private pointer: Point | null = null;
  private near = 0;
  private running = false;
  private active = -1;
  private readonly ctx: CanvasRenderingContext2D;
  private frameTime = 1 / 60;
  private layers?: { image: HTMLCanvasElement; depth: number }[];

  constructor(canvas: HTMLCanvasElement, host: HTMLElement, reduced: boolean) {
    this.ctx = canvas.getContext('2d')!;
    if (reduced) this.time = 3;
    const resize = () => {
      const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
      if (!width || (width === canvas.width && this.size === width / W)) return;
      canvas.width = width;
      canvas.height = Math.round((width * H) / W);
      this.size = width / W;
      this.layers = undefined;
      this.draw(0);
    };
    resize();
    this.observer = new ResizeObserver(resize);
    this.observer.observe(canvas);
    const signal = this.controller.signal;
    host.addEventListener(
      'pointermove',
      (event) => {
        if (!this.running || event.pointerType === 'touch') return;
        const rect = canvas.getBoundingClientRect();
        this.pointer = {
          x: ((event.clientX - rect.left) * W) / rect.width - CX,
          y: ((event.clientY - rect.top) * H) / rect.height - CY,
        };
      },
      { signal },
    );
    host.addEventListener('pointerleave', () => (this.pointer = null), { signal });
  }

  highlight(index: number) {
    this.active = index;
  }
  scatter() {
    if (this.running) this.burstAt = this.time;
  }

  play(run: boolean) {
    if (this.running === run) return;
    this.running = run;
    if (run) {
      this.previous = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    } else {
      cancelAnimationFrame(this.frame);
      this.pointer = null;
    }
  }

  destroy() {
    this.play(false);
    this.observer.disconnect();
    this.controller.abort();
    this.paper.dispose();
  }

  // On slower devices group the overlapping outer rows by depth once the
  // entrance settles. The foreground and every letter in a burst stay independent.
  private cacheLayers() {
    const ratio = Math.max(1, this.size);
    return [
      [0, 44],
      [44, foregroundDepth],
    ].map(([near, far]) => {
      const depth = (near + far) / 2;
      const image = document.createElement('canvas');
      image.width = image.height = Math.ceil(480 * ratio);
      const g = image.getContext('2d')!;
      for (const { x, y, z, u, v, color, width } of this.letters) {
        if (z < near || z >= far) continue;
        g.setTransform(
          u[0] * ratio,
          u[1] * ratio,
          v[0] * ratio,
          v[1] * ratio,
          (240 + x) * ratio,
          (240 + y) * ratio,
        );
        g.drawImage(
          this.paper.get(color, width * ratio),
          -0.75 * width,
          -0.59 * width,
          1.5 * width,
          1.18 * width,
        );
      }
      return { image, depth };
    });
  }

  private readonly tick = (now: number) => {
    // Cap the cost on high-refresh monitors. Time rather than frames drives motion.
    if (now - this.previous >= 1000 / 60 - 1) {
      const dt = Math.min(0.1, (now - this.previous) / 1000);
      this.previous = now;
      this.time += dt;
      this.frameTime += (dt - this.frameTime) * 0.08;
      if (!this.layers && this.time > 1.25 && this.frameTime > 1 / 30) {
        this.layers = this.cacheLayers();
      }
      this.draw(dt);
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private stamp(color: number, x: number, y: number, width: number, angle: number, tilt = 1) {
    const c = cos(angle),
      s = sin(angle);
    const scale = this.size;
    this.ctx.setTransform(
      c * scale,
      s * scale,
      -s * tilt * scale,
      c * tilt * scale,
      x * scale,
      y * scale,
    );
    this.ctx.drawImage(
      this.paper.get(color, width * scale),
      -0.75 * width,
      -0.59 * width,
      1.5 * width,
      1.18 * width,
    );
  }

  private streams(dt: number) {
    const g = this.ctx;
    const t = this.time;
    const colors = [0, 5, 4, 6, 2, 4, 3, 5, 1, 5, 3, 4, 0, 3, 5, 2, 5];
    this.tracks.forEach((points, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      const entry = idx < 2 ? -1 : 1;
      this.emphasis[idx] +=
        ((this.active === idx ? 1 : 0) - this.emphasis[idx]) * (1 - Math.exp(-7 * dt));
      const weight = this.emphasis[idx];
      this.travel[idx] = (this.travel[idx] + dt * (0.093 + idx * 0.007 + 0.17 * weight)) % 1;
      g.setTransform(this.size, 0, 0, this.size, 0, 0);
      g.lineJoin = 'round';
      // Translucent strands split and meet, like the wake of the letters.
      for (let lane = -2; lane <= 2; lane++) {
        g.beginPath();
        for (let j = 0; j < points.length; j += 3) {
          const { x, y } = points[j];
          const wave = sin(j * 0.045 + t * 0.83 + idx);
          g.lineTo(x + lane * 4 * wave, y + lane * (5 + 2.5 * wave) + 2 * cos(j * 0.065 + t));
        }
        g.closePath();
        g.strokeStyle = lane % 2 ? '#bc4062' : '#f1a8ac';
        g.globalAlpha = (lane === 0 ? 0.27 : 0.12) + 0.11 * weight;
        g.lineWidth = lane % 2 ? 3 : 6.5;
        g.stroke();
      }
      const count = this.layers ? 28 : 42;
      for (let j = 0; j < count; j++) {
        const t0 = (this.travel[idx] + j / count + 0.006 * sin(j * 10)) % 1;
        const k = t0 * points.length;
        const p = points[Math.floor(k)],
          q = points[(Math.floor(k) + 1) % points.length];
        const f = k - Math.floor(k);
        const wobble = sin(t * 1.2 + j * 2.36);
        const lane = sin(j * 83.7) * 13;
        const x = p.x + (q.x - p.x) * f + side * lane * 0.51;
        const y = p.y + (q.y - p.y) * f + entry * lane + 4 * wobble;
        const width = (j % 9 === 0 ? 27 : 7 + 10 * abs(cos(j * 1.6))) * (1 + weight * 0.32);
        const spin = Math.atan2(q.y - p.y, q.x - p.x);
        g.globalAlpha = j % 3 === 0 ? 1 : 0.6 + weight * 0.3;
        this.stamp(
          colors[(j + idx * 4) % colors.length],
          x,
          y,
          width,
          (cos(spin) < 0 ? spin - PI : spin) + wobble * 0.37,
          0.71 + 0.26 * sin(t * 1.4 + j),
        );
      }
      g.globalAlpha = 1;
    });
    // Larger pieces in the foreground drift at a slower rate.
    const accents = [
      [134, 162, 54, 0, -0.26],
      [211, 200, 29, 1, 0.21],
      [591, 94, 38, 7, -0.19],
      [721, 172, 34, 1, -0.32],
      [150, 412, 45, 8, -0.29],
      [94, 477, 70, 4, -0.64],
      [244, 444, 30, 0, -0.34],
      [199, 461, 31, 6, -0.47],
      [693, 413, 34, 1, 0.1],
      [789, 465, 63, 0, 0.38],
    ];
    accents.forEach(([x, y, w, col, angle], i) => {
      const force = this.emphasis[(y > 300 ? 2 : 0) + (x > 450 ? 1 : 0)];
      const offset = t * 0.96 + i;
      const shift = force * 0.12;
      this.stamp(
        col,
        x + sin(offset) * 9 + (CX - x) * shift,
        y + cos(offset * 1.2) * 9 + (CY - y) * shift,
        w * (1 + force * 0.17),
        angle + 0.12 * sin(offset * 1.7),
      );
    });
  }

  private draw(dt: number) {
    const t = this.time;
    const g = this.ctx;
    const focus = this.pointer;
    const targetX = focus?.x ?? 0;
    const targetY = focus?.y ?? 0;
    const damp = 1 - Math.exp(-6 * dt);
    this.tilt.x += (targetX - this.tilt.x) * damp;
    this.tilt.y += (targetY - this.tilt.y) * damp;
    this.near += ((focus ? 1 : 0) - this.near) * damp;
    const yaw = this.tilt.x * 0.00045 + 0.066 * sin(t * 0.92);
    const pitch = this.tilt.y * 0.00045 + 0.038 * cos(t * 1.05);
    const left = cos(yaw),
      right = sin(yaw),
      up = cos(pitch),
      down = sin(pitch);
    const beat = 1 + 0.018 * sin(t * 2.1) + 0.012 * Math.max(0, sin(t * 4.2)) ** 6;
    const float = sin(t * 1.48) * 5;
    const burst = (t - this.burstAt) / 1.65;
    const opening = 1 - ease(clamp(t / 1.25));
    const scale = this.size;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, W, H + 2);
    this.streams(dt);

    g.save();
    g.setTransform(scale * beat, 0, 0, scale * beat, CX * scale, (CY + float) * scale);
    g.save();
    g.translate(0, 207 - float);
    g.scale(1, 0.13);
    const shadow = g.createRadialGradient(0, 0, 0, 0, 0, 145);
    shadow.addColorStop(0, 'rgba(86,25,44,.2)');
    shadow.addColorStop(1, 'rgba(86,25,44,0)');
    g.fillStyle = shadow;
    g.fillRect(-146, -146, 292, 292);
    g.restore();
    g.fillStyle = '#68152e';
    g.globalAlpha = 1 - Math.max(opening, sin(PI * clamp(burst)) ** 0.4);
    g.fill(this.outline);
    g.restore();

    const layers = burst >= 1 ? this.layers : undefined;
    if (layers) {
      const s = scale * beat;
      for (const { image, depth } of layers) {
        g.setTransform(
          s * left,
          -s * right * down,
          0,
          s * up,
          CX * scale + depth * right * s,
          (CY + float) * scale + depth * left * down * s,
        );
        g.drawImage(image, -240, -240, 480, 480);
      }
    }

    // Rotate the centre and both tangent vectors in 3D before projecting.
    // The cursor lifts nearby paper; a click sends a wave from core to edge.
    for (const letter of this.letters) {
      const { x, y, z, u, v, width, phase } = letter;
      if (layers && z < foregroundDepth) continue;
      const distance = Math.hypot(x - this.tilt.x, y - this.tilt.y);
      const lift = this.near * (1 - ease(clamp(distance / 104)));
      const wave = sin(PI * clamp((burst - 0.14 * (1 - z / 135)) / 0.86)) ** 2;
      const spray = wave * (0.64 + 0.36 * sin(phase * 3)) + 0.26 * opening;
      // Taper vertical travel at both poles so a burst fits inside the canvas.
      const radius = 1 + spray * 0.62;
      const xx = x * radius + sin(phase) * (spray * 99 + lift * 13) + sin(t + phase) * 1.8;
      const spread = Math.min(1, (220 - abs(y)) / 110);
      const yy =
        y +
        (y * 0.51 + cos(phase) * 80) * spray * spread +
        cos(phase) * lift * 12 +
        cos(t * 0.9 + phase) * 1.9;
      const zz = z + lift * 48 + spray * 35;
      const px = CX + beat * (xx * left + zz * right);
      const py = CY + float + beat * (yy * up + (zz * left - xx * right) * down);
      const s = scale * beat * (1 + lift * 0.2 - 0.22 * wave);
      g.setTransform(
        s * (u[0] * left + u[2] * right),
        s * (u[1] * up + (u[2] * left - u[0] * right) * down),
        s * (v[0] * left + v[2] * right),
        s * (v[1] * up + (v[2] * left - v[0] * right) * down),
        px * scale,
        py * scale,
      );
      g.rotate(spray * 2.2 * sin(phase) + 0.034 * sin(t * 1.35 + phase) + 0.13 * lift);
      g.drawImage(
        this.paper.get(letter.color, width * scale),
        -0.75 * width,
        -0.59 * width,
        1.5 * width,
        1.18 * width,
      );
    }
  }
}
