#!/usr/bin/env node
/** Headless Chromium smoke: 0 console/WebGL errors on /play/ preview. */
const url = process.argv[2] || 'http://localhost:4174/play/?quality=high&dtcap=1&debug=1';

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log(
    JSON.stringify({
      url,
      skipped: true,
      reason: 'playwright not installed — run: npx playwright install chromium',
    }),
  );
  process.exit(0);
}

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (r.status() >= 400 && /\.(js|json|glb|hdr|jpg|webp)/i.test(r.url())) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForFunction(() => window.__nexusDebug?.chamber, null, { timeout: 90000 });
  await page.evaluate(async () => {
    await window.__nexusDebug.chamber.visualReady;
  });
  const phase = await page.evaluate(() => window.__nexusDebug?.optionC?.()?.phase);
  console.log(JSON.stringify({ url, phase, errors }, null, 2));
  process.exitCode = errors.length === 0 && phase === 'plan' ? 0 : 1;
} finally {
  await browser.close();
}