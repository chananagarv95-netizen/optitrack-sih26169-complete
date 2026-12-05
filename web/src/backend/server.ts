import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { z, ZodError } from 'zod';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, unlink, access, readFile, stat, readdir } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { resolve, join } from 'node:path';
import { createInterface } from 'node:readline';
import { randomUUID, createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ReferenceBundleSchema } from './reference-contract';
import { RunManager } from './manager';
import { prepareShadow } from './ml-shadow';
import { RunSchema, VideoSchema, SimulationSchema, PS26169Schema, PS26169_ID, BENCHMARKS, ApiError, terminal } from './schema';
import { cameraDevices } from '../lib/fsoc-scout/live-camera-source';
import { analysisMaxPixels } from '../lib/fsoc-scout/video-decoder';
import { METRIC_DEFINITIONS } from '../lib/fsoc-scout/metrics';
import type { RunRecord } from './types';
import { PS_COMPLIANCE } from '../lib/fsoc-scout/ps-compliance';
import { registerDarkhorse } from './darkhorse-routes';

export async function buildServer() {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL || 'info' }, bodyLimit: 4 * 1024 * 1024, requestTimeout: 120_000, forceCloseConnections: true });
  const directory = resolve(process.env.FSOC_RUNS_DIR || 'runs');
  const uploadDirectory = join(directory, 'uploads');
  await mkdir(uploadDirectory, { recursive: true });
  const manager = new RunManager(directory, app.log);
  await manager.initialize();
  const uploadBytes = z.coerce.number().int().min(1024*1024).max(4*1024**3).parse(process.env.FSOC_UPLOAD_MAX_BYTES ?? 1024**3);
  await app.register(multipart, { limits: { files: 1, fileSize: uploadBytes, fields: 1, fieldSize: 64 * 1024, parts: 2 } });
  const decoder = { ffmpeg: false, ffprobe: false };
  for (const name of ['ffmpeg', 'ffprobe'] as const) try { await promisify(execFile)(process.env[`FSOC_${name.toUpperCase()}`] || name, ['-version'], { timeout: 3000 }); decoder[name] = true; } catch (error) { app.log.warn({ tool: name, error: String(error) }, 'Video dependency unavailable'); }
  const allowedOrigins = new Set(['http://127.0.0.1:3017', 'http://localhost:3017', 'http://127.0.0.1:3000', 'http://localhost:3000']);
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin) && origin !== `http://${req.headers.host}`) throw new ApiError(403, 'ORIGIN_REJECTED', 'Only local demo origins are allowed');
    if (origin) { reply.header('Access-Control-Allow-Origin', origin); reply.header('Vary', 'Origin'); }
    reply.header('Cache-Control', 'no-store');
  });
  app.options('/*', async (_req, reply) => reply.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS').header('Access-Control-Allow-Headers', 'Content-Type,Last-Event-ID,Range').code(204).send());
  app.setErrorHandler((error, req, reply) => {
    const e = error as Error & { statusCode?: number; code?: string; validation?: unknown };
    const status = e instanceof ZodError || e instanceof SyntaxError ? 400 : e.statusCode && e.statusCode >= 400 && e.statusCode <= 599 ? e.statusCode : 500;
    if (status >= 500) app.log.error({ err: e, request_id: req.id }, 'Request failed');
    reply.code(status).send({ error: { code: e instanceof ZodError ? 'VALIDATION_ERROR' : e.code || 'INTERNAL_ERROR', message: e.message, details: e instanceof ZodError ? e.issues : e.validation ?? null }, request_id: req.id });
  });
  app.setNotFoundHandler((req, reply) => reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Unknown endpoint' }, request_id: req.id }));
  const idOf = (params: unknown) => z.object({ id: z.string().uuid() }).parse(params).id;
  /**
   * No verifier artifact has been trained and validated, so SHADOW and ACTIVE
   * are refused rather than silently behaving like OFF. This is the single
   * switch described in the ML rollback plan; OFF needs no rebuild.
   */
  const mlGate = <T extends { ml_mode?: string; mode?: string; target_profile?: string }>(config: T) => {
    const mode = config.ml_mode;
    if (!mode || mode === 'off') return config;
    if (config.mode !== 'video' || config.target_profile !== 'green_laser')
      throw new ApiError(400, 'ML_MODE_UNSUPPORTED', `ml_mode "${mode}" is only defined for video runs with target_profile "green_laser"; the verifier feature schema is built on that candidate stream.`);
    try {
      prepareShadow(mode as 'shadow' | 'active', manager.engineVersion);
    } catch (error) {
      throw new ApiError(400, 'ML_MODEL_UNAVAILABLE', (error as Error).message);
    }
    return config;
  };
  const metrics = (r: RunRecord) => ({
    ...r.metrics, frames_processed: r.metrics?.frames ?? 0, processing_fps: r.metrics?.processingFps ?? null,
    acquisition_time_s: r.metrics?.acquisitionTimeSec ?? null,
    mean_centroid_error_px: r.metrics?.centroidErrorPx.mean ?? null, max_centroid_error_px: r.metrics?.centroidErrorPx.max ?? null, centroid_rmse_px: r.metrics?.centroidErrorPx.rmse ?? null,
    tracking_error_px: r.metrics?.boresightOffsetPx.mean ?? null, max_tracking_error_px: r.metrics?.boresightOffsetPx.max ?? null,
    lock_retention_pct: r.metrics?.lockRetentionPercent ?? null, target_loss_pct: r.metrics?.postAcquisitionLossPercent ?? null,
    reacquisition_time_s: r.metrics?.meanReacquisitionSec ?? null, duration_s: r.metrics?.durationSec ?? 0,
    definitions: METRIC_DEFINITIONS,
  });
  /**
   * Honest ML availability for the dashboard. It never asserts model quality,
   * and it states plainly that SHADOW is observation only.
   */
  const mlStatus = () => {
    try {
      const ready = prepareShadow('shadow', manager.engineVersion)!;
      return {
        available: true, shadow_available: true, active_available: false, promoted: false,
        artifact: ready.path, model_version: ready.artifact.model_version,
        feature_version: ready.artifact.feature_version, model_type: ready.artifact.model_type,
        evidence_class: ready.artifact.evidence_class ?? 'unknown',
        calibration: ready.artifact.calibration?.method ?? 'none',
        threshold: ready.threshold, warnings: ready.warnings,
        note: 'SHADOW is observation only: the verifier never affects candidate selection, Kalman, state or control. ACTIVE requires promotion on held-out real recordings and is refused.',
      };
    } catch (error) {
      return {
        available: false, shadow_available: false, active_available: false, promoted: false,
        artifact: null, model_version: null, feature_version: null, model_type: null,
        evidence_class: null, calibration: null, threshold: null, warnings: [] as string[],
        reason: (error as Error).message,
        note: 'No validated verifier artifact. Deterministic tracking runs unchanged with ml_mode "off".',
      };
    }
  };
  app.get('/api/ml/status', async () => mlStatus());
  const health = async () => ({ pid: process.pid, api_revision: 'real-laser-p0-v1', startup_id: process.env.FSOC_STARTUP_ID ?? null, status: 'ok', service: 'optitrack-fsoc', engine_version: manager.engineVersion, uptime_s: process.uptime(), workers: manager.list().filter(r => r.status === 'RUNNING').length, decoder, ml: mlStatus(), timestamp: new Date().toISOString() });
  app.get('/api/health', health);
  app.get('/health', health);
  app.get('/api/config', async () => ({ defaults: SimulationSchema.parse({}), profiles: { [PS26169_ID]: { configuration: PS26169Schema.parse({ profile: PS26169_ID }), implementation_phase: '1B', performance_status: 'NOT VERIFIED', compliance:PS_COMPLIANCE } }, schema: z.toJSONSchema(RunSchema), limits: { concurrent_runs: 2, live_history: 600, cached_runs: 100, upload_mb: uploadBytes / 1024**2, analysis_max_pixels: analysisMaxPixels(), source_max_pixels: 33177600 }, definitions: METRIC_DEFINITIONS }));
  app.post('/api/config/validate', async req => ({ valid: true, configuration: mlGate(RunSchema.parse(req.body)) }));
  app.get('/api/camera/devices', async () => ({ platform: process.platform, devices: await cameraDevices() }));
  app.get('/api/runs', async () => ({ runs: manager.list() }));
  app.post('/api/runs', async (req, reply) => {
    const config = mlGate(RunSchema.parse(req.body));
    if (config.mode === 'video') throw new ApiError(400, 'UPLOAD_REQUIRED', 'Use POST /api/video/analyze for video runs');
    if (config.mode === 'live_camera') {
      const devices = await cameraDevices();
      if (!devices.some(d => d.index === config.device_index)) throw new ApiError(400, 'CAMERA_NOT_FOUND', 'Select an available camera from /api/camera/devices');
    }
    const run = await manager.create(config);
    return reply.code(201).header('Location', `/api/runs/${run.run_id}`).send(run);
  });
  app.get('/api/runs/:id', async req => manager.get(idOf(req.params)).record);
  app.post('/api/runs/:id/start', async (req, reply) => reply.code(202).send(await manager.start(idOf(req.params))));
  app.post('/api/runs/:id/stop', async req => manager.stop(idOf(req.params)));
  app.delete('/api/runs/:id', async (req, reply) => { await manager.delete(idOf(req.params)); return reply.code(204).send(); });
  app.get('/api/runs/:id/state', async req => {
    const r = manager.get(idOf(req.params));
    return { ...r.record, preview: r.preview };
  });
  app.get('/api/runs/:id/telemetry', async req => {
    const q = z.object({ after: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(600).default(300) }).strict().parse(req.query);
    const run = manager.get(idOf(req.params));
    const rows = run.history.filter(row => row.seq > q.after).slice(0, q.limit);
    return { run_id: run.record.run_id, rows, oldest_available: run.history[0]?.seq ?? null, next_after: rows.at(-1)?.seq ?? q.after, truncated: !!run.history.length && q.after < run.history[0].seq - 1 };
  });
  app.get('/api/runs/:id/metrics', async req => metrics(manager.get(idOf(req.params)).record));
  app.post('/api/runs/:id/references', async req => manager.attachReferences(idOf(req.params),req.body));
  app.get('/api/runs/:id/report', async (req, reply) => {
    const run = manager.get(idOf(req.params));
    const { format } = z.object({ format: z.enum(['json', 'csv', 'ndjson']).default('json') }).strict().parse(req.query);
    if (!terminal(run.record.status)) throw new ApiError(409, 'RUN_NOT_FINISHED', 'Reports finalize after the run stops or completes; use live metrics meanwhile');
    await run.writes;
    const path = join(directory, `${run.record.run_id}.${format}`);
    try { await access(path); } catch { throw new ApiError(404, 'REPORT_UNAVAILABLE', 'This run has no report of the requested format'); }
    return reply.type(format === 'csv' ? 'text/csv; charset=utf-8' : format === 'ndjson' ? 'application/x-ndjson' : 'application/json').header('Content-Disposition', `attachment; filename="${run.record.run_id}.${format}"`).send(createReadStream(path));
  });
  app.get('/api/runs/:id/media', async (req, reply) => {
    const id = idOf(req.params), run = manager.get(id);
    if (!run.record.source.media_retained) throw new ApiError(404, 'MEDIA_UNAVAILABLE', 'Original media was not retained for this historical run');
    const path = join(directory, `${id}.mp4`);
    let size: number;
    try { size = (await stat(path)).size; } catch { throw new ApiError(404, 'MEDIA_UNAVAILABLE', 'Retained media is missing'); }
    reply.type('video/mp4').header('Accept-Ranges', 'bytes').header('Access-Control-Expose-Headers', 'Content-Range,Accept-Ranges,Content-Length');
    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) return reply.code(416).header('Content-Range', `bytes */${size}`).send();
      const start = match[1] ? Number(match[1]) : Math.max(0, size-Number(match[2]));
      const end = match[1] && match[2] ? Math.min(size-1,Number(match[2])) : size-1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) return reply.code(416).header('Content-Range', `bytes */${size}`).send();
      return reply.code(206).header('Content-Range', `bytes ${start}-${end}/${size}`).header('Content-Length', end-start+1).send(createReadStream(path, { start, end }));
    }
    return reply.header('Content-Length', size).send(createReadStream(path));
  });
  // Durable frame-indexed observations, including while processing. Unlike the
  // legacy /telemetry endpoint this can replay beyond the 600-row live window.
  app.get('/api/runs/:id/observations', async req => {
    const id = idOf(req.params); const run = manager.get(id);
    const q = z.object({ after: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(600).default(600) }).strict().parse(req.query);
    const path = join(directory, `${id}.ndjson`), rows: import('./types').Telemetry[] = [];
    try { await access(path); } catch { return { rows, next_after: q.after, status: run.record.status }; }
    const input = createReadStream(path);
    const lines = createInterface({ input, crlfDelay: Infinity });
    try {
      for await (const line of lines) {
        let row: import('./types').Telemetry;
        try { row = JSON.parse(line); } catch { break; } // concurrent partial tail
        if (row.seq > q.after) rows.push(row);
        if (rows.length >= q.limit) break;
      }
    } finally { lines.close(); input.destroy(); }
    return { rows, next_after: rows.at(-1)?.seq ?? q.after, status: run.record.status };
  });
  const streams = new Set<() => void>();
  app.get('/api/runs/:id/stream', async (req, reply) => {
    const run = manager.get(idOf(req.params));
    // Existing clients retain previews. Recorded-video playback can opt out:
    // it renders the retained source media and needs observations, not thumbnails.
    const includePreview = z.enum(['0', '1']).default('1').parse((req.query as { preview?: string }).preview) === '1';
    if (run.events.listenerCount('update') >= 20) throw new ApiError(429, 'STREAM_LIMIT', 'Maximum 20 subscribers per run');
    reply.hijack();
    reply.raw.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', ...(req.headers.origin ? { 'Access-Control-Allow-Origin': req.headers.origin, Vary: 'Origin' } : {}) });
    let ended = false;
    const close = () => { if (ended) return; ended = true; clearInterval(heartbeat); run.events.off('update', send); run.events.off('deleted', close); streams.delete(close); reply.raw.end(); };
    const send = () => {
      if (ended) return;
      // Bound the transport queue; a slow consumer reconnects and reads history/report.
      if (reply.raw.writableLength > 1024 * 1024) { close(); return; }
      reply.raw.write(`id: ${run.record.latest?.seq ?? 0}\nevent: telemetry\ndata: ${JSON.stringify({ ...run.record, preview: includePreview ? run.preview : null })}\n\n`);
      if (terminal(run.record.status)) { reply.raw.write(`event: done\ndata: ${JSON.stringify({ run_id: run.record.run_id, status: run.record.status })}\n\n`); close(); }
    };
    const heartbeat = setInterval(() => { if (!ended) reply.raw.write(': heartbeat\n\n'); }, 10_000);
    streams.add(close); run.events.on('update', send); run.events.on('deleted', close); req.raw.on('close', close);
    send();
  });
  app.post('/api/video/analyze', async (req, reply) => {
    if (!decoder.ffmpeg || !decoder.ffprobe) throw new ApiError(503, 'DECODER_UNAVAILABLE', 'Install ffmpeg/ffprobe or configure FSOC_FFMPEG / FSOC_FFPROBE');
    if (!req.isMultipart()) throw new ApiError(415, 'MULTIPART_REQUIRED', 'Send multipart form with file and optional config JSON field');
    const retained = (await readdir(directory)).filter(n => n.endsWith('.mp4'));
    const storedBytes = (await Promise.all(retained.map(n => stat(join(directory,n))))).reduce((n,s) => n+s.size, 0);
    if (storedBytes + uploadBytes > Number(process.env.FSOC_MEDIA_BUDGET_BYTES || 8*1024*1024*1024)) throw new ApiError(507, 'MEDIA_STORAGE_LIMIT', 'Delete unneeded video runs before uploading more media');
    const path = join(uploadDirectory, `${randomUUID()}.mp4`);
    let filename = '', config: unknown = { mode: 'video', realtime: false }, received = false;
    try {
      for await (const part of req.parts()) {
        if (part.type === 'file') {
          if (part.fieldname !== 'file') throw new ApiError(400, 'FILE_FIELD', 'Video file field must be named file');
          filename = part.filename.slice(0, 200);
          await pipeline(part.file, createWriteStream(path, { flags: 'wx' }));
          if (part.file.truncated) throw new ApiError(413, 'UPLOAD_LIMIT', `Maximum MP4 size is ${uploadBytes/1024**2} MiB; FSOC_UPLOAD_MAX_BYTES controls this limit`);
          received = true;
        } else { if (part.fieldname !== 'config') throw new ApiError(400, 'UNKNOWN_FIELD', 'Only file and config fields are accepted'); config = JSON.parse(String(part.value)); }
      }
      if (!received) throw new ApiError(400, 'MISSING_FILE', 'MP4 file required');
      const parsed = mlGate(VideoSchema.parse(config));
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(path)) hash.update(chunk);
      const run = await manager.create(parsed, path, { filename, media_sha256: hash.digest('hex') });
      await manager.start(run.run_id);
      return reply.code(202).send(run);
    } catch (error) { try { await unlink(path); } catch (cleanup) { if ((cleanup as NodeJS.ErrnoException).code !== 'ENOENT') app.log.error({ cleanup }, 'Upload cleanup failed'); } throw error; }
  });
  app.get('/api/benchmarks', async () => ({ scenarios: BENCHMARKS }));
  app.post('/api/benchmarks/run', async (req, reply) => {
    const body = z.object({ duration_s: z.number().min(6).max(60).default(10), seed: z.number().int().min(0).max(0xffffffff).default(42), scenario_ids: z.array(z.string()).min(1).max(7).optional() }).strict().parse(req.body ?? {});
    const selected = body.scenario_ids ? BENCHMARKS.filter(s => body.scenario_ids!.includes(s.id)) : [...BENCHMARKS];
    if (!selected.length || body.scenario_ids?.some(id => !BENCHMARKS.some(s => s.id === id))) throw new ApiError(400, 'UNKNOWN_SCENARIO', 'Unknown benchmark scenario ID');
    const suite_id = randomUUID(), runs = [];
    for (const scenario of selected) {
      const config = SimulationSchema.parse({ ...scenario.config, duration_s: body.duration_s, seed: body.seed, realtime: false });
      const run = await manager.create(config, undefined, { suite_id, scenario_id: scenario.id });
      await manager.start(run.run_id); runs.push({ scenario_id: scenario.id, run_id: run.run_id });
    }
    return reply.code(202).send({ suite_id, runs });
  });
  await registerDarkhorse(app);
  app.get('/api/openapi.json', async () => {
    const paths: Record<string, Record<string, unknown>> = {};
    const operations = [
      ['/api/camera/devices', 'get', '200'], ['/health', 'get', '200'], ['/api/health', 'get', '200'], ['/api/config', 'get', '200'], ['/api/config/validate', 'post', '200'],
      ['/api/runs', 'get', '200'], ['/api/runs', 'post', '201'], ['/api/runs/{id}', 'get', '200'], ['/api/runs/{id}', 'delete', '204'],
      ['/api/runs/{id}/start', 'post', '202'], ['/api/runs/{id}/stop', 'post', '200'], ['/api/runs/{id}/state', 'get', '200'],
      ['/api/runs/{id}/telemetry', 'get', '200'], ['/api/runs/{id}/metrics', 'get', '200'], ['/api/runs/{id}/report', 'get', '200'], ['/api/runs/{id}/references', 'post', '200'], ['/api/runs/{id}/stream', 'get', '200'],
      ['/api/runs/{id}/media', 'get', '200'], ['/api/runs/{id}/observations', 'get', '200'], ['/api/ml/status', 'get', '200'],
      ['/api/video/analyze', 'post', '202'], ['/api/benchmarks', 'get', '200'], ['/api/benchmarks/run', 'post', '202'],
      ['/api/darkhorse/campaigns', 'get', '200'], ['/api/darkhorse/campaigns/{name}/summary', 'get', '200'], ['/api/darkhorse/campaigns/{name}/failures', 'get', '200'],
      ['/api/darkhorse/campaigns/{name}/runs/{run}', 'get', '200'], ['/api/darkhorse/campaigns/{name}/verify', 'post', '200'], ['/api/darkhorse/envelope', 'post', '200'],
    ];
    for (const [path, method, status] of operations) {
      const operation: Record<string, unknown> = { responses: { [status]: { description: 'Success' }, '400': { description: 'Invalid input' }, '409': { description: 'Invalid run lifecycle transition' } } };
      const parameters: unknown[] = path.includes('{id}') ? [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }] : [];
      if (path.endsWith('/report')) parameters.push({ name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv', 'ndjson'], default: 'json' } });
      if (path.endsWith('/telemetry')) parameters.push({ name: 'after', in: 'query', schema: { type: 'integer', minimum: 0 } }, { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 600 } });
      if (path.endsWith('/stream')) parameters.push({ name: 'preview', in: 'query', description: 'Set 0 to omit thumbnail bytes; all telemetry and candidate fields remain available.', schema: { type: 'string', enum: ['0', '1'], default: '1' } });
      if (parameters.length) operation.parameters = parameters;
      if (method === 'post' && (path === '/api/runs' || path === '/api/config/validate')) operation.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RunConfiguration' } } } };
      if (path.endsWith('/references')) operation.requestBody = {required:true,content:{'application/json':{schema:z.toJSONSchema(ReferenceBundleSchema)}}};
      if (path === '/api/video/analyze') operation.requestBody = { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' }, config: { type: 'string', description: 'JSON encoded VideoConfiguration' } } } } } };
      if (path.endsWith('/stream')) operation.responses = { '200': { description: 'SSE telemetry and done events; bounded live history available separately', content: { 'text/event-stream': { schema: { type: 'string' } } } } };
      (paths[path] ??= {})[method] = operation;
    }
    return { openapi: '3.1.0', info: { title: 'OptiTrack FSOC', version: '2.0.0' }, components: { schemas: { RunConfiguration: z.toJSONSchema(RunSchema), VideoConfiguration: z.toJSONSchema(VideoSchema) } }, paths };
  });
  app.get('/', async (_req, reply) => reply.type('text/html').send(await readFile(resolve('src/backend/console.html'), 'utf8')));
  app.addHook('preClose', async () => { for (const close of streams) close(); });
  app.addHook('onClose', async () => { await manager.shutdown(); });
  return { app, manager };
}
if (require.main === module) {
  void buildServer().then(async ({ app }) => {
    const shutdown = () => { app.log.info('Shutdown requested'); void app.close().then(() => process.exit(0)).catch(error => { app.log.error(error); process.exit(1); }); };
    process.once('SIGINT', shutdown); process.once('SIGTERM', shutdown);
    await app.listen({ host: '127.0.0.1', port: Number(process.env.FSOC_PORT || 4010) });
  }).catch(error => { console.error(JSON.stringify({ level: 'error', event: 'startup_failed', message: String(error) })); process.exitCode = 1; });
}
