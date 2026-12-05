/**
 * Copies the compiled Darkhorse runtime sidecar and exactly the modules it requires
 * (transitive closure of relative require() calls) into a destination folder, with a
 * manifest (source commit, per-file SHA-256, combined runtime hash). Used to vendor the
 * runtime into the Python hardware package so its release is self-contained.
 *
 *   npm run backend:build && node scripts/fsoc-vendor-darkhorse-runtime.mjs DEST
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { resolve, dirname, relative, join } from 'node:path';

const root = resolve(import.meta.dirname, '..'), backend = join(root, '.backend');
const dest = resolve(process.argv[2] ?? '');
if (!process.argv[2]) { console.error('usage: fsoc-vendor-darkhorse-runtime.mjs DEST'); process.exit(2); }
const entry = join(backend, 'backend', 'darkhorse-sidecar.js');
const seen = new Set(), queue = [entry];
while (queue.length) {
  const f = queue.pop();
  if (seen.has(f)) continue;
  seen.add(f);
  for (const m of readFileSync(f, 'utf8').matchAll(/require\("(\.[^"]+)"\)/g)) {
    const p = resolve(dirname(f), m[1]) + (m[1].endsWith('.js') ? '' : '.js');
    if (!existsSync(p)) throw new Error(`unresolved ${m[1]} from ${f}`);
    queue.push(p);
  }
}
if (existsSync(dest)) rmSync(dest, { recursive: true });
const files = [...seen].sort().map(f => {
  const rel = relative(backend, f), data = readFileSync(f), out = join(dest, rel);
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, data);
  return { path: rel, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
});
const git = a => { try { return execSync(`git -C "${root}" ${a}`, { encoding: 'utf8' }).trim(); } catch { return null; } };
const combined = createHash('sha256').update(files.map(f => `${f.path} ${f.sha256}`).join('\n')).digest('hex');
writeFileSync(join(dest, 'MANIFEST.json'), JSON.stringify({
  what: 'Darkhorse Tier-1 + T1-C+ runtime (compiled TypeScript) for the hardware loop: node backend/darkhorse-sidecar.js',
  source_repo: root, source_commit: git('rev-parse HEAD'), source_branch: git('rev-parse --abbrev-ref HEAD'), source_dirty: !!git('status --porcelain -- src'),
  runtime_sha256: combined, node_required: '>=18', entry: 'backend/darkhorse-sidecar.js', files,
}, null, 1) + '\n');
console.log(JSON.stringify({ dest, files: files.length, runtime_sha256: combined.slice(0, 16) }));
