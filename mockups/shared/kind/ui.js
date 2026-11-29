import { gsap, prefersReducedMotion } from '../core.js';

export const icon = (name, cls = '') => `<i class="ph-duotone ph-${name} ${cls}" aria-hidden="true"></i>`;

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

let lenis = null;
export function registerLenis(instance) {
  lenis = instance;
}

/** Scrolls an element into view, through Lenis when smooth scrolling is active. */
export function scrollToEl(el, offset = -100) {
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.1 });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
}

/* ───────── toast ───────── */
let toastEl = null;
let toastTimer = 0;

export function toast(message, ic = 'heart') {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'kd-toast';
    toastEl.setAttribute('role', 'status');
    document.body.append(toastEl);
  }
  toastEl.innerHTML = `${icon(ic)}<span>${esc(message)}</span>`;
  toastEl.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 3600);
}

/* ───────── sheet (modal on desktop, bottom sheet on phones) ───────── */
let sheet = null;
let lastFocus = null;
let onSheetClose = null;

function ensureSheet() {
  if (sheet) return sheet;
  sheet = document.createElement('div');
  sheet.className = 'kd-sheet';
  sheet.hidden = true;
  sheet.setAttribute('data-lenis-prevent', '');
  sheet.innerHTML = `
    <div class="kd-sheet__scrim" data-close></div>
    <div class="kd-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="kd-sheet-title">
      <div class="kd-sheet__grip" aria-hidden="true"><span></span></div>
      <button class="kd-sheet__close" type="button" data-close aria-label="Close">${icon('x')}</button>
      <div class="kd-sheet__body"></div>
    </div>`;
  document.body.append(sheet);
  sheet.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) closeSheet();
  });
  wireGrip(sheet.querySelector('.kd-sheet__grip'), sheet.querySelector('.kd-sheet__panel'));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sheet.hidden) closeSheet();
  });
  return sheet;
}

/** Phones: drag the grip down to dismiss the bottom sheet. */
function wireGrip(grip, panel) {
  let startY = null;
  grip.addEventListener('pointerdown', (event) => {
    startY = event.clientY;
    grip.setPointerCapture(event.pointerId);
  });
  grip.addEventListener('pointermove', (event) => {
    if (startY === null) return;
    gsap.set(panel, { y: Math.max(0, event.clientY - startY) });
  });
  const end = (event) => {
    if (startY === null) return;
    const dragged = event.clientY - startY;
    startY = null;
    if (dragged > 110) closeSheet();
    else gsap.to(panel, { y: 0, duration: 0.35, ease: 'expo.out' });
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

export function openSheet(html, { onMount, onClose, wide = false } = {}) {
  const root = ensureSheet();
  const body = root.querySelector('.kd-sheet__body');
  const panel = root.querySelector('.kd-sheet__panel');
  lastFocus = document.activeElement;
  onSheetClose = onClose ?? null;
  body.innerHTML = html;
  panel.classList.toggle('kd-sheet__panel--wide', wide);
  root.hidden = false;
  document.documentElement.classList.add('kd-locked');
  lenis?.stop();
  body.scrollTop = 0;
  gsap.set(panel, { y: 0 });
  if (!prefersReducedMotion) {
    gsap.fromTo(root.querySelector('.kd-sheet__scrim'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 });
    gsap.fromTo(panel, { y: 70, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'expo.out' });
  }
  onMount?.(body);
  panel.querySelector('.kd-sheet__close').focus({ preventScroll: true });
}

export function closeSheet() {
  if (!sheet || sheet.hidden) return;
  const finish = () => {
    sheet.hidden = true;
    sheet.querySelector('.kd-sheet__body').innerHTML = '';
    document.documentElement.classList.remove('kd-locked');
    lenis?.start();
    onSheetClose?.();
    onSheetClose = null;
    lastFocus?.focus?.({ preventScroll: true });
  };
  if (prefersReducedMotion) {
    finish();
    return;
  }
  gsap.to(sheet.querySelector('.kd-sheet__scrim'), { autoAlpha: 0, duration: 0.3 });
  gsap.to(sheet.querySelector('.kd-sheet__panel'), { y: 50, autoAlpha: 0, duration: 0.35, ease: 'power2.in', onComplete: finish });
}

/* ───────── little celebrations ───────── */
export function burst(target, { count = 10, ic = 'heart' } = {}) {
  if (prefersReducedMotion || !target) return;
  const rect = target.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'kd-burst';
    piece.innerHTML = icon(ic);
    piece.style.left = `${rect.left + rect.width / 2}px`;
    piece.style.top = `${rect.top + rect.height / 2}px`;
    document.body.append(piece);
    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 80;
    gsap.fromTo(
      piece,
      { scale: 0.3, x: 0, y: 0, autoAlpha: 1 },
      {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance - 40,
        scale: gsap.utils.random(0.7, 1.3),
        rotation: gsap.utils.random(-50, 50),
        autoAlpha: 0,
        duration: gsap.utils.random(0.8, 1.3),
        ease: 'power2.out',
        onComplete: () => piece.remove(),
      },
    );
  }
}

/** Flies an element away like a paper plane, then resolves. */
export function flyAway(el, { direction = 1 } = {}) {
  if (prefersReducedMotion) return Promise.resolve();
  return new Promise((resolve) => {
    gsap
      .timeline({ onComplete: resolve })
      .to(el, { scale: 0.92, rotation: -3 * direction, duration: 0.25, ease: 'power2.out' })
      .to(el, { x: `${60 * direction}vw`, y: '-40vh', rotation: 24 * direction, scale: 0.3, autoAlpha: 0, duration: 0.9, ease: 'power3.in' });
  });
}

/** A gentle "not yet" wiggle plus a handwritten hint. */
export function nudge(el, hintEl, message) {
  if (hintEl) {
    hintEl.textContent = message;
    hintEl.hidden = false;
  }
  if (prefersReducedMotion) return;
  gsap.fromTo(el, { x: 0 }, { keyframes: { x: [-8, 8, -5, 5, 0] }, duration: 0.45, ease: 'power1.inOut' });
}

/** Single-select group of aria-pressed buttons. Returns a getter for the current value. */
export function pressGroup(container, selector, onChange) {
  let value = container.querySelector(`${selector}[aria-pressed="true"]`)?.dataset.value ?? null;
  container.addEventListener('click', (event) => {
    const button = event.target.closest(selector);
    if (!button || !container.contains(button)) return;
    container.querySelectorAll(selector).forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    value = button.dataset.value;
    onChange?.(value, button);
  });
  return () => value;
}
