import '../shared/app/base.css';
import '../shared/kind/kind.css';
import './style.css';
import { gsap, prefersReducedMotion } from '../shared/core.js';
import { mountKind } from '../shared/kind/kind.js';

mountKind({
  globe: {
    land: '#2F5DA8',
    landAlt: '#7FA2DB',
    spark: '#D2343F',
    sea: '#DCE6F5',
    arc: '#D2343F',
    ghost: '#2F5DA8',
    glow: '#9DB8E6',
    marker: '#D2343F',
    occluder: '#ffffff',
  },
});

const tabs = [...document.querySelectorAll('[data-kpanel]')];
tabs.forEach((tab) =>
  tab.addEventListener('click', () => {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    document.querySelectorAll('[data-kpanel-view]').forEach((panel) => {
      const show = panel.dataset.kpanelView === tab.dataset.kpanel;
      panel.hidden = !show;
      if (show && !prefersReducedMotion) gsap.fromTo(panel, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out' });
    });
  }),
);
