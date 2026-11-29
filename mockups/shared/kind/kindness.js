import { gsap, prefersReducedMotion } from '../core.js';
import { KINDNESS_CATEGORIES, OPEN_REQUESTS, SUGGESTIONS } from '../app/content.js';
import { readTone } from './composer.js';
import { burst, esc, icon, nudge, toast } from './ui.js';

/* ───────── ask for kindness: one tap ───────── */
export function createMood(el, { onAsk } = {}) {
  el.innerHTML = `
    <div class="kd-mood">
      <div class="kd-mood__tokens" role="group" aria-label="What would help today?">
        ${KINDNESS_CATEGORIES.map(
          (c, i) => `
          <button type="button" class="kd-token kd-tone-${(i % 4) + 1}" data-cat="${c.id}">
            ${icon(c.icon)}
            <strong>${c.label}</strong>
            <span>${c.hint}</span>
          </button>`,
        ).join('')}
      </div>
      <div class="kd-mood__more" data-more hidden>
        <p class="kd-mood__picked">${icon('hand-heart')} <span data-picked></span> <button type="button" class="kd-link" data-change>change</button></p>
        <textarea class="kd-paper-input" rows="2" maxlength="280" data-line placeholder="Add a line if you like — or don’t. It’s optional." aria-label="Optional note"></textarea>
        <p class="kd-hint" data-hint hidden></p>
        <div class="kd-row">
          <button type="button" class="kd-btn kd-btn--primary" data-ask>${icon('paper-plane-tilt')} Send it out</button>
          <p class="kd-fine">${icon('mask-happy')} No name attached. Ever.</p>
        </div>
      </div>
      <div class="kd-mood__sent" data-sent hidden>
        <span class="kd-mood__boat">${icon('boat')}</span>
        <div>
          <p class="kd-mood__sent-title">Your request is floating out.</p>
          <p class="kd-mood__sent-text">Kind words usually arrive within the hour and land in your mailbox. <span class="kd-typing" aria-hidden="true"><i></i><i></i><i></i></span> <b data-writers>3</b> strangers are writing.</p>
          <button type="button" class="kd-link" data-again>${icon('arrow-counter-clockwise')} Ask for something else</button>
        </div>
      </div>
    </div>`;

  const tokens = el.querySelector('.kd-mood__tokens');
  const more = el.querySelector('[data-more]');
  const sent = el.querySelector('[data-sent]');
  const line = el.querySelector('[data-line]');
  const hint = el.querySelector('[data-hint]');
  let picked = null;

  const show = (node) => {
    [tokens, more, sent].forEach((n) => (n.hidden = n !== node));
    if (!prefersReducedMotion) gsap.fromTo(node, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'expo.out' });
  };

  tokens.addEventListener('click', (event) => {
    const token = event.target.closest('[data-cat]');
    if (!token) return;
    picked = KINDNESS_CATEGORIES.find((c) => c.id === token.dataset.cat);
    el.querySelector('[data-picked]').textContent = picked.label;
    burst(token, { ic: picked.icon, count: 6 });
    show(more);
    line.focus({ preventScroll: true });
  });

  el.querySelector('[data-change]').addEventListener('click', () => show(tokens));
  el.querySelector('[data-again]').addEventListener('click', () => {
    line.value = '';
    show(tokens);
  });

  el.querySelector('[data-ask]').addEventListener('click', (event) => {
    const tone = readTone(line.value);
    if (tone.harsh) {
      nudge(line, hint, tone.label);
      return;
    }
    burst(event.currentTarget, { ic: 'boat', count: 6 });
    show(sent);
    toast(`Asked for “${picked.label}”. We’ll let you know when kindness arrives.`, 'boat');
    onAsk?.({ category: picked, note: line.value.trim() });
  });
}

/* ───────── give kindness: flip a request, write on the back ───────── */
export function requestCard(req, i) {
  return `
    <article class="kd-req kd-tone-${(i % 4) + 1}" data-req>
      <div class="kd-req__inner">
        <div class="kd-req__face kd-req__front">
          <p class="kd-req__cat">${icon('hand-heart')} ${esc(req.category)}</p>
          <p class="kd-req__note">“${esc(req.note)}”</p>
          <p class="kd-req__when">${esc(req.when)}</p>
          <button type="button" class="kd-btn kd-btn--soft" data-flip>${icon('pen-nib')} Write something kind</button>
        </div>
        <div class="kd-req__face kd-req__back">
          <textarea class="kd-paper-input" rows="3" maxlength="400" placeholder="A sentence is plenty…" aria-label="Your kind words"></textarea>
          <div class="kd-sparks">${SUGGESTIONS.slice(0, 3).map((s) => `<button type="button" class="kd-spark" data-insert="${esc(s)}">${esc(s)}</button>`).join('')}</div>
          <p class="kd-hint" data-hint hidden></p>
          <div class="kd-row">
            <button type="button" class="kd-btn kd-btn--primary" data-give>${icon('heart')} Send</button>
            <button type="button" class="kd-link" data-unflip>Back</button>
          </div>
        </div>
      </div>
    </article>`;
}

export function createGive(el, { requests = OPEN_REQUESTS, onGive } = {}) {
  el.innerHTML = `
    <div class="kd-give">
      <div class="kd-give__cards">${requests.map(requestCard).join('')}</div>
      <p class="kd-give__count">${icon('heart')} You’ve warmed <b data-given>0</b> strangers today.</p>
    </div>`;
  let given = 0;

  const flip = (card, toBack) => {
    card.classList.toggle('is-flipped', toBack);
    const inner = card.querySelector('.kd-req__inner');
    if (prefersReducedMotion) gsap.set(inner, { rotationY: toBack ? 180 : 0 });
    else gsap.to(inner, { rotationY: toBack ? 180 : 0, duration: 0.8, ease: 'back.out(1.3)' });
    if (toBack) setTimeout(() => card.querySelector('textarea').focus({ preventScroll: true }), 350);
  };

  el.addEventListener('click', (event) => {
    const card = event.target.closest('[data-req]');
    if (!card) return;
    const area = card.querySelector('textarea');
    if (event.target.closest('[data-flip]')) flip(card, true);
    else if (event.target.closest('[data-unflip]')) flip(card, false);
    else if (event.target.closest('[data-insert]')) {
      area.value = `${area.value.trim()} ${event.target.closest('[data-insert]').dataset.insert}`.trim();
      area.focus();
    } else if (event.target.closest('[data-give]')) {
      const text = area.value.trim();
      const tone = readTone(text);
      if (text.length < 4) {
        nudge(card, card.querySelector('[data-hint]'), 'Just a few kind words — that’s all it takes.');
        return;
      }
      if (tone.harsh) {
        nudge(card, card.querySelector('[data-hint]'), tone.label);
        return;
      }
      burst(event.target.closest('button'), { count: 12 });
      given += 1;
      el.querySelector('[data-given]').textContent = String(given);
      card.classList.add('is-sent');
      card.querySelector('.kd-req__back').innerHTML = `<p class="kd-done kd-done--big">${icon('check-circle')} Delivered. Somewhere, someone just felt a little lighter.</p>`;
      toast('Kindness sent. It reaches them after a gentle check.', 'heart');
      onGive?.({ text });
    }
  });
}
