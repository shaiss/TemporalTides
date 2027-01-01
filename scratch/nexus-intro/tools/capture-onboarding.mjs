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
const WRONG = ['anne', 'eli', 'maya', 'vibrion'];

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

async function hintText(page) {
  return page.locator('#hint-text').innerText();
}

async function captureDesktop(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await ready(page);

  await page.evaluate(() => localStorage.removeItem('nexus-option-c-guide-seen'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await page.waitForTimeout(400);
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
  for (let i = 0; i < 4; i++) await fillSlot(page, i, WRONG[i]);
  await page.click('#hint-btn');
  assertHint(await hintText(page), 'Next, we need someone who can sense a pattern.');
  await shot(page, '03-hint-t1', 300);
  await page.click('#hint-btn');
  assertHint(await hintText(page), 'Whose lens shows that? Tap them to check.');
  await shot(page, '04-hint-t2', 300);
  await page.click('#hint-btn');
  assertHint(await hintText(page), 'Slot 2 should be Maya.');
  await shot(page, '05-hint-t3', 300);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  for (let i = 0; i < 4; i++) await fillSlot(page, i, WRONG[i]);
  const waitFailCount = async (n) => {
    await page.waitForFunction(
      (want) => (window.__nexusDebug?.optionC?.()?.executeFailCount ?? 0) >= want,
      n,
      { timeout: 120000 },
    );
    await page.waitForTimeout(600);
  };
  await page.click('#sync-btn');
  await waitFailCount(1);
  await page.click('#sync-btn');
  await waitFailCount(2);
  await page.waitForSelector('.slots li.tray-link-pulse', { timeout: 15000 });
  await shot(page, '06-conduit-pulse', 900);
}

function assertHint(got, want) {
  if (got.trim() !== want) throw new Error(`hint text "${got}" !== "${want}"`);
}

async function capturePhone(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.removeItem('nexus-option-c-guide-seen'));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await ready(page);
  await page.waitForTimeout(500);
  await shot(page, '07-phone-coachmark-objective', 400);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  for (let i = 0; i < 4; i++) await fillSlot(page, i, WRONG[i]);
  await page.click('#hint-btn');
  await page.click('#hint-btn');
  await page.click('#hint-btn');
  assertHint(await hintText(page), 'Slot 2 should be Maya.');
  await shot(page, '08-phone-hint-t3', 400);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  for (let i = 0; i < 4; i++) await fillSlot(page, i, WRONG[i]);
  await page.click('#sync-btn');
  await page.waitForFunction(
    (want) => (window.__nexusDebug?.optionC?.()?.executeFailCount ?? 0) >= want,
    1,
    { timeout: 120000 },
  );
  await page.click('#sync-btn');
  await page.waitForFunction(
    (want) => (window.__nexusDebug?.optionC?.()?.executeFailCount ?? 0) >= want,
    2,
    { timeout: 120000 },
  );
  await page.waitForSelector('.slots li.tray-link-pulse', { timeout: 15000 });
  await shot(page, '09-phone-conduit-pulse', 900);

  await page.evaluate(() => localStorage.removeItem('nexus-option-c-guide-seen'));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await ready(page);
  await page.click('#challenge-objective-wrap');
  await page.click('.portrait[data-id="anne"]');
  await page.waitForFunction(
    () =>
      document.getElementById('coachmark-text')?.textContent ===
      'Each slot says what the gate needs. Pick who fits, 1 to 4.',
    null,
    { timeout: 15000 },
  );
  await shot(page, '10-phone-plan-needs', 500);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await fillSlot(page, 0, 'anne');
  await page.waitForFunction(
    () =>
      document.getElementById('plan-guidance')?.textContent ===
      'Next, we need someone who can sense a pattern.',
    null,
    { timeout: 15000 },
  );
  await shot(page, '11-phone-need-slot2', 500);
}

async function capturePhonePolish(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.removeItem('nexus-option-c-guide-seen'));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await ready(page);
  await page.click('#challenge-objective-wrap');
  await page.click('.portrait[data-id="anne"]');
  await page.waitForFunction(
    () =>
      document.getElementById('coachmark-text')?.textContent ===
      'Each slot says what the gate needs. Pick who fits, 1 to 4.',
    null,
    { timeout: 15000 },
  );
  await shot(page, '13-phone-plan-polish', 600);

  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  await fillSlot(page, 0, 'anne');
  await page.waitForFunction(
    () =>
      document.getElementById('plan-guidance')?.textContent ===
      'Next, we need someone who can sense a pattern.',
    null,
    { timeout: 15000 },
  );
  await shot(page, '14-phone-need-slot2-polish', 600);
}

async function captureDesktopNeeds(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => localStorage.setItem('nexus-option-c-guide-seen', '1'));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await ready(page);
  await page.waitForSelector('.slot-need-label');
  await shot(page, '12-desktop-plan-needs', 600);
}

try {
  const page = await browser.newPage();
  await captureDesktop(page);
  await capturePhone(page);
  await capturePhonePolish(page);
  await captureDesktopNeeds(page);
  console.log(JSON.stringify({ outDir, url }, null, 2));
} finally {
  await browser.close();
}