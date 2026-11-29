import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  createIcons,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Coffee,
  Earth,
  Feather,
  Flower2,
  Globe,
  Hand,
  Heart,
  HeartHandshake,
  Inbox,
  KeyRound,
  Leaf,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  PenLine,
  Plus,
  Quote,
  Reply,
  Send,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
} from 'lucide';
import { mountSwitcher } from './switcher.js';

gsap.registerPlugin(ScrollTrigger);

export const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function renderIcons() {
  createIcons({
    icons: {
      ArrowRight,
      ArrowUpRight,
      Bookmark,
      Coffee,
      Earth,
      Feather,
      Flower2,
      Globe,
      Hand,
      Heart,
      HeartHandshake,
      Inbox,
      KeyRound,
      Leaf,
      Lock,
      Mail,
      MapPin,
      MessageCircle,
      PenLine,
      Plus,
      Quote,
      Reply,
      Send,
      ShieldCheck,
      Sparkles,
      Stamp,
      Sun,
    },
  });
}

/** Lenis smooth scroll driven by the GSAP ticker so ScrollTrigger stays in sync. */
export function initSmoothScroll(options = {}) {
  if (prefersReducedMotion) {
    return null;
  }
  const lenis = new Lenis({ lerp: 0.09, ...options });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href');
      if (!id || !/^#[A-Za-z][\w-]*$/.test(id)) return;
      const target = document.querySelector(id);
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(target, { offset: -70 });
    });
  });

  return lenis;
}

export function bootMockup() {
  renderIcons();
  mountSwitcher();
}

export { gsap, ScrollTrigger };
