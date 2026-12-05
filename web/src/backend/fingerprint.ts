import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Modules whose source and compiled bytes define "the engine" for provenance.
 * One list, shared by run records and the paired campaign's comparison guard. */
export const ENGINE_MODULES: Record<string, string[]> = {
  sim: ['engine', 'camera', 'camera-source', 'perception', 'actuator', 'controller', 'detector', 'green-laser', 'estimator', 'target', 'scene', 'imageSynth', 'disturbances', 'config', 'stateMachine', 'mathx', 'searchPlanner', 'searchSupervisor'],
  backend: ['worker', 'schema', 'pixels', 'disturbance-contract', 'reference-contract', 'manager', 'server', 'types'],
  'lib/fsoc-scout': ['metrics', 'reference-scoring', 'ps-compliance', 'video-tracker', 'video-decoder', 'video-observation', 'frame-source', 'live-camera-source'],
};

export interface BuildIdentity { source_sha256: string; compiled_sha256: string; node: string }

/** srcRoot: repository `src`; compiledRoot: `.backend`. Missing files throw: an
 * identity computed over a partial tree would be meaningless. */
export function buildIdentity(srcRoot: string, compiledRoot: string, modules = ENGINE_MODULES): BuildIdentity {
  const source = createHash('sha256'), compiled = createHash('sha256');
  for (const [folder, names] of Object.entries(modules)) for (const name of names) {
    const path = `${folder}/${name}`;
    source.update(path).update(readFileSync(resolve(srcRoot, path + '.ts')));
    compiled.update(path).update(readFileSync(resolve(compiledRoot, path + '.js')));
  }
  return { source_sha256: source.digest('hex'), compiled_sha256: compiled.digest('hex'), node: process.version };
}

export const engineVersion = (identity: BuildIdentity) => `fsoc-${createHash('sha256').update(JSON.stringify(identity)).digest('hex').slice(0, 16)}`;
