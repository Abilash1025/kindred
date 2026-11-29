// Usage: node scripts/shoot-page.mjs <slug> [--mobile]
// Screenshots the hero and every section[id] of a single-page mockup, plus an opened letter sheet; reports errors and overflow.
import { mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5180';
const OUT_DIR = join(import.meta.dirname, '..', 'shots', 'page');
const PREVIEW_DIR = join(import.meta.dirname, '..', 'public', 'previews');

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
if (!slug) {
  console.error('Usage: node scripts/shoot-page.mjs <slug> [--mobile]');
  process.exit(2);
}
const mobile = args.includes('--mobile');
const tag = mobile ? 'mobile' : 'desktop';
const vp = mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 };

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
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(`${err.message}\n${(err.stack ?? '').split('\n').slice(1, 4).join('\n')}`));
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));

  await page.goto(`${BASE_URL}/${slug}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2600);

  const shoot = async (name) => {
    const file = join(OUT_DIR, `${slug}-${tag}-${name}.jpg`);
    await page.screenshot({ path: file, quality: 78 });
    return file;
  };

  const hero = await shoot('00-hero');
  if (!mobile) await copyFile(hero, join(PREVIEW_DIR, `${slug}.jpg`));

  const ids = await page.evaluate(() => [...document.querySelectorAll('section[id]')].map((s) => s.id));
  for (const [i, id] of ids.entries()) {
    await page.evaluate((sid) => {
      const el = document.getElementById(sid);
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'instant' });
    }, id);
    await page.waitForTimeout(1800);
    await shoot(`${String(i + 1).padStart(2, '0')}-${id}`);
  }

  if (await page.locator('[data-thread]').count()) {
    await page.locator('.th-choice[data-flow="read"]').first().click();
    await page.waitForTimeout(2400);
    await shoot('50-thread-read');
    await page.fill('.th-say__input', 'rough day today');
    await page.press('.th-say__input', 'Enter');
    await page.waitForTimeout(2600);
    await shoot('51-thread-say');
  }

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(1200);
  await shoot('29-footer');

  const roomTabs = await page.locator('[data-tabs] .room-tab').count();
  for (let i = 0; i < roomTabs; i++) {
    const tab = page.locator('[data-tabs] .room-tab').nth(i);
    const name = await tab.getAttribute('data-tab');
    await tab.click();
    await page.evaluate(() => {
      const el = document.getElementById('room');
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 260, behavior: 'instant' });
    });
    await page.waitForTimeout(1800);
    await shoot(`3${i}-tab-${name}`);
    const subs = page.locator(`[data-panel="${name}"] [data-sub-btn]`);
    if ((await subs.count()) > 1) {
      await subs.nth(1).click();
      await page.waitForTimeout(1400);
      await shoot(`3${i}b-tab-${name}-sub`);
      await subs.nth(0).click();
    }
  }
  if (roomTabs) await page.locator('[data-tabs] .room-tab').first().click();

  if (await page.locator('[data-wall]').count()) {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(400);
    await page.locator('.hero [data-compose], .wall-hero [data-compose]').first().click();
    await page.waitForTimeout(800);
    await page.fill('.wall-box__text', 'You are doing so much better than you think, stranger.');
    await page.waitForTimeout(300);
    await shoot('52-wall-compose');
    await page.click('[data-pin]');
    await page.waitForTimeout(2600);
    await shoot('53-wall-pinned');
    await page.keyboard.press('Escape');
  }

  const opener = page.locator('[data-deck="open"], [data-open-letter], .wall-card__hit[data-act="open"]').filter({ visible: true }).first();
  if (await opener.count()) {
    await opener.scrollIntoViewIfNeeded();
    await opener.click();
    await page.waitForTimeout(1200);
    await shoot('99-sheet');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }

  const info = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const overflow = document.documentElement.scrollWidth - width;
    return {
      overflow,
      height: document.documentElement.scrollHeight,
      culprits:
        overflow > 0
          ? [...document.querySelectorAll('body *')]
              .filter((el) => el.getBoundingClientRect().right > width + 1 && el.offsetParent !== null)
              .slice(0, 6)
              .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(el.getBoundingClientRect().right)}`)
          : [],
    };
  });
  const status = errors.length || info.overflow > 0 ? 'WARN' : 'OK';
  if (status === 'WARN') failures++;
  console.log(`${status} ${slug} ${tag} sections=${ids.join(',')} height=${info.height} overflowX=${info.overflow}`);
  errors.forEach((e) => console.log(`   error: ${e}`));
  info.culprits.forEach((c) => console.log(`   overflow: ${c}`));
  await context.close();
} finally {
  await browser.close();
}

process.exitCode = failures ? 1 : 0;
