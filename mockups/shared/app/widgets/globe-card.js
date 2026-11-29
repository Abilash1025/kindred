import { createGlobe, ROUTES } from '../../globe.js';
import { gsap, prefersReducedMotion } from '../../core.js';

export function globeMarkup() {
  return `
    <div class="k-globe" data-widget="globe">
      <canvas class="k-globe__canvas" aria-label="A dotted globe with kind letters travelling between cities"></canvas>
      <div class="k-route-card" aria-live="polite">
        <p class="k-route-card__route" data-route>${ROUTES[0].label}</p>
        <p class="k-route-card__msg" data-msg>${ROUTES[0].msg}</p>
      </div>
    </div>`;
}

/** Dotted WebGL globe (from Constellation) plus a route card that cycles with the arcs. */
export function createGlobeCard(el, { palette } = {}) {
  let globe = null;
  let timer = null;
  let index = 0;
  const card = el.querySelector('.k-route-card');
  const route = el.querySelector('[data-route]');
  const msg = el.querySelector('[data-msg]');

  const next = () => {
    index = (index + 1) % ROUTES.length;
    const update = () => {
      route.textContent = ROUTES[index].label;
      msg.textContent = ROUTES[index].msg;
    };
    if (prefersReducedMotion) {
      update();
      return;
    }
    gsap
      .timeline()
      .to(card, { autoAlpha: 0, y: -8, duration: 0.3, onComplete: update })
      .to(card, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'expo.out' });
  };

  return {
    enter() {
      globe ??= createGlobe(el.querySelector('canvas'), { reducedMotion: prefersReducedMotion, palette });
      timer = setInterval(next, 4200);
    },
    leave() {
      clearInterval(timer);
    },
  };
}
