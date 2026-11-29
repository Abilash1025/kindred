import { gsap, prefersReducedMotion } from '../../core.js';
import { onScrollVelocity } from '../motion.js';

/**
 * Cards hanging from a rail. Each item: { title, text, icon, href?, tag?, attrs? }.
 * Items with href render as links; otherwise as buttons (selectable).
 */
export function swingMarkup(items, { label = '', selectable = false } = {}) {
  const cards = items
    .map((item, i) => {
      const tag = item.href ? 'a' : 'button';
      const attrs = item.href ? `href="#${item.href}"` : `type="button" ${selectable ? 'aria-pressed="false"' : ''}`;
      return `
      <div class="k-hang" data-swing style="--i:${i}">
        <span class="k-hang__string" aria-hidden="true"></span>
        <${tag} class="k-hang__card k-tone--${(i % 5) + 1}" ${attrs} ${item.attrs ?? ''}>
          ${item.icon ? `<i class="ph-duotone ph-${item.icon} k-hang__icon"></i>` : ''}
          ${item.tag ? `<span class="k-hang__tag">${item.tag}</span>` : ''}
          <strong class="k-hang__title">${item.title}</strong>
          ${item.text ? `<span class="k-hang__text">${item.text}</span>` : ''}
          ${item.href ? '<span class="k-hang__go"><i class="ph-duotone ph-arrow-right"></i></span>' : ''}
        </${tag}>
      </div>`;
    })
    .join('');
  return `<div class="k-swing" data-widget="swing" ${label ? `aria-label="${label}"` : ''}>${cards}</div>`;
}

/** Damped-spring swing driven by scroll velocity and pointer movement. */
export function createSwing(el) {
  const cards = [...el.querySelectorAll('[data-swing]')].map((node, i) => ({ node, angle: 0, vel: 0, k: 0.035 + (i % 4) * 0.006 }));
  let active = false;

  if (!prefersReducedMotion) {
    cards.forEach((c) => {
      c.node.addEventListener('pointermove', (e) => {
        c.vel += gsap.utils.clamp(-0.6, 0.6, e.movementX * 0.03);
      });
    });
    onScrollVelocity((v) => {
      if (!active) return;
      const push = gsap.utils.clamp(-1.2, 1.2, v / 1500);
      cards.forEach((c) => (c.vel += push * 0.4));
    });
  }

  const tick = () => {
    cards.forEach((c) => {
      c.vel += -c.k * c.angle;
      c.vel *= 0.96;
      c.angle += c.vel;
      c.node.style.transform = `rotate(${c.angle.toFixed(3)}deg)`;
    });
  };

  return {
    enter() {
      if (prefersReducedMotion || active) return;
      active = true;
      cards.forEach((c, i) => (c.vel = (i % 2 ? -1 : 1) * 1.6));
      gsap.ticker.add(tick);
    },
    leave() {
      active = false;
      gsap.ticker.remove(tick);
    },
  };
}
