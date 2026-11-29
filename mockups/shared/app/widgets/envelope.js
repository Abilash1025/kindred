import { SplitText } from 'gsap/SplitText';
import { gsap, prefersReducedMotion } from '../../core.js';

gsap.registerPlugin(SplitText);

export const SEAL_SVG =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" class="seal-a"/><circle cx="20" cy="20" r="13" fill="none" class="seal-b" stroke-width="1"/><path d="M20 27s-7-4.3-7-9a3.9 3.9 0 0 1 7-2.3 3.9 3.9 0 0 1 7 2.3c0 4.7-7 9-7 9Z" class="seal-c"/></svg>';

export function envelopeMarkup(letter, { excerpt = true } = {}) {
  const text = excerpt ? `${letter.body.split('. ').slice(0, 2).join('. ')}.` : letter.body;
  return `
    <div class="k-envelope" data-widget="envelope">
      <div class="k-envelope__back"></div>
      <div class="k-envelope__letter">
        <p class="k-envelope__date">${letter.city} · ${letter.when}</p>
        <p class="k-envelope__text" data-hand>${text}</p>
        <p class="k-envelope__sign">— ${letter.sign}</p>
      </div>
      <div class="k-envelope__front"></div>
      <div class="k-envelope__flap"></div>
      <button class="k-envelope__seal" type="button" aria-label="Open the letter again">${SEAL_SVG}</button>
    </div>`;
}

/** Envelope that unseals, opens its flap and lifts a letter whose handwriting writes itself. */
export function createEnvelope(el) {
  const words = SplitText.create(el.querySelector('[data-hand]'), { type: 'words' }).words;
  const seal = el.querySelector('.k-envelope__seal');
  const flap = el.querySelector('.k-envelope__flap');
  const letter = el.querySelector('.k-envelope__letter');

  const tl = gsap
    .timeline({ paused: true })
    .to(seal, { scale: 0, rotate: -90, autoAlpha: 0, duration: 0.45, ease: 'back.in(2)' })
    .to(flap, { rotateX: 180, duration: 0.9, ease: 'power2.inOut' })
    .set(flap, { zIndex: 1 })
    .to(letter, { yPercent: -58, duration: 1.1, ease: 'power3.out' })
    .from(words, { autoAlpha: 0, y: 5, filter: 'blur(3px)', stagger: 0.045, duration: 0.35 }, '-=0.5');

  let played = false;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !played) {
        played = true;
        if (prefersReducedMotion) tl.progress(1);
        else tl.delay(0.3).play(0);
      }
    },
    { threshold: 0.45 },
  );

  el.addEventListener('click', () => {
    if (tl.isActive()) return;
    tl.delay(0).restart();
  });

  return {
    enter: () => io.observe(el),
    leave: () => {
      io.unobserve(el);
      played = false;
      tl.pause(0);
    },
  };
}
