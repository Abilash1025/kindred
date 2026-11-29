import { gsap, prefersReducedMotion } from '../core.js';

const listeners = new Set();
let lastY = window.scrollY;
let lastT = performance.now();

window.addEventListener(
  'scroll',
  () => {
    const now = performance.now();
    const dt = Math.max(now - lastT, 1);
    const velocity = ((window.scrollY - lastY) / dt) * 1000;
    lastY = window.scrollY;
    lastT = now;
    listeners.forEach((fn) => fn(velocity));
  },
  { passive: true },
);

/** Subscribe to window scroll velocity in px/s (positive = scrolling down). */
export function onScrollVelocity(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Reveal `[data-rise]` children of a view as they scroll into sight. Returns a cleanup. */
export function revealIn(view) {
  const targets = [...view.querySelectorAll('[data-rise]')];
  if (prefersReducedMotion || !targets.length) return () => {};
  gsap.set(targets, { autoAlpha: 0, y: 36 });
  const io = new IntersectionObserver(
    (entries) => {
      const shown = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      if (!shown.length) return;
      shown.forEach((t) => io.unobserve(t));
      gsap.to(shown, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08 });
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  targets.forEach((t) => io.observe(t));
  return () => io.disconnect();
}
