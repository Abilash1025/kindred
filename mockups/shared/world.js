import { gsap, ScrollTrigger, prefersReducedMotion } from './core.js';

export const CITY_NAMES = ['Kyoto', 'Lisbon', 'Nairobi', 'Toronto', 'Oaxaca', 'Reykjavík', 'Chennai', 'Tbilisi', 'Seoul', 'Lagos', 'Helsinki', 'Sydney'];
export const FEELINGS = ['Hopeful', 'Grateful', 'Lonely', 'Curious', 'Healing', 'Proud', 'Tender'];

const STATUSES = [
  { key: 'transit', text: 'In transit' },
  { key: 'opened', text: 'Opened' },
  { key: 'replied', text: 'Replied' },
];

export const ZONES = [
  { city: 'Kyoto', tz: 'Asia/Tokyo', feel: 'Someone there can’t sleep, and is writing to you.' },
  { city: 'Lisbon', tz: 'Europe/Lisbon', feel: 'A stranger just opened a letter from Chennai.' },
  { city: 'Nairobi', tz: 'Africa/Nairobi', feel: 'Someone is reading kind words on their commute.' },
  { city: 'Toronto', tz: 'America/Toronto', feel: 'A student asked the world how to be brave.' },
  { city: 'Chennai', tz: 'Asia/Kolkata', feel: 'Someone just thanked a stranger they’ll never meet.' },
  { city: 'Reykjavík', tz: 'Atlantic/Reykjavik', feel: 'A night-shift worker is leaving encouragement.' },
  { city: 'São Paulo', tz: 'America/Sao_Paulo', feel: 'A grandmother is answering a question about patience.' },
  { city: 'Sydney', tz: 'Australia/Sydney', feel: 'Someone is reading your letter right now.' },
];

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

function makeRow() {
  const status = pick(STATUSES);
  const from = pick(CITY_NAMES);
  let to = pick(CITY_NAMES);
  while (to === from) to = pick(CITY_NAMES);
  const row = document.createElement('div');
  row.className = 'board__row';
  row.setAttribute('role', 'row');
  row.innerHTML = `
    <span role="cell" class="flip">${from}</span>
    <span role="cell" class="flip">${to}</span>
    <span role="cell" class="flip">${pick(FEELINGS)}</span>
    <span role="cell"><span class="status status--${status.key}">${status.text}</span></span>`;
  return row;
}

/** Fills a departures board and keeps prepending rows while it is on screen. */
export function departuresBoard(container, { rows = 8, every = 2200 } = {}) {
  for (let i = 0; i < rows; i++) container.append(makeRow());
  if (prefersReducedMotion) return;

  let timer = 0;
  const tick = () => {
    const row = makeRow();
    container.prepend(row);
    gsap.from(row, { height: 0, autoAlpha: 0, duration: 0.6, ease: 'expo.out' });
    gsap.from(row.querySelectorAll('.flip'), { rotationX: -90, transformOrigin: '50% 0%', stagger: 0.06, duration: 0.6, ease: 'back.out(2)' });
    if (container.children.length > rows + 1) container.lastElementChild.remove();
  };

  ScrollTrigger.create({
    trigger: container,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => {
      window.clearInterval(timer);
      if (self.isActive) timer = window.setInterval(tick, every);
    },
  });
}

export function zoneTime(tz) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return { hour: Number(get('hour')), minute: Number(get('minute')), label: `${get('hour')}:${get('minute')} ${get('dayPeriod').toLowerCase()}` };
}

function clockSvg(colors) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="30" fill="#fff" stroke="${colors.face}" stroke-width="2"/>
    ${Array.from({ length: 12 }, (_, i) => `<line x1="32" y1="5" x2="32" y2="${i % 3 ? 8 : 10}" stroke="${colors.ticks}" stroke-width="1.5" transform="rotate(${i * 30} 32 32)"/>`).join('')}
    <line class="hand-h" x1="32" y1="32" x2="32" y2="18" stroke="${colors.hour}" stroke-width="3" stroke-linecap="round"/>
    <line class="hand-m" x1="32" y1="32" x2="32" y2="11" stroke="${colors.minute}" stroke-width="2" stroke-linecap="round"/>
    <circle cx="32" cy="32" r="2.5" fill="${colors.pin}"/>
  </svg>`;
}

/**
 * Live analog clocks for ZONES plus a rotating "It's 3am in Kyoto" sentence.
 * @param {HTMLElement} container
 * @param {{ time: HTMLElement, city: HTMLElement, feel: HTMLElement }} line
 */
export function worldClocks(container, line, colors = {}) {
  const palette = { face: '#F1E6E8', ticks: '#D9C7CF', hour: '#2A1F2D', minute: '#F2584A', pin: '#E8A33D', ...colors };
  const cards = ZONES.map((zone) => {
    const card = document.createElement('div');
    card.className = 'clock';
    card.innerHTML = `${clockSvg(palette)}<p class="clock__city">${zone.city}</p><p class="clock__time"></p>`;
    container.append(card);
    return card;
  });

  const update = () => {
    ZONES.forEach((zone, i) => {
      const { hour, minute, label } = zoneTime(zone.tz);
      cards[i].querySelector('.clock__time').textContent = label;
      gsap.to(cards[i].querySelector('.hand-h'), { rotation: (hour % 12) * 30 + minute * 0.5, svgOrigin: '32 32', duration: 1.2, ease: 'expo.out' });
      gsap.to(cards[i].querySelector('.hand-m'), { rotation: minute * 6, svgOrigin: '32 32', duration: 1.2, ease: 'expo.out' });
    });
  };
  update();
  window.setInterval(update, 30000);

  let index = 0;
  const show = () => {
    const zone = ZONES[index];
    cards.forEach((c, i) => c.classList.toggle('is-active', i === index));
    const els = [line.time, line.city, line.feel];
    gsap
      .timeline()
      .to(els, { autoAlpha: 0, y: -12, duration: 0.3, stagger: 0.04 })
      .add(() => {
        line.time.textContent = zoneTime(zone.tz).label;
        line.city.textContent = zone.city;
        line.feel.textContent = zone.feel;
      })
      .fromTo(els, { y: 12 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.06, ease: 'expo.out' });
    index = (index + 1) % ZONES.length;
  };
  show();
  window.setInterval(show, 3600);
}

export function liveCounter(el, start = 1284) {
  let count = start;
  window.setInterval(() => {
    count += Math.floor(Math.random() * 3);
    el.textContent = count.toLocaleString();
  }, 1800);
}
