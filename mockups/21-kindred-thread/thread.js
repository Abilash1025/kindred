import { gsap, prefersReducedMotion } from '../shared/core.js';
import { mountIn } from '../shared/kind/kind.js';
import { esc, icon, openSheet, scrollToEl } from '../shared/kind/ui.js';

const FLOWS = {
  read: {
    choice: 'Read something kind',
    icon: 'envelope-open',
    me: 'I’d like to read something kind.',
    say: 'Here’s today’s pile. Drag one toward you to keep it, push it away to pass it on, or just tap to open.',
    kind: 'deck',
  },
  write: {
    choice: 'Write a letter',
    icon: 'pen-nib',
    me: 'I want to write a letter.',
    say: 'Lovely. Just write on the paper — pick a stamp and I’ll handle the folding.',
    kind: 'composer',
  },
  ask: {
    choice: 'I could use some encouragement',
    icon: 'hand-heart',
    me: 'I could use a little encouragement.',
    say: 'I’m really glad you said so. Pick whatever fits today — one tap is enough.',
    kind: 'mood',
  },
  give: {
    choice: 'Cheer someone up',
    icon: 'gift',
    me: 'I want to cheer someone up.',
    say: 'These strangers asked for warmth today. Flip a card and write on the back.',
    kind: 'give',
  },
  world: {
    choice: 'Ask the world',
    icon: 'globe-hemisphere-west',
    me: 'I want to ask the world something.',
    say: 'Type your question in one line. Answers come back as postcards from other countries.',
    kind: 'world',
  },
  mail: {
    choice: 'Check my mailbox',
    icon: 'tray',
    me: 'Show me my mailbox.',
    say: 'Here’s everything that found you. Someone in Seoul is hoping to keep writing.',
    kind: 'mailbox',
  },
};

const FOLLOW_UPS = {
  read: ['write', 'give', 'mail'],
  write: ['read', 'give', 'world'],
  ask: ['read', 'mail', 'give'],
  give: ['read', 'write', 'ask'],
  world: ['read', 'write', 'mail'],
  mail: ['read', 'write', 'ask'],
};

/** Very small intent guess so people can just type what they want. */
export function intent(text) {
  const t = text.toLowerCase().trim();
  if (t.endsWith('?') && t.length > 15) return 'world';
  if (/(mail|inbox|repl(y|ies))/.test(t)) return 'mail';
  if (/(sad|tired|rough|hard day|lonely|anxious|stress|down|overwhelm|encourag|bad day)/.test(t)) return 'ask';
  if (/(cheer|give|someone else|be kind|help someone)/.test(t)) return 'give';
  if (/(write|send a letter|letter to)/.test(t)) return 'write';
  if (/(read|open|letter|something kind)/.test(t)) return 'read';
  if (/(ask|question|curious|world)/.test(t)) return 'world';
  return null;
}

const crane = `<span class="th-avatar" aria-hidden="true">${icon('paper-plane-tilt')}</span>`;

export function createThread(list, { opts = {} } = {}) {
  let queue = Promise.resolve();

  const append = (html) => {
    list.insertAdjacentHTML('beforeend', html);
    const node = list.lastElementChild;
    if (!prefersReducedMotion) gsap.from(node, { y: 18, autoAlpha: 0, duration: 0.55, ease: 'expo.out', clearProps: 'opacity,visibility,transform' });
    return node;
  };

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, prefersReducedMotion ? 0 : ms));

  const choices = (ids, label = '') =>
    append(`
      <div class="th-choices ${label ? '' : 'th-choices--big'}" role="group" aria-label="${label || 'What would you like to do?'}">
        ${label ? `<p class="th-choices__label">${label}</p>` : ''}
        ${ids.map((id) => `<button type="button" class="th-choice" data-flow="${id}">${icon(FLOWS[id].icon)}<span>${FLOWS[id].choice}</span></button>`).join('')}
      </div>`);

  const kindredSays = async (text, { component, attrs = '' } = {}) => {
    const typing = append(`<div class="th-msg th-msg--kindred">${crane}<div class="th-bubble"><span class="kd-typing"><i></i><i></i><i></i></span></div></div>`);
    await wait(650);
    typing.remove();
    const msg = append(`
      <div class="th-msg th-msg--kindred">
        ${crane}
        <div class="th-stack">
          <div class="th-bubble"><p>${text}</p></div>
          ${component ? `<div class="th-card"><div data-kind="${component}" ${attrs}></div></div>` : ''}
        </div>
      </div>`);
    if (component) mountIn(msg, opts);
    return msg;
  };

  const meSays = (text) => append(`<div class="th-msg th-msg--me"><div class="th-bubble"><p>${esc(text)}</p></div></div>`);

  const run = (task) => {
    queue = queue.then(task).catch((error) => {
      console.error('Thread step failed', error);
      append(`<div class="th-msg th-msg--kindred">${crane}<div class="th-bubble"><p>Something got tangled in the post. Try that again?</p></div></div>`);
    });
    return queue;
  };

  const doFlow = async (id, { said, question } = {}) => {
    const f = FLOWS[id];
    if (!f) throw new Error(`Unknown flow: ${id}`);
    list.querySelectorAll('.th-choices').forEach((c) => c.classList.add('is-spent'));
    const mine = meSays(said ?? f.me);
    scrollToEl(mine, -140);
    const msg = await kindredSays(f.say, { component: f.kind, attrs: f.kind === 'composer' ? 'data-compact="true"' : '' });
    if (question) {
      const input = msg.querySelector('[data-ask-input]');
      input.value = question;
      input.dispatchEvent(new Event('input'));
    }
    await wait(300);
    choices(FOLLOW_UPS[id], 'When you’re ready —');
  };

  const flow = (id, options) => run(() => doFlow(id, options));

  const say = (text) =>
    run(async () => {
      const id = intent(text);
      if (id) {
        await doFlow(id, { said: text, question: id === 'world' && text.trim().endsWith('?') ? text.trim() : undefined });
        return;
      }
      list.querySelectorAll('.th-choices').forEach((c) => c.classList.add('is-spent'));
      scrollToEl(meSays(text), -140);
      await kindredSays('Thank you for telling me. I’m a simple post office — here’s what I can do for you:');
      choices(Object.keys(FLOWS));
    });

  const react = (text, follow) =>
    run(async () => {
      await kindredSays(text);
      if (follow) choices(follow, 'Maybe next —');
    });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-flow]');
    if (!button || button.closest('.is-spent')) return;
    flow(button.dataset.flow);
  });

  return {
    flow,
    say,
    react,
    welcome() {
      append(`
        <div class="th-msg th-msg--kindred">
          ${crane}
          <div class="th-stack">
            <div class="th-bubble"><p>Hi stranger. I’m Kindred — think of me as a little post office between people who’ll never meet.</p></div>
            <div class="th-bubble"><p>No sign-up, no names. <strong>What would feel good right now?</strong></p></div>
          </div>
        </div>`);
      choices(Object.keys(FLOWS));
    },
  };
}

export function openDrawer(kind) {
  const titles = {
    mailbox: ['tray', 'Your mailbox', 'Everything that found you, kept on this device.'],
    saved: ['push-pin', 'Pinned to the line', 'Words you wanted to keep. Only you can see these.'],
  };
  const [ic, title, lede] = titles[kind] ?? [];
  if (!title) throw new Error(`Unknown drawer: ${kind}`);
  openSheet(
    `<p class="kd-read__meta">${icon(ic)} ${kind}</p><h2 class="kd-read__title" id="kd-sheet-title">${title}</h2><p class="kd-trust__lede">${lede}</p><div data-kind="${kind}"></div>`,
    { wide: kind === 'saved', onMount: (body) => mountIn(body) },
  );
}
