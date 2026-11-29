import { PRIVACY_SECTIONS, SAFETY_PRINCIPLES } from '../app/content.js';
import { esc, icon, openSheet, toast } from './ui.js';

const RECOVERY_KEY = 'MAPLE-RIVER-0427-KIND-LANTERN';

function safety() {
  return `
    <article class="kd-trust">
      <p class="kd-read__meta">${icon('shield-check')} Safety centre</p>
      <h2 class="kd-read__title" id="kd-sheet-title">Gentle by design.</h2>
      <div class="kd-trust__grid">
        ${SAFETY_PRINCIPLES.map((p) => `<div class="kd-trust__card">${icon(p.icon)}<strong>${esc(p.title)}</strong><p>${esc(p.text)}</p></div>`).join('')}
      </div>
      <div class="kd-callout">${icon('lifebuoy')}<p><strong>If you are in danger or thinking about hurting yourself,</strong> please contact your local emergency number or a crisis line right now. Kindred is a place for kindness, not a replacement for urgent help.</p></div>
    </article>`;
}

function privacy() {
  return `
    <article class="kd-trust">
      <p class="kd-read__meta">${icon('lock-simple')} Privacy</p>
      <h2 class="kd-read__title" id="kd-sheet-title">Nothing about you, only your words.</h2>
      ${PRIVACY_SECTIONS.map((s, i) => `<details class="kd-details" ${i === 0 ? 'open' : ''}><summary>${esc(s.title)}${icon('caret-down')}</summary><p>${esc(s.text)}</p></details>`).join('')}
    </article>`;
}

function about() {
  return `
    <article class="kd-trust">
      <p class="kd-read__meta">${icon('globe-hemisphere-west')} About Kindred</p>
      <h2 class="kd-read__title" id="kd-sheet-title">Strangers, being kind on purpose.</h2>
      <p class="kd-trust__lede">Kindred is a quiet corner of the internet for anonymous letters, small kindnesses and honest questions between people who will never meet. No followers, no likes, no profiles — just words that arrive when someone needs them.</p>
      <div class="kd-stats">
        <div><strong>48,210</strong><span>letters opened</span></div>
        <div><strong>126</strong><span>countries</span></div>
        <div><strong>9 min</strong><span>average wait for kindness</span></div>
      </div>
    </article>`;
}

function recovery() {
  return `
    <article class="kd-trust">
      <p class="kd-read__meta">${icon('key')} Session recovery</p>
      <h2 class="kd-read__title" id="kd-sheet-title">Your key to come back.</h2>
      <p class="kd-trust__lede">You don’t have an account, so this key is how you find your mailbox on a new device. Keep it somewhere private.</p>
      <button type="button" class="kd-key" data-key aria-label="Reveal your recovery key"><span class="kd-key__value">${RECOVERY_KEY}</span><span class="kd-key__cover">${icon('eye')} Tap to reveal</span></button>
      <div class="kd-row"><button type="button" class="kd-btn kd-btn--ghost" data-copy>${icon('copy')} Copy key</button></div>
      <p class="kd-step"><b>↺</b> Restoring on this device?</p>
      <div class="kd-askbar kd-askbar--key"><span class="kd-askbar__icon">${icon('key')}</span><input class="kd-askbar__input" placeholder="Paste your recovery key" aria-label="Recovery key" data-restore-input /><button type="button" class="kd-btn kd-btn--primary" data-restore>Restore</button></div>
      <p class="kd-hint" data-hint hidden></p>
    </article>`;
}

const VIEWS = { safety, privacy, about, recovery };

export function openTrust(kind) {
  const view = VIEWS[kind];
  if (!view) throw new Error(`Unknown trust sheet: ${kind}`);
  openSheet(view(), {
    onMount(body) {
      body.querySelector('[data-key]')?.addEventListener('click', (event) => event.currentTarget.classList.add('is-revealed'));
      body.querySelector('[data-copy]')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(RECOVERY_KEY);
          toast('Recovery key copied. Keep it somewhere private.', 'key');
        } catch (error) {
          console.error('Copying the recovery key failed', error);
          toast('Couldn’t copy automatically — tap the key and copy it by hand.', 'warning-circle');
        }
      });
      body.querySelector('[data-restore]')?.addEventListener('click', () => {
        const input = body.querySelector('[data-restore-input]');
        const hint = body.querySelector('[data-hint]');
        const ok = /^[A-Z]+-[A-Z]+-\d{4}-[A-Z]+-[A-Z]+$/.test(input.value.trim().toUpperCase());
        hint.hidden = false;
        hint.textContent = ok ? 'Mailbox found. Welcome back.' : 'That doesn’t look like a Kindred key yet — it has five parts separated by dashes.';
      });
    },
  });
}

/** Any element with data-trust="safety|privacy|about|recovery" opens the matching sheet. */
export function wireTrust(root = document) {
  root.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-trust]');
    if (!trigger) return;
    event.preventDefault();
    openTrust(trigger.dataset.trust);
  });
}
