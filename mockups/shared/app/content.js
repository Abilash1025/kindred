/** Product content for the full-app mockups, mirroring Kindred's real categories and seed data. */

export const LETTER_CATEGORIES = ['Life', 'Hope', 'Gratitude', 'Reflection', 'Courage', 'Healing', 'Everyday', 'Other'];

export const LETTERS = [
  {
    id: 'kyoto-midnight',
    title: 'To whoever is awake past midnight worrying about next year',
    city: 'Kyoto',
    country: 'Japan',
    category: 'Hope',
    when: 'a rainy Thursday',
    sign: 'someone listening to the rain',
    body: 'It is raining quietly outside my window in Kyoto. Last winter I thought my slow pace meant I was falling behind everyone I grew up with. Looking back twelve months later, the detours taught me how to listen to my own breathing again. Take one unhurried step tomorrow; you do not have to solve your entire life tonight.',
    replies: true,
  },
  {
    id: 'lisbon-tram',
    title: 'A small note of gratitude from a Lisbon morning tram',
    city: 'Lisbon',
    country: 'Portugal',
    category: 'Gratitude',
    when: 'a Tuesday',
    sign: 'someone on a morning tram',
    body: 'Dear stranger, an old baker handed me a warm pastel de nata today because I helped pick up his dropped paper bags. Neither of us shared many words, yet the rest of my week felt softer. If you feel invisible today, please remember that tiny kindnesses ripple much farther than you ever witness.',
    replies: true,
  },
  {
    id: 'toronto-starting-over',
    title: 'Starting over in a city where nobody knows my name',
    city: 'Toronto',
    country: 'Canada',
    category: 'Courage',
    when: 'week three',
    sign: 'a new neighbour, somewhere',
    body: 'Three weeks after moving across provinces for work, the quiet evenings felt heavier than I expected. Tonight I finally cooked dinner just for myself instead of eating out of boxes. Changing chapters is clumsy, and that clumsiness means you are brave enough to try.',
    replies: false,
  },
  {
    id: 'nairobi-rain',
    title: 'From Nairobi after a long week of rain and patience',
    city: 'Nairobi',
    country: 'Kenya',
    category: 'Reflection',
    when: 'a long week',
    sign: 'someone waiting for the sun',
    body: 'Sometimes the hardest days are not dramatic — they are just repetitive and quiet. Wherever you are opening this envelope, I hope something gentle interrupts your routine today.',
    replies: true,
  },
];

export const KINDNESS_CATEGORIES = [
  { id: 'difficult-day', label: 'A difficult day', icon: 'cloud-rain', hint: 'For when today was heavier than usual.' },
  { id: 'motivation', label: 'Motivation', icon: 'lightning', hint: 'A little push to keep going.' },
  { id: 'future', label: 'Future uncertainty', icon: 'compass', hint: 'Waiting, deciding, not knowing yet.' },
  { id: 'achievement', label: 'An achievement', icon: 'trophy', hint: 'Something good happened. Celebrate it with you.' },
  { id: 'general', label: 'General encouragement', icon: 'hand-heart', hint: 'Just something warm, no reason needed.' },
  { id: 'surprise', label: 'Surprise me', icon: 'gift', hint: 'Let a stranger choose what you need.' },
];

export const NOTES = [
  { text: 'Drink some water. Then be proud of one thing.', from: 'a student in Pune' },
  { text: 'Even the moon has phases. You’re fine.', from: 'Helsinki' },
  { text: 'You don’t have to earn being cared for.', from: 'Buenos Aires' },
  { text: 'You are allowed to rest before you’re finished.', from: 'somewhere in Seoul' },
  { text: 'Slow progress is still a direction.', from: 'a retired teacher' },
  { text: 'Your first try counts. It always counted.', from: 'a night shift nurse' },
  { text: 'Somebody is glad you were born. I’m one of them.', from: 'Montréal' },
  { text: 'The plants you keep alive say a lot about you.', from: 'a stranger in Lagos' },
];

export const PILE_WORDS = [
  'you matter',
  'thank you, stranger',
  'proud of you',
  'breathe',
  'you’re not alone',
  'made me smile',
  'rest is allowed',
  'needed this today',
  'hello from Lagos',
  'keep going',
  'so glad you’re here',
  'one day at a time',
  'sending warmth',
  'drink some water',
];

export const OPEN_REQUESTS = [
  { category: 'Future uncertainty', note: 'Waiting on a big life decision this month and trying to stay grounded.', when: '12 min ago' },
  { category: 'A difficult day', note: 'First week back at work after a loss. Everything feels loud.', when: '40 min ago' },
  { category: 'An achievement', note: 'I finished my first half marathon. Nobody around me runs, so I wanted to tell someone.', when: '1 hr ago' },
];

export const SUGGESTIONS = ['You are doing better than you think.', 'Rest is part of the work.', 'Proud of you, stranger.', 'It gets lighter. I promise.'];

export const PERSPECTIVE_CATEGORIES = ['Culture', 'Education', 'Relationships', 'Lifestyle', 'Career', 'Travel', 'Personal development'];

export const QUESTIONS = [
  {
    id: 'quiet-ritual',
    title: 'What quiet daily ritual from your culture helps slow down a stressful week?',
    context: 'Looking for genuine everyday habits — tea breaks, evening walks, shared meals, or small rituals that reset your perspective.',
    category: 'Culture',
    city: 'Lisbon',
    answers: [
      { city: 'Kyoto', country: 'Japan', text: 'Steeping loose-leaf hojicha at 4 p.m. without bringing my phone into the kitchen. Even five minutes of watching steam rise reminds me that time is lived, not only managed.' },
      { city: 'Toronto', country: 'Canada', text: 'Taking a short walk right after sunset regardless of the weather. Seeing neighbours’ warm kitchen lights makes even lonely evenings feel connected.' },
      { city: 'Oaxaca', country: 'Mexico', text: 'Sunday afternoons my grandmother grinds cacao by hand. Nobody rushes her, so nobody rushes anything else either.' },
    ],
  },
  {
    id: 'career-change',
    title: 'How did you know it was time to change career direction rather than push harder?',
    context: 'Trying to tell the difference between temporary burnout and outgrowing the path itself.',
    category: 'Career',
    city: 'Nairobi',
    answers: [{ city: 'Toronto', country: 'Canada', text: 'When rest stopped restoring my curiosity. A vacation cures exhaustion; it cannot cure feeling misaligned with what your days are building.' }],
  },
  {
    id: 'solo-travel',
    title: 'What is one piece of advice about solo travel that changed how you meet strangers?',
    context: '',
    category: 'Travel',
    city: 'Kyoto',
    answers: [{ city: 'Lisbon', country: 'Portugal', text: 'Sitting at neighbourhood café counters instead of dining alone with headphones. People are far warmer when you look unhurried and approachable.' }],
  },
];

export const STATIONS = [
  { angle: -120, city: 'Kyoto', msg: 'Steam rising from hojicha at 4 p.m.' },
  { angle: -70, city: 'Toronto', msg: 'A short walk right after sunset.' },
  { angle: -20, city: 'Lisbon', msg: 'Café counters, not headphones.' },
  { angle: 30, city: 'Nairobi', msg: 'Rest that restores curiosity.' },
  { angle: 80, city: 'Oaxaca', msg: 'Grinding cacao by hand on Sundays.' },
  { angle: 125, city: 'Seoul', msg: 'Starting over is still progress.' },
];

export const INBOX = {
  letters: [
    { from: 'Kyoto', title: 'To whoever is awake past midnight…', when: 'Today, 07:12', unread: true, link: '/letters/kyoto-midnight' },
    { from: 'Nairobi', title: 'From Nairobi after a long week of rain…', when: 'Yesterday', unread: true, link: '/letters/nairobi-rain' },
    { from: 'Lisbon', title: 'A small note of gratitude from a Lisbon tram', when: 'Mon', unread: false, link: '/letters/lisbon-tram' },
  ],
  replies: [
    { from: 'Seoul', title: 'Re: Starting over — “I moved too. It gets warmer.”', when: '2 hr ago', unread: true, link: '/letters/toronto-starting-over' },
  ],
  kindness: [
    { from: 'Helsinki', title: '“Even the moon has phases. You’re fine.”', when: '3 hr ago', unread: true, link: '/kindness' },
    { from: 'Pune', title: '“Drink some water. Then be proud of one thing.”', when: 'Sat', unread: false, link: '/kindness' },
  ],
};

export const SAVED = [
  { kind: 'Letter', text: 'Take one unhurried step tomorrow; you do not have to solve your entire life tonight.', from: 'Kyoto' },
  { kind: 'Kindness', text: 'You are allowed to rest before you’re finished.', from: 'Seoul' },
  { kind: 'Perspective', text: 'A vacation cures exhaustion; it cannot cure feeling misaligned.', from: 'Toronto' },
  { kind: 'Letter', text: 'Tiny kindnesses ripple much farther than you ever witness.', from: 'Lisbon' },
];

export const SAFETY_PRINCIPLES = [
  { icon: 'mask-happy', title: 'Anonymous by design', text: 'No names, emails or phone numbers. Your session lives on your device.' },
  { icon: 'shield-check', title: 'Every word is checked', text: 'Letters, kindness and answers pass moderation before anyone sees them.' },
  { icon: 'hand-palm', title: 'Replies need consent', text: 'Nobody can reply to you unless you allowed it when you wrote.' },
  { icon: 'flag', title: 'Report in one tap', text: 'Harassment, spam, personal info or anything that feels wrong — we review fast.' },
];

export const REPORT_REASONS = ['Harassment', 'Spam', 'Self-harm concern', 'Hate speech', 'Personal information', 'Inappropriate', 'Other'];

export const PRIVACY_SECTIONS = [
  { title: 'What we never collect', text: 'Kindred does not ask for your name, email address, phone number or social accounts. There is no profile to fill in and nothing to follow.' },
  { title: 'Your anonymous session', text: 'When you first visit, your browser receives a private session token. It is stored on your device and lets you see your inbox and saved moments. A recovery key lets you restore it on another device.' },
  { title: 'What we store', text: 'The letters, kindness notes, questions and answers you write; your region if you choose to share it; and moderation records needed to keep everyone safe.' },
  { title: 'How long we keep it', text: 'Content you delete is removed from public view immediately and erased from backups within 30 days.' },
  { title: 'Notifications', text: 'If you turn on push notifications, we store a device subscription to tell you when a letter or kindness arrives. Turn it off any time.' },
];

export const ROUTES = [
  { id: 'home', path: '/', label: 'Home', icon: 'house', tab: 'home' },
  { id: 'letters', path: '/letters', label: 'Letters', icon: 'envelope-simple', tab: 'letters' },
  { id: 'letters-write', path: '/letters/write', label: 'Write a letter', icon: 'pen-nib', tab: 'letters' },
  { id: 'letter-detail', path: '/letters/:id', label: 'A letter', icon: 'envelope-simple-open', tab: 'letters' },
  { id: 'kindness', path: '/kindness', label: 'Kindness', icon: 'hand-heart', tab: 'kindness' },
  { id: 'kindness-request', path: '/kindness/request', label: 'Request kindness', icon: 'hands-praying', tab: 'kindness' },
  { id: 'kindness-give', path: '/kindness/give', label: 'Give kindness', icon: 'gift', tab: 'kindness' },
  { id: 'perspectives', path: '/perspectives', label: 'Perspectives', icon: 'binoculars', tab: 'perspectives' },
  { id: 'perspectives-ask', path: '/perspectives/ask', label: 'Ask a question', icon: 'question', tab: 'perspectives' },
  { id: 'question-detail', path: '/perspectives/:id', label: 'Question', icon: 'chats-circle', tab: 'perspectives' },
  { id: 'inbox', path: '/inbox', label: 'Inbox', icon: 'tray', tab: 'inbox' },
  { id: 'saved', path: '/saved', label: 'Saved', icon: 'bookmark-simple', tab: 'saved' },
  { id: 'session-recovery', path: '/session-recovery', label: 'Session recovery', icon: 'key', tab: 'more' },
  { id: 'safety', path: '/safety', label: 'Safety centre', icon: 'shield-check', tab: 'more' },
  { id: 'privacy', path: '/privacy', label: 'Privacy', icon: 'lock-simple', tab: 'more' },
  { id: 'about', path: '/about', label: 'About', icon: 'globe-hemisphere-west', tab: 'more' },
];

export const TABS = [
  { id: 'home', label: 'Home', icon: 'house', path: '/' },
  { id: 'letters', label: 'Letters', icon: 'envelope-simple', path: '/letters' },
  { id: 'kindness', label: 'Kindness', icon: 'hand-heart', path: '/kindness' },
  { id: 'perspectives', label: 'Perspectives', icon: 'binoculars', path: '/perspectives' },
  { id: 'inbox', label: 'Inbox', icon: 'tray', path: '/inbox' },
  { id: 'saved', label: 'Saved', icon: 'bookmark-simple', path: '/saved' },
];

export const SUBTABS = {
  letters: [
    { label: 'Browse', path: '/letters' },
    { label: 'Write', path: '/letters/write' },
    { label: 'Open a letter', path: '/letters/lisbon-tram' },
  ],
  kindness: [
    { label: 'Hub', path: '/kindness' },
    { label: 'Request', path: '/kindness/request' },
    { label: 'Give', path: '/kindness/give' },
  ],
  perspectives: [
    { label: 'Listen', path: '/perspectives' },
    { label: 'Ask', path: '/perspectives/ask' },
    { label: 'A question', path: '/perspectives/quiet-ritual' },
  ],
  more: [
    { label: 'Safety', path: '/safety' },
    { label: 'Privacy', path: '/privacy' },
    { label: 'About', path: '/about' },
    { label: 'Recovery', path: '/session-recovery' },
  ],
};
