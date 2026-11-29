import { gsap, ScrollTrigger, bootMockup, prefersReducedMotion } from '../shared/core.js';

bootMockup();

if (!prefersReducedMotion) {
  gsap.from('.g-head > *', { y: 30, autoAlpha: 0, stagger: 0.1, duration: 1.1, ease: 'expo.out' });
  gsap.utils.toArray('[data-card]').forEach((card) => {
    gsap.from(card, {
      y: 80,
      autoAlpha: 0,
      duration: 1.2,
      ease: 'expo.out',
      scrollTrigger: { trigger: card, start: 'top 88%' },
    });
  });
  ScrollTrigger.refresh();
}
