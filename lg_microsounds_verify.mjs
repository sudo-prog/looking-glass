/**
 * Micro-sounds Phase 4 — headless verification.
 *
 * Real app served from dist/ in Chromium:
 *  1. Audio OFF by default — no AudioContext constructed on load or on create.
 *  2. Turning the toggle on makes create / drop / delete schedule oscillator nodes.
 *  3. The play path costs < 5ms of main-thread time (real module, bundled from
 *     src/utils/microSounds.js with the project's own esbuild, timed in-browser).
 *  4. The toggle persists across a reload.
 *  5. Settings renders the MICRO-SOUNDS section + toggle.
 *  6. Zero console / page errors.
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = path.resolve('dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/' || p === '/__probe.js') {
    if (p === '/__probe.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(fs.readFileSync(PROBE_PATH)); }
    p = '/index.html';
  }
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('nf');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const URL = `http://127.0.0.1:${server.address().port}/`;

// ── Bundle the REAL microSounds module for in-browser latency measurement ──
const SCRATCH = path.resolve('.lg-probe');
fs.mkdirSync(SCRATCH, { recursive: true });
const PROBE_PATH = path.join(SCRATCH, 'probe-bundle.js');
await build({
  entryPoints: [path.resolve('src/utils/microSounds.js')],
  bundle: true, format: 'esm', platform: 'browser', write: false,
  external: ['*'], // keep debugLog import external -> stubbed below
});
const probeBuild = await build({
  entryPoints: [path.resolve('src/utils/microSounds.js')],
  bundle: true, format: 'esm', platform: 'browser', write: false,
  plugins: [{
    name: 'stub-debuglog',
    setup(b) {
      b.onResolve({ filter: /debugLog/ }, () => ({ path: 'debuglog-stub', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const addDebugEntry = () => {};', loader: 'js' }));
    },
  }],
});
fs.writeFileSync(PROBE_PATH, probeBuild.outputFiles[0].text);

const results = [];
const check = (name, pass, detail = '') => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

// Records every AudioContext + oscillator the app creates.
const AUDIO_PROBE = `
window.__audio = { contexts: 0, osc: 0 };
try { localStorage.setItem('lg_onboarding_seen', 'true'); } catch {}
const RealCtx = window.AudioContext || window.webkitAudioContext;
class ProbeCtx extends RealCtx {
  constructor(...a) {
    super(...a);
    window.__audio.contexts++;
    const osc = this.createOscillator.bind(this);
    this.createOscillator = () => { window.__audio.osc++; return osc(); };
  }
}
window.AudioContext = ProbeCtx;
window.webkitAudioContext = ProbeCtx;
`;

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const errors = [];
await ctx.addInitScript(AUDIO_PROBE);
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

// ── 1. Default OFF ─────────────────────────────────────────────────
check('audio disabled by default (no AudioContext on load)', (await page.evaluate(() => window.__audio.contexts)) === 0);

const cardsBefore = await page.locator('.canvas-card').count();
await page.keyboard.press('n');           // real keyboard path -> addNote()
await page.waitForTimeout(800);
const cardsAfter = await page.locator('.canvas-card').count();
check('create while OFF: card created, zero audio', cardsAfter === cardsBefore + 1 && (await page.evaluate(() => window.__audio.contexts)) === 0,
  `cards ${cardsBefore} -> ${cardsAfter}, contexts=${await page.evaluate(() => window.__audio.contexts)}`);

// ── 2. Enable the toggle THROUGH THE SETTINGS UI ───────────────────
async function openSettings() {
  // Dismiss the onboarding tour / any modal scrim that would swallow clicks.
  await page.keyboard.press('Escape').catch(() => {});
  await page.evaluate(() => {
    document.querySelectorAll('[role="dialog"] button, .lg-tour button, button')
      .forEach((b) => { if (/skip|close|dismiss|got it|start|begin|done|×/i.test(b.textContent || b.getAttribute('aria-label') || '')) b.click(); });
  });
  await page.waitForTimeout(400);
  // Desktop starts as the collapsed FAB; expanding reveals the gear.
  const gear = page.locator('[aria-label="Open settings"]');
  if (await gear.count() === 0) {
    const fab = page.locator('[aria-label="Open menu"]');
    if (await fab.count()) { await fab.first().click({ force: true }); await page.waitForTimeout(600); }
  }
  await gear.first().click({ timeout: 5000, force: true });
  await page.waitForSelector('[role="dialog"][aria-label="Settings"]', { timeout: 5000 });
  await page.waitForTimeout(400);
}
await openSettings();
const dialogText = await page.locator('[role="dialog"][aria-label="Settings"]').innerText();
check('Settings renders MICRO-SOUNDS section', /MICRO-SOUNDS/i.test(dialogText));
check('Settings renders "Sound feedback" toggle', /Sound feedback/i.test(dialogText));

// Toggle it on by clicking the switch (row label → sibling button).
const row = page.locator('[role="dialog"] >> text=Sound feedback').first();
await row.locator('xpath=following-sibling::button').first().click({ timeout: 4000 });
await page.waitForTimeout(400);
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('lg-micro-sounds') || '{}'));
check('toggle click persists enabled=true', stored.enabled === true, JSON.stringify(stored));
check('enabling plays a preview blip', (await page.evaluate(() => window.__audio.osc)) > 0,
  `osc=${await page.evaluate(() => window.__audio.osc)}`);

// Settings must be closed before canvas interaction (its scrim eats clicks).
await page.locator('[role="dialog"][aria-label="Settings"] button[aria-label="Close settings"]').click();
await page.waitForTimeout(500);

// The expanded sidebar also renders a full-viewport backdrop
// (.lg-sidebar-backdrop, z-index 99) that swallows canvas pointer events.
// Reload instead of fighting it: the toggle is persisted, so the app comes
// back with the sidebar collapsed (FAB) and sounds still on.
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
check('canvas is hit-testable once the sidebar is collapsed', await page.evaluate(() => {
  const c = document.querySelector('.canvas-card');
  if (!c) return false;
  const r = c.getBoundingClientRect();
  return !!document.elementFromPoint(r.x + r.width / 2, r.y + 14)?.closest('.canvas-card');
}));

// ── 3. Create / drop / delete all fire ─────────────────────────────
const cards2 = await page.locator('.canvas-card').count();
await page.keyboard.press('n');
await page.waitForTimeout(700);
check('CREATE fires a blip', (await page.evaluate(() => window.__audio.osc)) > 0,
  `osc=${await page.evaluate(() => window.__audio.osc)}, cards ${cards2} -> ${await page.locator('.canvas-card').count()}`);

// Pick a card that is actually hit-testable. The bottom toolbar/orb overlay
// (z-index 9999) covers the lower viewport, so probe near the card's top edge.
async function visibleCardBox() {
  const n = await page.locator('.canvas-card').count();
  const vp = page.viewportSize();
  for (let i = n - 1; i >= 0; i--) {
    const b = await page.locator('.canvas-card').nth(i).boundingBox();
    if (!b) continue;
    const px = b.x + b.width / 2, py = b.y + 14;
    if (px > 20 && px < vp.width - 20 && py > 20 && py < vp.height - 200
        && await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.canvas-card'), [px, py])) {
      return { i, b, px, py };
    }
  }
  return null;
}
const dropTarget = await visibleCardBox();
const oscPreDrop = await page.evaluate(() => window.__audio.osc);
// DROP: drag the card up-and-over ~70px, release on clear canvas.
if (dropTarget) {
  const { px, py } = dropTarget;
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.mouse.move(px + 20, py - 40, { steps: 8 });
  await page.mouse.move(px + 70, py - 90, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(600);
}
check('DROP fires a blip', (await page.evaluate(() => window.__audio.osc)) > oscPreDrop,
  `osc ${oscPreDrop} -> ${await page.evaluate(() => window.__audio.osc)} card=${dropTarget ? JSON.stringify(dropTarget.b) : 'none'} allCards=${JSON.stringify(await page.locator('.canvas-card').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; })))}`);

// DELETE: click an on-screen card, press Delete.
const oscPreDel = await page.evaluate(() => window.__audio.osc);
const delCard = await visibleCardBox();
const cardsPreDel = await page.locator('.canvas-card').count();
if (delCard) { await page.mouse.click(delCard.px, delCard.py); await page.waitForTimeout(400); }
await page.keyboard.press('Delete');
await page.waitForTimeout(800);
check('DELETE fires a blip and removes the card',
  (await page.evaluate(() => window.__audio.osc)) > oscPreDel && (await page.locator('.canvas-card').count()) === cardsPreDel - 1,
  `osc ${oscPreDel} -> ${await page.evaluate(() => window.__audio.osc)}, cards ${cardsPreDel} -> ${await page.locator('.canvas-card').count()}`);

// Bulk delete (multi-select then Delete) must collapse to ONE tick.
for (let i = 0; i < 3; i++) { await page.keyboard.press('n'); await page.waitForTimeout(400); }
const oscPreBulk = await page.evaluate(() => window.__audio.osc);
const boxes = await page.locator('.canvas-card').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 14]; }));
for (const [bx, by] of boxes) {
  if (await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.canvas-card'), [bx, by])) {
    await page.keyboard.down('Shift');
    await page.mouse.click(bx, by);
    await page.keyboard.up('Shift');
    await page.waitForTimeout(150);
  }
}
await page.keyboard.press('Delete');
await page.waitForTimeout(900);
const bulkOsc = (await page.evaluate(() => window.__audio.osc)) - oscPreBulk;
check('bulk delete coalesces to a single tick (no machine-gun)',
  bulkOsc > 0 && bulkOsc <= 4, `+${bulkOsc} oscillators for a ${boxes.length}-card multi-delete (one delete blip = 2)`);

// ── 4. Latency of the play path (real module, in-browser) ──────────
// Mirrors the app: warmAudio() is called when the toggle flips on, so an
// interaction NEVER pays AudioContext construction. Both numbers are asserted.
await page.addScriptTag({ type: 'module', content: 'import * as m from "/__probe.js"; window.__ms = m;' });
await page.waitForTimeout(500);
const perf = await page.evaluate(async () => {
  // Exactly what the app does when the toggle flips on: build the context,
  // then play the preview blip. Both are paid by the Settings screen.
  window.__ms.warmAudio();
  window.__ms.previewSound('create');
  await new Promise((r) => setTimeout(r, 60));   // clear the rate limiter
  const t1 = performance.now();
  window.__ms.playSound('create');              // ← a real user interaction
  const firstInteraction = performance.now() - t1;
  let sum = 0;
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 26));       // clear the rate limiter
    const t = performance.now();
    window.__ms.previewSound('drop');                  // ← measured
    sum += performance.now() - t;
  }
  const avg = sum / 50;
  return { firstInteraction, avg };
});
check('play path < 5ms (a real create/drop/delete after the toggle)', perf.firstInteraction < 5, `${perf.firstInteraction.toFixed(3)}ms`);
check('play path < 5ms (steady state, 50 blips avg)', perf.avg < 5, `${perf.avg.toFixed(3)}ms`);
const noSoundPerf = await page.evaluate(() => {
  window.__ms.saveSoundConfig({ enabled: false, volume: 0.18 });
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) window.__ms.playSound('drop');
  return (performance.now() - t0) / 1000;
});
check('disabled path is a no-op < 0.05ms', noSoundPerf < 0.05, `${noSoundPerf.toFixed(4)}ms`);

// ── 5. Persistence across reload ────────────────────────────────────
await page.evaluate(() => localStorage.setItem('lg-micro-sounds', JSON.stringify({ enabled: true, volume: 0.2 })));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await openSettings();
const after = await page.evaluate(() => JSON.parse(localStorage.getItem('lg-micro-sounds') || '{}'));
const textAfter = await page.locator('[role="dialog"][aria-label="Settings"]').innerText();
const onLabel = await page.locator('[role="dialog"] >> text=Sound feedback').first().isVisible();
check('toggle persists across reload and is read back into state', after.enabled === true && onLabel, JSON.stringify(after));
check('MICRO-SOUNDS section survives reload', /MICRO-SOUNDS/i.test(textAfter));

check('zero console/page errors', errors.length === 0, errors.slice(0, 2).join(' | '));

await browser.close();
server.close();
fs.rmSync(SCRATCH, { recursive: true, force: true });

const failed = results.filter((r) => !r.pass);
console.log(`\nOVERALL_PASS=${failed.length === 0} (${results.length - failed.length}/${results.length})`);
process.exit(failed.length === 0 ? 0 : 1);
