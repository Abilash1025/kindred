import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT_DIR = path.resolve('frontend/public/images');

const illustrations = {
  'hero-stationery': `
<svg width="960" height="720" viewBox="0 0 960 720" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgPaper" x1="0" y1="0" x2="960" y2="720" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#F8F7F5"/>
    </linearGradient>
    <filter id="softShadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="0" dy="18" stdDeviation="24" flood-color="#391A45" flood-opacity="0.08"/>
    </filter>
    <filter id="penShadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="4" dy="12" stdDeviation="10" flood-color="#391A45" flood-opacity="0.12"/>
    </filter>
  </defs>

  <rect width="960" height="720" fill="url(#bgPaper)"/>

  <g stroke="#344B4F" stroke-opacity="0.14" stroke-width="1.5">
    <circle cx="520" cy="340" r="240" stroke-dasharray="6 8"/>
    <ellipse cx="520" cy="340" rx="240" ry="96"/>
    <ellipse cx="520" cy="340" rx="115" ry="240"/>
    <path d="M230 340H810" stroke-opacity="0.1"/>
  </g>

  <g stroke="#344B4F" stroke-opacity="0.38" stroke-width="2" stroke-linecap="round">
    <path d="M168 575C205 470 236 390 250 280"/>
    <path d="M210 462C176 444 152 426 142 396" fill="#F1EDE9" fill-opacity="0.65"/>
    <path d="M225 408C262 392 288 370 296 340" fill="#F1EDE9" fill-opacity="0.65"/>
    <path d="M238 352C206 334 188 312 184 285" fill="#F1EDE9" fill-opacity="0.65"/>
    <circle cx="250" cy="264" r="5" fill="#F06507" stroke="none"/>
  </g>

  <g filter="url(#softShadow)">
    <rect x="275" y="190" width="470" height="330" rx="18" transform="rotate(-4 510 355)" fill="#F1EDE9" stroke="#391A45" stroke-opacity="0.12" stroke-width="1.5"/>
  </g>

  <g filter="url(#softShadow)">
    <rect x="290" y="138" width="430" height="430" rx="16" transform="rotate(2.2 505 353)" fill="#FFFFFF" stroke="#4F3442" stroke-opacity="0.14" stroke-width="1.5"/>
  </g>

  <g transform="translate(596 184) rotate(2.2)">
    <rect x="0" y="0" width="66" height="78" rx="6" fill="#F8F7F5" stroke="#391A45" stroke-opacity="0.22" stroke-width="1.5" stroke-dasharray="4 3"/>
    <circle cx="33" cy="36" r="16" fill="#F06507" fill-opacity="0.15" stroke="#F06507" stroke-width="1.8"/>
    <path d="M24 36C29 31 37 31 42 36C37 41 29 41 24 36Z" stroke="#391A45" stroke-width="1.5"/>
    <path d="M-28 48C-8 42 6 54 24 48" stroke="#344B4F" stroke-opacity="0.45" stroke-width="1.4"/>
    <path d="M-24 58C-4 52 10 64 28 58" stroke="#344B4F" stroke-opacity="0.3" stroke-width="1.4"/>
  </g>

  <g stroke="#4F3442" stroke-linecap="round" transform="rotate(2.2 505 353)">
    <path d="M352 246C386 242 422 249 462 245" stroke-opacity="0.45" stroke-width="2.5"/>
    <path d="M352 290H628" stroke-opacity="0.18" stroke-width="2.2"/>
    <path d="M352 324H602" stroke-opacity="0.18" stroke-width="2.2"/>
    <path d="M352 358H620" stroke-opacity="0.18" stroke-width="2.2"/>
    <path d="M352 392H570" stroke-opacity="0.18" stroke-width="2.2"/>
    <path d="M352 426H522" stroke-opacity="0.18" stroke-width="2.2"/>
    <path d="M518 488C542 478 564 494 592 484" stroke="#391A45" stroke-opacity="0.55" stroke-width="2.4"/>
  </g>

  <g transform="translate(390 482)">
    <circle cx="0" cy="0" r="36" fill="#391A45" fill-opacity="0.94"/>
    <circle cx="0" cy="0" r="28" stroke="#F8F7F5" stroke-opacity="0.35" stroke-width="1.5"/>
    <path d="M-9 -2C-9 -9 0 -13 0 -5C0 -13 9 -9 9 -2C9 7 0 13 0 13C0 13 -9 7 -9 -2Z" fill="#F06507" fill-opacity="0.9"/>
  </g>

  <g filter="url(#penShadow)" transform="translate(692 430) rotate(-32)">
    <rect x="-130" y="-11" width="210" height="22" rx="11" fill="#344B4F"/>
    <rect x="-50" y="-11" width="12" height="22" fill="#F1EDE9" fill-opacity="0.85"/>
    <path d="M80 -9L114 0L80 9Z" fill="#F1EDE9" stroke="#344B4F" stroke-width="1.5"/>
    <circle cx="98" cy="0" r="2" fill="#391A45"/>
    <line x1="98" y1="0" x2="114" y2="0" stroke="#391A45" stroke-width="1.4"/>
  </g>
</svg>`,

  'experience-letters': `
<svg width="720" height="540" viewBox="0 0 720 540" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="720" height="540" fill="#F8F7F5"/>
  <circle cx="360" cy="260" r="175" stroke="#344B4F" stroke-opacity="0.16" stroke-width="1.5" stroke-dasharray="5 7"/>
  <ellipse cx="360" cy="260" rx="175" ry="70" stroke="#344B4F" stroke-opacity="0.12" stroke-width="1.5"/>

  <g transform="rotate(-5 360 270)">
    <rect x="165" y="158" width="390" height="240" rx="18" fill="#FFFFFF" stroke="#391A45" stroke-opacity="0.18" stroke-width="2"/>
    <path d="M170 165L360 296L550 165" stroke="#391A45" stroke-opacity="0.22" stroke-width="2" fill="#F1EDE9" fill-opacity="0.45"/>
    <path d="M170 392L295 292M550 392L425 292" stroke="#4F3442" stroke-opacity="0.14" stroke-width="1.8"/>
    <circle cx="360" cy="292" r="24" fill="#391A45"/>
    <circle cx="360" cy="292" r="17" stroke="#F8F7F5" stroke-opacity="0.45" stroke-width="1.4"/>
    <rect x="466" y="192" width="44" height="52" rx="4" fill="#F06507" fill-opacity="0.18" stroke="#F06507" stroke-width="1.6"/>
  </g>
</svg>`,

  'experience-kindness': `
<svg width="720" height="540" viewBox="0 0 720 540" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="720" height="540" fill="#F8F7F5"/>

  <ellipse cx="236" cy="368" rx="116" ry="26" fill="#F1EDE9" stroke="#4F3442" stroke-opacity="0.16" stroke-width="1.5"/>
  <path d="M156 232H316V298C316 338 280 364 236 364C192 364 156 338 156 298V232Z" fill="#F06507" fill-opacity="0.9"/>
  <path d="M316 254H336C352 254 362 266 362 282C362 298 352 310 336 310H316" stroke="#F06507" stroke-width="10" stroke-linecap="round"/>
  <ellipse cx="236" cy="232" rx="80" ry="17" fill="#FFFFFF" stroke="#391A45" stroke-opacity="0.18" stroke-width="1.5"/>
  <ellipse cx="236" cy="235" rx="64" ry="11" fill="#4F3442" fill-opacity="0.22"/>

  <path d="M210 192C200 170 220 152 210 128" stroke="#344B4F" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M250 186C240 162 262 146 250 118" stroke="#391A45" stroke-opacity="0.28" stroke-width="2.5" stroke-linecap="round"/>

  <g transform="translate(418 228) rotate(7)">
    <rect x="0" y="0" width="186" height="142" rx="14" fill="#FFFFFF" stroke="#391A45" stroke-opacity="0.18" stroke-width="2"/>
    <line x1="0" y1="62" x2="186" y2="62" stroke="#4F3442" stroke-opacity="0.35" stroke-width="2.2"/>
    <circle cx="93" cy="62" r="12" fill="#391A45"/>
    <path d="M38 95H148M38 113H120" stroke="#344B4F" stroke-opacity="0.35" stroke-width="2.2" stroke-linecap="round"/>
  </g>
</svg>`,

  'experience-perspectives': `
<svg width="720" height="540" viewBox="0 0 720 540" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="720" height="540" fill="#F8F7F5"/>

  <g transform="translate(135 152) rotate(-6)">
    <rect x="0" y="0" width="225" height="260" rx="14" fill="#391A45"/>
    <rect x="14" y="14" width="197" height="232" rx="8" fill="#FFFFFF"/>
    <line x1="112" y1="14" x2="112" y2="246" stroke="#391A45" stroke-opacity="0.14" stroke-width="2"/>
    <path d="M34 64H92M34 92H92M34 120H82" stroke="#4F3442" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>
    <path d="M132 64H190M132 92H190M132 120H176" stroke="#4F3442" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>
    <path d="M148 246V282L160 272L172 282V246" fill="#F06507"/>
  </g>

  <g transform="translate(362 162) rotate(5)">
    <rect x="0" y="0" width="225" height="260" rx="14" fill="#344B4F"/>
    <rect x="14" y="14" width="197" height="232" rx="8" fill="#FFFFFF"/>
    <line x1="112" y1="14" x2="112" y2="246" stroke="#344B4F" stroke-opacity="0.14" stroke-width="2"/>
    <path d="M34 64H92M34 92H92M34 120H80" stroke="#344B4F" stroke-opacity="0.32" stroke-width="2" stroke-linecap="round"/>
    <path d="M132 64H190M132 92H190M132 120H178" stroke="#344B4F" stroke-opacity="0.32" stroke-width="2" stroke-linecap="round"/>
    <path d="M56 246V282L68 272L80 282V246" fill="#391A45"/>
  </g>

  <circle cx="360" cy="272" r="34" fill="#F1EDE9" stroke="#391A45" stroke-width="2"/>
  <path d="M360 248L369 272L360 296L351 272Z" fill="#F06507"/>
  <circle cx="360" cy="272" r="5" fill="#391A45"/>
</svg>`,
};

async function run() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  for (const [name, svg] of Object.entries(illustrations)) {
    const svgBuffer = Buffer.from(svg.trim(), 'utf8');
    await sharp(svgBuffer).webp({ quality: 92 }).toFile(path.join(OUT_DIR, `${name}.webp`));
    await sharp(svgBuffer).png().toFile(path.join(OUT_DIR, `${name}.png`));
  }
  console.log('Regenerated clean editorial WebP and PNG illustrations.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
