import { gsap, prefersReducedMotion } from '../core.js';
import { INBOX } from '../app/content.js';
import { letterById, openLetter, reactionsMarkup, replyBlock, reportBlock, wireResponses } from './letters.js';
import { burst, esc, icon, openSheet, toast } from './ui.js';

const TABS = [
  { id: 'letters', label: 'Letters', icon: 'envelope-simple' },
  { id: 'replies', label: 'Replies', icon: 'chats-circle' },
  { id: 'kindness', label: 'Kindness', icon: 'hand-heart' },
];

/** Keeps every [data-mail-count] badge on the page in sync. */
function syncBadges(state) {
  const unread = Object.values(state)
    .flat()
    .filter((m) => m.unread).length;
  document.querySelectorAll('[data-mail-count]').forEach((badge) => {
    badge.textContent = String(unread);
    badge.hidden = unread === 0;
  });
}

function openNote(item) {
  const text = item.title.replace(/^Re: [^—]+— /, '').replace(/[“”]/g, '');
  openSheet(
    `
    <article class="kd-read kd-read--note">
      <p class="kd-read__meta">${icon('map-pin')} from ${esc(item.from)} · ${esc(item.when)}</p>
      <h2 class="kd-read__title kd-read__title--note" id="kd-sheet-title">“${esc(text)}”</h2>
      <p class="kd-read__ask">Send something back?</p>
      ${reactionsMarkup()}
      <div class="kd-row kd-row--actions">
        <button type="button" class="kd-btn kd-btn--primary" data-open-reply aria-expanded="false">${icon('pen-nib')} Say thank you</button>
        <button type="button" class="kd-link" data-open-report>${icon('flag')} Something wrong?</button>
      </div>
      ${replyBlock('A short thank-you means a lot…')}
      ${reportBlock()}
    </article>`,
    { onMount: (body) => wireResponses(body, { to: `someone in ${item.from}` }) },
  );
}

function openConversation() {
  const thread = [
    { me: true, text: 'Changing chapters is clumsy, and that clumsiness means you are brave enough to try.', when: 'Your letter · Mon' },
    { me: false, text: 'I moved to Seoul alone last spring. The first month I ate dinner standing up. It gets warmer — the corner shop owner now saves me the last melon bread.', when: 'Seoul · 2 hr ago' },
  ];
  openSheet(
    `
    <article class="kd-convo">
      <p class="kd-read__meta">${icon('chats-circle')} A conversation you agreed to · both anonymous</p>
      <h2 class="kd-read__title" id="kd-sheet-title">You &amp; someone in Seoul</h2>
      <div class="kd-convo__list">
        ${thread.map((m) => `<div class="kd-bubble ${m.me ? 'kd-bubble--me' : ''}"><p>${esc(m.text)}</p><small>${esc(m.when)}</small></div>`).join('')}
      </div>
      <div class="kd-convo__compose">
        <textarea class="kd-paper-input" rows="2" maxlength="1200" placeholder="Write back…" aria-label="Your message"></textarea>
        <button type="button" class="kd-btn kd-btn--primary" data-convo-send>${icon('paper-plane-tilt')} Send</button>
      </div>
      <div class="kd-row">
        <button type="button" class="kd-link" data-convo-end>${icon('door-open')} End this conversation kindly</button>
      </div>
    </article>`,
    {
      onMount(body) {
        const list = body.querySelector('.kd-convo__list');
        const area = body.querySelector('textarea');
        body.querySelector('[data-convo-send]').addEventListener('click', (event) => {
          const text = area.value.trim();
          if (!text) {
            area.focus();
            return;
          }
          list.insertAdjacentHTML('beforeend', `<div class="kd-bubble kd-bubble--me kd-bubble--pending"><p>${esc(text)}</p><small>${icon('clock')} Gentle check, then delivered</small></div>`);
          if (!prefersReducedMotion) gsap.from(list.lastElementChild, { y: 20, autoAlpha: 0, duration: 0.5, ease: 'expo.out' });
          area.value = '';
          burst(event.currentTarget, { ic: 'paper-plane-tilt', count: 6 });
        });
        body.querySelector('[data-convo-end]').addEventListener('click', (event) => {
          event.currentTarget.closest('.kd-row').innerHTML = `<p class="kd-done">${icon('heart')} Conversation closed. They’ll get a soft “thank you for writing”.</p>`;
        });
      },
    },
  );
}

export function createMailbox(el) {
  const state = structuredClone(INBOX);
  let tab = 'letters';
  let consent = 'pending';

  const render = () => {
    const items = state[tab];
    el.innerHTML = `
      <div class="kd-mail">
        <div class="kd-mail__tabs" role="tablist" aria-label="Mailbox">
          ${TABS.map((t) => {
            const unread = state[t.id].filter((m) => m.unread).length;
            return `<button type="button" role="tab" class="kd-mail__tab" aria-selected="${t.id === tab}" data-tab="${t.id}">${icon(t.icon)} ${t.label}${unread ? `<b>${unread}</b>` : ''}</button>`;
          }).join('')}
        </div>
        ${
          consent === 'pending'
            ? `<div class="kd-consent">
                <span class="kd-consent__icon">${icon('hand-waving')}</span>
                <div><p><strong>Someone in Seoul</strong> would like to keep writing with you about “Starting over”.</p><p class="kd-fine">Nobody can message you unless you say yes. You can end it any time.</p></div>
                <div class="kd-consent__actions"><button type="button" class="kd-btn kd-btn--primary" data-consent="yes">Start a conversation</button><button type="button" class="kd-link" data-consent="no">Not now</button></div>
              </div>`
            : consent === 'yes'
              ? `<button type="button" class="kd-consent kd-consent--open" data-convo><span class="kd-consent__icon">${icon('chats-circle')}</span><div><p><strong>You &amp; someone in Seoul</strong></p><p class="kd-fine">Conversation open · tap to read and reply</p></div>${icon('arrow-right')}</button>`
              : ''
        }
        <ul class="kd-mail__list" role="tabpanel">
          ${items
            .map(
              (m, i) => `
            <li>
              <button type="button" class="kd-mail__item ${m.unread ? 'is-unread' : ''}" data-i="${i}">
                <span class="kd-mail__stamp">${icon(TABS.find((t) => t.id === tab).icon)}</span>
                <span class="kd-mail__text"><strong>${esc(m.title)}</strong><small>from ${esc(m.from)} · ${esc(m.when)}</small></span>
                ${m.unread ? '<span class="kd-mail__dot" aria-label="Unread"></span>' : ''}
              </button>
            </li>`,
            )
            .join('')}
        </ul>
      </div>`;
    syncBadges(state);
  };

  el.addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-tab]');
    const item = event.target.closest('[data-i]');
    const consentBtn = event.target.closest('[data-consent]');
    if (tabBtn) {
      tab = tabBtn.dataset.tab;
      render();
      if (!prefersReducedMotion) gsap.from(el.querySelectorAll('.kd-mail__item'), { y: 12, autoAlpha: 0, stagger: 0.05, duration: 0.4, ease: 'expo.out' });
    } else if (consentBtn) {
      consent = consentBtn.dataset.consent;
      if (consent === 'yes') {
        burst(consentBtn, { count: 10 });
        toast('Conversation open. Say hello whenever you like.', 'chats-circle');
      } else {
        toast('No problem. They won’t be able to message you.', 'hand-palm');
      }
      render();
    } else if (event.target.closest('[data-convo]')) {
      openConversation();
    } else if (item) {
      const mail = state[tab][Number(item.dataset.i)];
      mail.unread = false;
      render();
      const letter = mail.link.startsWith('/letters/') ? letterById(mail.link.split('/').pop()) : null;
      if (letter && tab === 'letters') openLetter(letter);
      else openNote(mail);
    }
  });

  render();
}
