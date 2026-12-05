/**
 * Dark-Horse evidence API (read-only over campaign folders, plus recompute & verify
 * and the analytic envelope). Campaign folders are produced by
 * scripts/fsoc-darkhorse-campaign.mjs under FSOC_DARKHORSE_DIR.
 */
import type { FastifyInstance } from 'fastify';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { ApiError, SimulationSchema } from './schema';
import { envelopeFor, evaluateRun, recomputeAndVerify, unpackRun, type RunFile } from './darkhorse';

export async function registerDarkhorse(app: FastifyInstance) {
  const root = resolve(process.env.FSOC_DARKHORSE_DIR || 'docs/darkhorse-tier1/campaign');
  const dirOf = (name: string) => {
    if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('.')) throw new ApiError(400, 'BAD_CAMPAIGN', 'Invalid campaign name');
    return join(root, name);
  };
  const json = async (path: string) => {
    try { return JSON.parse(await readFile(path, 'utf8')); } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new ApiError(404, 'NOT_FOUND', 'Campaign file not found');
      throw e;
    }
  };
  const params = (p: unknown) => z.object({ name: z.string(), id: z.string().regex(/^[0-9a-f]{20}$/).optional() }).parse(p);

  app.get('/api/darkhorse/campaigns', async () => {
    let names: string[] = [];
    try { names = await readdir(root); } catch { return { root, campaigns: [] }; }
    const campaigns = [];
    for (const name of names.sort()) {
      try {
        if (!(await stat(join(root, name))).isDirectory()) continue;
        const plan = JSON.parse(await readFile(join(root, name, 'plan.json'), 'utf8'));
        let verify = null; try { verify = JSON.parse(await readFile(join(root, name, 'verify.json'), 'utf8')); } catch { /* not verified yet */ }
        campaigns.push({ name, campaign: plan.campaign, seed_set: plan.seed_set, engine: plan.engine, cells: plan.cells.length, runs: plan.runs, created_utc: plan.created_utc, success_rules: plan.success_rules, verified: verify ? verify.verified : null, verified_utc: verify?.verified_utc ?? null });
      } catch { /* not a campaign folder */ }
    }
    return { root, campaigns };
  });
  app.get('/api/darkhorse/campaigns/:name/summary', async req => json(join(dirOf(params(req.params).name), 'summary.json')));
  app.get('/api/darkhorse/campaigns/:name/failures', async req => json(join(dirOf(params(req.params).name), 'failures.json')));
  app.get('/api/darkhorse/campaigns/:name/runs/:id', async req => {
    const { name, id } = params(req.params);
    let buf: Buffer;
    try { buf = await readFile(join(dirOf(name), 'runs', id + '.json.gz')); } catch { throw new ApiError(404, 'NOT_FOUND', 'Run not found'); }
    const run: RunFile = unpackRun(buf);
    return { run, evaluation: evaluateRun(run) };
  });
  app.post('/api/darkhorse/campaigns/:name/verify', async req => {
    const dir = dirOf(params(req.params).name);
    const plan = await json(join(dir, 'plan.json')), evals = await json(join(dir, 'results.json')), summary = await json(join(dir, 'summary.json'));
    const files = (await readdir(join(dir, 'runs'))).filter(f => f.endsWith('.json.gz')).sort();
    const runs: RunFile[] = [];
    for (const f of files) runs.push(unpackRun(await readFile(join(dir, 'runs', f))));
    const result = { verified_utc: new Date().toISOString(), campaign: plan.campaign, engine: plan.engine, ...recomputeAndVerify(plan, runs, evals, summary) };
    await writeFile(join(dir, 'verify.json'), JSON.stringify(result, null, 1) + '\n');
    return result;
  });
  app.post('/api/darkhorse/envelope', async req => {
    const body = z.object({ config: z.record(z.string(), z.unknown()), initial_offset_deg: z.object({ az: z.number(), el: z.number() }).nullable().default(null) }).parse(req.body);
    const config = SimulationSchema.parse(body.config);
    const { input, result } = envelopeFor({ config, initial_offset_deg: body.initial_offset_deg });
    return { label_kind: 'DERIVED', input, ...result };
  });
}
