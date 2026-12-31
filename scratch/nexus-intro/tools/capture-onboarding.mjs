#!/usr/bin/env node
/**
 * Onboarding screenshot set. Requires playwright (npx playwright install chromium).
 * Usage: node tools/capture-onboarding.mjs <url> <outDir>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [, , url = 'http://localhost:4174/play/?quality=high&dtcap=1&debug=1', outDir = '/opt/cursor/artifacts/onboarding'] =
  process.argv;

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('playwright required: npx playwright install chromium');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const ORDER = ['anne', 'maya', 'eli', 'vibrion'];

async function ready(page) {
  await page.waitForFunction(() => window.__nexusDebug?.chamber, null, { timeout: 90000 });
  await page.evaluate(async () => {
    await window.__nexusDebug.chamber.visualReady;
  });
}

async function shot(page, name, wait = 700) {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(outDir, `${name}.png`) });
}

async function fillSlot(page, slot, id) {
  await page.click(`.portrait[data-id="${id}"]`);
  await page.click(`button.slot[data-slot="${String(slot)}"]`);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await ready(page);

  await page.evaluate(() => localStorage.removeItem('nexus-option-c-guide-seen'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await shot(page, '01-coachmark-objective');

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await page.click('#guide-replay-btn');
  await page.click('#challenge-objective-wrap');
  await page.click('.portrait[data-id="anne"]');
  for (let i = 0; i < 4; i++) await fillSlot(page, i, ORDER[i]);
  await page.click('#sync-btn');
  await page.waitForFunction(() => window.__nexusDebug?.optionC?.()?.phase === 'sync', null, { timeout: 120000 });
  await shot(page, '02-coachmark-sync', 500);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await page.click('#hint-btn');
  await shot(page, '03-hint-t1', 300);
  await page.click('#hint-btn');
  await shot(page, '04-hint-t2', 300);
  await fillSlot(page, 0, 'anne');
  await fillSlot(page, 1, 'eli');
  await page.click('#hint-btn');
  await shot(page, '05-hint-t3', 300);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await fillSlot(page, 0, 'anne');
  await fillSlot(page, 1, 'eli');
  await fillSlot(page, 2, 'maya');
  await fillSlot(page, 3, 'vibrion');
  const waitFailCount = async (n) => {
    await page.waitForFunction(
      (want) => (window.__nexusDebug?.optionC?.()?.executeFailCount ?? 0) >= want,
      n,
      { timeout: 120000 },
    );
    await page.waitForTimeout(800);
  };
  await page.click('#sync-btn');
  await waitFailCount(1);
  await page.click('#sync-btn');
  await waitFailCount(2);
  await shot(page, '06-conduit-pulse', 900);

  console.log(JSON.stringify({ outDir, url }, null, 2));
} finally {
  await browser.close();
}