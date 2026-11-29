import '../shared/app/base.css';
import '../shared/kind/kind.css';
import './style.css';
import { PILE_WORDS } from '../shared/app/content.js';
import { createPile, pileMarkup } from '../shared/app/widgets/pile.js';
import { gsap, prefersReducedMotion, ScrollTrigger } from '../shared/core.js';
import { mountIn, mountKind } from '../shared/kind/kind.js';
import { scrollToEl, toast } from '../shared/kind/ui.js';
import { createWall, openCompose } from './wall.js';

const wall = createWall(document.querySelector('[data-wall]'));
const fab = document.querySelector('[data-fab]');

const opts = {
  globe: {
    land: '#1F2A44',
    landAlt: '#6F86B8',
    spark: '#E5484D',
    sea: '#E3ECF8',
    arc: '#E5484D',
    ghost: '#1F2A44',
    glow: '#F6B7B2',
    marker: '#E5484D',
    occluder: '#ffffff',
  },
  onLetter(draft) {
    if (draft.visibility !== 'public') return;
    const title = draft.text.split(/[.!?]/)[0].slice(0, 70);
    wall.pin({ type: 'letter', data: { id: `mine-${Date.now()}`, title, city: 'You', country: 'here', category: draft.category, when: 'just now', sign: draft.sign || 'you', body: draft.text, replies: draft.replies } });
  },
  onAskKindness({ category, note }) {
    wall.pin({ type: 'request', data: { category: category.label, note: note || `Could use a little ${category.label.toLowerCase()}.`, when: 'just now' } });
  },
  onQuestion(q) {
    wall.pin({ type: 'question', data: q });
  },
};

/* ───────── hero pile ───────── */
const pileHost = document.querySelector('[data-pile]');
pileHost.innerHTML = pileMarkup({ dropLabel: 'Drop a kind word', count: false });
const pile = createPile(pileHost.firstElementChild, { words: PILE_WORDS, total: 17 });
new IntersectionObserver(([entry]) => (entry.isIntersecting ? pile.enter() : pile.leave()), { rootMargin: '80px' }).observe(pileHost);

/* ───────── mailroom tabs ───────── */
const tabs = [...document.querySelectorAll('[data-tabs] .room-tab')];
const panels = new Map([...document.querySelectorAll('[data-panel]')].map((p) => [p.dataset.panel, p]));
const room = document.getElementById('room');

/** Deferred widgets mount the first time they become visible, so they measure real sizes. */
function wake(root) {
  root.querySelectorAll('[data-defer]').forEach((el) => {
    if (el.closest('[hidden]')) return;
    el.dataset.kind = el.dataset.defer;
    el.removeAttribute('data-defer');
  });
  mountIn(root, opts);
  ScrollTrigger.refresh();
}

function appear(el) {
  if (!prefersReducedMotion) gsap.fromTo(el, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', clearProps: 'transform,opacity,visibility' });
}

function showTab(id) {
  const panel = panels.get(id);
  if (!panel) throw new Error(`Unknown mailroom tab: ${id}`);
  tabs.forEach((t) => {
    const on = t.dataset.tab === id;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    if (on && tablist.scrollWidth > tablist.clientWidth) {
      tablist.scrollTo({ left: t.offsetLeft - (tablist.clientWidth - t.offsetWidth) / 2, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  });
  panels.forEach((p, key) => (p.hidden = key !== id));
  wake(panel);
  appear(panel);
}

function showSub(panel, value) {
  panel.querySelectorAll('[data-sub-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.subBtn === value)));
  panel.querySelectorAll('[data-sub-view]').forEach((v) => (v.hidden = v.dataset.subView !== value));
  wake(panel);
  appear(panel.querySelector(`[data-sub-view="${value}"]`));
}

const tablist = document.querySelector('[data-tabs]');
tablist.addEventListener('click', (event) => {
  const tab = event.target.closest('.room-tab');
  if (tab && tab.getAttribute('aria-selected') !== 'true') showTab(tab.dataset.tab);
});

tablist.addEventListener('keydown', (event) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const index = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  const next = tabs[(index + step + tabs.length) % tabs.length];
  showTab(next.dataset.tab);
  next.focus();
});

document.querySelectorAll('[data-sub]').forEach((group) =>
  group.addEventListener('click', (event) => {
    const button = event.target.closest('[data-sub-btn]');
    if (button && button.getAttribute('aria-pressed') !== 'true') showSub(group.closest('[data-panel]'), button.dataset.subBtn);
  }),
);

/** Links with data-tab (mailbox button, "Ask for one") switch the tab; their #room href handles the scroll. */
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-tab]');
  if (!link) return;
  showTab(link.dataset.tab);
  if (link.dataset.subGo) showSub(panels.get(link.dataset.tab), link.dataset.subGo);
});

/* ───────── one-box composer ───────── */
function pinFromComposer(item) {
  showTab('wall');
  scrollToEl(wall.el, -200);
  setTimeout(
    () => {
      wall.pin(item, fab);
      toast('Pinned! It shows for everyone after a gentle check.', 'push-pin');
    },
    prefersReducedMotion ? 0 : 950,
  );
}

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-compose]')) openCompose(pinFromComposer);
});

mountKind(opts);
wake(panels.get('wall'));

ScrollTrigger.create({
  trigger: '.hero',
  start: 'bottom 60%',
  endTrigger: '.promises',
  end: 'bottom bottom',
  toggleClass: { targets: fab, className: 'is-shown' },
});
