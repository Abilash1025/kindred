import { gsap, initSmoothScroll, prefersReducedMotion, ScrollTrigger } from '../core.js';
import { magnetic } from '../fx.js';
import { mountSwitcher } from '../switcher.js';
import { LETTERS, NOTES, SAVED } from '../app/content.js';
import { createEnvelope, envelopeMarkup } from '../app/widgets/envelope.js';
import { createFold, foldMarkup } from '../app/widgets/fold.js';
import { createGlobeCard, globeMarkup } from '../app/widgets/globe-card.js';
import { createNotes, notesMarkup } from '../app/widgets/notes.js';
import { createSwing, swingMarkup } from '../app/widgets/swing.js';
import { createComposer } from './composer.js';
import { createGive, createMood } from './kindness.js';
import { createDeck, letterById, openLetter } from './letters.js';
import { createMailbox } from './mailbox.js';
import { wireTrust } from './trust.js';
import { registerLenis } from './ui.js';
import { createWorld } from './world.js';

/** Widgets with enter/leave run only while near the viewport. */
function lazy(el, widget) {
  const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? widget.enter() : widget.leave()), { rootMargin: '120px' });
  io.observe(el);
}

const savedItems = () => SAVED.map((s) => ({ title: `“${s.text}”`, tag: s.kind, text: `— ${s.from}` }));

function factory(kind, el, opts) {
  switch (kind) {
    case 'deck':
      return createDeck(el);
    case 'composer':
      return createComposer(el, { compact: el.dataset.compact === 'true', onSend: opts.onLetter });
    case 'mood':
      return createMood(el, { onAsk: opts.onAskKindness });
    case 'give':
      return createGive(el, { onGive: opts.onGive });
    case 'world':
      return createWorld(el, { onAsk: opts.onQuestion });
    case 'mailbox':
      return createMailbox(el);
    case 'saved':
      el.innerHTML = swingMarkup(savedItems(), { label: 'Saved' });
      return lazy(el, createSwing(el.firstElementChild));
    case 'envelope':
      el.innerHTML = envelopeMarkup(letterById(el.dataset.letter) ?? LETTERS[1]);
      return lazy(el, createEnvelope(el.firstElementChild));
    case 'fold':
      el.innerHTML = foldMarkup({
        stamp: el.dataset.stamp ?? 'Kyoto → anywhere',
        greeting: 'To whoever opens this,',
        middle: 'It is raining quietly in Kyoto. Take one unhurried step tomorrow; you do not have to solve your entire life tonight.',
        closing: 'With warmth, someone listening to the rain',
      });
      return lazy(el, createFold(el.firstElementChild));
    case 'notes':
      el.innerHTML = notesMarkup(NOTES, el.innerHTML);
      return lazy(el, createNotes(el.firstElementChild));
    case 'globe':
      el.innerHTML = globeMarkup();
      return lazy(el, createGlobeCard(el.firstElementChild, { palette: opts.globe }));
    default:
      throw new Error(`Unknown kind component: ${kind}`);
  }
}

/** Mounts every un-mounted [data-kind] element inside root. */
export function mountIn(root, opts = {}) {
  root.querySelectorAll('[data-kind]:not([data-mounted])').forEach((el) => {
    el.dataset.mounted = '';
    factory(el.dataset.kind, el, opts);
  });
}

/** Highlights the pill-nav link for the section currently in view. */
export function scrollSpy(nav) {
  const links = [...nav.querySelectorAll('a[href^="#"]')].filter((a) => /^#[A-Za-z]/.test(a.getAttribute('href')));
  const sections = new Map();
  links.forEach((link) => {
    const section = document.querySelector(link.getAttribute('href'));
    if (section) sections.set(section, link);
  });
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const active = sections.get(entry.target);
        links.forEach((l) => l.classList.toggle('is-active', l === active));
      });
    },
    { rootMargin: '-40% 0px -55% 0px' },
  );
  sections.forEach((_, section) => io.observe(section));
}

/** [data-rise] children fade up as their section scrolls in. */
export function reveals(root = document) {
  if (prefersReducedMotion) return;
  root.querySelectorAll('[data-rise]').forEach((el) => {
    gsap.from(el, { y: 40, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
}

/**
 * Boots a single-page Kindred mockup.
 * @param {object} opts
 * @param {object} [opts.globe] globe palette
 * @param {(draft: object) => void} [opts.onLetter]
 * @param {(req: object) => void} [opts.onAskKindness]
 * @param {(gift: object) => void} [opts.onGive]
 * @param {(q: object) => void} [opts.onQuestion]
 */
export function mountKind(opts = {}) {
  registerLenis(initSmoothScroll());
  mountIn(document, opts);
  wireTrust();
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open-letter]');
    if (!trigger) return;
    const letter = letterById(trigger.dataset.openLetter);
    if (!letter) throw new Error(`No letter with id ${trigger.dataset.openLetter}`);
    openLetter(letter);
  });
  const nav = document.querySelector('[data-spy]');
  if (nav) scrollSpy(nav);
  mountSwitcher();
  document.fonts.ready.then(() => {
    reveals();
    magnetic();
    ScrollTrigger.refresh();
  });
}
