#!/usr/bin/env node
/** Smoke-test GLB + HDRI URLs under a non-root Vite base (e.g. /play/). */
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:4174/?quality=high&dtcap=1&debug=1';
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (r.url().includes('/assets/') && r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForFunction(() => window.__nexusDebug?.chamber?.visualReady, null, { timeout: 60000 });
  const upgraded = await page.evaluate(async () => window.__nexusDebug.chamber.visualReady);
  console.log(JSON.stringify({ url, upgraded, errors }, null, 2));
  const ok = upgraded?.ok && errors.length === 0;
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
}