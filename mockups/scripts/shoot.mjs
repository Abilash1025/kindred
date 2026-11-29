// Usage: node scripts/shoot.mjs [slug ...]   (dev server must be running on BASE_URL)
import { readdirSync } from 'node:fs';
import { mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5180';
const OUT_DIR = join(import.meta.dirname, '..', 'shots');
const PREVIEW_DIR = join(import.meta.dirname, '..', 'public', 'previews');
const ALL = readdirSync(join(import.meta.dirname, '..'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^\d{2}-/.test(entry.name))
  .map((entry) => entry.name)
  .sort();

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true },
};

const slugs = process.argv.slice(2).length ? process.argv.slice(2) : ALL;

await mkdir(OUT_DIR, { recursive: true });
await mkdir(PREVIEW_DIR, { recursive: true });

const browser = await chromium.launch();
let failures = 0;

try {
  for (const slug of slugs) {
    for (const [name, vp] of Object.entries(viewports)) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile ?? false,
        hasTouch: vp.hasTouch ?? false,
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));

      await page.goto(`${BASE_URL}/${slug}/`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2600);
      await page.screenshot({ path: join(OUT_DIR, `${slug}-${name}-0.jpg`), quality: 80 });

      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const stops = name === 'desktop' ? 5 : 4;
      for (let i = 1; i <= stops; i++) {
        const y = Math.round(((height - vp.height) * i) / stops);
        await page.mouse.wheel(0, 0);
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(1400);
        await page.screenshot({ path: join(OUT_DIR, `${slug}-${name}-${i}.jpg`), quality: 80 });
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      const status = errors.length || overflow > 0 ? 'WARN' : 'OK';
      if (status === 'WARN') failures++;
      console.log(`${status} ${slug} ${name} height=${height} overflowX=${overflow}`);
      errors.forEach((e) => console.log(`   error: ${e}`));
      if (overflow > 0) {
        const culprits = await page.evaluate(() => {
          const width = document.documentElement.clientWidth;
          return [...document.querySelectorAll('body *')]
            .filter((el) => el.getBoundingClientRect().right > width + 1)
            .slice(0, 6)
            .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(el.getBoundingClientRect().right)}`);
        });
        culprits.forEach((c) => console.log(`   overflow: ${c}`));
      }

      if (name === 'desktop') {
        await copyFile(join(OUT_DIR, `${slug}-desktop-0.jpg`), join(PREVIEW_DIR, `${slug}.jpg`));
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
}

process.exitCode = failures ? 1 : 0;
