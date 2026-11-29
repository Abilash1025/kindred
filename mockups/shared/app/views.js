import {
  INBOX,
  KINDNESS_CATEGORIES,
  LETTER_CATEGORIES,
  LETTERS,
  NOTES,
  OPEN_REQUESTS,
  PERSPECTIVE_CATEGORIES,
  PRIVACY_SECTIONS,
  QUESTIONS,
  REPORT_REASONS,
  SAFETY_PRINCIPLES,
  SAVED,
  SUGGESTIONS,
} from './content.js';
import { envelopeMarkup } from './widgets/envelope.js';
import { foldMarkup } from './widgets/fold.js';
import { globeMarkup } from './widgets/globe-card.js';
import { notesMarkup } from './widgets/notes.js';
import { pileMarkup } from './widgets/pile.js';
import { radioMarkup } from './widgets/radio.js';
import { swingMarkup } from './widgets/swing.js';

const icon = (name) => `<i class="ph-duotone ph-${name}" aria-hidden="true"></i>`;
const view = (id, inner, extra = '') => `<section class="k-view k-view--${id}" data-view="${id}" ${extra} hidden>${inner}</section>`;

const head = ({ eyebrow, title, lede, actions = '' }) => `
  <header class="k-head" data-rise>
    <p class="k-eyebrow">${eyebrow}</p>
    <h1 class="k-title">${title}</h1>
    ${lede ? `<p class="k-lede">${lede}</p>` : ''}
    ${actions ? `<div class="k-actions">${actions}</div>` : ''}
  </header>`;

const chips = (group, list, { all = 'All' } = {}) => `
  <div class="k-chips" role="group" data-filter-group="${group}">
    ${all ? `<button class="k-chip" type="button" aria-pressed="true" data-filter="*">${all}</button>` : ''}
    ${list.map((c) => `<button class="k-chip" type="button" aria-pressed="false" data-filter="${c}">${c}</button>`).join('')}
  </div>`;

const btn = (label, { href, kind = 'primary', ic, attrs = '' } = {}) =>
  href
    ? `<a class="k-btn k-btn--${kind}" href="#${href}" ${attrs}>${ic ? icon(ic) : ''}<span>${label}</span></a>`
    : `<button class="k-btn k-btn--${kind}" type="button" ${attrs}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;

const NOTES_CENTER = `
  <p class="k-eyebrow">Kindness</p>
  <h2 class="k-display">Words that found <em>exactly</em> the right person.</h2>
  <p class="k-lede">Ask for a little encouragement, or leave some for whoever needs it next. Anonymous, gentle, checked by people who care.</p>
  <div class="k-actions">${btn('Request kindness', { href: '/kindness/request', ic: 'hands-praying' })}${btn('Give kindness', { href: '/kindness/give', kind: 'ghost', ic: 'gift' })}</div>`;

/* ───────────────────────── HOME ───────────────────────── */

function hero({ hero: variant, brand, tagline }) {
  const copy = (cls = '') => `
    <div class="k-hero__copy ${cls}">
      <p class="k-hero__kicker">${icon('globe-hemisphere-west')} Anonymous letters &amp; kindness between strangers</p>
      <h1 class="k-hero__brand">${brand}</h1>
      <p class="k-hero__title">${tagline}</p>
      <div class="k-actions">
        ${btn('Write a letter', { href: '/letters/write', ic: 'pen-nib' })}
        ${btn('Find a little kindness', { href: '/kindness', kind: 'ghost', ic: 'hand-heart' })}
      </div>
    </div>`;

  switch (variant) {
    case 'envelope':
      return `<div class="k-hero k-hero--envelope">${copy()}<div class="k-hero__visual">${envelopeMarkup(LETTERS[1])}<p class="k-hero__caption">${icon('hand-pointing')} Tap the envelope to open it again</p></div></div>`;
    case 'globe':
      return `<div class="k-hero k-hero--globe">${copy('k-hero__copy--center')}<div class="k-hero__visual">${globeMarkup()}</div></div>`;
    case 'pile':
      return `<div class="k-hero k-hero--pile"><div class="k-hero__visual">${pileMarkup({ count: false })}</div>${copy()}</div>`;
    case 'fold':
      return `<div class="k-hero k-hero--fold">${copy()}<div class="k-hero__visual">${foldMarkup({
        stamp: 'Kyoto → anywhere',
        greeting: 'To whoever opens this,',
        middle: 'It is raining quietly in Kyoto. Take one unhurried step tomorrow; you do not have to solve your entire life tonight.',
        closing: 'With warmth, someone listening to the rain',
      })}</div></div>`;
    case 'radio':
      return `<div class="k-hero k-hero--radio">${copy()}<div class="k-hero__visual">${radioMarkup()}</div></div>`;
    default: {
      const unknown = variant;
      throw new Error(`Unknown hero variant: ${unknown}`);
    }
  }
}

function home(opts) {
  const spaces = swingMarkup(
    [
      { title: 'Letters', text: 'Write to a stranger somewhere in the world. Open one written for no one in particular.', icon: 'envelope-simple', href: '/letters', tag: '01' },
      { title: 'Kindness', text: 'Ask for encouragement on a hard day, or leave some for whoever needs it next.', icon: 'hand-heart', href: '/kindness', tag: '02' },
      { title: 'Perspectives', text: 'Ask one honest question. Hear how life looks from other cultures and cities.', icon: 'binoculars', href: '/perspectives', tag: '03' },
    ],
    { label: 'Three ways in' },
  );
  const world =
    opts.hero === 'globe'
      ? `<div class="k-split"><div data-rise><p class="k-eyebrow">Just arrived</p><h2 class="k-h2">A letter is waiting to be opened.</h2><p class="k-lede">Every letter is anonymous, checked with care, and travels to someone who never expected it.</p>${btn('Browse letters', { href: '/letters', kind: 'ghost', ic: 'arrow-right' })}</div><div data-rise>${envelopeMarkup(LETTERS[0])}</div></div>`
      : `<div class="k-split k-split--globe"><div data-rise><p class="k-eyebrow">Right now</p><h2 class="k-h2">Kind words are crossing the planet.</h2><p class="k-lede">Kyoto writes to Lisbon. Nairobi answers Toronto. Each arc is a real kind of moment — anonymous, moderated, and gentle.</p>${btn('About Kindred', { href: '/about', kind: 'ghost', ic: 'arrow-right' })}</div><div data-rise>${globeMarkup()}</div></div>`;

  return view(
    'home',
    `
    ${hero(opts)}
    <section class="k-section k-section--spaces">
      <div class="k-sec-head" data-rise><p class="k-eyebrow">Three ways in</p><h2 class="k-h2">Pick the door that fits today.</h2><p class="k-lede">Each card swings when you scroll past or move over it.</p></div>
      ${spaces}
    </section>
    <section class="k-section k-section--world">${world}</section>
    <section class="k-section k-section--notes">${notesMarkup(NOTES, NOTES_CENTER)}</section>
    <section class="k-section k-section--promise">
      <div class="k-sec-head" data-rise><p class="k-eyebrow">Our promise</p><h2 class="k-h2">Safe enough to be soft.</h2></div>
      <div class="k-grid k-grid--4">${SAFETY_PRINCIPLES.map((p) => `<article class="k-card k-card--principle" data-rise>${icon(p.icon)}<h3>${p.title}</h3><p>${p.text}</p></article>`).join('')}</div>
    </section>
    <section class="k-section k-cta" data-rise>
      <h2 class="k-display">Somebody, somewhere, is <em>waiting</em> for your words.</h2>
      <div class="k-actions">${btn('Write a letter', { href: '/letters/write', ic: 'pen-nib' })}${btn('Read the safety centre', { href: '/safety', kind: 'ghost', ic: 'shield-check' })}</div>
    </section>`,
  );
}

/* ───────────────────────── LETTERS ───────────────────────── */

const letterCard = (l, i) => `
  <a class="k-letter-card k-tone--${(i % 5) + 1}" href="#/letters/${l.id}" data-cat="${l.category}" data-rise>
    <span class="k-letter-card__stamp">${icon('flower-lotus')}<small>${l.city}</small></span>
    <span class="k-letter-card__meta">${l.category} · ${l.country}</span>
    <strong class="k-letter-card__title">${l.title}</strong>
    <span class="k-letter-card__excerpt">${l.body.slice(0, 120)}…</span>
    <span class="k-letter-card__foot">${l.replies ? `${icon('arrow-u-up-left')} Replies open` : `${icon('lock-simple')} No replies`}<span class="k-letter-card__open">Open ${icon('arrow-right')}</span></span>
  </a>`;

function letters() {
  return view(
    'letters',
    `
    <div class="k-page">
      ${head({
        eyebrow: `${icon('envelope-simple')} Letters`,
        title: 'Letters to <em>anyone</em> who needs them.',
        lede: 'Public letters wait here to be opened. Private ones travel to a single stranger’s inbox.',
        actions: `${btn('Write a letter', { href: '/letters/write', ic: 'pen-nib' })}${btn('Your inbox', { href: '/inbox', kind: 'ghost', ic: 'tray' })}`,
      })}
      <div class="k-toolbar" data-rise>
        ${chips('letters', LETTER_CATEGORIES)}
        <div class="k-seg" role="group" aria-label="Visibility">
          <button type="button" class="k-seg__btn" aria-pressed="true">Public</button>
          <button type="button" class="k-seg__btn" aria-pressed="false" data-toast="Private letters arrive in one stranger’s inbox, not here.">Private</button>
        </div>
      </div>
      <div class="k-grid k-grid--letters" data-filter-items="letters">
        ${LETTERS.filter((l) => l.id !== 'nairobi-rain').map(letterCard).join('')}
        <article class="k-letter-card k-letter-card--pending" data-cat="Reflection" data-rise>
          <span class="k-letter-card__meta">${icon('hourglass-medium')} Being checked by a moderator</span>
          <strong class="k-letter-card__title">From Nairobi after a long week of rain and patience</strong>
          <span class="k-letter-card__excerpt">Private letters are read with care before they travel. This one will arrive soon.</span>
        </article>
      </div>
      <p class="k-empty" data-filter-empty="letters" hidden>${icon('envelope-simple-open')} No letters in this category yet — yours could be the first.</p>
    </div>`,
  );
}

function write() {
  return view(
    'letters-write',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('pen-nib')} Write a letter`, title: 'Write it like they’ll <em>keep</em> it.', lede: 'No names, no contact details. Your letter is checked gently before it travels.' })}
      <div class="k-compose">
        <form class="k-form k-paper-form" data-rise onsubmit="return false">
          <label class="k-field"><span>Title</span><input class="k-input" data-bind="stamp" maxlength="80" value="To whoever opens this" /></label>
          <label class="k-field"><span>Opening line</span><input class="k-input" data-bind="greeting" maxlength="80" value="Dear stranger," /></label>
          <label class="k-field"><span>Your letter</span><textarea class="k-textarea k-textarea--lined" data-bind="middle" rows="6" maxlength="3000">Today I noticed the light on the water and thought of you, whoever you are.</textarea></label>
          <label class="k-field"><span>Sign off</span><input class="k-input" data-bind="closing" maxlength="60" value="Warmly, a stranger" /></label>
          <div class="k-field"><span>Category</span>${chips('write-cat', LETTER_CATEGORIES.slice(0, 7), { all: '' })}</div>
          <div class="k-row">
            <label class="k-field"><span>Send to</span>
              <select class="k-select"><option>Anyone, anywhere</option><option>Someone in Asia</option><option>Someone in Europe</option><option>Someone in Africa</option><option>Someone in the Americas</option></select>
            </label>
            <div class="k-field"><span>Visibility</span>
              <div class="k-seg" role="group"><button type="button" class="k-seg__btn" aria-pressed="true">Public</button><button type="button" class="k-seg__btn" aria-pressed="false">Private</button></div>
            </div>
          </div>
          <label class="k-switch"><input type="checkbox" checked /><span class="k-switch__ui"></span> Allow anonymous replies</label>
          <div class="k-actions">
            ${btn('Fold &amp; send', { ic: 'paper-plane-tilt', attrs: 'data-toast="Folded in three and on its way — once a moderator has read it gently."' })}
            ${btn('Save draft', { kind: 'ghost', ic: 'bookmark-simple', attrs: 'data-toast="Draft kept on this device only."' })}
          </div>
        </form>
        <aside class="k-preview" data-rise>
          <p class="k-eyebrow">${icon('eye')} Live preview · tap to fold again</p>
          ${foldMarkup({ stamp: 'To whoever opens this', greeting: 'Dear stranger,', middle: 'Today I noticed the light on the water and thought of you, whoever you are.', closing: 'Warmly, a stranger' })}
          <p class="k-note-line">${icon('shield-check')} Gentle check: <b data-gentle>looks kind</b></p>
        </aside>
      </div>
    </div>`,
  );
}

export function letterDetail(letter) {
  const others = LETTERS.filter((l) => l.id !== letter.id).slice(0, 3);
  return `
    <div class="k-page">
      <a class="k-back" href="#/letters">${icon('arrow-left')} All letters</a>
      <div class="k-reading">
        <div class="k-reading__envelope" data-rise>
          ${envelopeMarkup(letter)}
          <p class="k-hero__caption">${icon('hand-pointing')} Tap the seal to open it again</p>
        </div>
        <article class="k-reading__letter" data-rise>
          <p class="k-eyebrow">${letter.category} · from ${letter.city}, ${letter.country}</p>
          <h1 class="k-h2">${letter.title}</h1>
          <p class="k-reading__body">${letter.body}</p>
          <p class="k-reading__sign">— ${letter.sign}</p>
          <div class="k-actions">
            ${btn('Save', { kind: 'ghost', ic: 'bookmark-simple', attrs: 'data-toggle-label="Saved" aria-pressed="false"' })}
            ${letter.replies ? btn('Reply gently', { ic: 'arrow-u-up-left', attrs: 'data-reveal="reply"' }) : `<span class="k-muted">${icon('lock-simple')} The writer chose no replies</span>`}
            ${btn('Report', { kind: 'quiet', ic: 'flag', attrs: 'data-reveal="report"' })}
          </div>
          <div class="k-reveal" data-reveal-panel="reply" hidden>
            <label class="k-field"><span>Your reply stays anonymous</span><textarea class="k-textarea" rows="4" placeholder="Write back with the same care…"></textarea></label>
            ${btn('Send reply', { ic: 'paper-plane-tilt', attrs: 'data-toast="Reply folded and on its way."' })}
          </div>
          <div class="k-reveal" data-reveal-panel="report" hidden>
            <p class="k-muted">What feels wrong about this letter?</p>
            ${chips('report', REPORT_REASONS, { all: '' })}
            ${btn('Send report', { kind: 'ghost', ic: 'flag', attrs: 'data-toast="Thank you. A moderator will look within hours."' })}
          </div>
        </article>
      </div>
      <section class="k-section">
        <div class="k-sec-head" data-rise><p class="k-eyebrow">Keep reading</p><h2 class="k-h2">More letters on their way.</h2></div>
        <div class="k-grid k-grid--letters">${others.map(letterCard).join('')}</div>
      </section>
    </div>`;
}

/* ───────────────────────── KINDNESS ───────────────────────── */

function kindness({ pileWordsTotal = 18 }) {
  return view(
    'kindness',
    `
    <section class="k-section k-section--notes k-section--first">${notesMarkup(NOTES, NOTES_CENTER.replace('<h2 class="k-display">', '<h1 class="k-display">').replace('</h2>', '</h1>'))}</section>
    <div class="k-page">
      <div class="k-grid k-grid--2 k-choices">
        <a class="k-choice k-tone--1" href="#/kindness/request" data-rise>${icon('hands-praying')}<h2>Ask for a little kindness</h2><p>Tell us what kind of day it is. A stranger writes back — usually within the hour.</p><span class="k-choice__go">Request ${icon('arrow-right')}</span></a>
        <a class="k-choice k-tone--3" href="#/kindness/give" data-rise>${icon('gift')}<h2>Leave some for someone</h2><p>Pick an open request and write a few warm lines. It might be the best part of their week.</p><span class="k-choice__go">Give ${icon('arrow-right')}</span></a>
      </div>
      <section class="k-section k-section--pile">
        <div class="k-sec-head" data-rise><p class="k-eyebrow">The pile</p><h2 class="k-h2">Kind words left today.</h2><p class="k-lede">Every pill is something a stranger sent. Throw them around — they’re sturdier than they look.</p></div>
        <div data-rise>${pileMarkup()}</div>
      </section>
    </div>`,
    `data-pile-total="${pileWordsTotal}"`,
  );
}

function request() {
  return view(
    'kindness-request',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('hands-praying')} Request kindness`, title: 'What kind of day <em>is it?</em>', lede: 'Choose one. Nobody sees who asked — only what you need.' })}
      ${swingMarkup(
        KINDNESS_CATEGORIES.map((c) => ({ title: c.label, text: c.hint, icon: c.icon })),
        { label: 'Kindness categories', selectable: true },
      )}
      <form class="k-form k-form--narrow" data-rise onsubmit="return false">
        <label class="k-field"><span>Anything you’d like them to know? <small>(optional)</small></span><textarea class="k-textarea" rows="4" maxlength="500" placeholder="Waiting on a big life decision this month and trying to stay grounded."></textarea></label>
        <label class="k-switch"><input type="checkbox" checked /><span class="k-switch__ui"></span> Notify me when kindness arrives</label>
        <div class="k-actions">${btn('Ask gently', { ic: 'paper-plane-tilt', attrs: 'data-toast="Request sent. Kindness usually arrives within the hour."' })}</div>
      </form>
    </div>`,
  );
}

function give() {
  return view(
    'kindness-give',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('gift')} Give kindness`, title: 'Someone asked for <em>this</em> today.', lede: 'Choose a request, then write what you would want to hear.' })}
      <div class="k-give">
        <div class="k-requests" role="list" data-rise>
          ${OPEN_REQUESTS.map(
            (r, i) => `
            <button class="k-request${i === 0 ? ' is-selected' : ''}" type="button" role="listitem" aria-pressed="${i === 0}">
              <span class="k-request__cat">${r.category}</span>
              <span class="k-request__note">“${r.note}”</span>
              <span class="k-request__when">${icon('clock')} ${r.when}</span>
            </button>`,
          ).join('')}
        </div>
        <form class="k-form k-give__compose" data-rise onsubmit="return false">
          <label class="k-field"><span>Your kind words</span><textarea class="k-textarea" rows="6" maxlength="600" data-gentle-input placeholder="Write something you’d keep on your fridge…"></textarea></label>
          <div class="k-suggest">${SUGGESTIONS.map((s) => `<button type="button" class="k-chip" data-suggest>${s}</button>`).join('')}</div>
          <div class="k-gentle" data-gentle-meter><span class="k-gentle__bar"><i></i></span><b data-gentle-label>Start typing — we’ll check it feels kind</b></div>
          <div class="k-actions">${btn('Send kindness', { ic: 'hand-heart', attrs: 'data-toast="Sent. Somewhere, a phone just lit up gently."' })}</div>
        </form>
      </div>
    </div>`,
  );
}

/* ───────────────────────── PERSPECTIVES ───────────────────────── */

const questionCard = (q, i) => `
  <a class="k-question k-tone--${(i % 5) + 1}" href="#/perspectives/${q.id}" data-cat="${q.category}" data-station="${i}" data-rise>
    <span class="k-question__meta">${q.category} · asked from ${q.city}</span>
    <strong class="k-question__title">${q.title}</strong>
    <span class="k-question__foot">${icon('chats-circle')} ${q.answers.length} ${q.answers.length === 1 ? 'answer' : 'answers'}<span>Listen ${icon('arrow-right')}</span></span>
  </a>`;

function perspectives() {
  return view(
    'perspectives',
    `
    <div class="k-page">
      <div class="k-split k-split--radio">
        ${head({
          eyebrow: `${icon('binoculars')} Perspectives`,
          title: 'Tune in to how the <em>rest of the world</em> lives.',
          lede: 'One honest question, answered from many cities. Spin the dial to hear a few.',
          actions: `${btn('Ask a question', { href: '/perspectives/ask', ic: 'question' })}`,
        })}
        <div data-rise>${radioMarkup()}</div>
      </div>
      <div class="k-toolbar" data-rise>${chips('questions', PERSPECTIVE_CATEGORIES)}</div>
      <div class="k-grid k-grid--3" data-filter-items="questions">${QUESTIONS.map(questionCard).join('')}</div>
      <p class="k-empty" data-filter-empty="questions" hidden>${icon('radio')} Quiet on this frequency — ask the first question.</p>
    </div>`,
  );
}

function ask() {
  return view(
    'perspectives-ask',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('question')} Ask a question`, title: 'Ask the world <em>one</em> honest thing.', lede: 'Good questions are curious, specific and kind. Answers arrive from people who have lived it.' })}
      <div class="k-compose">
        <form class="k-form" data-rise onsubmit="return false">
          <label class="k-field"><span>Your question</span><textarea class="k-textarea" rows="3" maxlength="200" data-bind="question">What small habit makes your city feel like home?</textarea></label>
          <label class="k-field"><span>A little context <small>(optional)</small></span><textarea class="k-textarea" rows="4" maxlength="800" placeholder="Why are you curious? What have you tried?"></textarea></label>
          <div class="k-field"><span>Category</span>${chips('ask-cat', PERSPECTIVE_CATEGORIES, { all: '' })}</div>
          <label class="k-field"><span>Who should answer?</span><select class="k-select"><option>Anyone, anywhere</option><option>Outside my country</option><option>People in Asia</option><option>People in Europe</option><option>People in Africa</option><option>People in the Americas</option></select></label>
          <div class="k-actions">${btn('Broadcast question', { ic: 'broadcast', attrs: 'data-toast="On air once a moderator has read it."' })}</div>
        </form>
        <aside class="k-preview" data-rise>
          <p class="k-eyebrow">${icon('broadcast')} How it will sound on air</p>
          <div class="k-onair">
            <span class="k-onair__badge">● On air · Lifestyle</span>
            <p class="k-onair__q" data-bind-question>What small habit makes your city feel like home?</p>
            <span class="k-onair__meta">${icon('map-pin')} Asked anonymously · answers open for 14 days</span>
            <span class="k-onair__bars" aria-hidden="true">${'<i></i>'.repeat(18)}</span>
          </div>
        </aside>
      </div>
    </div>`,
  );
}

export function questionDetail(q) {
  return `
    <div class="k-page">
      <a class="k-back" href="#/perspectives">${icon('arrow-left')} All questions</a>
      ${head({ eyebrow: `${q.category} · asked from ${q.city}`, title: q.title, lede: q.context })}
      <div class="k-answers">
        ${q.answers
          .map(
            (a, i) => `
          <article class="k-answer k-tone--${(i % 5) + 1}" data-rise>
            <span class="k-answer__freq">${(91.4 + i * 4.7).toFixed(1)} FM</span>
            <span class="k-answer__from">${icon('map-pin')} ${a.city}, ${a.country}</span>
            <p>${a.text}</p>
            <div class="k-answer__actions">
              <button class="k-iconbtn" type="button" aria-label="Thank this answer" aria-pressed="false" data-toggle-label="Thanked">${icon('heart')}</button>
              <button class="k-iconbtn" type="button" aria-label="Save" aria-pressed="false" data-toggle-label="Saved">${icon('bookmark-simple')}</button>
              <button class="k-iconbtn" type="button" aria-label="Report" data-toast="Thank you. A moderator will look within hours.">${icon('flag')}</button>
            </div>
          </article>`,
          )
          .join('')}
      </div>
      <form class="k-form k-form--narrow" data-rise onsubmit="return false">
        <label class="k-field"><span>Your perspective</span><textarea class="k-textarea" rows="5" maxlength="1500" placeholder="How does it look from where you are?"></textarea></label>
        <div class="k-actions">${btn('Share answer', { ic: 'paper-plane-tilt', attrs: 'data-toast="Thank you — your answer is being read gently."' })}</div>
      </form>
    </div>`;
}

/* ───────────────────────── PERSONAL ───────────────────────── */

const inboxRows = (rows) =>
  rows
    .map(
      (r) => `
    <a class="k-mail${r.unread ? ' is-unread' : ''}" href="#${r.link}">
      <span class="k-mail__stamp">${icon('envelope-simple')}</span>
      <span class="k-mail__from">${r.from}</span>
      <span class="k-mail__title">${r.title}</span>
      <span class="k-mail__when">${r.when}</span>
    </a>`,
    )
    .join('');

function inbox() {
  const tabs = [
    ['letters', 'Letters', INBOX.letters],
    ['replies', 'Replies', INBOX.replies],
    ['kindness', 'Kindness', INBOX.kindness],
  ];
  return view(
    'inbox',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('tray')} Inbox`, title: 'Things that found <em>you</em>.', lede: 'Letters, replies and kindness addressed to this anonymous session.', actions: btn('Turn on gentle notifications', { kind: 'ghost', ic: 'bell-simple', attrs: 'data-toast="Notifications only ever say “something kind arrived”."' }) })}
      <div class="k-tabs" role="tablist" data-tabs>
        ${tabs.map(([id, label, rows], i) => `<button class="k-tabs__btn" role="tab" type="button" aria-selected="${i === 0}" data-tab-target="${id}">${label} <b>${rows.filter((r) => r.unread).length}</b></button>`).join('')}
      </div>
      ${tabs.map(([id, , rows], i) => `<div class="k-mailbox" role="tabpanel" data-tab-panel="${id}" ${i ? 'hidden' : ''}>${inboxRows(rows)}</div>`).join('')}
    </div>`,
  );
}

function saved() {
  return view(
    'saved',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('bookmark-simple')} Saved`, title: 'Pinned to the <em>line</em>.', lede: 'Words you wanted to keep. Only you can see this, on this device.' })}
      ${swingMarkup(
        SAVED.map((s) => ({ title: `“${s.text}”`, text: `— ${s.from}`, tag: s.kind })),
        { label: 'Saved moments' },
      )}
      <p class="k-empty k-empty--tip" data-rise>${icon('lightbulb')} Tip: save anything with the ${icon('bookmark-simple')} button on letters, kindness and answers.</p>
    </div>`,
  );
}

function recovery() {
  return view(
    'session-recovery',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('key')} Session recovery`, title: 'Keep your <em>key</em>, keep your inbox.', lede: 'Kindred has no accounts. This key is the only way to bring your inbox and saved moments to another device.' })}
      <div class="k-grid k-grid--2">
        <article class="k-card k-keycard" data-rise>
          <p class="k-eyebrow">${icon('key')} Your recovery key</p>
          <p class="k-keycard__key" data-key data-real="KND-7Q4M-LISB-ON22-TRAM" aria-live="polite">KND-••••-••••-••••-••••</p>
          <div class="k-actions">
            ${btn('Reveal', { kind: 'ghost', ic: 'eye', attrs: 'data-key-reveal' })}
            ${btn('Copy', { kind: 'ghost', ic: 'copy', attrs: 'data-toast="Copied. Keep it somewhere private."' })}
          </div>
          <p class="k-muted">${icon('warning-circle')} Anyone with this key can read your inbox. Never share it.</p>
        </article>
        <form class="k-card k-form" data-rise onsubmit="return false">
          <p class="k-eyebrow">${icon('arrows-clockwise')} Restore on this device</p>
          <label class="k-field"><span>Paste your key</span><input class="k-input k-input--mono" placeholder="KND-XXXX-XXXX-XXXX-XXXX" /></label>
          ${btn('Restore my session', { ic: 'arrow-right', attrs: 'data-toast="Mockup only — nothing is restored here."' })}
        </form>
      </div>
    </div>`,
  );
}

/* ───────────────────────── TRUST ───────────────────────── */

function safety() {
  return view(
    'safety',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('shield-check')} Safety centre`, title: 'Soft, and <em>safe</em> on purpose.', lede: 'Kindred only works if everyone feels safe to be gentle. Here is how we protect that.' })}
      <div class="k-grid k-grid--4">${SAFETY_PRINCIPLES.map((p) => `<article class="k-card k-card--principle" data-rise>${icon(p.icon)}<h3>${p.title}</h3><p>${p.text}</p></article>`).join('')}</div>
      <section class="k-section k-split">
        <div data-rise><p class="k-eyebrow">Reporting</p><h2 class="k-h2">If something feels wrong, tell us.</h2><p class="k-lede">Every letter, kindness note and answer has a report button. Reports are reviewed by people, usually within a few hours.</p></div>
        <ul class="k-reasons" data-rise>${REPORT_REASONS.map((r) => `<li>${icon('flag')} ${r}</li>`).join('')}</ul>
      </section>
      <aside class="k-callout" data-rise>
        ${icon('first-aid')}
        <div><h3>If you or someone else is in danger</h3><p>Kindred is not an emergency service. Please contact your local emergency number or a crisis line in your country right away.</p></div>
      </aside>
    </div>`,
  );
}

function privacy() {
  return view(
    'privacy',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('lock-simple')} Privacy`, title: 'We know <em>almost nothing</em> about you.', lede: 'And we built it that way on purpose. Last updated 1 November 2026.' })}
      <div class="k-policy">
        <nav class="k-policy__toc" aria-label="Sections">${PRIVACY_SECTIONS.map((s, i) => `<a href="#/privacy" data-scroll-to="policy-${i}">${String(i + 1).padStart(2, '0')} ${s.title}</a>`).join('')}</nav>
        <div class="k-policy__body">${PRIVACY_SECTIONS.map((s, i) => `<section id="policy-${i}" data-rise><h2>${s.title}</h2><p>${s.text}</p></section>`).join('')}</div>
      </div>
    </div>`,
  );
}

function about() {
  return view(
    'about',
    `
    <div class="k-page">
      ${head({ eyebrow: `${icon('globe-hemisphere-west')} About`, title: 'Different lives. <em>Shared</em> feelings. One world.', lede: 'Kindred is a small, quiet place for anonymous letters, kindness and perspectives between strangers in every country.' })}
      <div class="k-stats" data-rise>
        <p><b data-count="128">0</b><span>countries writing</span></p>
        <p><b data-count="42910">0</b><span>letters delivered</span></p>
        <p><b data-count="96">0</b><span>% replies feel kind</span></p>
      </div>
      <section class="k-section">
        <div class="k-sec-head" data-rise><p class="k-eyebrow">What we believe</p><h2 class="k-h2">Three things we will not trade away.</h2></div>
        ${swingMarkup(
          [
            { title: 'Anonymity is a kindness', text: 'Without names, people say the honest, tender thing.', icon: 'mask-happy' },
            { title: 'Slow is a feature', text: 'Letters take time to arrive. That is the point.', icon: 'hourglass-medium' },
            { title: 'People over metrics', text: 'No likes, no followers, no streaks. Just words.', icon: 'hand-heart' },
          ],
          { label: 'Values' },
        )}
      </section>
      <section class="k-section k-cta" data-rise>
        <h2 class="k-display">Write the letter <em>you</em> needed once.</h2>
        <div class="k-actions">${btn('Write a letter', { href: '/letters/write', ic: 'pen-nib' })}${btn('Privacy', { href: '/privacy', kind: 'ghost', ic: 'lock-simple' })}</div>
      </section>
    </div>`,
  );
}

/** All static views plus empty shells for the parameterised detail views. */
export function renderViews(opts) {
  return [
    home(opts),
    letters(),
    write(),
    view('letter-detail', ''),
    kindness(opts),
    request(),
    give(),
    perspectives(),
    ask(),
    view('question-detail', ''),
    inbox(),
    saved(),
    recovery(),
    safety(),
    privacy(),
    about(),
  ].join('');
}
