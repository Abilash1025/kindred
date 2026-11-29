import { gsap, prefersReducedMotion } from '../../core.js';
import { canHover } from '../../fx.js';

/** Hand-placed positions (percent of the field) around the centre copy. */
const SPOTS = [
  [20, 10, -4],
  [64, 8, 3],
  [5, 34, 2],
  [83, 30, -3],
  [7, 66, -2],
  [84, 66, 3],
  [26, 86, 2],
  [63, 88, -3],
];

export function notesMarkup(notes, center) {
  const items = notes
    .slice(0, SPOTS.length)
    .map(
      (n, i) => `
      <article class="k-note k-note--${(i % 5) + 1}" style="--x:${SPOTS[i][0]}%; --y:${SPOTS[i][1]}%; --r:${SPOTS[i][2]}deg" data-depth="${0.4 + (i % 3) * 0.3}">
        <p>${n.text}</p>
        <small>— ${n.from}</small>
      </article>`,
    )
    .join('');
  return `<div class="k-notes" data-widget="notes"><div class="k-notes__center">${center}</div>${items}</div>`;
}

/** Notes drift gently, pop in on entry and parallax away from the pointer. */
export function createNotes(el) {
  const notes = [...el.querySelectorAll('.k-note')];
  const drift = notes.map((note, i) =>
    gsap.to(note, {
      y: gsap.utils.random(-10, 10),
      rotate: `+=${gsap.utils.random(-2, 2)}`,
      duration: gsap.utils.random(2.6, 4),
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: i * 0.2,
      paused: true,
    }),
  );
  const movers = notes.map((note) => ({
    x: gsap.quickTo(note, 'x', { duration: 1, ease: 'power3' }),
    depth: Number(note.dataset.depth),
  }));

  const onMove = (event) => {
    const rect = el.getBoundingClientRect();
    const dx = (event.clientX - rect.left) / rect.width - 0.5;
    movers.forEach((m) => m.x(dx * -40 * m.depth));
  };

  return {
    enter() {
      if (prefersReducedMotion) return;
      gsap.fromTo(notes, { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, stagger: 0.07, duration: 0.8, ease: 'back.out(1.8)', delay: 0.15 });
      drift.forEach((t) => t.play());
      if (canHover) el.addEventListener('pointermove', onMove);
    },
    leave() {
      drift.forEach((t) => t.pause());
      el.removeEventListener('pointermove', onMove);
    },
  };
}
