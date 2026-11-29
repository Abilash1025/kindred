// Read-only responsive audit for the running app.
// Usage: npm run audit:ui            (expects `ng serve` on :4200 and the API on :3100)
//        BASE_URL=http://localhost:4200 node scripts/ui-audit.mjs [--widths=360,1440] [--routes=/,/letters] [--shots]
// Visits each route at each width, then reports horizontal overflow, console/page errors and
// undersized touch targets. It only navigates and scrolls — it never clicks, types or saves anything.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4200';
const API_URL = process.env.API_URL ?? 'http://localhost:3100/api';
const OUT_DIR = join(import.meta.dirname, '..', 'ui-audit');

const args = process.argv.slice(2);
const arg = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const widths = (arg('widths') ?? '360,390,768,1024,1280,1440,1920').split(',').map(Number);
const shots = args.includes('--shots');
const fullShots = args.includes('--full');

async function firstId(path) {
  try {
    const res = await fetch(`${API_URL}${path}`);
    const list = await res.json();
    return Array.isArray(list) && list[0] ? list[0].publicId : null;
  } catch {
    return null;
  }
}

const letterId = await firstId('/letters?limit=1');
const questionId = await firstId('/perspectives/questions?limit=1');
const routes = arg('routes')?.split(',') ?? [
  '/',
  '/letters',
  '/letters/write',
  '/kindness',
  '/kindness/give',
  '/perspectives',
  '/inbox',
  ...(letterId ? [`/letters/${letterId}`] : []),
  ...(questionId ? [`/perspectives/${questionId}`] : []),
  '/saved',
  '/session-recovery',
  '/safety',
  '/privacy',
  '/about',
];

if (shots || fullShots) await mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch();
let problems = 0;

try {
  for (const width of widths) {
    const mobile = width < 768;
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !/favicon|ERR_CONNECTION_REFUSED|WebSocket/i.test(msg.text())) errors.push(msg.text());
    });

    for (const route of routes) {
      errors.length = 0;
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1400);
      const shotName = `${width}-${route === '/' ? 'home' : route.slice(1).replaceAll('/', '_').slice(0, 40)}`;
      if (shots) {
        await page.screenshot({ path: join(OUT_DIR, `${shotName}.jpg`), quality: 72 });
      }
      // Scroll through the page so lazy panels, reveals and the sentinel all run.
      await page.evaluate(async () => {
        const step = innerHeight * 0.8;
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
      });
      await page.waitForTimeout(400);
      if (fullShots) {
        await page.screenshot({ path: join(OUT_DIR, `${shotName}-full.jpg`), quality: 60, fullPage: true });
      }

      const info = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const visible = (el) => {
          const s = getComputedStyle(el);
          return s.visibility !== 'hidden' && s.display !== 'none' && el.getClientRects().length > 0;
        };
        const clipped = (el) => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const o = getComputedStyle(p);
            if (/(hidden|auto|scroll|clip)/.test(o.overflowX) || o.clipPath !== 'none') return true;
          }
          return false;
        };
        const overflow = document.documentElement.scrollWidth - vw;
        const culprits = [...document.querySelectorAll('body *')]
          .filter((el) => visible(el) && !clipped(el) && el.getBoundingClientRect().right > vw + 1)
          .slice(0, 6)
          .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(el.getBoundingClientRect().right)}`);
        const sheet = document.querySelector('.kd-sheet:not([hidden]) .kd-sheet__panel');
        const scope = sheet ?? document;
        const small = [...scope.querySelectorAll('button, a[href], select, input:not([type=hidden]), textarea')]
          .filter((el) => visible(el) && !el.closest('[hidden], .k-pile__bodies, .foot__mark, .visually-hidden'))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.height < 32 || r.width < 32) && !el.matches('.kd-link, a:not([class]), .postcard a');
          })
          .slice(0, 4)
          .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)} "${(el.textContent ?? '').trim().slice(0, 24)}"`);
        return { overflow, culprits, small, sheetOpen: !!sheet };
      });

      const bad = info.overflow > 0 || errors.length > 0;
      if (bad) problems++;
      const label = `${String(width).padStart(4)} ${route}${info.sheetOpen ? ' [sheet]' : ''}`;
      console.log(`${bad ? 'FAIL' : 'ok  '} ${label}${info.overflow > 0 ? ` overflowX=${info.overflow}` : ''}`);
      info.culprits.forEach((c) => console.log(`       overflow: ${c}`));
      errors.slice(0, 4).forEach((e) => console.log(`       error: ${e.slice(0, 300)}`));
      info.small.forEach((s) => console.log(`       small target: ${s}`));
    }
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(problems ? `\n${problems} page(s) need attention.` : '\nAll pages clean.');
process.exitCode = problems ? 1 : 0;
