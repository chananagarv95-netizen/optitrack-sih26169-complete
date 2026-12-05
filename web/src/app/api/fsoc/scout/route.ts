import { mkdir, open, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getSession, InputError, parseSimulation, report, SCENARIOS, snapshot, scoreVideoReferences, startSimulation, startVideo, stopSession } from '../../../../lib/fsoc-scout/runner';
import { METRIC_DEFINITIONS, samplesCsv, summaryCsv } from '../../../../lib/fsoc-scout/metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function failure(error: unknown) {
  return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: error instanceof InputError || error instanceof SyntaxError ? 400 : 500 });
}

function download(body: string, type: string, name: string) {
  return new Response(body, { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get('id');
    if (!id) return Response.json({
      service: 'OptiTrack existing FSOC engine adapter', schemaVersion: 1,
      persistence: 'Single local Node process; 8 in-memory runs; completed reports also written to OS temp directory.',
      simulation: { method: 'POST', body: { action: 'simulation', durationSec: 20, realtime: true, trajectory: 'linear-pass' } },
      video: { method: 'POST', query: '?action=video', contentType: 'video/mp4', body: 'Raw file bytes, up to 256 MiB; requires ffmpeg and ffprobe on PATH.' },
      stop: { method: 'POST', body: { action: 'stop', id: 'run ID' } },
      benchmark: { method: 'POST', body: { action: 'benchmark', durationSec: 20 } },
      references: { method: 'POST', body: { action: 'references', id: 'finished video ID', references: [{ frameIndex: 0, u: 100, v: 100 }] } },
      status: '?id=RUN_ID&preview=1', exports: ['?id=RUN_ID&format=json', '?id=RUN_ID&format=csv', '?id=RUN_ID&format=summary.csv'],
      scenarios: SCENARIOS, definitions: METRIC_DEFINITIONS,
    });
    const session = getSession(id);
    switch (url.searchParams.get('format')) {
      case 'json': return download(JSON.stringify(report(session), null, 2), 'application/json', `fsoc-${id}.json`);
      case 'csv': return download(samplesCsv(session.log.rows), 'text/csv; charset=utf-8', `fsoc-${id}-frames.csv`);
      case 'summary.csv': return download(summaryCsv(snapshot(session).summary), 'text/csv; charset=utf-8', `fsoc-${id}-summary.csv`);
      default: return Response.json(snapshot(session, url.searchParams.get('preview') === '1'), { headers: { 'Cache-Control': 'no-store' } });
    }
  } catch (error) { return failure(error); }
}

async function uploadVideo(request: Request) {
  const maxBytes = 256 * 1024 * 1024;
  if (Number(request.headers.get('content-length')) > maxBytes) throw new InputError('Video limit is 256 MiB');
  if (!request.body) throw new InputError('Missing MP4 body');
  const directory = join(tmpdir(), 'optitrack-fsoc-scout', 'uploads');
  await mkdir(directory, { recursive: true });
  const path = join(directory, `${randomUUID()}.mp4`);
  const file = await open(path, 'wx');
  const reader = request.body.getReader();
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new InputError('Video limit is 256 MiB');
      let offset = 0;
      while (offset < value.byteLength) {
        const { bytesWritten } = await file.write(value, offset, value.byteLength - offset);
        offset += bytesWritten;
      }
    }
    if (size === 0) throw new InputError('Empty MP4 body');
    await file.close();
    const name = new URL(request.url).searchParams.get('name')?.slice(0, 200) || 'uploaded.mp4';
    return startVideo(path, name);
  } catch (error) {
    await reader.cancel().catch(() => {});
    await file.close().catch(() => {});
    await unlink(path).catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
}

export async function POST(request: Request) {
  try {
    if (new URL(request.url).searchParams.get('action') === 'video') {
      return Response.json(snapshot(await uploadVideo(request)), { status: 202 });
    }
    // Read a bounded control body before parsing, independent of Content-Length.
    const reader = request.body?.getReader();
    if (!reader) throw new InputError('Missing request body');
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 4 * 1024 * 1024) { await reader.cancel(); throw new InputError('Control request limit is 4 MiB'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new InputError('Expected JSON object');
    switch (body.action) {
      case 'simulation': return Response.json(snapshot(startSimulation(parseSimulation(body))), { status: 202 });
      case 'stop': return Response.json(snapshot(stopSession(String(body.id))));
      case 'references': return Response.json(snapshot(await scoreVideoReferences(String(body.id), body.references)));
      case 'benchmark': {
        const options = parseSimulation({ ...body, realtime: false });
        const results = [];
        for (const scenario of SCENARIOS) {
          const session = startSimulation({ ...options, ...scenario.options, realtime: false });
          await session.task;
          results.push({ scenario: scenario.id, ...snapshot(session) });
        }
        return Response.json({ schemaVersion: 1, definitions: METRIC_DEFINITIONS, results });
      }
      default: throw new InputError('action must be simulation, stop, benchmark, or references');
    }
  } catch (error) { return failure(error); }
}
