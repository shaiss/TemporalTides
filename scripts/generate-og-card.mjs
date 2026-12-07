#!/usr/bin/env node
/**
 * Renders public/assets/og-card.png (1200×630) from scripts/og-card-template.html.
 * Uses system Chrome/Chromium in headless mode — no npm dependency added to the site.
 *
 * Tagline must match index.md hero.tagline verbatim.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const template = join(root, 'scripts', 'og-card-template.html');
const out = join(root, 'public', 'assets', 'og-card.png');

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const chrome = chromeCandidates.find((p) => existsSync(p));
if (!chrome) {
  console.error('[generate-og-card] Chrome/Chromium not found. Set CHROME_PATH or commit og-card.png manually.');
  process.exit(1);
}

if (!existsSync(template)) {
  console.error('[generate-og-card] missing template:', template);
  process.exit(1);
}

const fileUrl = pathToFileURL(template).href;

execFileSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1200,630',
    '--force-device-scale-factor=1',
    '--default-background-color=FF0f1224',
    `--screenshot=${out}`,
    fileUrl,
  ],
  { stdio: 'inherit' },
);

console.log('[generate-og-card] wrote', out);