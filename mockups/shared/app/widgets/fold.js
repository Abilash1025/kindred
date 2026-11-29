import { gsap, prefersReducedMotion } from '../../core.js';

export function foldMarkup({ stamp, greeting, middle, closing }) {
  return `
    <div class="k-fold" data-widget="fold">
      <div class="k-fold__panel k-fold__panel--top">
        <p class="k-fold__stamp"><i class="ph-duotone ph-paper-plane-tilt"></i> <span data-bind-stamp>${stamp}</span></p>
        <p class="k-fold__line" data-bind-greeting>${greeting}</p>
      </div>
      <div class="k-fold__flap" data-fold="1">
        <div class="k-fold__panel k-fold__panel--mid">
          <p class="k-fold__line" data-bind-middle>${middle}</p>
        </div>
        <div class="k-fold__flap" data-fold="2">
          <div class="k-fold__panel k-fold__panel--bot">
            <p class="k-fold__line" data-bind-closing>${closing}</p>
            <span class="k-fold__seal"><i class="ph-duotone ph-heart"></i></span>
          </div>
        </div>
      </div>
    </div>`;
}

/** A letter folded in three that unfolds panel by panel; refolds on leave, replays on click. */
export function createFold(el) {
  const outer = el.querySelector('[data-fold="1"]');
  const inner = el.querySelector('[data-fold="2"]');
  const mid = outer.querySelector('.k-fold__panel--mid');
  const bot = inner.querySelector('.k-fold__panel--bot');
  const seal = el.querySelector('.k-fold__seal');

  const shade = (fold, panel) => () => {
    const angle = Number(gsap.getProperty(fold, 'rotationX'));
    panel.style.setProperty('--shade', Math.abs(Math.sin((angle * Math.PI) / 180)).toFixed(3));
  };

  const tl = gsap
    .timeline({ paused: true })
    .fromTo(outer, { rotationX: 178 }, { rotationX: 0, duration: 1.1, ease: 'power2.inOut', onUpdate: shade(outer, mid) })
    .fromTo(mid.children, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 0.6)
    .fromTo(inner, { rotationX: 176 }, { rotationX: 0, duration: 1.1, ease: 'power2.inOut', onUpdate: shade(inner, bot) }, 1)
    .fromTo(bot.children, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 1.6)
    .fromTo(seal, { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(3)' }, 1.8);

  let played = false;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting || played) return;
      played = true;
      if (prefersReducedMotion) tl.progress(1);
      else tl.play(0);
    },
    { threshold: 0.4 },
  );

  el.addEventListener('click', () => {
    if (!tl.isActive()) tl.restart();
  });

  return {
    enter: () => {
      tl.progress(0).pause();
      io.observe(el);
    },
    leave: () => {
      io.unobserve(el);
      played = false;
    },
  };
}
