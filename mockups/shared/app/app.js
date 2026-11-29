import { gsap, initSmoothScroll, prefersReducedMotion } from '../core.js';
import { magnetic } from '../fx.js';
import { mountSwitcher } from '../switcher.js';
import { LETTERS, PILE_WORDS, QUESTIONS, ROUTES, STATIONS, SUBTABS } from './content.js';
import { revealIn } from './motion.js';
import { letterDetail, questionDetail, renderViews } from './views.js';
import { createEnvelope } from './widgets/envelope.js';
import { createFold } from './widgets/fold.js';
import { createGlobeCard } from './widgets/globe-card.js';
import { createNotes } from './widgets/notes.js';
import { createPile } from './widgets/pile.js';
import { createRadio } from './widgets/radio.js';
import { createSwing } from './widgets/swing.js';

const DYNAMIC = new Set(['letter-detail', 'question-detail']);

function matchRoute(path) {
  for (const route of ROUTES) {
    if (!route.path.includes(':')) {
      if (route.path === path) return { route, params: {} };
      continue;
    }
    const base = route.path.replace('/:id', '');
    const rest = path.startsWith(`${base}/`) ? path.slice(base.length + 1) : '';
    if (rest && !rest.includes('/')) return { route, params: { id: rest } };
  }
  return null;
}

/**
 * Boots a full-product mockup.
 * @param {object} opts
 * @param {'envelope'|'globe'|'pile'|'fold'|'radio'} opts.hero  home hero composition
 * @param {string} opts.brand      wordmark HTML for the hero
 * @param {string} opts.tagline    hero support line HTML
 * @param {object} [opts.globe]    palette overrides for the WebGL globe
 * @param {(from: Element|null, to: Element) => gsap.core.Timeline} [opts.transition]
 * @param {(state: {route: object, params: object}) => void} [opts.onRoute]
 */
export function createApp(opts) {
  const root = document.querySelector('[data-app]');
  if (!root) throw new Error('createApp: missing [data-app] root element');
  root.innerHTML = renderViews(opts);

  const lenis = initSmoothScroll();
  mountSwitcher();
  const instances = new Map();
  const cleanups = new Map();
  let current = null;

  const factories = {
    envelope: (el) => createEnvelope(el),
    notes: (el) => createNotes(el),
    globe: (el) => createGlobeCard(el, { palette: opts.globe }),
    pile: (el) => createPile(el, { words: PILE_WORDS, total: Number(el.closest('[data-pile-total]')?.dataset.pileTotal ?? 18) }),
    swing: (el) => createSwing(el),
    fold: (el) => createFold(el),
    radio: (el) => {
      const view = el.closest('[data-view]');
      const cards = [...view.querySelectorAll('[data-station]')];
      return createRadio(el, {
        stations: STATIONS,
        onTune: (_, index) => cards.forEach((c) => c.classList.toggle('is-tuned', Number(c.dataset.station) === index % QUESTIONS.length)),
      });
    },
  };

  const widgetsOf = (view) =>
    [...view.querySelectorAll('[data-widget]')].map((el) => {
      if (!instances.has(el)) {
        const make = factories[el.dataset.widget];
        if (!make) throw new Error(`Unknown widget "${el.dataset.widget}"`);
        instances.set(el, make(el));
      }
      return instances.get(el);
    });

  const toast = (() => {
    const el = document.createElement('div');
    el.className = 'k-toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
    let timer;
    return (message) => {
      el.textContent = message;
      el.classList.add('is-on');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('is-on'), 3200);
    };
  })();

  function wire(view) {
    if (view.dataset.wired) return;
    view.dataset.wired = 'true';

    view.querySelectorAll('[data-filter-group]').forEach((group) => {
      const name = group.dataset.filterGroup;
      const items = view.querySelector(`[data-filter-items="${name}"]`);
      const empty = view.querySelector(`[data-filter-empty="${name}"]`);
      group.addEventListener('click', (event) => {
        const chip = event.target.closest('.k-chip');
        if (!chip) return;
        group.querySelectorAll('.k-chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        if (!items) return;
        const value = chip.dataset.filter;
        let shown = 0;
        items.querySelectorAll('[data-cat]').forEach((card) => {
          const match = value === '*' || card.dataset.cat === value;
          card.hidden = !match;
          if (match) shown += 1;
        });
        if (empty) empty.hidden = shown > 0;
      });
    });

    view.querySelectorAll('.k-seg').forEach((seg) =>
      seg.addEventListener('click', (event) => {
        const b = event.target.closest('.k-seg__btn');
        if (!b) return;
        seg.querySelectorAll('.k-seg__btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      }),
    );

    view.querySelectorAll('.k-swing').forEach((swing) =>
      swing.addEventListener('click', (event) => {
        const card = event.target.closest('button.k-hang__card[aria-pressed]');
        if (!card) return;
        swing.querySelectorAll('button.k-hang__card').forEach((c) => c.setAttribute('aria-pressed', String(c === card)));
      }),
    );

    view.querySelectorAll('[data-bind]').forEach((input) => {
      const target = view.querySelector(`[data-bind-${input.dataset.bind}]`);
      if (!target) return;
      input.addEventListener('input', () => {
        target.textContent = input.value.trim() || '…';
      });
    });

    view.querySelectorAll('.k-requests').forEach((list) =>
      list.addEventListener('click', (event) => {
        const req = event.target.closest('.k-request');
        if (!req) return;
        list.querySelectorAll('.k-request').forEach((r) => {
          r.classList.toggle('is-selected', r === req);
          r.setAttribute('aria-pressed', String(r === req));
        });
      }),
    );

    const gentleInput = view.querySelector('[data-gentle-input]');
    if (gentleInput) {
      const meter = view.querySelector('[data-gentle-meter]');
      const label = view.querySelector('[data-gentle-label]');
      const check = () => {
        const length = gentleInput.value.trim().length;
        const score = Math.min(length / 60, 1);
        meter.style.setProperty('--score', score.toFixed(2));
        label.textContent = length === 0 ? 'Start typing — we’ll check it feels kind' : score < 1 ? 'Sounds gentle so far…' : 'Feels kind. Ready to send.';
      };
      gentleInput.addEventListener('input', check);
      view.querySelectorAll('[data-suggest]').forEach((chip) =>
        chip.addEventListener('click', () => {
          gentleInput.value = `${gentleInput.value} ${chip.textContent}`.trim();
          check();
        }),
      );
    }

    view.querySelectorAll('[data-tabs]').forEach((tabs) =>
      tabs.addEventListener('click', (event) => {
        const tab = event.target.closest('[data-tab-target]');
        if (!tab) return;
        tabs.querySelectorAll('[data-tab-target]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        view.querySelectorAll('[data-tab-panel]').forEach((p) => (p.hidden = p.dataset.tabPanel !== tab.dataset.tabTarget));
      }),
    );

    view.querySelectorAll('[data-key-reveal]').forEach((b) =>
      b.addEventListener('click', () => {
        const key = view.querySelector('[data-key]');
        const showing = key.textContent === key.dataset.real;
        key.textContent = showing ? 'KND-••••-••••-••••-••••' : key.dataset.real;
        b.querySelector('span').textContent = showing ? 'Reveal' : 'Hide';
      }),
    );

    view.querySelectorAll('[data-scroll-to]').forEach((link) =>
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const target = document.getElementById(link.dataset.scrollTo);
        if (!target) return;
        if (lenis) lenis.scrollTo(target, { offset: -110 });
        else target.scrollIntoView({ behavior: 'smooth' });
      }),
    );

    view.addEventListener('click', (event) => {
      const toggler = event.target.closest('[data-toggle-label]');
      if (toggler) {
        const on = toggler.getAttribute('aria-pressed') !== 'true';
        toggler.setAttribute('aria-pressed', String(on));
        const span = toggler.querySelector('span');
        if (span) {
          toggler.dataset.offLabel ??= span.textContent;
          span.textContent = on ? toggler.dataset.toggleLabel : toggler.dataset.offLabel;
        }
      }
      const revealer = event.target.closest('[data-reveal]');
      if (revealer) {
        const panel = view.querySelector(`[data-reveal-panel="${revealer.dataset.reveal}"]`);
        if (panel) {
          panel.hidden = !panel.hidden;
          if (!panel.hidden && !prefersReducedMotion) gsap.from(panel, { autoAlpha: 0, y: 14, duration: 0.5, ease: 'expo.out' });
        }
      }
      const toaster = event.target.closest('[data-toast]');
      if (toaster) toast(toaster.dataset.toast);
    });

    const counters = view.querySelectorAll('[data-count]');
    const io = new IntersectionObserver((entries) =>
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        io.unobserve(target);
        const total = Number(target.dataset.count);
        const state = { value: prefersReducedMotion ? total : 0 };
        gsap.to(state, {
          value: total,
          duration: prefersReducedMotion ? 0 : 2,
          ease: 'expo.out',
          onUpdate: () => (target.textContent = Math.round(state.value).toLocaleString()),
        });
      }),
    );
    counters.forEach((c) => io.observe(c));
  }

  function renderDynamic(view, route, params) {
    if (route.id === 'letter-detail') {
      const letter = LETTERS.find((l) => l.id === params.id) ?? LETTERS[1];
      view.innerHTML = letterDetail(letter);
    } else if (route.id === 'question-detail') {
      const question = QUESTIONS.find((q) => q.id === params.id) ?? QUESTIONS[0];
      view.innerHTML = questionDetail(question);
    }
    delete view.dataset.wired;
  }

  function syncNav(route, path) {
    document.querySelectorAll('[data-tab]').forEach((tab) => {
      const on = tab.dataset.tab === route.tab;
      tab.classList.toggle('is-active', on);
      if (on) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-subtabs]').forEach((holder) => {
      const list = SUBTABS[route.tab] ?? [];
      holder.innerHTML = list
        .map((s) => {
          const on = s.path === path || (s.path.split('/').length === 3 && route.path.includes(':') && path.startsWith(s.path.split('/').slice(0, 2).join('/')));
          return `<a class="k-subtab${on ? ' is-active' : ''}" href="#${s.path}">${s.label}</a>`;
        })
        .join('');
      holder.hidden = list.length === 0;
    });
    document.querySelectorAll('[data-route-label]').forEach((el) => (el.textContent = route.label));
    document.documentElement.dataset.route = route.id;
  }

  function go() {
    const path = (location.hash.replace(/^#/, '') || '/').replace(/\/+$/, '') || '/';
    const match = matchRoute(path);
    if (!match) {
      location.replace('#/');
      return;
    }
    const { route, params } = match;
    const next = root.querySelector(`[data-view="${route.id}"]`);
    const prev = current;

    if (prev && prev !== next) {
      widgetsOf(prev).forEach((w) => w.leave());
      cleanups.get(prev)?.();
    }
    if (DYNAMIC.has(route.id)) {
      if (prev === next) widgetsOf(next).forEach((w) => w.leave());
      renderDynamic(next, route, params);
    } else if (prev === next) {
      return;
    }

    if (prev && prev !== next) prev.hidden = true;
    next.hidden = false;
    current = next;
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);

    syncNav(route, path);
    wire(next);
    cleanups.set(next, revealIn(next));
    if (!prefersReducedMotion) {
      if (opts.transition) opts.transition(prev, next);
      else gsap.fromTo(next, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', clearProps: 'transform' });
    }
    requestAnimationFrame(() => widgetsOf(next).forEach((w) => w.enter()));
    document.title = `${route.label} · Kindred`;
    opts.onRoute?.({ route, params });
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#/"]');
    if (!link || link.hasAttribute('data-scroll-to')) return;
    if (link.getAttribute('href') === location.hash) {
      event.preventDefault();
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  window.addEventListener('hashchange', go);
  document.fonts.ready.then(() => {
    go();
    magnetic();
  });

  return { go, toast };
}
