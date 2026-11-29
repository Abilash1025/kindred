import { gsap, prefersReducedMotion } from '../core.js';
import { PERSPECTIVE_CATEGORIES, QUESTIONS } from '../app/content.js';
import { readTone } from './composer.js';
import { burst, esc, icon, nudge, toast } from './ui.js';

const TOPIC_HINTS = [
  ['Career', /\b(job|work|career|boss|office|promotion|quit)\b/],
  ['Travel', /\b(travel|trip|abroad|visit|country|city)\b/],
  ['Culture', /\b(culture|tradition|ritual|holiday|festival|custom)\b/],
  ['Education', /\b(school|study|university|learn|exam|teacher)\b/],
  ['Relationships', /\b(friend|partner|family|love|parents|lonely)\b/],
  ['Lifestyle', /\b(habit|routine|food|morning|sleep|home|cook)\b/],
];

export function guessTopic(text) {
  const lower = text.toLowerCase();
  return TOPIC_HINTS.find(([, re]) => re.test(lower))?.[0] ?? 'Personal development';
}

function postcard(answer, i) {
  return `
    <figure class="kd-postcard" style="--r:${[-2, 1.5, -1][i % 3]}deg">
      <blockquote>${esc(answer.text)}</blockquote>
      <figcaption>${icon('map-pin')} ${esc(answer.city)}, ${esc(answer.country)}</figcaption>
    </figure>`;
}

export function questionCard(q, i = 0) {
  const count = q.answers.length;
  return `
    <article class="kd-q kd-tone-${(i % 4) + 1}" data-q="${q.id}">
      <p class="kd-q__meta">${icon('globe-hemisphere-west')} ${esc(q.category)} · asked from ${esc(q.city)}</p>
      <h3 class="kd-q__title">${esc(q.title)}</h3>
      ${q.context ? `<p class="kd-q__context">${esc(q.context)}</p>` : ''}
      <div class="kd-q__cards" data-cards>${count ? q.answers.map(postcard).join('') : `<p class="kd-q__empty">${icon('hourglass-medium')} Waiting for its first postcard.</p>`}</div>
      <div class="kd-q__foot">
        ${count > 1 ? `<button type="button" class="kd-link" data-next>${icon('shuffle')} Next postcard <small data-pos>1 / ${count}</small></button>` : `<span class="kd-fine">${count} ${count === 1 ? 'view' : 'views'} so far</span>`}
        <button type="button" class="kd-btn kd-btn--soft" data-answer>${icon('pen-nib')} Add your view</button>
      </div>
      <div class="kd-q__write" data-write hidden>
        <textarea class="kd-paper-input" rows="3" maxlength="800" placeholder="How does it look from where you are?" aria-label="Your view"></textarea>
        <p class="kd-hint" data-hint hidden></p>
        <button type="button" class="kd-btn kd-btn--primary" data-post>${icon('paper-plane-tilt')} Send my postcard</button>
      </div>
    </article>`;
}

export function wireQuestion(card) {
  const cards = [...card.querySelectorAll('.kd-postcard')];
  let pos = 0;
  const show = () => {
    cards.forEach((c, i) => {
      const offset = (i - pos + cards.length) % cards.length;
      c.style.zIndex = String(cards.length - offset);
      const vars = { y: offset * 10, x: offset * 8, rotation: offset ? offset * 2.5 : 0, autoAlpha: offset > 2 ? 0 : 1 - offset * 0.12 };
      if (prefersReducedMotion) gsap.set(c, vars);
      else gsap.to(c, { ...vars, duration: 0.6, ease: 'expo.out' });
    });
    const posEl = card.querySelector('[data-pos]');
    if (posEl) posEl.textContent = `${pos + 1} / ${cards.length}`;
  };
  show();

  card.addEventListener('click', (event) => {
    if (event.target.closest('[data-next]')) {
      pos = (pos + 1) % cards.length;
      show();
    } else if (event.target.closest('[data-answer]')) {
      const write = card.querySelector('[data-write]');
      write.hidden = !write.hidden;
      if (!write.hidden) write.querySelector('textarea').focus({ preventScroll: true });
    } else if (event.target.closest('[data-post]')) {
      const write = card.querySelector('[data-write]');
      const area = write.querySelector('textarea');
      const tone = readTone(area.value);
      if (area.value.trim().split(/\s+/).filter(Boolean).length < 4) {
        nudge(area, write.querySelector('[data-hint]'), 'Tell them a little more — a small story works best.');
        return;
      }
      if (tone.harsh) {
        nudge(area, write.querySelector('[data-hint]'), tone.label);
        return;
      }
      burst(event.target.closest('button'), { ic: 'globe-hemisphere-west', count: 8 });
      write.innerHTML = `<p class="kd-done">${icon('check-circle')} Postcard sent. It joins the stack after a gentle check.</p>`;
      toast('Your view is travelling. Thank you for sharing it.', 'globe-hemisphere-west');
    }
  });
}

export function createWorld(el, { questions = QUESTIONS, onAsk } = {}) {
  el.innerHTML = `
    <div class="kd-world">
      <div class="kd-askbar" data-askbar>
        <span class="kd-askbar__icon">${icon('globe-hemisphere-east')}</span>
        <input class="kd-askbar__input" data-ask-input maxlength="200" placeholder="Ask the world something you’re curious about…" aria-label="Your question" />
        <button type="button" class="kd-btn kd-btn--primary" data-ask>${icon('paper-plane-tilt')} <span>Ask</span></button>
      </div>
      <div class="kd-topics" role="group" aria-label="Topic">
        ${PERSPECTIVE_CATEGORIES.map((c) => `<button type="button" class="kd-topic" aria-pressed="false" data-topic="${c}">${c}</button>`).join('')}
      </div>
      <p class="kd-hint" data-hint hidden></p>
      <div class="kd-qs" data-qs>${questions.map(questionCard).join('')}</div>
    </div>`;

  const input = el.querySelector('[data-ask-input]');
  const topics = el.querySelector('.kd-topics');
  const hint = el.querySelector('[data-hint]');
  const list = el.querySelector('[data-qs]');
  let manualTopic = null;

  list.querySelectorAll('[data-q]').forEach(wireQuestion);

  const setTopic = (topic) => topics.querySelectorAll('[data-topic]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.topic === topic)));

  input.addEventListener('input', () => {
    hint.hidden = true;
    if (!manualTopic) setTopic(input.value.trim() ? guessTopic(input.value) : null);
  });
  topics.addEventListener('click', (event) => {
    const button = event.target.closest('[data-topic]');
    if (!button) return;
    manualTopic = button.dataset.topic;
    setTopic(manualTopic);
  });

  const ask = (button) => {
    let text = input.value.trim();
    const tone = readTone(text);
    if (text.split(/\s+/).filter(Boolean).length < 4) {
      nudge(el.querySelector('[data-askbar]'), hint, 'Make it a full question — people answer those beautifully.');
      return;
    }
    if (tone.harsh) {
      nudge(el.querySelector('[data-askbar]'), hint, tone.label);
      return;
    }
    if (!text.endsWith('?')) text += '?';
    const topic = manualTopic ?? guessTopic(text);
    const q = { id: `mine-${Date.now()}`, title: text, context: '', category: topic, city: 'you', answers: [] };
    list.insertAdjacentHTML('afterbegin', questionCard(q, 0));
    const card = list.firstElementChild;
    card.classList.add('is-mine');
    wireQuestion(card);
    if (!prefersReducedMotion) gsap.from(card, { y: -30, scale: 0.94, autoAlpha: 0, duration: 0.7, ease: 'back.out(1.6)' });
    list.scrollTo({ left: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    burst(button, { ic: 'globe-hemisphere-west', count: 8 });
    toast(`Asked under ${topic}. Answers arrive as postcards in your mailbox.`, 'globe-hemisphere-west');
    input.value = '';
    manualTopic = null;
    setTopic(null);
    onAsk?.(q);
  };

  el.querySelector('[data-ask]').addEventListener('click', (event) => ask(event.currentTarget));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') ask(el.querySelector('[data-ask]'));
  });
}
