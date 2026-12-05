/**
 * Runs every existing check script and records exit status and PASS/FAIL line
 * counts, so the same command gives the before/after regression table.
 *
 * Usage: node scripts/fsoc-regression-all.mjs <out-dir>
 * Starts one backend on FSOC_PORT (default 4010) for the HTTP suites.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readlinkSync, lstatSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] || '/private/tmp/optitrack-regression');
mkdirSync(out, { recursive: true });
const port = process.env.FSOC_PORT || '4010';
const url = `http://127.0.0.1:${port}`;

// Needs media that lives on the external RecoveryUSB volume (datasets/media symlinks).
const mediaOk = (() => { try { const p = join(root, 'datasets/media/real_0006.mp4'); return existsSync(p) || !lstatSync(p).isSymbolicLink() || existsSync(resolve(join(root, 'datasets/media'), readlinkSync(p))); } catch { return false; } })();
// [script, needsBackend, args, skipReason]. Order matters: real-laser writes the
// SYNTHETIC green fixture that ml-shadow and mp4-p0 read.
const fixtureDir = '/private/tmp/optitrack-real-laser-milestone/evidence';
const suites = [
  ['fsoc-phase1a-check.mjs', false], ['fsoc-phase1b-check.mjs', false],
  ['fsoc-frame-source-check.mjs', false, ['scout-output/beacon-640x480-30fps.mp4', 'scout-output/beacon-2000x2000-30fps.mp4']],
  ['fsoc-green-p0-check.mjs', false], ['fsoc-green-live-check.mjs', false], ['fsoc-flashlight-check.mjs', false],
  ['fsoc-red-profile-check.mjs', false], ['fsoc-cloud-tracker-check.mjs', false, ['.backend']], ['fsoc-stream-payload-check.mjs', false],
  ['fsoc-live-camera-check.mjs', false],
  ['fsoc-backend-check.mjs', true], ['fsoc-backend-edge-check.mjs', true], ['fsoc-ps-check.mjs', true],
  ['fsoc-real-laser-check.mjs', true], ['fsoc-ml-shadow-check.mjs', true], ['fsoc-backend-restart-check.mjs', false],
  ['fsoc-mp4-p0-check.mjs', true, [], 'needs /private/tmp/optitrack-p0-20260920/green-regression fixtures produced by the 20-Sep sprint session; no generator script in the repository'],
  ['fsoc-sih-p0-check.mjs', true, [], 'needs FSOC_P0_BASELINE = the pre-sprint compiled snapshot, which is not in the repository'],
  ['fsoc-performance-preview-check.mjs', false, [], 'comparison utility: needs BEFORE_BUILD AFTER_BUILD RUN_JSON OUTPUT arguments, not a regression suite'],
  ['fsoc-phase2a-mp4-check.mjs', false, ['real_0006'], null, 'real_0006'],
  ['fsoc-darkhorse-check.mjs', false],
];

const build = spawnSync(process.execPath, ['node_modules/typescript/lib/tsc.js', '-p', 'tsconfig.backend.json'], { cwd: root, encoding: 'utf8' });
if (build.status !== 0) { console.error(build.stdout, build.stderr); process.exit(1); }

const runsDir = join(out, 'runs');
const server = spawn(process.execPath, ['.backend/backend/server.js'], { cwd: root, env: { ...process.env, FSOC_PORT: port, FSOC_RUNS_DIR: runsDir, LOG_LEVEL: 'warn' }, stdio: ['ignore', 'ignore', 'pipe'] });
let serverErr = ''; server.stderr.on('data', d => { serverErr += d; });
for (let i = 0; i < 100; i++) { try { if ((await fetch(url + '/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }

const results = [];
for (const [script, http, args = [], skip, media] of suites) {
  if (!existsSync(join(root, 'scripts', script))) continue;
  if (skip) { results.push({ script, status: 'SKIPPED', reason: skip }); console.log('SKIP', script); continue; }
  if (media && !mediaOk) { results.push({ script, status: 'SKIPPED', reason: `needs ${media} on the external media volume (not mounted)` }); console.log('SKIP', script); continue; }
  const t0 = Date.now();
  const r = await new Promise(done => {
    const child = spawn(process.execPath, [join('scripts', script), ...args], { cwd: root, env: { ...process.env, ...(http ? { FSOC_TEST_URL: url } : {}), FSOC_PS_EVIDENCE: join(out, 'ps-evidence'), FSOC_DEMO_TEST_DIR: fixtureDir }, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = ''; child.stdout.on('data', d => { text += d; }); child.stderr.on('data', d => { text += d; });
    child.on('close', code => done({ code, text }));
  });
  writeFileSync(join(out, script.replace('.mjs', '.log')), r.text);
  const pass = (r.text.match(/^\s*PASS\b/gm) || []).length, fail = (r.text.match(/^\s*FAIL\b/gm) || []).length;
  results.push({ script, status: r.code === 0 && fail === 0 ? 'PASS' : 'FAIL', exit: r.code, pass_lines: pass, fail_lines: fail, seconds: (Date.now() - t0) / 1000 });
  console.log(r.code === 0 && fail === 0 ? 'PASS' : 'FAIL', script, `exit=${r.code} pass=${pass} fail=${fail}`);
}
server.kill('SIGTERM');
writeFileSync(join(out, 'regression-summary.json'), JSON.stringify({ node: process.version, url, media_volume_mounted: mediaOk, results, server_stderr_tail: serverErr.slice(-2000) }, null, 2) + '\n');
console.log(JSON.stringify({ pass: results.filter(r => r.status === 'PASS').length, fail: results.filter(r => r.status === 'FAIL').length, skipped: results.filter(r => r.status === 'SKIPPED').length }));
