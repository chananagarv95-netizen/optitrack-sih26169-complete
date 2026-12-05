/**
 * Profile the hosted Benchmark Lab PS path in a real browser WITHOUT changing the page: an init script wraps the
 * browser APIs the runner calls and timestamps them per frame. Run on an otherwise idle machine.
 *   PLAYWRIGHT_CORE=... node scripts/phase4a/benchmark-lab-profile.mjs <benchmark url> <local mp4> <out.json>
 * Stages per analysed frame: seek (currentTime set -> 'seeked'), frame wait ('seeked' -> drawImage: the runner's
 * requestVideoFrameCallback wait), drawImage, getImageData, worker round trip (postMessage -> onmessage: RGBA->gray +
 * tracker in the worker), and the frame period (drawImage -> next drawImage).
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const [url, mp4, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
await page.addInitScript(() => {
  const P = window.__prof = { ev: [] }, now = () => performance.now(), push = (k, a, b) => P.ev.push([k, a, b]);
  const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get() { return d.get.call(this); }, set(v) { P.seekAt = now(); d.set.call(this, v); } });
  addEventListener('seeked', () => { if (P.seekAt) push('seek', P.seekAt, now()); P.seekedAt = now(); }, true);
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...a) { const t = now(); const r = di.apply(this, a); if (a[0] instanceof HTMLVideoElement && this.canvas.width > 1000) { push('draw', t, now()); if (P.seekedAt) push('wait', P.seekedAt, t); P.seekedAt = null; } return r; };
  const gi = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...a) { const t = now(); const r = gi.apply(this, a); push('getImageData', t, now()); return r; };
  const pm = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (...a) { P.postAt = now(); return pm.apply(this, a); };
  const od = Object.getOwnPropertyDescriptor(Worker.prototype, 'onmessage');
  Object.defineProperty(Worker.prototype, 'onmessage', { get() { return od.get.call(this); }, set(fn) { od.set.call(this, fn && (e => { if (P.postAt) push('worker', P.postAt, now()); return fn(e); })); } });
});
await page.goto(url, { waitUntil: 'networkidle', timeout: 180000 });
await page.locator('input[aria-label="Benchmark MP4 file"]').setInputFiles(mp4);
await page.waitForFunction(() => /READY/.test(document.body.innerText), null, { timeout: 120000 });
await page.locator('select[aria-label="Tracker policy"]').selectOption('cgt');
await page.waitForTimeout(500);
await page.evaluate(() => { window.__prof.ev.length = 0; });
const t0 = Date.now();
await page.getByRole('button', { name: 'RESTART ANALYSIS' }).click();
await page.waitForFunction(() => /DONE · (\d+)\/\1 FRAMES ANALYSED/.test(document.body.innerText), null, { timeout: 1800000, polling: 1000 });
const wall = (Date.now() - t0) / 1000;
const ev = await page.evaluate(() => window.__prof.ev);
const status = await page.evaluate(() => (document.body.innerText.match(/DONE · [^\n]+/) || [''])[0]);
await browser.close();
const by = k => ev.filter(e => e[0] === k).map(e => e[2] - e[1]).sort((a, b) => a - b);
const q = (s, p) => s.length ? +s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)].toFixed(2) : null;
const draws = ev.filter(e => e[0] === 'draw').map(e => e[1]);
const period = draws.slice(1).map((t, i) => t - draws[i]).sort((a, b) => a - b);
const stages = Object.fromEntries(['seek', 'wait', 'draw', 'getImageData', 'worker'].map(k => { const s = by(k); return [k, { n: s.length, p50_ms: q(s, .5), p95_ms: q(s, .95), mean_ms: s.length ? +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2) : null }]; }));
const res = { url, video: mp4, status, wall_s: wall, end_to_end_fps: +(Number(status.match(/(\d+)\//)?.[1] ?? 0) / wall).toFixed(2), frame_period_ms: { p50: q(period, .5), p95: q(period, .95) }, stages,
  note: 'Headless Chrome (system Chrome), production build; the page code is unchanged: the init script only timestamps browser API calls.' };
writeFileSync(out, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1));
