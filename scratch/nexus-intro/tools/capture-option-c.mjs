#!/usr/bin/env node
/**
 * Option C screenshot set for PR artifacts.
 * Usage: node tools/capture-option-c.mjs <url> <outDir>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [, , url = 'http://localhost:4173/?quality=high&dtcap=1&debug=1', outDir = '/opt/cursor/artifacts/option-c'] = process.argv;

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('playwright required: npx playwright install chromium');
  process.exit(1);
}

const ORDER = ['anne', 'maya', 'eli', 'vibrion'];
const VIEW = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

try {
  const page = await browser.newPage(VIEW);
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForFunction(() => window.__nexusDebug?.chamber, null, { timeout: 90000 });
  await page.evaluate(async () => {
    await window.__nexusDebug.chamber.visualReady;
  });
  await page.waitForTimeout(1500);

  const pickPortrait = async (id) => {
    await page.click(`.portrait[data-id="${id}"]`);
    await page.waitForTimeout(400);
  };
  const fillSlot = async (slot, id) => {
    await pickPortrait(id);
    await page.click(`button.slot[data-slot="${String(slot)}"]`);
    await page.waitForTimeout(250);
  };
  const shot = async (name) => {
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(outDir, `${name}.png`) });
  };

  // 01 PLAN: conduit + tray + Anne lens/verb
  await pickPortrait('anne');
  await fillSlot(0, 'anne');
  await fillSlot(1, 'maya');
  await shot('01-plan');

  // 03 EXECUTE FAIL (wrong order)
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__nexusDebug?.chamber?.visualReady, null, { timeout: 90000 });
  await fillSlot(0, 'anne');
  await fillSlot(1, 'eli');
  await fillSlot(2, 'maya');
  await fillSlot(3, 'vibrion');
  await page.click('#sync-btn');
  await page.waitForFunction(
    () => window.__nexusDebug?.optionC?.()?.phase === 'plan' && document.querySelector('.slot[data-result="break"]'),
    null,
    { timeout: 60000 },
  );
  await shot('03-execute-fail');

  // 02 EXECUTE MOTION (correct order, mid-cutscene)
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__nexusDebug?.chamber?.visualReady, null, { timeout: 90000 });
  for (let i = 0; i < 4; i++) await fillSlot(i, ORDER[i]);
  await page.click('#sync-btn');
  await page.waitForFunction(() => window.__nexusDebug?.playing?.() === true, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  await shot('02-execute-motion');

  // 04 SYNC climax
  await page.waitForFunction(() => window.__nexusDebug?.optionC?.()?.phase === 'sync', null, { timeout: 120000 });
  await page.waitForTimeout(600);
  await shot('04-sync-climax');

  // 05 PASS
  await page.waitForFunction(() => document.querySelector('.sync-climax.sync-window-open'), null, { timeout: 15000 }).catch(() => {});
  for (let t = 0; t < 8; t++) {
    const open = await page.$('.sync-climax.sync-window-open');
    if (open) {
      await page.click('#sync-btn');
      break;
    }
    await page.waitForTimeout(350);
  }
  await page.waitForFunction(() => window.__nexusDebug?.optionC?.()?.phase === 'pass', null, { timeout: 20000 });
  await shot('05-pass');

  console.log(JSON.stringify({ url, outDir, errors }, null, 2));
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}