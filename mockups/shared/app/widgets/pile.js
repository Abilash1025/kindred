import Matter from 'matter-js';
import { gsap, prefersReducedMotion } from '../../core.js';
import { canHover } from '../../fx.js';
import { onScrollVelocity } from '../motion.js';

const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Query, Events } = Matter;

const ROUND_ICONS = ['heart', 'sun', 'flower-lotus', 'globe-hemisphere-west', 'envelope-simple'];
const MAX_BODIES = 36;

export function pileMarkup({ dropLabel = 'Drop a kindness', count = true } = {}) {
  return `
    <div class="k-pile" data-widget="pile">
      <div class="k-pile__bodies" aria-hidden="true"></div>
      <div class="k-pile__ui">
        <button class="k-btn k-btn--ghost" type="button" data-drop><i class="ph-duotone ph-plus-circle"></i> ${dropLabel}</button>
        ${count ? '<span class="k-pile__count"><b data-count-live>0</b> kind words in the pile</span>' : ''}
      </div>
      <p class="k-pile__hint"><i class="ph-duotone ph-hand-grabbing"></i> ${canHover ? 'Grab and throw them' : 'Tap a word to flick it'}</p>
    </div>`;
}

/** Matter.js pile of DOM word pills that fall, collide and can be thrown. */
export function createPile(el, { words, total }) {
  const layer = el.querySelector('.k-pile__bodies');
  const counter = el.querySelector('[data-count-live]');
  const isSmall = window.matchMedia('(max-width: 900px)').matches;
  const engine = Engine.create({ gravity: { x: 0, y: 1.1 } });
  const items = [];
  let walls = [];
  let started = false;
  let running = false;
  let visible = false;
  let dropIndex = 0;

  const buildWalls = () => {
    Composite.remove(engine.world, walls);
    const w = el.clientWidth;
    const h = el.clientHeight;
    const opts = { isStatic: true, friction: 0.6 };
    walls = [
      Bodies.rectangle(w / 2, h + 60, w * 3, 120, opts),
      Bodies.rectangle(-60, h / 2, 120, h * 6, opts),
      Bodies.rectangle(w + 60, h / 2, 120, h * 6, opts),
    ];
    Composite.add(engine.world, walls);
  };

  const spawn = (index, { y = -100 } = {}) => {
    const node = document.createElement('div');
    const w = el.clientWidth;
    const scale = isSmall ? 0.72 : 1;
    const tone = (index % 5) + 1;
    let body;

    if (index % 5 === 4) {
      const size = Math.round(80 * scale);
      node.className = `k-body k-body--round k-tone--${tone}`;
      node.style.width = node.style.height = `${size}px`;
      node.innerHTML = `<i class="ph-duotone ph-${ROUND_ICONS[index % ROUND_ICONS.length]}"></i>`;
      layer.append(node);
      body = Bodies.circle(gsap.utils.random(w * 0.15, w * 0.85), y, size / 2, { restitution: 0.55, friction: 0.3 });
    } else {
      const serif = index % 3 === 2;
      node.className = `k-body k-body--pill k-tone--${tone}${serif ? ' k-body--serif' : ''}`;
      node.textContent = words[index % words.length];
      node.style.height = `${Math.round(60 * scale)}px`;
      node.style.fontSize = `${Math.round((serif ? 28 : 22) * scale)}px`;
      layer.append(node);
      const bh = node.offsetHeight;
      body = Bodies.rectangle(gsap.utils.random(w * 0.15, w * 0.85), y, node.offsetWidth, bh, {
        chamfer: { radius: bh / 2 },
        restitution: 0.35,
        friction: 0.4,
        angle: gsap.utils.random(-0.5, 0.5),
      });
    }

    Composite.add(engine.world, body);
    items.push({ node, body, w: node.offsetWidth, h: node.offsetHeight });
    if (items.length > MAX_BODIES) {
      const old = items.shift();
      Composite.remove(engine.world, old.body);
      gsap.to(old.node, { scale: 0, duration: 0.3, onComplete: () => old.node.remove() });
    }
    if (counter) counter.textContent = String(items.length);
    return body;
  };

  const render = () => {
    for (const { node, body, w, h } of items) {
      node.style.transform = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad)`;
    }
  };

  const tick = (_, delta) => {
    if (!running || !visible) return;
    Engine.update(engine, Math.min(delta, 32));
    render();
  };

  const start = () => {
    started = true;
    buildWalls();
    const count = isSmall ? Math.round(total * 0.6) : total;
    if (prefersReducedMotion) {
      for (let i = 0; i < count; i++) spawn(i, { y: -100 - i * 90 });
      for (let i = 0; i < 600; i++) Engine.update(engine, 1000 / 60);
      render();
    } else {
      for (let i = 0; i < count; i++) gsap.delayedCall(0.3 + i * 0.14, () => spawn(i));
    }
    dropIndex = count;

    if (canHover) {
      const mouse = Mouse.create(el);
      mouse.element.removeEventListener('wheel', mouse.mousewheel);
      mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);
      const constraint = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.18, render: { visible: false } } });
      Composite.add(engine.world, constraint);
      Events.on(constraint, 'startdrag', () => el.classList.add('is-dragging'));
      Events.on(constraint, 'enddrag', () => el.classList.remove('is-dragging'));
    } else {
      el.addEventListener('pointerdown', (event) => {
        const rect = el.getBoundingClientRect();
        const hit = Query.point(
          items.map((i) => i.body),
          { x: event.clientX - rect.left, y: event.clientY - rect.top },
        )[0];
        if (hit) Body.setVelocity(hit, { x: gsap.utils.random(-6, 6), y: -18 });
      });
    }

    el.querySelector('[data-drop]').addEventListener('click', () => {
      const body = spawn(dropIndex++, { y: -80 });
      Body.setVelocity(body, { x: gsap.utils.random(-4, 4), y: 6 });
    });

    let resizeTimer;
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(buildWalls, 150);
    }).observe(el);

    new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(el);

    let last = 0;
    onScrollVelocity((v) => {
      const speed = Math.abs(v);
      const now = performance.now();
      if (!running || !visible || speed < 400 || now - last < 180) return;
      last = now;
      const kick = Math.min(speed / 2500, 1);
      items.forEach(({ body }) => Body.setVelocity(body, { x: body.velocity.x + gsap.utils.random(-3, 3) * kick, y: -14 * kick }));
    });

    gsap.ticker.add(tick);
  };

  return {
    enter() {
      running = true;
      visible = true;
      if (!started) start();
    },
    leave() {
      running = false;
    },
  };
}
