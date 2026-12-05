#!/usr/bin/env node
/**
 * OptiTrack one-command launcher (DEL-01 step; NOT a bundled standalone binary).
 *
 *   node packaging/optitrack-launch.mjs            # check, build, start, open dashboard
 *   node packaging/optitrack-launch.mjs --check    # prerequisites only
 *   node packaging/optitrack-launch.mjs --no-open  # start without opening a browser
 *   node packaging/optitrack-launch.mjs --api-port 4020   # if 4010 belongs to another program
 *
 * Requires Node.js >= 20 on PATH; FFmpeg/ffprobe for MP4 mode (simulation works
 * without them). Reuses scripts/fsoc-final-demo.mjs start, which compiles the
 * backend, builds the frontend and serves http://127.0.0.1:3017/dashboard.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const say = (s) => console.log(`[optitrack] ${s}`);
const problems = [], warnings = [];
const major = Number(process.versions.node.split('.')[0]);
if (major < 20) problems.push(`Node.js ${process.versions.node} found; >= 20 required (tested with 24.13.1).`);
if (!existsSync(resolve(root, 'node_modules/next')) || !existsSync(resolve(root, 'node_modules/fastify'))) problems.push('Dependencies missing: run `npm ci` in this folder first (needs network the first time).');
for (const tool of ['ffmpeg', 'ffprobe']) {
  const r = spawnSync(tool, ['-version'], { stdio: 'ignore' });
  if (r.error || r.status !== 0) warnings.push(`${tool} not found: MP4/video mode will be unavailable; simulation, A/B and Evidence modes still work.`);
}
for (const w of warnings) say('WARNING ' + w);
if (problems.length) { for (const p of problems) say('ERROR ' + p); process.exit(1); }
say(`prerequisites OK (Node ${process.versions.node}, ${process.platform}/${process.arch})`);
if (process.argv.includes('--check')) process.exit(0);

// Same settings as `scripts/fsoc-final-demo.mjs start` (configs/final-demo.json), plus
// --api-port N when 4010 is taken by another checkout (the dashboard stays on 3017,
// one of the two origins the backend accepts).
const argPort = process.argv.indexOf('--api-port');
const manifest = JSON.parse(readFileSync(resolve(root, 'configs/final-demo.json'), 'utf8'));
const env = { ...process.env, ...manifest.environment, FSOC_RUNS_DIR: process.env.FSOC_RUNS_DIR || resolve(root, 'runs/final-demo'),
  ...(argPort > 0 ? { FSOC_PORT: String(Number(process.argv[argPort + 1])) } : {}) };
const url = `http://127.0.0.1:${env.FSOC_WEB_PORT || 3017}/dashboard`;
const child = spawn(process.execPath, [resolve(root, 'scripts/fsoc-demo.mjs')], { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] });
let opened = false;
child.stdout.on('data', (d) => {
  process.stdout.write(d);
  if (!opened && String(d).includes('CURRENT DEMO')) {
    opened = true;
    say(`ready: ${url}  (modes: CGT A/B, Evidence, Synthetic, MP4, Real Camera)  Ctrl-C stops both servers.`);
    if (process.argv.includes('--no-open')) return;
    const opener = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    spawn(opener, args, { stdio: 'ignore', detached: true }).on('error', () => say(`open ${url} in a browser`)).unref();
  }
});
const stop = () => { child.kill('SIGINT'); };
process.once('SIGINT', stop); process.once('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
