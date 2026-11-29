import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { createNoise2D } from 'simplex-noise';
import { gsap, prefersReducedMotion } from '../../core.js';
import { scrambleTo } from '../../fx.js';

gsap.registerPlugin(Draggable, InertiaPlugin);

const MIN = -150;
const MAX = 150;
export const toFreq = (angle) => 88 + ((angle - MIN) / (MAX - MIN)) * 20;

export function radioMarkup({ brand = 'kindred · FM' } = {}) {
  return `
    <div class="k-radio-wrap" data-widget="radio">
      <div class="k-radio">
        <div class="k-radio__top">
          <span class="k-radio__brand">${brand}</span>
          <span class="k-radio__led"></span>
        </div>
        <div class="k-radio__face">
          <div class="k-screen">
            <canvas class="k-screen__waves" aria-hidden="true"></canvas>
            <div class="k-screen__read">
              <span class="k-screen__freq"><b data-freq>88.0</b> MHz</span>
              <span class="k-screen__city" data-city>searching…</span>
            </div>
            <div class="k-screen__scale" aria-hidden="true">
              <span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108</span>
              <i class="k-screen__needle" data-needle></i>
            </div>
          </div>
          <div class="k-dial">
            <div class="k-dial__ticks" aria-hidden="true"></div>
            <div class="k-dial__knob" tabindex="0" role="slider" aria-label="Tuning dial" aria-valuemin="88" aria-valuemax="108" aria-valuenow="88">
              <span class="k-dial__grip"></span>
            </div>
          </div>
        </div>
        <div class="k-radio__grille" aria-hidden="true"></div>
      </div>
      <p class="k-now" aria-live="polite">
        <span class="k-now__label">Now playing</span>
        <span class="k-now__text" data-now>Static, and somewhere inside it, a kind voice.</span>
      </p>
    </div>`;
}

const cssVar = (el, name, fallback) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

/** Draggable tuning dial with inertia; waves clear up as you land on a station. */
export function createRadio(el, { stations, onTune } = {}) {
  const radio = el.querySelector('.k-radio');
  const knob = el.querySelector('.k-dial__knob');
  const freqEl = el.querySelector('[data-freq]');
  const cityEl = el.querySelector('[data-city]');
  const needle = el.querySelector('[data-needle]');
  const nowEl = el.querySelector('[data-now]');
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const noise = createNoise2D();
  const tuning = { signal: 0, shown: 0, station: null };
  let started = false;
  let active = false;
  let touched = false;
  let auto = null;
  let w = 0;
  let h = 0;
  let layers = [];

  const holder = el.querySelector('.k-dial__ticks');
  for (let a = MIN; a <= MAX; a += 10) {
    const tick = document.createElement('span');
    tick.className = 'k-dial__tick';
    tick.style.transform = `rotate(${a}deg)`;
    holder.append(tick);
  }
  stations.forEach((s) => {
    const tick = document.createElement('span');
    tick.className = 'k-dial__tick k-dial__tick--station';
    tick.style.transform = `rotate(${s.angle}deg)`;
    holder.append(tick);
  });

  const nearest = (angle) => stations.reduce((best, s) => (Math.abs(s.angle - angle) < Math.abs(best.angle - angle) ? s : best));
  const angleOf = () => Number(gsap.getProperty(knob, 'rotation'));

  const update = (angle) => {
    const freq = toFreq(angle);
    freqEl.textContent = freq.toFixed(1);
    knob.setAttribute('aria-valuenow', freq.toFixed(1));
    needle.style.left = `${((angle - MIN) / (MAX - MIN)) * 100}%`;
    const station = nearest(angle);
    tuning.signal = gsap.utils.clamp(0, 1, 1 - Math.abs(station.angle - angle) / 16);
    if (tuning.signal > 0.8 && tuning.station !== station) {
      tuning.station = station;
      cityEl.textContent = `● ${station.city}`;
      scrambleTo(nowEl, `${station.city} · “${station.msg}”`, 1.1);
      onTune?.(station, stations.indexOf(station));
    } else if (tuning.signal < 0.25 && tuning.station) {
      tuning.station = null;
      cityEl.textContent = 'searching…';
    }
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (time) => {
    if (!active || !w) return;
    tuning.shown += (tuning.signal - tuning.shown) * 0.08;
    radio.style.setProperty('--amp', tuning.shown.toFixed(3));
    ctx.clearRect(0, 0, w, h);
    const mid = h * 0.56;
    const A = h * 0.2;
    const clean = tuning.shown;
    layers.forEach((layer, k) => {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const sine = Math.sin(x * layer.f + time * layer.speed + k * 1.7);
        const hiss = noise(x * 0.06, time * 4 + k * 10);
        const y = mid + A * layer.amp * (sine * (0.25 + clean * 0.75) * clean + hiss * (1 - clean) * 0.8);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
    });
  };

  const tuneTo = (angle, duration = 1.8) =>
    gsap.to(knob, {
      rotation: angle,
      duration: prefersReducedMotion ? 0 : duration,
      ease: 'power3.inOut',
      onUpdate: () => update(angleOf()),
      onComplete: () => Draggable.get(knob)?.update(),
    });

  const start = () => {
    started = true;
    layers = [
      { color: cssVar(el, '--wave-1', '#FF7E6B'), f: 0.018, speed: 2.2, amp: 1 },
      { color: cssVar(el, '--wave-2', '#BBA7FF'), f: 0.026, speed: -1.6, amp: 0.7 },
      { color: cssVar(el, '--wave-3', '#8EDCC0'), f: 0.011, speed: 1.1, amp: 0.85 },
    ];
    new ResizeObserver(resize).observe(canvas);

    Draggable.create(knob, {
      type: 'rotation',
      bounds: { minRotation: MIN, maxRotation: MAX },
      inertia: true,
      snap: (value) => {
        const s = nearest(value);
        return Math.abs(s.angle - value) < 18 ? s.angle : value;
      },
      onPress: () => (touched = true),
      onDrag: () => update(angleOf()),
      onThrowUpdate: () => update(angleOf()),
    });

    knob.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 4, ArrowUp: 4, ArrowLeft: -4, ArrowDown: -4 }[event.key];
      if (!step) return;
      event.preventDefault();
      touched = true;
      const next = gsap.utils.clamp(MIN, MAX, angleOf() + step);
      gsap.set(knob, { rotation: next });
      Draggable.get(knob).update();
      update(next);
    });

    gsap.set(knob, { rotation: MIN });
    update(MIN);
    gsap.ticker.add(draw);
  };

  let next = 1;
  return {
    /** Tune to a station by index (used by the question list). */
    tune(index) {
      touched = true;
      tuneTo(stations[index].angle, 1.2);
    },
    enter() {
      if (!started) start();
      active = true;
      tuneTo(stations[0].angle, 2.2).delay(0.5);
      if (prefersReducedMotion) return;
      auto = setInterval(() => {
        if (!touched) tuneTo(stations[next++ % stations.length].angle);
      }, 7000);
    },
    leave() {
      active = false;
      clearInterval(auto);
    },
  };
}
