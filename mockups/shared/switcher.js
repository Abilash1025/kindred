import './switcher.css';

export const MOCKUPS = [
  { slug: '15-airmail-atlas', name: 'Airmail Atlas' },
  { slug: '18-folded-paper', name: 'Folded Paper' },
  { slug: '20-kindred-desk', name: 'Final · Kindred Desk' },
  { slug: '21-kindred-thread', name: 'Final · Kindred Thread' },
  { slug: '22-postcard-wall', name: 'Final · Postcard Wall' },
];

export function mountSwitcher() {
  const current = window.location.pathname;
  const nav = document.createElement('nav');
  nav.className = 'mk-switcher';
  nav.setAttribute('aria-label', 'Mockup switcher');

  const home = document.createElement('a');
  home.href = '/';
  home.className = 'mk-switcher__home';
  home.textContent = 'All';
  nav.append(home);

  let active = null;
  for (const m of MOCKUPS) {
    const href = `/${m.slug}/`;
    const no = m.slug.slice(0, 2);
    const a = document.createElement('a');
    a.href = href;
    a.title = `${no} ${m.name}`;
    a.textContent = no;
    if (current.startsWith(href)) {
      a.setAttribute('aria-current', 'page');
      a.textContent = `${no} ${m.name}`;
      active = a;
    }
    nav.append(a);
  }

  document.body.append(nav);
  active?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
