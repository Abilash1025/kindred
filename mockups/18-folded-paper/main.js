import '../shared/app/base.css';
import './style.css';
import { createApp } from '../shared/app/app.js';
import { gsap } from '../shared/core.js';

createApp({
  hero: 'fold',
  brand: 'Kindred',
  tagline: 'Write a few honest lines, <em>fold them in three</em>, and let them land in a stranger’s hands.',
  globe: {
    land: '#1F2A44',
    landAlt: '#4F8FD8',
    spark: '#F2763B',
    sea: '#E4EEFA',
    arc: '#F2763B',
    ghost: '#4F8FD8',
    glow: '#B9D3F2',
    marker: '#54B78F',
    occluder: '#ffffff',
  },
  transition: (_, next) =>
    gsap.fromTo(
      next,
      { autoAlpha: 0, rotationX: -9, y: 24, transformPerspective: 1400, transformOrigin: '50% 0%' },
      { autoAlpha: 1, rotationX: 0, y: 0, duration: 0.85, ease: 'power3.out', clearProps: 'transform' },
    ),
});
