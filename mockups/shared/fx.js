import { gsap, ScrollTrigger, prefersReducedMotion } from './core.js';

export const canHover = window.matchMedia('(hover: hover)').matches;

/** Elements with [data-magnetic] drift toward the pointer and spring back. */
export function magnetic(selector = '[data-magnetic]') {
  if (!canHover || prefersReducedMotion) return;
  document.querySelectorAll(selector).forEach((el) => {
    const strength = Number(el.dataset.strength ?? 0.3);
    const toX = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    const toY = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (event) => {
      const rect = el.getBoundingClientRect();
      toX((event.clientX - rect.left - rect.width / 2) * strength);
      toY((event.clientY - rect.top - rect.height / 2) * strength);
    });
    el.addEventListener('pointerleave', () => {
      toX(0);
      toY(0);
    });
  });
}

/** Writes --mx / --my (px) on each element so CSS can paint a spotlight that follows the pointer. */
export function spotlight(selector = '[data-spotlight]') {
  if (!canHover) return;
  document.querySelectorAll(selector).forEach((el) => {
    el.addEventListener('pointermove', (event) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      el.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}

/** Stretches / skews targets based on scroll velocity, then settles. */
export function velocityStretch(selector, { skew = 6, stretch = 0.25 } = {}) {
  if (prefersReducedMotion) return;
  const targets = gsap.utils.toArray(selector);
  if (!targets.length) return;
  const setSkew = gsap.quickTo(targets, 'skewY', { duration: 0.5, ease: 'power3' });
  const setScale = gsap.quickTo(targets, 'scaleY', { duration: 0.5, ease: 'power3' });
  ScrollTrigger.create({
    onUpdate: (self) => {
      const v = gsap.utils.clamp(-1, 1, self.getVelocity() / 2500);
      setSkew(v * skew);
      setScale(1 + Math.abs(v) * stretch);
    },
  });
}

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz♡✶·';

/** Scrambles an element's text into `finalText`, resolving left to right. */
export function scrambleTo(el, finalText, duration = 0.9) {
  if (prefersReducedMotion) {
    el.textContent = finalText;
    return gsap.timeline();
  }
  const state = { p: 0 };
  return gsap.to(state, {
    p: 1,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      const solved = Math.floor(state.p * finalText.length);
      let out = finalText.slice(0, solved);
      for (let i = solved; i < finalText.length; i++) {
        out += finalText[i] === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      el.textContent = out;
    },
    onComplete: () => (el.textContent = finalText),
  });
}

/** Animates [data-count] numbers when they scroll into view. */
export function countUp(selector = '[data-count]') {
  document.querySelectorAll(selector).forEach((el) => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix ?? '';
    if (prefersReducedMotion) {
      el.textContent = `${target.toLocaleString()}${suffix}`;
      return;
    }
    const state = { value: 0 };
    gsap.to(state, {
      value: target,
      duration: 2,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
      onUpdate: () => (el.textContent = `${Math.round(state.value).toLocaleString()}${suffix}`),
    });
  });
}

/** Simple "rise in" reveal for groups of elements. */
export function rise(selector, trigger, vars = {}) {
  if (prefersReducedMotion) return;
  gsap.from(selector, {
    y: 50,
    autoAlpha: 0,
    stagger: 0.1,
    duration: 1.1,
    ease: 'expo.out',
    scrollTrigger: { trigger: trigger ?? selector, start: 'top 82%' },
    ...vars,
  });
}
