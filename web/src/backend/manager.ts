import { assessObservability } from '../sim/observability';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { ReferenceScorer } from '../lib/fsoc-scout/reference-scoring';
import { ReferenceBundleSchema, scoreReferences } from './reference-contract';
import { Worker } from 'node:worker_threads';
import { EventEmitter } from 'node:events';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, readdir, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { FastifyBaseLogger } from 'fastify';
import { ApiError, terminal, type RunConfig } from './schema';
import { METRIC_DEFINITIONS } from '../lib/fsoc-scout/metrics';
import type { RunRecord, WorkerMessage, Telemetry, Preview } from './types';
import { buildIdentity, engineVersion } from './fingerprint';

interface ActiveRun { record: RunRecord; history: Telemetry[]; preview: Preview | null; events: EventEmitter; worker?: Worker; videoPath?: string; writes: Promise<void>; }
export class RunManager {
  private runs = new Map<string, ActiveRun>();
  private queue: string[] = [];
  private closing = false;
  engineVersion = 'fsoc-unknown';
  buildIdentity: {source_sha256:string;compiled_sha256:string;node:string} | undefined;
  constructor(readonly directory: string, private logger: FastifyBaseLogger, readonly concurrency = 2) {}
  async initialize() {
    await mkdir(this.directory, { recursive: true });
    this.buildIdentity=buildIdentity(resolve('src'),resolve(__dirname,'..'));
    this.engineVersion=engineVersion(this.buildIdentity);
    const files = (await readdir(this.directory)).filter(f => /^[0-9a-f-]{36}\.json$/.test(f)).sort();
    for (const name of files.slice(-100)) {
      try {
        const record = JSON.parse(await readFile(join(this.directory, name), 'utf8')) as RunRecord;
        if (!record.run_id || !record.configuration) continue;
        if (['RUNNING', 'QUEUED'].includes(record.status)) { record.status = 'FAILED'; record.ended_at = new Date().toISOString(); record.error = { code: 'PROCESS_INTERRUPTED', message: 'Backend restarted before this run completed; partial CSV retained.' }; }
        const run: ActiveRun = { record, history: [], preview: null, events: new EventEmitter(), writes: Promise.resolve(), videoPath: record.source.media_retained ? join(this.directory, `${record.run_id}.mp4`) : undefined };
        run.events.setMaxListeners(30);
        this.runs.set(record.run_id, run);
        await this.persist(run);
      } catch (error) { this.logger.error({ error: String(error), file: name }, 'Unable to restore report'); }
    }
  }
  list() { return [...this.runs.values()].map(r => r.record).sort((a, b) => b.created_at.localeCompare(a.created_at)); }
  get(id: string) { const r = this.runs.get(id); if (!r) throw new ApiError(404, 'RUN_NOT_FOUND', 'Unknown run_id'); return r; }
  async create(configuration: RunConfig, videoPath?: string, source: Record<string, unknown> = {}) {
    if (this.closing) throw new ApiError(503, 'SHUTTING_DOWN', 'Backend shutting down');
    if (this.runs.size >= 100) { const old = [...this.runs.values()].find(r => terminal(r.record.status) && !r.worker && r.events.listenerCount('update') === 0); if (old) this.runs.delete(old.record.run_id); else throw new ApiError(429, 'RUN_LIMIT', 'Maximum 100 cached runs'); }
    const record: RunRecord = { run_id: randomUUID(), mode: configuration.mode, configuration, status: 'CREATED', created_at: new Date().toISOString(), queued_at: null, started_at: null, ended_at: null, config_hash: createHash('sha256').update(JSON.stringify(configuration)).digest('hex'), engine_version: this.engineVersion, error: null, metrics: null, latest: null, progress: 0, source, report_ready: false, stop_requested: false };
    if (videoPath) {
      const retained = join(this.directory, `${record.run_id}.mp4`);
      await rename(videoPath, retained); videoPath = retained;
      record.source.media_retained = true;
      record.source.media_url = `/api/runs/${record.run_id}/media`;
    }
    record.software_build=this.buildIdentity;
    const run: ActiveRun = { record, history: [], preview: null, events: new EventEmitter(), videoPath, writes: Promise.resolve() };
    run.events.setMaxListeners(30);
    this.runs.set(record.run_id, run);
    await this.persist(run);
    this.logger.info({ run_id: record.run_id, mode: configuration.mode, config_hash: record.config_hash }, 'Run created');
    return record;
  }
  async start(id: string) {
    const run = this.get(id);
    if (this.closing) throw new ApiError(503, 'SHUTTING_DOWN', 'Backend shutting down');
    if (run.record.status !== 'CREATED') throw new ApiError(409, 'INVALID_TRANSITION', `Cannot start ${run.record.status} run; create a new run to replay`);
    if (run.record.mode === 'video' && !run.videoPath) throw new ApiError(409, 'MISSING_VIDEO', 'Create video runs through /api/video/analyze');
    if (run.record.mode === 'live_camera' && [...this.runs.values()].some(r => r.record.mode === 'live_camera' && ['QUEUED', 'RUNNING'].includes(r.record.status)))
      throw new ApiError(409, 'CAMERA_BUSY', 'Stop the existing live-camera run before starting another.');
    run.record.status = 'QUEUED'; run.record.queued_at = new Date().toISOString();
    this.queue.push(id); await this.persist(run); this.publish(run); this.pump();
    return run.record;
  }
  private pump() {
    if (this.closing) return;
    let active = [...this.runs.values()].filter(r => r.worker).length;
    while (active < this.concurrency && this.queue.length) {
      const run = this.get(this.queue.shift()!);
      if (run.record.status !== 'QUEUED') continue;
      try {
        const worker = new Worker(join(__dirname, 'worker.js'), { workerData: { run: run.record, directory: this.directory, videoPath: run.videoPath }, resourceLimits: { maxOldGenerationSizeMb: 256 } });
        run.worker = worker; active++;
        // Release native capture if the dashboard disappears without sending Stop.
        let lastCameraClient = Date.now();
        const cameraWatch = run.record.mode === 'live_camera' ? setInterval(() => {
          if (run.events.listenerCount('update') > 0) lastCameraClient = Date.now();
          else if (!run.record.stop_requested && Date.now() - lastCameraClient > 15_000)
            void this.stop(run.record.run_id).catch(error => this.logger.error({ error: String(error) }, 'Camera disconnect stop failed'));
        }, 5000) : undefined;
        worker.on('message', (message: WorkerMessage) => {
          if (message.type === 'ready') { run.record.status = 'RUNNING'; run.record.started_at = new Date().toISOString(); this.persistLogged(run); this.publish(run); }
          else if (message.type === 'source') Object.assign(run.record.source, message.source);
          else if (message.type === 'batch') {
            run.record.metrics = message.metrics; run.record.latest = message.rows.at(-1) ?? null; run.record.progress = message.progress;
            run.preview = message.preview; run.history.push(...message.rows); if (run.history.length > 600) run.history.splice(0, run.history.length - 600);
            this.publish(run);
          } else if (message.type === 'done') {
            run.record.status = message.status; run.record.metrics = message.metrics; run.record.reference_scoring = message.reference_scoring; run.record.ended_at = new Date().toISOString();
            run.record.error = message.error ? { code: 'EXECUTION_FAILED', message: message.error } : null;
            run.record.report_ready = true;
            this.persistLogged(run); this.publish(run);
            this.logger.info({ run_id: run.record.run_id, status: message.status, metrics: message.metrics }, 'Run finished');
          }
        });
        worker.on('error', error => this.fail(run, 'WORKER_ERROR', error.message));
        worker.on('exit', code => {
          if (cameraWatch) clearInterval(cameraWatch);
          run.worker = undefined;
          if (!terminal(run.record.status)) this.fail(run, 'WORKER_EXIT', `Worker exited (${code}) before completion`);
          // Retain original media until the run is explicitly deleted.
          this.pump();
        });
      } catch (error) { this.fail(run, 'WORKER_START_FAILED', String(error)); }
    }
  }
  private fail(run: ActiveRun, code: string, message: string) { run.record.status = 'FAILED'; run.record.ended_at = new Date().toISOString(); run.record.error = { code, message }; this.persistLogged(run); this.publish(run); }
  private publish(run: ActiveRun) { run.events.emit('update', run.record); }
  private persistLogged(run: ActiveRun) { void this.persist(run).catch(error => { this.logger.error({ error: String(error), run_id: run.record.run_id }, 'Report persistence failed'); run.record.report_ready = false; run.record.error = { code: 'REPORT_WRITE_FAILED', message: String(error) }; this.publish(run); }); }
  private persist(run: ActiveRun) {
    const r=run.record, m=r.metrics;
    const data = JSON.stringify({ schema_version: 2, ...r,
      reference_scoring:r.reference_scoring ?? new ReferenceScorer().summary(),
      performance_status:'NOT VERIFIED',
      provenance:{run_id:r.run_id,input_file:r.source.filename??null,input_sha256:r.source.media_sha256??null,configuration:r.configuration,config_sha256:r.config_hash,seed:'seed' in r.configuration?r.configuration.seed:null,software_identifier:r.engine_version,frozen_baseline:'f310d486172fdcbfe99a817a3b0b39301a8abc31'},
      performance_report:{status:'NOT VERIFIED',reason:'Recorded observations; no SIH acceptance campaign established by this report',source_fps:r.source.fps??null,duration_s:m?.durationSec??null,wall_duration_s:m?.wallDurationSec??null,processing_fps:m?.processingFps??null,wall_throughput_fps:m?.wallThroughputFps??null,processing_ms:m?.processingMs??null,acquisition_time_s:m?.acquisitionTimeSec??null,first_visible_s:m?.firstVisibleSec??null,acquisition_from_first_visible_s:m?.acquisitionFromFirstVisibleSec??null,reacquisition_times_s:m?.reacquisitionTimesSec??[],average_boresight_offset_px:m?.boresightOffsetPx.mean??null,maximum_boresight_offset_px:m?.boresightOffsetPx.max??null,truth_pointing_error_px:m?.truthPointingErrorPx??null,centroid_error_px:r.reference_scoring?.centroid_error_px??null,lock_retention_percent:m?.lockRetentionPercent??null,loss_events:m?.lossEvents??null,pending_loss:m?.pendingLoss??null,observability:'profile' in r.configuration||'gimbal_rate_deg_s' in r.configuration?assessObservability(r.configuration as Parameters<typeof assessObservability>[0]):null},
      definitions: METRIC_DEFINITIONS, units: { position: 'px', angles: 'deg', rates: 'deg/s', time: 's', latency: 'ms', percentages: '0–100' } }, null, 2);
    run.writes = run.writes.catch(() => {}).then(async () => { const path = join(this.directory, `${run.record.run_id}.json`); await writeFile(path + '.tmp', data); await rename(path + '.tmp', path); });
    return run.writes;
  }
  async attachReferences(id:string, input:unknown) {
    const run=this.get(id);
    if(run.record.mode!=='video' || !terminal(run.record.status) || !run.record.report_ready) throw new ApiError(409,'RUN_NOT_FINISHED','Reference scoring requires a finished MP4 run with a report');
    const bundle=ReferenceBundleSchema.parse(input);
    await run.writes;
    const stream=createReadStream(join(this.directory,`${id}.ndjson`));
    const lines=createInterface({input:stream,crlfDelay:Infinity});
    async function* observations() {for await(const line of lines) if(line.trim()) yield JSON.parse(line) as Telemetry;}
    try {
      const score=await scoreReferences(run.record,bundle,observations());
      const content=JSON.stringify(bundle,null,2)+'\n', sha=createHash('sha256').update(content).digest('hex');
      const sidecar=`${id}.references.${sha}.json`;
      await writeFile(join(this.directory,sidecar),content);
      run.record.reference_scoring={...score,provenance:{reference_file:bundle.filename,reference_sha256:sha,reference_sidecar:sidecar,input_file:run.record.source.filename,input_sha256:bundle.input_sha256,run_id:id,config_hash:run.record.config_hash,engine_version:run.record.engine_version,scored_at:new Date().toISOString()}};
      await this.persist(run); this.publish(run);
      return run.record.reference_scoring;
    } finally {lines.close();stream.destroy();}
  }
  async stop(id: string) {
    const run = this.get(id);
    if (terminal(run.record.status)) return run.record;
    run.record.stop_requested = true;
    if (run.worker) run.worker.postMessage({ type: 'stop' });
    else { run.record.status = 'STOPPED'; run.record.ended_at = new Date().toISOString(); this.queue = this.queue.filter(v => v !== id); }
    await this.persist(run); this.publish(run); return run.record;
  }
  async delete(id: string) {
    const run = this.get(id);
    if (run.worker || !terminal(run.record.status) && run.record.status !== 'CREATED') throw new ApiError(409, 'RUN_ACTIVE', 'Stop the run and wait for termination before deleting');
    await run.writes;
    run.events.emit('deleted'); run.events.removeAllListeners();
    for (const ext of ['json', 'csv', 'ndjson']) try { await unlink(join(this.directory, `${id}.${ext}`)); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
    for (const file of await readdir(this.directory)) if(file.startsWith(`${id}.references.`)&&file.endsWith('.json')) await unlink(join(this.directory,file));
    if (run.videoPath) await unlink(run.videoPath);
    this.runs.delete(id);
  }
  async shutdown() {
    this.closing = true;
    await Promise.all([...this.runs.keys()].map(id => this.stop(id)));
    const workers = [...this.runs.values()].filter(r => r.worker);
    await Promise.all(workers.map(run => new Promise<void>(resolve => {
      const worker = run.worker!;
      const timer = setTimeout(() => { this.logger.warn({ run_id: run.record.run_id }, 'Terminating unresponsive worker'); void worker.terminate(); }, 5000);
      worker.once('exit', () => { clearTimeout(timer); resolve(); });
    })));
    await Promise.all([...this.runs.values()].map(r => r.writes));
  }
}
