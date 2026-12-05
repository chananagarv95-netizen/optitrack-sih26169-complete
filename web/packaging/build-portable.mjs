#!/usr/bin/env node
/**
 * Portable offline OptiTrack package for macOS (DEL-01 "standalone executable application").
 *
 *   node packaging/build-portable.mjs [--skip-next]     -> dist/OptiTrack-macos/
 *
 * Contents (nothing is downloaded: every binary comes from this Mac):
 *   OptiTrack.command        double-click launcher: starts backend + dashboard on 127.0.0.1, opens the browser
 *   runtime/node             this Mac's Node (universal x86_64 + arm64; links only system libraries)
 *   runtime/ffmpeg/          ffmpeg + ffprobe with their dylib closure, install names rewritten to @loader_path,
 *                            ad-hoc re-signed (Homebrew build; GPL — see LICENSES.md)
 *   app/                     Next.js `output: "standalone"` dashboard (+ public, .next/static)
 *   backend/                 compiled Fastify backend + its production node_modules + src (engine fingerprint,
 *                            console.html) + datasets/models + the confirm-v2 evidence campaign
 *   samples/gt-ps-v1/        two clean ground-truth videos with truth files (self-test)
 *   MANIFEST.json            SHA-256 and size of every file
 * The hosted Vercel build is unaffected (OPTITRACK_STANDALONE is set only here).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, chmodSync, realpathSync, copyFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '..'), OUT = join(ROOT, 'dist/OptiTrack-macos');
const run = (cmd, args, opt = {}) => { const r = spawnSync(cmd, args, { stdio: 'inherit', ...opt }); if (r.status !== 0) throw Error(`${cmd} ${args.join(' ')} -> ${r.status}`); };
const say = s => console.log(`[portable] ${s}`);

// 1. builds
if (!process.argv.includes('--skip-next')) {
  say('next build (OPTITRACK_STANDALONE=1)');
  const env = { ...process.env, OPTITRACK_STANDALONE: '1' }; delete env.NEXT_PUBLIC_FSOC_HOSTED;
  run(process.execPath, [join(ROOT, 'node_modules/next/dist/bin/next'), 'build'], { cwd: ROOT, env });
}
say('backend build'); run(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '-p', 'tsconfig.backend.json'], { cwd: ROOT });
if (!existsSync(join(ROOT, '.next/standalone/server.js'))) throw Error('.next/standalone/server.js missing: the standalone build did not run');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

// 2. dashboard
// Turbopack traces process.cwd()-relative paths in the legacy /api/fsoc/scout route as "the whole project", so the
// standalone folder holds a copy of everything. Only the server and its runtime files are taken.
say('app'); mkdirSync(join(OUT, 'app'), { recursive: true });
for (const f of ['server.js', 'package.json', '.next', 'node_modules']) cpSync(join(ROOT, '.next/standalone', f), join(OUT, 'app', f), { recursive: true, dereference: true });
cpSync(join(ROOT, '.next/static'), join(OUT, 'app/.next/static'), { recursive: true });
cpSync(join(ROOT, 'public'), join(OUT, 'app/public'), { recursive: true, dereference: true });

// 3. backend + its production dependency closure
say('backend');
const B = join(OUT, 'backend'); mkdirSync(B, { recursive: true });
cpSync(join(ROOT, '.backend'), join(B, '.backend'), { recursive: true });
cpSync(join(ROOT, 'src'), join(B, 'src'), { recursive: true });
cpSync(join(ROOT, 'datasets/models'), join(B, 'datasets/models'), { recursive: true });
cpSync(join(ROOT, 'docs/darkhorse-tier1/campaign/confirm-v2'), join(B, 'docs/darkhorse-tier1/campaign/confirm-v2'), { recursive: true });
// Dependency closure by Node's own resolution from each package's directory (dependencies + optionalDependencies).
const pkgs = new Set(), queue = [[ROOT, 'fastify'], [ROOT, '@fastify/multipart'], [ROOT, 'zod']];
while (queue.length) {
  const [from, name] = queue.pop();
  // Walk up node_modules like Node does (require.resolve('x/package.json') fails for packages whose "exports" hide it).
  let pj = null; for (let d = from; ; d = dirname(d)) { const c = join(d, 'node_modules', name, 'package.json'); if (existsSync(c)) { pj = c; break; } if (d === dirname(d) || d === dirname(ROOT)) break; }
  if (!pj) { console.warn(`[portable] dependency not installed (optional?): ${name}`); continue; }
  const dir = dirname(pj); if (pkgs.has(dir)) continue; pkgs.add(dir);
  const m = JSON.parse(readFileSync(pj, 'utf8'));
  for (const d of Object.keys({ ...m.dependencies, ...m.optionalDependencies })) queue.push([dir, d]);
}
for (const p of pkgs) cpSync(p, join(B, 'node_modules', relative(join(ROOT, 'node_modules'), p)), { recursive: true, dereference: true });
writeFileSync(join(B, 'package.json'), JSON.stringify({ name: 'optitrack-backend', private: true, type: 'commonjs' }, null, 1));

// 4. runtime: node + ffmpeg closure
say('runtime');
const R = join(OUT, 'runtime'); mkdirSync(join(R, 'ffmpeg/bin'), { recursive: true }); mkdirSync(join(R, 'ffmpeg/lib'), { recursive: true });
copyFileSync(process.execPath, join(R, 'node')); chmodSync(join(R, 'node'), 0o755);
const otool = f => execFileSync('otool', ['-L', f]).toString().split('\n').slice(1).map(l => l.trim().split(' (')[0]).filter(Boolean);
const external = p => p.startsWith('/opt/homebrew') || p.startsWith('/usr/local/opt') || p.startsWith('/usr/local/Cellar');
const seen = new Map(), todo = ['/opt/homebrew/bin/ffmpeg', '/opt/homebrew/bin/ffprobe'];
// Follow absolute Homebrew deps AND @rpath/@loader_path deps (resolved next to the library that names them).
const src = new Map();                                     // dep string -> real source file
while (todo.length) {
  const f = todo.pop();
  for (const d of otool(f)) {
    if (seen.has(d)) continue;
    let real = null;
    if (external(d)) real = realpathSync(d);
    else if (/^@(rpath|loader_path)\//.test(d)) { const c = join(dirname(realpathSync(f)), d.replace(/^@(rpath|loader_path)\//, '')); if (existsSync(c)) real = realpathSync(c); }
    if (!real || basename(real) === basename(f) && d.endsWith(basename(f))) continue;   // a library's own install id
    seen.set(d, basename(d)); src.set(d, real); todo.push(real);
  }
}
for (const [dep, name] of seen) if (!existsSync(join(R, 'ffmpeg/lib', name))) { copyFileSync(src.get(dep), join(R, 'ffmpeg/lib', name)); chmodSync(join(R, 'ffmpeg/lib', name), 0o755); }   // same library reached by two paths
for (const b of ['ffmpeg', 'ffprobe']) copyFileSync(realpathSync(`/opt/homebrew/bin/${b}`), join(R, 'ffmpeg/bin', b));
const fix = (file, prefix) => {
  chmodSync(file, 0o755);
  for (const d of otool(file)) if (seen.has(d)) execFileSync('install_name_tool', ['-change', d, `${prefix}/${seen.get(d)}`, file], { stdio: 'pipe' });
  if (file.endsWith('.dylib')) execFileSync('install_name_tool', ['-id', `@loader_path/${basename(file)}`, file], { stdio: 'pipe' });
  execFileSync('codesign', ['--force', '-s', '-', file], { stdio: 'pipe' });
};
for (const f of readdirSync(join(R, 'ffmpeg/lib'))) fix(join(R, 'ffmpeg/lib', f), '@loader_path');
for (const b of ['ffmpeg', 'ffprobe']) fix(join(R, 'ffmpeg/bin', b), '@loader_path/../lib');
const leftovers = [...readdirSync(join(R, 'ffmpeg/lib')).map(f => join(R, 'ffmpeg/lib', f)), ...['ffmpeg', 'ffprobe'].map(b => join(R, 'ffmpeg/bin', b))].flatMap(f => otool(f).filter(external).map(d => `${basename(f)} -> ${d}`));
if (leftovers.length) throw Error('ffmpeg closure still references Homebrew paths:\n' + leftovers.join('\n'));

// 5. samples
say('samples');
for (const id of ['linear_clean', 'circular_clean']) for (const ext of ['mp4', 'truth.json', 'ref.csv']) cpSync(join(ROOT, `benchmarks/gt-ps-v1/out/${id}.${ext}`), join(OUT, `samples/gt-ps-v1/${id}.${ext}`));

// 6. launcher, docs, manifest
writeFileSync(join(OUT, 'OptiTrack.command'), `#!/bin/bash
# OptiTrack portable launcher: no installation, no network. Ctrl-C (or closing this window) stops everything.
HERE="$(cd "$(dirname "$0")" && pwd)"
DATA="\${OPTITRACK_DATA:-$HOME/OptiTrack-data}"; mkdir -p "$DATA/runs"
export PATH="$HERE/runtime/ffmpeg/bin:$HERE/runtime:/usr/bin:/bin" FSOC_FFMPEG="$HERE/runtime/ffmpeg/bin/ffmpeg" FSOC_FFPROBE="$HERE/runtime/ffmpeg/bin/ffprobe"
# First launch of a copied package: macOS verifies the bundled ffmpeg libraries once (measured 10-18 s on this Mac);
# the backend's own decoder check allows 3 s, so the binaries are run once here, before the backend starts.
echo "Checking the bundled video decoder (first launch on a Mac can take ~30 s)..."
"$FSOC_FFMPEG" -version >/dev/null 2>&1 && "$FSOC_FFPROBE" -version >/dev/null 2>&1 || echo "WARNING: bundled ffmpeg did not run; MP4 analysis in the backend will be unavailable (simulation and Benchmark Lab still work)."
for p in 4010 3017; do if /usr/sbin/lsof -nP -iTCP:$p -sTCP:LISTEN >/dev/null 2>&1; then echo "Port $p is in use by another program; stop it first (lsof -nP -iTCP:$p)."; exit 1; fi; done
(cd "$HERE/backend" && FSOC_PORT=4010 FSOC_RUNS_DIR="$DATA/runs" FSOC_DARKHORSE_DIR="$HERE/backend/docs/darkhorse-tier1/campaign" exec "$HERE/runtime/node" .backend/backend/server.js) >"$DATA/backend.log" 2>&1 &
B=$!
(cd "$HERE/app" && PORT=3017 HOSTNAME=127.0.0.1 NODE_ENV=production exec "$HERE/runtime/node" server.js) >"$DATA/dashboard.log" 2>&1 &
D=$!
trap 'kill $B $D 2>/dev/null; wait $B $D 2>/dev/null' EXIT INT TERM
UP=0; for i in $(seq 1 120); do /usr/bin/curl -sf http://127.0.0.1:3017/dashboard >/dev/null && /usr/bin/curl -sf http://127.0.0.1:4010/api/health >/dev/null && { UP=1; break; }; sleep 0.5; done
if [ $UP != 1 ]; then echo "OptiTrack FAILED to start: see $DATA/backend.log and $DATA/dashboard.log"; exit 1; fi
echo "OptiTrack is running: http://127.0.0.1:3017/dashboard   (data and logs: $DATA)"
[ "$1" = "--no-open" ] || /usr/bin/open "http://127.0.0.1:3017/dashboard"
wait $B $D
`);
chmodSync(join(OUT, 'OptiTrack.command'), 0o755);
writeFileSync(join(OUT, 'README.md'), `# OptiTrack — portable package (macOS)\n\nDouble-click **OptiTrack.command** (or run it in Terminal). The dashboard opens at http://127.0.0.1:3017/dashboard and the backend runs on 127.0.0.1:4010. Nothing is installed and no network is used. Runs and logs go to ~/OptiTrack-data (set OPTITRACK_DATA to change). Stop with Ctrl-C or by closing the Terminal window.\n\n- Mission Control → Synthetic: the full PS26169 profile; every run writes its performance report.\n- /benchmark: Benchmark Lab (PS Benchmark-2 path) — try samples/gt-ps-v1/*.mp4 and load the matching *.ref.csv after the run.\n- Local MP4 analysis uses the bundled ffmpeg.\n\nFirst launch on another Mac: macOS may block the downloaded, unsigned package — right-click OptiTrack.command → Open, or run \`xattr -dr com.apple.quarantine <folder>\`. Built and tested on macOS 26 (Apple M2); Intel Macs: node is universal, the bundled ffmpeg is arm64 only (MP4 analysis would need an x86_64 ffmpeg). Windows: not built (see the Phase 4A report).\n`);
writeFileSync(join(OUT, 'LICENSES.md'), `# Third-party components\n\n- Node.js ${process.version} (MIT): runtime/node, copied from this Mac.\n- FFmpeg (${execFileSync(join(R, 'ffmpeg/bin/ffmpeg'), ['-version']).toString().split('\n')[0]}), Homebrew build with GPL components (x264/x265 among others): runtime/ffmpeg. Build configuration: \`runtime/ffmpeg/bin/ffmpeg -buildconf\`. Distributing this package therefore carries GPL obligations (offer of corresponding source: https://ffmpeg.org/download.html and the Homebrew formula sources for each bundled library).\n- npm packages under app/node_modules and backend/node_modules keep their own LICENSE files.\n`);
for (const f of [] .concat(...['app', 'backend'].map(d => readdirSync(join(OUT, d), { recursive: true }).filter(x => /(^|\/)\.env/.test(x)).map(x => join(OUT, d, x))))) rmSync(f);   // never ship env files
const files = []; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f), s = statSync(p); if (s.isDirectory()) walk(p); else files.push(p); } };
walk(OUT);
const manifest = files.map(p => ({ path: relative(OUT, p), bytes: statSync(p).size, sha256: createHash('sha256').update(readFileSync(p)).digest('hex') }));
writeFileSync(join(OUT, 'MANIFEST.json'), JSON.stringify({ built_utc: new Date().toISOString(), source_commit: execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD']).toString().trim(), files: manifest.length, bytes: manifest.reduce((a, f) => a + f.bytes, 0), entries: manifest }));
say(`done: ${OUT} — ${manifest.length} files, ${(manifest.reduce((a, f) => a + f.bytes, 0) / 2 ** 20).toFixed(0)} MB; ffmpeg closure ${seen.size} dylibs`);
