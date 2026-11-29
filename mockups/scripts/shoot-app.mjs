// Usage: node scripts/shoot-app.mjs <slug> [--mobile] [--routes=/,/letters]
// Visits every hash route of a full-product mockup, screenshots it and reports errors / horizontal overflow.
import { mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5180';
const OUT_DIR = join(import.meta.dirname, '..', 'shots', 'app');
const PREVIEW_DIR = join(import.meta.dirname, '..', 'public', 'previews');

const ROUTES = [
  '/',
  '/letters',
  '/letters/write',
  '/letters/lisbon-tram',
  '/kindness',
  '/kindness/request',
  '/kindness/give',
  '/perspectives',
  '/perspectives/ask',
  '/perspectives/quiet-ritual',
  '/inbox',
  '/saved',
  '/session-recovery',
  '/safety',
  '/privacy',
  '/about',
];

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
if (!slug) {
  console.error('Usage: node scripts/shoot-app.mjs <slug> [--mobile] [--routes=/,/letters] [--full]');
  process.exit(2);
}
const mobile = args.includes('--mobile');
const full = args.includes('--full');
const routeArg = args.find((a) => a.startsWith('--routes='));
const routes = routeArg ? routeArg.slice(9).split(',') : ROUTES;
const vp = mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 };
const tag = mobile ? 'mobile' : 'desktop';

await mkdir(OUT_DIR, { recursive: true });
await mkdir(PREVIEW_DIR, { recursive: true });

const browser = await chromium.launch();
let failures = 0;

try {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile ?? false,
    hasTouch: vp.hasTouch ?? false,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(`${err.message}\n${(err.stack ?? '').split('\n').slice(1, 4).join('\n')}`));
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));

  await page.goto(`${BASE_URL}/${slug}/#/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  if (errors.length) {
    failures++;
    console.log(`WARN ${slug} ${tag} initial load`);
    errors.forEach((e) => console.log(`   error: ${e}`));
  }

  for (const route of routes) {
    errors.length = 0;
    await page.evaluate((r) => (location.hash = `#${r}`), route);
    await page.waitForTimeout(2400);
    const name = route === '/' ? 'home' : route.slice(1).replaceAll('/', '_');
    const file = join(OUT_DIR, `${slug}-${tag}-${name}.jpg`);
    await page.screenshot({ path: file, quality: 78, fullPage: full });

    const info = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const view = document.querySelector('[data-view]:not([hidden])');
      return {
        overflow: document.documentElement.scrollWidth - width,
        height: document.documentElement.scrollHeight,
        view: view?.dataset.view ?? 'none',
        culprits:
          document.documentElement.scrollWidth - width > 0
            ? [...document.querySelectorAll('body *')]
                .filter((el) => el.getBoundingClientRect().right > width + 1 && el.offsetParent !== null)
                .slice(0, 5)
                .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(el.getBoundingClientRect().right)}`)
            : [],
      };
    });
    const status = errors.length || info.overflow > 0 ? 'WARN' : 'OK';
    if (status === 'WARN') failures++;
    console.log(`${status} ${slug} ${tag} ${route} view=${info.view} height=${info.height} overflowX=${info.overflow}`);
    errors.forEach((e) => console.log(`   error: ${e}`));
    info.culprits.forEach((c) => console.log(`   overflow: ${c}`));
    if (route === '/' && !mobile) await copyFile(file, join(PREVIEW_DIR, `${slug}.jpg`));
  }
  await context.close();
} finally {
  await browser.close();
}

process.exitCode = failures ? 1 : 0;
