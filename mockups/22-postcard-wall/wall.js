import { gsap, prefersReducedMotion } from '../shared/core.js';
import { KINDNESS_CATEGORIES, LETTER_CATEGORIES, LETTERS, NOTES, OPEN_REQUESTS, QUESTIONS } from '../shared/app/content.js';
import { readTone } from '../shared/kind/composer.js';
import { createGive } from '../shared/kind/kindness.js';
import { CATEGORY_ICONS, openLetter } from '../shared/kind/letters.js';
import { burst, closeSheet, esc, icon, nudge, openSheet, pressGroup, toast } from '../shared/kind/ui.js';
import { guessTopic, questionCard, wireQuestion } from '../shared/kind/world.js';

/* ───────── wall items ───────── */
const ITEMS = [
  { type: 'letter', data: LETTERS[0] },
  { type: 'note', data: NOTES[0] },
  { type: 'question', data: QUESTIONS[0] },
  { type: 'request', data: OPEN_REQUESTS[0] },
  { type: 'note', data: NOTES[1] },
  { type: 'letter', data: LETTERS[1] },
  { type: 'note', data: NOTES[3] },
  { type: 'question', data: QUESTIONS[1] },
  { type: 'letter', data: LETTERS[2] },
  { type: 'request', data: OPEN_REQUESTS[2] },
  { type: 'note', data: NOTES[6] },
  { type: 'letter', data: LETTERS[3] },
  { type: 'question', data: QUESTIONS[2] },
  { type: 'note', data: NOTES[4] },
  { type: 'request', data: OPEN_REQUESTS[1] },
].filter((item) => item.data);

const FILTER_OF = { letter: 'letters', note: 'kindness', request: 'kindness', question: 'questions' };
const tilt = (i) => [-1.4, 1, -0.6, 1.6, -1.1, 0.7][i % 6];

function cardMarkup(item, i, { pending = false } = {}) {
  const { type, data } = item;
  const common = `class="wall-card wall-card--${type} kd-tone-${(i % 4) + 1} ${pending ? 'is-pending' : ''}" data-type="${FILTER_OF[type]}" data-i="${i}" style="--tilt:${tilt(i)}deg"`;
  const pendingTag = pending ? `<span class="wall-card__pending">${icon('clock')} Waiting for a gentle check</span>` : '';
  switch (type) {
    case 'letter':
      return `
        <article ${common}>
          <button type="button" class="wall-card__hit" data-act="open" aria-label="Open letter: ${esc(data.title)}"></button>
          <span class="wall-card__stamp">${icon(CATEGORY_ICONS[data.category] ?? 'envelope-simple')}<small>${esc(data.city)}</small></span>
          <p class="wall-card__kind">${icon('envelope-simple')} Letter · ${esc(data.category)}</p>
          <h3 class="wall-card__title">${esc(data.title)}</h3>
          <p class="wall-card__hand">${esc(data.body.split('. ')[0])}.</p>
          <p class="wall-card__foot"><span>— ${esc(data.sign)}</span><span class="wall-card__go">Open ${icon('arrow-right')}</span></p>
          ${pendingTag}
        </article>`;
    case 'note':
      return `
        <article ${common}>
          <p class="wall-card__kind">${icon('hand-heart')} Kind note</p>
          <p class="wall-card__note">${esc(data.text)}</p>
          <p class="wall-card__foot"><span>— ${esc(data.from)}</span>
            <span class="wall-card__acts">
              <button type="button" class="wall-mini" data-act="helped" aria-label="This helped">${icon('heart')}</button>
              <button type="button" class="wall-mini" data-act="keep" aria-label="Keep this note">${icon('bookmark-simple')}</button>
            </span>
          </p>
          ${pendingTag}
        </article>`;
    case 'question':
      return `
        <article ${common}>
          <button type="button" class="wall-card__hit" data-act="question" aria-label="Open question: ${esc(data.title)}"></button>
          <p class="wall-card__kind">${icon('globe-hemisphere-west')} Question · ${esc(data.category)}</p>
          <h3 class="wall-card__title">${esc(data.title)}</h3>
          <p class="wall-card__foot"><span>asked from ${esc(data.city)}</span><span class="wall-card__go">${data.answers.length} ${data.answers.length === 1 ? 'postcard' : 'postcards'} ${icon('arrow-right')}</span></p>
          ${pendingTag}
        </article>`;
    case 'request':
      return `
        <article ${common}>
          <p class="wall-card__kind">${icon('lifebuoy')} Someone could use warmth</p>
          <p class="wall-card__note">“${esc(data.note)}”</p>
          <p class="wall-card__meta">${esc(data.category)} · ${esc(data.when)}</p>
          <button type="button" class="kd-btn kd-btn--soft" data-act="give">${icon('pen-nib')} Write something kind</button>
          ${pendingTag}
        </article>`;
    default:
      throw new Error(`Unknown wall item type: ${type}`);
  }
}

export function createWall(el) {
  const items = [...ITEMS];
  el.innerHTML = items.map((item, i) => cardMarkup(item, i)).join('');

  el.addEventListener('click', (event) => {
    const act = event.target.closest('[data-act]');
    if (!act) return;
    const card = act.closest('.wall-card');
    const item = items[Number(card.dataset.i)];
    const action = act.dataset.act;
    switch (action) {
      case 'open':
        openLetter(item.data);
        break;
      case 'question':
        openSheet(`<div class="wall-sheet-q">${questionCard(item.data, 0)}</div>`, { onMount: (body) => wireQuestion(body.querySelector('[data-q]')) });
        break;
      case 'give':
        openSheet(
          `<p class="kd-read__meta">${icon('lifebuoy')} ${esc(item.data.category)} · ${esc(item.data.when)}</p><h2 class="kd-read__title" id="kd-sheet-title">A stranger could use some warmth.</h2><div data-give-one></div>`,
          {
            onMount: (body) => {
              const holder = body.querySelector('[data-give-one]');
              createGive(holder, { requests: [item.data] });
              holder.querySelector('[data-flip]').click();
            },
          },
        );
        break;
      case 'helped':
        act.setAttribute('aria-pressed', 'true');
        burst(act, { count: 9 });
        toast(`Told ${item.data.from} it helped. That’s all — no counts, no likes.`, 'heart');
        break;
      case 'keep':
        act.setAttribute('aria-pressed', 'true');
        burst(act, { ic: 'bookmark-simple', count: 6 });
        toast('Pinned to your line.', 'bookmark-simple');
        break;
      default:
        throw new Error(`Unknown wall action: ${action}`);
    }
  });

  return {
    el,
    /** Pins a freshly written item to the top of the wall, flying in from `from` when given. */
    pin(item, from) {
      items.push(item);
      el.insertAdjacentHTML('afterbegin', cardMarkup(item, items.length - 1, { pending: true }));
      const card = el.firstElementChild;
      if (prefersReducedMotion || !from) return card;
      const a = from.getBoundingClientRect();
      const b = card.getBoundingClientRect();
      gsap.from(card, {
        x: a.left + a.width / 2 - (b.left + b.width / 2),
        y: a.top + a.height / 2 - (b.top + b.height / 2),
        scale: 0.2,
        rotation: -20,
        autoAlpha: 0,
        duration: 0.9,
        ease: 'back.out(1.4)',
        clearProps: 'transform,opacity,visibility',
      });
      return card;
    },
  };
}

/* ───────── one-box composer ───────── */
const KINDS = [
  { id: 'note', label: 'A kind note', hint: 'Short and warm, for whoever needs it', icon: 'hand-heart' },
  { id: 'letter', label: 'A letter', hint: 'Longer, for a stranger to open', icon: 'envelope-simple' },
  { id: 'request', label: 'Ask for kindness', hint: 'Let strangers cheer you on', icon: 'lifebuoy' },
  { id: 'question', label: 'Ask the world', hint: 'Answers come back as postcards', icon: 'globe-hemisphere-west' },
];

const PROMPTS = ['You are allowed to rest before you’re finished…', 'Today I noticed…', 'Is it normal to feel…?', 'Rough week. Could use a little…'];

export function guessKind(text) {
  const t = text.trim().toLowerCase();
  if (t.endsWith('?')) return 'question';
  if (/\b(i feel|i'm having|i’m having|rough|struggling|could use|anxious|lonely|tired)\b/.test(t)) return 'request';
  if (t.length > 160) return 'letter';
  return 'note';
}

function extrasMarkup(kind) {
  switch (kind) {
    case 'letter':
      return `<p class="wall-box__label">Pick a stamp</p><div class="wall-box__chips" data-extra>${LETTER_CATEGORIES.map(
        (c) => `<button type="button" class="wall-chip" aria-pressed="false" data-value="${c}">${icon(CATEGORY_ICONS[c])} ${c}</button>`,
      ).join('')}</div>`;
    case 'request':
      return `<p class="wall-box__label">What kind of kindness?</p><div class="wall-box__chips" data-extra>${KINDNESS_CATEGORIES.map(
        (c) => `<button type="button" class="wall-chip" aria-pressed="false" data-value="${c.label}">${icon(c.icon)} ${c.label}</button>`,
      ).join('')}</div>`;
    case 'question':
      return `<p class="wall-box__label">Topic <small>(we guessed — tap to change)</small></p><div class="wall-box__chips" data-extra data-topic-chips>${[
        'Culture',
        'Career',
        'Travel',
        'Relationships',
        'Lifestyle',
        'Education',
        'Personal development',
      ]
        .map((c) => `<button type="button" class="wall-chip" aria-pressed="false" data-value="${c}">${c}</button>`)
        .join('')}</div>`;
    case 'note':
      return '';
    default:
      throw new Error(`Unknown composer kind: ${kind}`);
  }
}

/** One-box composer sheet. `onPin(item)` receives the finished wall item after the sheet closes. */
export function openCompose(onPin) {
  openSheet(
    `
    <div class="wall-box">
      <p class="kd-read__meta">${icon('feather')} Anonymous · checked gently before it’s pinned</p>
      <h2 class="kd-read__title" id="kd-sheet-title">What’s on your heart?</h2>
      <textarea class="kd-paper-input wall-box__text" rows="5" maxlength="3000" placeholder="${PROMPTS[0]}" aria-label="What you’d like to say" data-text></textarea>
      <p class="wall-box__label">Send it as <small data-guess></small></p>
      <div class="wall-box__kinds" role="group" aria-label="Send it as">
        ${KINDS.map((k, i) => `<button type="button" class="wall-kind kd-tone-${i + 1}" aria-pressed="${k.id === 'note'}" data-value="${k.id}">${icon(k.icon)}<strong>${k.label}</strong><span>${k.hint}</span></button>`).join('')}
      </div>
      <div data-extras></div>
      <p class="kd-hint" data-hint hidden></p>
      <div class="kd-row">
        <button type="button" class="kd-btn kd-btn--primary kd-btn--big" data-pin>${icon('push-pin')} Pin it to the wall</button>
      </div>
    </div>`,
    {
      onMount(body) {
        const text = body.querySelector('[data-text]');
        const kinds = body.querySelector('.wall-box__kinds');
        const extras = body.querySelector('[data-extras]');
        const hint = body.querySelector('[data-hint]');
        const guess = body.querySelector('[data-guess]');
        let manual = false;
        let extra = null;

        const renderExtras = (kind) => {
          extras.innerHTML = extrasMarkup(kind);
          extra = null;
          const chips = extras.querySelector('[data-extra]');
          if (!chips) return;
          extra = pressGroup(chips, '.wall-chip');
          if (kind === 'question') selectTopic();
        };

        const selectTopic = () => {
          const chips = extras.querySelector('[data-topic-chips]');
          if (!chips) return;
          const topic = guessTopic(text.value);
          chips.querySelectorAll('.wall-chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.value === topic)));
          extra = () => chips.querySelector('[aria-pressed="true"]')?.dataset.value ?? topic;
        };

        const setKind = (kind) => {
          kinds.querySelectorAll('.wall-kind').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === kind)));
          renderExtras(kind);
        };

        const currentKind = () => kinds.querySelector('.wall-kind[aria-pressed="true"]').dataset.value;

        pressGroup(kinds, '.wall-kind', (value) => {
          manual = true;
          guess.textContent = '';
          renderExtras(value);
        });

        text.addEventListener('input', () => {
          hint.hidden = true;
          if (manual || !text.value.trim()) return;
          const next = guessKind(text.value);
          if (next !== currentKind()) setKind(next);
          else if (next === 'question') selectTopic();
          guess.textContent = `— looks like ${KINDS.find((k) => k.id === next).label.toLowerCase()}`;
        });

        body.querySelector('[data-pin]').addEventListener('click', () => {
          const value = text.value.trim();
          const current = currentKind();
          const tone = readTone(value);
          const words = value.split(/\s+/).filter(Boolean).length;
          const min = current === 'letter' ? 12 : 3;
          if (words < min) {
            nudge(text, hint, current === 'letter' ? 'A letter needs a few sentences — even three is perfect.' : 'Just a few words more.');
            return;
          }
          if (tone.harsh) {
            nudge(text, hint, tone.label);
            return;
          }
          const picked = extra?.();
          if ((current === 'letter' || current === 'request') && !picked) {
            nudge(extras, hint, current === 'letter' ? 'Pick a stamp so it finds the right reader.' : 'Which kind of kindness would help?');
            return;
          }
          closeSheet();
          const item = buildItem(current, value, picked);
          setTimeout(() => onPin(item), prefersReducedMotion ? 0 : 420);
        });

        let p = 0;
        const rotate = setInterval(() => {
          if (!text.isConnected) {
            clearInterval(rotate);
            return;
          }
          if (text.value) return;
          p = (p + 1) % PROMPTS.length;
          text.placeholder = PROMPTS[p];
        }, 3200);

        setKind('note');
        requestAnimationFrame(() => text.focus({ preventScroll: true }));
      },
    },
  );
}

function buildItem(kind, text, picked) {
  switch (kind) {
    case 'note':
      return { type: 'note', data: { text, from: 'you, just now' } };
    case 'letter':
      return {
        type: 'letter',
        data: { id: `mine-${Date.now()}`, title: `${text.split(/[.!?]/)[0].slice(0, 70)}`, city: 'You', country: 'here', category: picked, when: 'just now', sign: 'you', body: text, replies: true },
      };
    case 'request':
      return { type: 'request', data: { category: picked, note: text, when: 'just now' } };
    case 'question':
      return { type: 'question', data: { id: `mine-${Date.now()}`, title: text.endsWith('?') ? text : `${text}?`, context: '', category: picked ?? guessTopic(text), city: 'you', answers: [] } };
    default:
      throw new Error(`Unknown composer kind: ${kind}`);
  }
}
