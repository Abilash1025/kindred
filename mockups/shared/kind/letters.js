import { Draggable } from 'gsap/Draggable';
import { gsap, prefersReducedMotion } from '../core.js';
import { LETTERS, REPORT_REASONS, SUGGESTIONS } from '../app/content.js';
import { burst, esc, icon, nudge, openSheet, toast } from './ui.js';

gsap.registerPlugin(Draggable);

export const CATEGORY_ICONS = {
  Life: 'plant',
  Hope: 'sun-horizon',
  Gratitude: 'hand-heart',
  Reflection: 'moon-stars',
  Courage: 'mountains',
  Healing: 'bandaids',
  Everyday: 'coffee',
  Other: 'sparkle',
};

export const REACTIONS = [
  { id: 'smile', label: 'Made me smile', icon: 'smiley' },
  { id: 'needed', label: 'Needed this today', icon: 'sun' },
  { id: 'thanks', label: 'Thank you, stranger', icon: 'hand-heart' },
  { id: 'words', label: 'Appreciate your words', icon: 'heart' },
];

const saved = new Set();
export const isSaved = (id) => saved.has(id);

function save(letter, from) {
  if (saved.has(letter.id)) {
    toast('Already kept in your saved letters.', 'bookmark-simple');
    return;
  }
  saved.add(letter.id);
  burst(from, { ic: 'bookmark-simple', count: 6 });
  toast(`Kept. “${letter.title.slice(0, 38)}…” is in Saved.`, 'bookmark-simple');
  document.dispatchEvent(new CustomEvent('kind:saved', { detail: letter }));
}

/* ───────── reply + report blocks (shared by letters and notes) ───────── */
export function replyBlock(placeholder = 'Write back like you’re passing a note across a table…') {
  return `
    <div class="kd-reply" data-reply-box hidden>
      <textarea class="kd-paper-input" rows="4" maxlength="1200" placeholder="${esc(placeholder)}" aria-label="Your reply"></textarea>
      <div class="kd-sparks" aria-label="Need a start?">${SUGGESTIONS.map((s) => `<button type="button" class="kd-spark" data-insert="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <p class="kd-hint" data-hint hidden></p>
      <div class="kd-row">
        <button type="button" class="kd-btn kd-btn--primary" data-send-reply>${icon('paper-plane-tilt')} Fold &amp; send</button>
        <p class="kd-fine">${icon('shield-check')} A moderator gives every reply a gentle read first.</p>
      </div>
    </div>`;
}

export function reportBlock() {
  return `
    <div class="kd-report" data-report-box hidden>
      <p class="kd-report__q">What feels wrong? We’ll take it from here.</p>
      <div class="kd-sparks">${REPORT_REASONS.map((r) => `<button type="button" class="kd-spark kd-spark--quiet" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}</div>
    </div>`;
}

/** Wires reply / report / reaction controls inside a sheet body. */
export function wireResponses(body, { to = 'the writer' } = {}) {
  const replyBox = body.querySelector('[data-reply-box]');
  const reportBox = body.querySelector('[data-report-box]');

  body.querySelectorAll('.kd-react').forEach((button) =>
    button.addEventListener('click', () => {
      body.querySelectorAll('.kd-react').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      burst(button, { ic: button.dataset.icon });
      toast(`Sent to ${to}: “${button.dataset.label}”`, button.dataset.icon);
    }),
  );

  body.querySelector('[data-open-reply]')?.addEventListener('click', (event) => {
    replyBox.hidden = false;
    if (reportBox) reportBox.hidden = true;
    event.currentTarget.setAttribute('aria-expanded', 'true');
    replyBox.querySelector('textarea').focus();
  });

  body.querySelector('[data-open-report]')?.addEventListener('click', () => {
    reportBox.hidden = !reportBox.hidden;
    if (replyBox) replyBox.hidden = true;
  });

  replyBox?.addEventListener('click', (event) => {
    const spark = event.target.closest('[data-insert]');
    const area = replyBox.querySelector('textarea');
    if (spark) {
      area.value = `${area.value.trim()} ${spark.dataset.insert}`.trim();
      area.focus();
      return;
    }
    if (!event.target.closest('[data-send-reply]')) return;
    const text = area.value.trim();
    if (text.split(/\s+/).filter(Boolean).length < 3) {
      nudge(area, replyBox.querySelector('[data-hint]'), 'A few more words? Even one warm sentence helps.');
      return;
    }
    burst(event.target.closest('button'), { ic: 'paper-plane-tilt', count: 8 });
    replyBox.innerHTML = `<p class="kd-done">${icon('check-circle')} Folded and on its way to ${esc(to)}. They’ll see it after a gentle check.</p>`;
  });

  reportBox?.addEventListener('click', (event) => {
    const reason = event.target.closest('[data-reason]');
    if (!reason) return;
    reportBox.innerHTML = `<p class="kd-done">${icon('shield-check')} Thank you. “${esc(reason.dataset.reason)}” is with a moderator — we review within the hour. You won’t see this again.</p>`;
  });
}

export const reactionsMarkup = () =>
  `<div class="kd-reacts" role="group" aria-label="Send a reaction">${REACTIONS.map(
    (r) => `<button type="button" class="kd-react" aria-pressed="false" data-label="${r.label}" data-icon="${r.icon}">${icon(r.icon)}<span>${r.label}</span></button>`,
  ).join('')}</div>`;

/* ───────── reading a letter ───────── */
export function openLetter(letter) {
  openSheet(
    `
    <article class="kd-read">
      <p class="kd-read__meta">${icon(CATEGORY_ICONS[letter.category] ?? 'envelope-simple')} ${esc(letter.category)} · ${esc(letter.city)}, ${esc(letter.country)} · ${esc(letter.when)}</p>
      <h2 class="kd-read__title" id="kd-sheet-title">${esc(letter.title)}</h2>
      <div class="kd-read__paper">
        <p>${esc(letter.body)}</p>
        <p class="kd-read__sign">— ${esc(letter.sign)}</p>
      </div>
      <p class="kd-read__ask">How did this land?</p>
      ${reactionsMarkup()}
      <div class="kd-row kd-row--actions">
        ${
          letter.replies
            ? `<button type="button" class="kd-btn kd-btn--primary" data-open-reply aria-expanded="false">${icon('pen-nib')} Write back</button>`
            : `<p class="kd-fine">${icon('lock-simple')} The writer chose no replies for this one.</p>`
        }
        <button type="button" class="kd-btn kd-btn--ghost" data-keep>${icon('bookmark-simple')} Keep</button>
        <button type="button" class="kd-link" data-open-report>${icon('flag')} Something wrong?</button>
      </div>
      ${letter.replies ? replyBlock() : ''}
      ${reportBlock()}
    </article>`,
    {
      onMount: (body) => {
        wireResponses(body, { to: `someone in ${letter.city}` });
        body.querySelector('[data-keep]').addEventListener('click', (event) => save(letter, event.currentTarget));
      },
    },
  );
}

export const letterById = (id) => LETTERS.find((l) => l.id === id);

/* ───────── envelope deck ───────── */
const peek = (letter) => `${letter.body.split('. ')[0]}.`;

function envelopeCard(letter, i) {
  return `
    <article class="kd-env kd-tone-${(i % 4) + 1}" data-id="${letter.id}" tabindex="-1">
      <div class="kd-env__inner">
        <span class="kd-env__stamp">${icon(CATEGORY_ICONS[letter.category] ?? 'envelope-simple')}<small>${esc(letter.city)}</small></span>
        <p class="kd-env__meta">${esc(letter.category)} · ${esc(letter.country)}</p>
        <h3 class="kd-env__title">${esc(letter.title)}</h3>
        <p class="kd-env__peek">${esc(peek(letter))}</p>
        <p class="kd-env__sign">— ${esc(letter.sign)}</p>
      </div>
    </article>`;
}

export function deckMarkup(letters = LETTERS) {
  return `
    <div class="kd-deck">
      <div class="kd-deck__stack" aria-live="polite">${letters.map(envelopeCard).join('')}</div>
      <div class="kd-deck__actions">
        <button type="button" class="kd-round" data-deck="pass" aria-label="Pass it on to someone else">${icon('arrow-bend-up-left')}</button>
        <button type="button" class="kd-btn kd-btn--primary kd-deck__open" data-deck="open">${icon('envelope-open')} Open this letter</button>
        <button type="button" class="kd-round" data-deck="keep" aria-label="Keep this letter">${icon('bookmark-simple')}</button>
      </div>
      <p class="kd-deck__hint">${icon('hand-swipe-right')} Drag right to keep · left to pass it on · tap to open</p>
    </div>`;
}

const STACK = [
  { y: 0, rotation: 0, scale: 1 },
  { y: 14, rotation: 3.5, scale: 0.955 },
  { y: 28, rotation: -3, scale: 0.91 },
];

export function createDeck(el, letters = LETTERS) {
  el.innerHTML = deckMarkup(letters);
  const stack = el.querySelector('.kd-deck__stack');
  let order = [...stack.children];
  let drag = null;
  let busy = false;

  const layout = (animate = true) => {
    order.forEach((card, i) => {
      const pose = STACK[Math.min(i, STACK.length - 1)];
      card.style.zIndex = String(order.length - i);
      card.classList.toggle('is-top', i === 0);
      const vars = { x: 0, ...pose, autoAlpha: i < STACK.length ? 1 : 0 };
      if (animate && !prefersReducedMotion) gsap.to(card, { ...vars, duration: 0.55, ease: 'expo.out' });
      else gsap.set(card, vars);
    });
    bindDrag();
  };

  const top = () => order[0];
  const letterOf = (card) => letters.find((l) => l.id === card.dataset.id);

  const cycle = (direction) => {
    if (busy) return;
    busy = true;
    const card = top();
    const done = () => {
      order = [...order.slice(1), card];
      gsap.set(card, { x: 0, y: STACK[2].y, rotation: 0, autoAlpha: 0 });
      busy = false;
      layout();
    };
    if (prefersReducedMotion) {
      done();
      return;
    }
    gsap.to(card, { x: direction * 520, rotation: direction * 22, autoAlpha: 0, duration: 0.5, ease: 'power2.in', onComplete: done });
  };

  const keep = (from) => {
    save(letterOf(top()), from ?? top());
    cycle(1);
  };
  const pass = () => {
    toast('Passed along — someone else will open it.', 'arrow-bend-up-left');
    cycle(-1);
  };
  const open = () => openLetter(letterOf(top()));

  function bindDrag() {
    drag?.kill();
    if (prefersReducedMotion) {
      top().onclick = open;
      return;
    }
    [drag] = Draggable.create(top(), {
      type: 'x,y',
      zIndexBoost: false,
      onDrag() {
        gsap.set(this.target, { rotation: this.x / 14 });
        this.target.dataset.lean = this.x > 60 ? 'keep' : this.x < -60 ? 'pass' : '';
      },
      onRelease() {
        const lean = this.target.dataset.lean;
        this.target.dataset.lean = '';
        if (lean === 'keep') keep(this.target);
        else if (lean === 'pass') pass();
        else gsap.to(this.target, { x: 0, y: 0, rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.6)' });
      },
      onClick: open,
    });
  }

  el.querySelector('.kd-deck__actions').addEventListener('click', (event) => {
    const button = event.target.closest('[data-deck]');
    if (!button) return;
    const action = button.dataset.deck;
    switch (action) {
      case 'open':
        open();
        break;
      case 'keep':
        keep(button);
        break;
      case 'pass':
        pass();
        break;
      default:
        throw new Error(`Unknown deck action: ${action}`);
    }
  });

  layout(false);
  return { open, keep, pass };
}
