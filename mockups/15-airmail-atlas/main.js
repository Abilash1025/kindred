import '../shared/app/base.css';
import './style.css';
import { createApp } from '../shared/app/app.js';
import { gsap } from '../shared/core.js';

createApp({
  hero: 'envelope',
  brand: 'kindred',
  tagline: 'Letters between strangers, <em>stamped with care</em> and sent anywhere in the world.',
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
  transition: (_, next) =>
    gsap.fromTo(next, { autoAlpha: 0, x: 24 }, { autoAlpha: 1, x: 0, duration: 0.55, ease: 'expo.out', clearProps: 'transform' }),
});
