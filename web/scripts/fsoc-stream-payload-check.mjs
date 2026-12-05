// Transport-only fixture. These bytes/coordinates are not real tracking evidence.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
const require = createRequire(import.meta.url);
const build = resolve(process.env.FSOC_CHECK_BUILD || '.backend');
process.env.FSOC_RUNS_DIR = await mkdtemp(join(tmpdir(), 'optitrack-stream-check-'));
process.env.LOG_LEVEL = 'silent';
const { buildServer } = require(join(build, 'backend/server.js'));
const { VideoSchema } = require(join(build, 'backend/schema.js'));
const { app, manager } = await buildServer();
try {
  const record = await manager.create(VideoSchema.parse({ mode: 'video' }));
  const run = manager.get(record.run_id);
  run.record.status = 'COMPLETED';
  run.preview = { width: 480, height: 270, source_width: 1920, source_height: 1080, frame: 3,
    grayBase64: Buffer.alloc(480 * 270).toString('base64'), rgbBase64: Buffer.alloc(480 * 270 * 3).toString('base64') };
  const url = `/api/runs/${record.run_id}/stream`;
  const full = await app.inject({ method: 'GET', url });
  const lite = await app.inject({ method: 'GET', url: url + '?preview=0' });
  const explicit = await app.inject({ method: 'GET', url: url + '?preview=1' });
  const invalid = await app.inject({ method: 'GET', url: url + '?preview=invalid' });
  for (const response of [full, lite, explicit]) { assert.equal(response.statusCode, 200); assert.match(response.body, /event: done/); }
  assert.equal(invalid.statusCode, 400);
  const first = response => JSON.parse(response.body.split('\n').find(line => line.startsWith('data: ')).slice(6));
  const fullData = first(full), liteData = first(lite);
  assert.deepEqual(fullData.preview, run.preview);
  assert.equal(liteData.preview, null);
  assert.deepEqual({ ...fullData, preview: null }, liteData, 'every non-preview field is identical');
  assert.equal(full.body, explicit.body, 'default preview contract is unchanged');
  const state = await app.inject({ method: 'GET', url: `/api/runs/${record.run_id}/state` });
  assert.deepEqual(state.json().preview, run.preview, 'state preview is preserved');
  console.log(JSON.stringify({ result: 'PASS', fixture: 'transport only; 480x270 RGB + grayscale preview', full_bytes: Buffer.byteLength(full.body), without_preview_bytes: Buffer.byteLength(lite.body), bytes_saved: Buffer.byteLength(full.body) - Buffer.byteLength(lite.body), non_preview_fields_identical: true, default_preview_preserved: true, output: process.env.FSOC_RUNS_DIR }, null, 2));
} finally { await app.close(); }
