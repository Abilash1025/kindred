import '../shared/app/base.css';
import '../shared/kind/kind.css';
import './style.css';
import { mountKind } from '../shared/kind/kind.js';
import { nudge, scrollToEl } from '../shared/kind/ui.js';
import { createThread, openDrawer } from './thread.js';

let thread = null;

const opts = {
  globe: {
    land: '#1F2A44',
    landAlt: '#4F8FD8',
    spark: '#F2763B',
    sea: '#E4EEFA',
    arc: '#F2763B',
    ghost: '#4F8FD8',
    glow: '#B9D3F2',
    marker: '#54B78F',
    occluder: '#ffffff',
  },
  onLetter: (draft) =>
    thread.react(
      draft.visibility === 'public'
        ? 'Your letter is folded and heading for the open shelf. Someone, somewhere, is going to need exactly that.'
        : 'Sealed and on its way to one stranger’s mailbox. I’ll let you know if they write back.',
      ['read', 'give'],
    ),
  onAskKindness: (request) =>
    thread.react(`I’ve sent your request for “${request.category.label}” out into the world. While strangers write, maybe read something gentle?`, ['read', 'mail']),
  onGive: () => thread.react('That was really kind of you. Want to keep going?', ['give', 'write']),
  onQuestion: () => thread.react('Your question is travelling. Postcards will land in your mailbox as people answer.', ['read', 'mail']),
};

thread = createThread(document.querySelector('[data-thread]'), { opts });
mountKind(opts);
thread.welcome();

const form = document.querySelector('[data-say]');
const input = form.querySelector('input');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    nudge(form, null, '');
    input.focus();
    return;
  }
  input.value = '';
  thread.say(text);
});

document.addEventListener('click', (event) => {
  const start = event.target.closest('[data-start]');
  const drawer = event.target.closest('[data-drawer]');
  const focus = event.target.closest('[data-focus-say]');
  if (start) {
    scrollToEl(document.querySelector('#thread'), -90);
    thread.flow(start.dataset.start);
  } else if (drawer) {
    openDrawer(drawer.dataset.drawer);
  } else if (focus) {
    setTimeout(() => input.focus({ preventScroll: true }), 900);
  }
});
