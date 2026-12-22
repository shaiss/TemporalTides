#!/usr/bin/env node
/** Capture default room + four lens modes for visual review. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , url = 'http://127.0.0.1:4173/?quality=high&dtcap=1&debug=1', outDir = '/opt/cursor/artifacts/nexus-capture'] = process.argv;

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__nexusDebug?.view?.(), null, { timeout: 30000 });
  await page
    .waitForFunction(() => window.__nexusDebug?.chamber?.visualReady?.then?.(() => true), null, { timeout: 45000 })
    .catch(() => {});
  await page.waitForTimeout(2500);

  const shot = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(outDir, `${name}.png`) });
  };

  await shot('00-default');
  for (const id of ['anne', 'maya', 'eli', 'vibrion']) {
    await page.locator(`.team .portrait[data-id="${id}"]`).click();
    await page.waitForTimeout(400);
    await shot(`lens-${id}`);
  }

  writeFileSync(join(outDir, 'meta.json'), JSON.stringify({ url, errors }, null, 2));
  console.log(`Saved to ${outDir}, console errors: ${errors.length}`);
  errors.slice(0, 10).forEach((e) => console.log(' !', e));
} finally {
  await browser.close();
}