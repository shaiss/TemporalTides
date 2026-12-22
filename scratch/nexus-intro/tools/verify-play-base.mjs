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
  const gatePick = await page.evaluate(async () => {
    await window.__nexusDebug.chamber.visualReady;
    const chamber = window.__nexusDebug.chamber;
    const pt = window.__nexusDebug.propScreenPoint('gate');
    if (!pt) return { ok: false, reason: 'no propScreenPoint' };
    const id = chamber.picker.pick(pt.x, pt.y);
    const heroMeshes = [];
    chamber.gate._heroModel?.traverse((o) => {
      if (o.isMesh) heroMeshes.push(o);
    });
    const targetSet = new Set(chamber.targets);
    const heroMeshesInTargets =
      heroMeshes.length > 0 && heroMeshes.every((m) => targetSet.has(m));
    return {
      ok: id === 'gate' && heroMeshesInTargets,
      pickId: id,
      heroMeshesInTargets,
      heroMeshCount: heroMeshes.length,
    };
  });
  console.log(JSON.stringify({ url, upgraded, gatePick, errors }, null, 2));
  const ok = upgraded?.ok && gatePick?.ok && errors.length === 0;
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
}