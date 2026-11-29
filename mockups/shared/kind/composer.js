import { gsap, prefersReducedMotion } from '../core.js';
import { LETTER_CATEGORIES } from '../app/content.js';
import { CATEGORY_ICONS } from './letters.js';
import { burst, esc, icon, nudge, pressGroup, toast } from './ui.js';

const SPARKS = [
  'Today I noticed something small that helped…',
  'Something I wish someone had told me sooner:',
  'To whoever feels behind right now,',
  'A tiny thing that made my week softer was',
];

const HARSH = ['hate you', 'stupid', 'idiot', 'loser', 'shut up', 'ugly', 'worthless', 'kill yourself'];
const WARM = ['thank', 'hope', 'proud', 'kind', 'gentle', 'glad', 'rest', 'soft', 'brave', 'you are', 'you’re', 'okay', 'warm', 'care'];

/** Reads the draft and returns a warmth score 0–1 plus a gentle message. */
export function readTone(text) {
  const lower = text.toLowerCase();
  const harsh = HARSH.find((w) => lower.includes(w));
  if (harsh) return { score: 0.12, harsh, label: `Kindred keeps things gentle — maybe soften “${harsh}”?` };
  const words = lower.split(/\s+/).filter(Boolean).length;
  const warmth = WARM.filter((w) => lower.includes(w)).length;
  const score = Math.min(1, words / 60 + warmth * 0.14);
  if (!words) return { score: 0, label: 'Your words will warm this up.' };
  if (score < 0.35) return { score, label: 'A lovely start.' };
  if (score < 0.75) return { score, label: 'Warm and honest.' };
  return { score, label: 'This will make someone’s day.' };
}

export function composerMarkup({ compact = false } = {}) {
  return `
    <div class="kd-compose ${compact ? 'kd-compose--compact' : ''}">
      <div class="kd-compose__desk">
        <div class="kd-paper" data-paper>
          <div class="kd-paper__stamp" data-stamp-slot><span>${icon('stamp')}<small>stamp</small></span></div>
          <p class="kd-paper__greet">Dear stranger,</p>
          <textarea class="kd-paper__write" data-write rows="${compact ? 5 : 7}" maxlength="3000" aria-label="Your letter" placeholder="${SPARKS[0]}"></textarea>
          <p class="kd-paper__sign">— <span class="kd-paper__name" data-sign contenteditable="plaintext-only" role="textbox" aria-label="How you’d like to sign" spellcheck="false">someone, somewhere</span> ${icon('pencil-simple-line', 'kd-paper__pen')}</p>
          <p class="kd-hint kd-hint--hand" data-hint hidden></p>
        </div>
        <div class="kd-sparks" aria-label="Need a spark?">
          <span class="kd-sparks__label">${icon('lightbulb')} Need a spark?</span>
          ${SPARKS.map((s) => `<button type="button" class="kd-spark" data-spark="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
      </div>
      <div class="kd-compose__side">
        <p class="kd-step"><b>1</b> Pick a stamp</p>
        <div class="kd-stamps" role="group" aria-label="What is it about?">
          ${LETTER_CATEGORIES.map(
            (c, i) =>
              `<button type="button" class="kd-stamp kd-tone-${(i % 4) + 1}" aria-pressed="false" data-value="${c}">${icon(CATEGORY_ICONS[c])}<span>${c}</span></button>`,
          ).join('')}
        </div>
        <p class="kd-step"><b>2</b> How should it travel?</p>
        <div class="kd-travel" role="group" aria-label="Who can read it">
          <button type="button" class="kd-travel__opt" aria-pressed="true" data-value="public">${icon('envelope-open')}<strong>Open postcard</strong><span>Anyone can find and read it.</span></button>
          <button type="button" class="kd-travel__opt" aria-pressed="false" data-value="private">${icon('envelope-simple')}<strong>Sealed envelope</strong><span>Lands in one stranger’s mailbox.</span></button>
        </div>
        <button type="button" class="kd-switch" role="switch" aria-checked="true" data-replies>
          <span class="kd-switch__ui" aria-hidden="true"></span>
          <span>${icon('chats-circle')} Let them write back</span>
        </button>
        <div class="kd-tone" aria-live="polite">
          <span class="kd-tone__bar"><i data-tone-bar></i></span>
          <span class="kd-tone__label" data-tone-label>Your words will warm this up.</span>
        </div>
        <button type="button" class="kd-btn kd-btn--primary kd-btn--big" data-send>${icon('paper-plane-tilt')} Fold &amp; send</button>
        <p class="kd-fine">${icon('shield-check')} Anonymous. A moderator gives it a gentle read first.</p>
      </div>
    </div>`;
}

/**
 * Write-on-paper letter composer. `onSend({ text, category, visibility, replies, sign })` fires after the fold-and-fly animation.
 */
export function createComposer(el, { onSend, compact = false } = {}) {
  el.innerHTML = composerMarkup({ compact });
  const paper = el.querySelector('[data-paper]');
  const area = el.querySelector('[data-write]');
  const sign = el.querySelector('[data-sign]');
  const slot = el.querySelector('[data-stamp-slot]');
  const hint = el.querySelector('[data-hint]');
  const stamps = el.querySelector('.kd-stamps');
  const bar = el.querySelector('[data-tone-bar]');
  const toneLabel = el.querySelector('[data-tone-label]');
  const replies = el.querySelector('[data-replies]');
  const sendBtn = el.querySelector('[data-send]');

  const category = pressGroup(stamps, '.kd-stamp', (value, button) => {
    slot.innerHTML = `<span class="kd-paper__stamped ${[...button.classList].find((c) => c.startsWith('kd-tone-'))}">${icon(CATEGORY_ICONS[value])}<small>${value}</small></span>`;
    hint.hidden = true;
    if (!prefersReducedMotion) {
      gsap.fromTo(slot.firstElementChild, { scale: 1.8, rotation: -24, autoAlpha: 0 }, { scale: 1, rotation: 6, autoAlpha: 1, duration: 0.5, ease: 'back.out(2.4)' });
      gsap.fromTo(paper, { y: 0 }, { y: 3, duration: 0.08, yoyo: true, repeat: 1, delay: 0.32 });
    }
  });
  const visibility = pressGroup(el.querySelector('.kd-travel'), '.kd-travel__opt');

  replies.addEventListener('click', () => replies.setAttribute('aria-checked', String(replies.getAttribute('aria-checked') !== 'true')));

  let sparkIndex = 0;
  const rotatePrompt = setInterval(() => {
    if (!el.isConnected) {
      clearInterval(rotatePrompt);
      return;
    }
    if (document.activeElement === area || area.value) return;
    sparkIndex = (sparkIndex + 1) % SPARKS.length;
    area.placeholder = SPARKS[sparkIndex];
  }, 3800);

  const updateTone = () => {
    const tone = readTone(area.value);
    bar.style.setProperty('--w', `${Math.max(4, tone.score * 100)}%`);
    toneLabel.textContent = tone.label;
    el.classList.toggle('is-harsh', Boolean(tone.harsh));
    return tone;
  };
  area.addEventListener('input', () => {
    hint.hidden = true;
    updateTone();
  });

  el.querySelector('.kd-sparks').addEventListener('click', (event) => {
    const spark = event.target.closest('[data-spark]');
    if (!spark) return;
    area.value = area.value.trim() ? `${area.value.trim()}\n${spark.dataset.spark} ` : `${spark.dataset.spark} `;
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
    updateTone();
  });

  const reset = () => {
    area.value = '';
    slot.innerHTML = `<span>${icon('stamp')}<small>stamp</small></span>`;
    stamps.querySelectorAll('.kd-stamp').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    updateTone();
  };

  sendBtn.addEventListener('click', async () => {
    const text = area.value.trim();
    const tone = updateTone();
    if (text.split(/\s+/).filter(Boolean).length < 8) {
      nudge(paper, hint, 'A few more words? Even two sentences can change someone’s day.');
      area.focus();
      return;
    }
    if (tone.harsh) {
      nudge(paper, hint, tone.label);
      return;
    }
    if (!category()) {
      nudge(stamps, hint, 'Pick a stamp so it finds the right reader.');
      return;
    }
    const draft = {
      text,
      category: category(),
      visibility: visibility(),
      replies: replies.getAttribute('aria-checked') === 'true',
      sign: sign.textContent.trim() || 'someone, somewhere',
    };
    sendBtn.disabled = true;
    if (!prefersReducedMotion) {
      await gsap
        .timeline()
        .to(paper, { scaleY: 0.62, transformOrigin: '50% 0%', duration: 0.28, ease: 'power2.in' })
        .to(paper, { scaleY: 0.3, borderRadius: 10, duration: 0.28, ease: 'power2.in' })
        .to(paper, { x: '40vw', y: '-30vh', rotation: 18, scale: 0.2, autoAlpha: 0, duration: 0.8, ease: 'power3.in' })
        .then();
    }
    burst(sendBtn, { ic: 'paper-plane-tilt', count: 8 });
    toast(
      draft.visibility === 'public'
        ? 'Folded and on its way to the open letters shelf. A moderator reads it first.'
        : 'Sealed and sent. It will land in one stranger’s mailbox after a gentle check.',
      'paper-plane-tilt',
    );
    reset();
    gsap.set(paper, { clearProps: 'all' });
    if (!prefersReducedMotion) gsap.from(paper, { y: 40, autoAlpha: 0, duration: 0.6, ease: 'expo.out' });
    sendBtn.disabled = false;
    onSend?.(draft);
  });

  updateTone();
}
