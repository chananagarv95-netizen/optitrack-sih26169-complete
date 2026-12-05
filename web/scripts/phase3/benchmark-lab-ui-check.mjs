/**
 * Browser check of the hosted Benchmark Lab PS path (runs the real page, not code reading).
 * Needs a dev/prod server of this tree and playwright-core (any location via NODE_PATH or
 * PLAYWRIGHT_CORE). Uploads a gt-ps-v1 video, runs Baseline then Dark-Horse with the
 * page's own controls, loads the independent truth CSV with the page's own reference
 * loader, and records what the page reports.
 *   PLAYWRIGHT_CORE=<path>/playwright-core node scripts/phase3/benchmark-lab-ui-check.mjs <url> <mp4-url> <ref-csv-path>
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const [url, mp4Url, refCsv, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { waitUntil: 'networkidle', timeout: 180000 });
// Skip any first-visit guide overlay.
await page.evaluate(() => { try { localStorage.setItem('optitrack:scout:welcomed', '1'); } catch {} });
if (mp4Url.startsWith('/') && (await import('node:fs')).existsSync(mp4Url)) await page.locator('input[aria-label="Benchmark MP4 file"]').setInputFiles(mp4Url);   // local file, as an evaluator would pick it
else await page.evaluate(async src => {
  const blob = await (await fetch(src)).blob();
  const input = document.querySelector('input[aria-label="Benchmark MP4 file"]');
  const dt = new DataTransfer(); dt.items.add(new File([blob], src.split('/').pop(), { type: 'video/mp4' }));
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
}, mp4Url);
await page.waitForFunction(() => /FRAMES ANALYSED/.test(document.body.innerText) && /READY/.test(document.body.innerText), null, { timeout: 120000 });
const report = { url, video: mp4Url, profile: await page.locator('select[aria-label="Target profile"]').inputValue(),
  beacon_control_visible: await page.locator('input[aria-label="Beacon size in video pixels"]').isVisible(),
  beacon_size: await page.locator('input[aria-label="Beacon size in video pixels"]').inputValue(), runs: {} };
for (const policy of ['baseline', 'cgt']) {
  await page.locator('select[aria-label="Tracker policy"]').selectOption(policy);
  await page.waitForTimeout(500);
  const t0 = Date.now();
  await page.getByRole('button', { name: 'RESTART ANALYSIS' }).click();
  await page.waitForFunction(p => new RegExp(`DONE · (\\d+)/\\1 FRAMES ANALYSED · ${p === 'cgt' ? 'ADAPTIVE TRACKER' : 'BASELINE'}`).test(document.body.innerText), policy, { timeout: 900000, polling: 1000 });
  const wall = (Date.now() - t0) / 1000;
  await page.locator('section input[type=file][accept*=".csv"]').setInputFiles(refCsv);
  await page.waitForFunction(() => /RMSE [\d.]+ px/.test(document.body.innerText), null, { timeout: 30000 });
  const text = await page.evaluate(() => document.body.innerText);
  const grab = re => (text.match(re) ?? [])[1] ?? null;
  report.runs[policy] = { wall_s: wall, status_line: grab(/(DONE · [^\n]+)/), analysed_input: grab(/(fnv1a32:[0-9a-f]{8}:\d+[^\n]*)/), tracking_error: grab(/(RMSE [\d.]+ px, mean [\d.]+, max [\d.]+ \(\d+ frames\))/),
    acquisition: grab(/Acquisition time\s*\n?\s*([^\n]+)/), processing: grab(/Processing rate\s*\n?\s*([^\n]+)/), execution: grab(/(Browser worker · ps\.worker\.ts[^\n]*)/) };
  await page.screenshot({ path: out.replace(/\.json$/, `.${policy}.png`), fullPage: false });
}
report.same_input_both_arms = report.runs.baseline.analysed_input?.split(' ')[0] === report.runs.cgt.analysed_input?.split(' ')[0];
report.page_errors = errors;
writeFileSync(out, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await browser.close();
