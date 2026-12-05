/**
 * Headless check of the Dark-Horse dashboard modes against a running launcher.
 *   PLAYWRIGHT_MODULE=/path/playwright-core PW_CHROMIUM=/path/chrome-headless-shell \
 *     node scripts/fsoc-darkhorse-ui-check.mjs [http://127.0.0.1:3017/dashboard] [out-dir]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const url = process.argv[2] || 'http://127.0.0.1:3017/dashboard';
const out = resolve(process.argv[3] || 'docs/darkhorse-tier1/checks/ui'); mkdirSync(out, { recursive: true });
const results = []; const check = (name, ok, detail = '') => { results.push({ name, status: ok ? 'PASS' : 'FAIL', detail }); console.log(ok ? 'PASS' : 'FAIL', name, detail); };
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
const errors = []; page.on('pageerror', e => errors.push(String(e)));
await page.goto(url, { waitUntil: 'networkidle' });

// ---- CGT A/B
await page.getByRole('button', { name: 'CGT A/B' }).click();
await page.waitForSelector('canvas', { timeout: 20000 });
await page.getByRole('button', { name: 'Run' }).click();
await page.waitForTimeout(5000);
await page.getByRole('button', { name: 'Occlude 1 s' }).click();
await page.waitForTimeout(2500);
const ab = await page.evaluate(() => {
  const canvases = [...document.querySelectorAll('canvas')].filter(c => c.width === 640);
  const nonBlank = canvases.map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 400) s += d[i]; return s > 0; });
  const text = document.body.innerText;
  return { canvases: canvases.length, nonBlank, feasibilityRows: (text.match(/PS-1[6-9]|PS-20/g) || []).length, hasReason: /reason\s+[A-Z_]{4,}/.test(text), t: (text.match(/t = ([0-9.]+) s/) || [])[1], states: (text.match(/\b(SCANNING|ACQUIRING|TRACKING|DEGRADED)\b/g) || []).slice(0, 4) };
});
await page.screenshot({ path: resolve(out, 'cgt-ab.png'), fullPage: true });
check('A/B renders two live camera canvases', ab.canvases === 2 && ab.nonBlank.every(Boolean), JSON.stringify(ab.nonBlank));
check('A/B advances time and shows reason codes', Number(ab.t) > 5 && ab.hasReason, `t=${ab.t}`);
check('A/B shows the DERIVED PS feasibility table', ab.feasibilityRows >= 5, `${ab.feasibilityRows} PS row labels`);

// ---- T1-C+ search A/B (same view, compare = search)
await page.getByRole('button', { name: 'Pause' }).click().catch(() => {});
await page.locator('select').filter({ has: page.locator('option[value="search"]') }).selectOption('search');
await page.locator('select').filter({ has: page.locator('option[value="greedy"]') }).selectOption('greedy');
// Seed 1019: target starts at (-3.8, +5.9) deg, far outside the initial FOV, so both arms search.
await page.locator('input[type="number"]').first().fill('1019');
await page.getByRole('button', { name: 'Run' }).click();
await page.waitForTimeout(1500);
const search = await page.evaluate(() => {
  const maps = [...document.querySelectorAll('canvas[data-map]')];
  const nonBlank = maps.map(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i + 1] > 100 ? 1 : 0; return s > 20; });
  const text = document.body.innerText;
  return { maps: maps.length, nonBlank, paired: /ONLY cold_search DIFFERS/.test(text), modes: (text.match(/mode (COLD_SEARCH|WARM_SEARCH|SEARCH_EXHAUSTED|REASSESS|HOLD|ACQUIRED|REACQUIRED)/g) || []).length,
    ttc: /predicted time-to-cover (\d|never)/.test(text), feas: /search feasibility (FEASIBLE|UNKNOWN|INFEASIBLE_UNDER_ASSUMPTIONS)/.test(text), planner: /GREEDY planner/.test(text) };
});
await page.screenshot({ path: resolve(out, 'search-ab.png'), fullPage: true });
check('Search A/B: spiral vs planner, only cold_search differs, screen maps drawn', search.maps === 2 && search.nonBlank.every(Boolean) && search.paired && search.planner, JSON.stringify(search));
check('Search A/B shows mode, predicted time-to-cover and search feasibility per arm', search.modes >= 2 && search.ttc && search.feas, JSON.stringify(search));

// ---- Evidence
await page.getByRole('button', { name: 'Evidence' }).click();
await page.waitForFunction(() => /stratum/.test(document.body.innerText) && /jitter/.test(document.body.innerText), null, { timeout: 60000 });
const campaign = await page.evaluate(() => document.querySelector('select')?.selectedOptions[0]?.textContent ?? '');
check('Evidence loads the confirmation campaign summary', /confirm-v2/.test(campaign), campaign);
await page.getByRole('button', { name: /Recompute/ }).click();
await page.waitForFunction(() => /VERIFIED: \d+ raw logs, 0 differences|differences:/.test(document.body.innerText), null, { timeout: 300000 });
const verify = await page.evaluate(() => (document.body.innerText.match(/VERIFIED: \d+ raw logs, 0 differences|\d+ differences:[^\n]*/) || [''])[0]);
check('Recompute & verify from the dashboard', /^VERIFIED/.test(verify), verify);
const row = page.locator('tr.cursor-pointer').first();
await row.click();
await page.waitForFunction(() => /First failure:|No failure in this run/.test(document.body.innerText), null, { timeout: 60000 });
await page.getByRole('button', { name: /Re-simulate/ }).click();
await page.waitForFunction(() => /(IDENTICAL|DIFFERENT) at frame/.test(document.body.innerText), null, { timeout: 120000 });
const replay = await page.evaluate(() => (document.body.innerText.match(/(IDENTICAL|DIFFERENT) at frame[^\n]*/) || [''])[0]);
await page.screenshot({ path: resolve(out, 'evidence-replay.png'), fullPage: true });
check('Failure replay re-simulates the stored frame in the browser', /^IDENTICAL/.test(replay), replay);
check('No uncaught page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
writeFileSync(resolve(out, 'ui-check.json'), JSON.stringify({ url, results, errors }, null, 2) + '\n');
const failed = results.filter(r => r.status === 'FAIL').length;
console.log(JSON.stringify({ passed: results.length - failed, failed }));
process.exit(failed ? 1 : 0);
