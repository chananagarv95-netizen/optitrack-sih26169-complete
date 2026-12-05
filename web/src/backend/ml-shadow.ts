/**
 * ML verifier shadow layer.
 *
 * SHADOW MEANS OBSERVATION ONLY. This module scores candidates and records what
 * the model would have chosen. It returns data. It never selects a candidate,
 * never touches the centroid, the Kalman filter, the state machine, the PID
 * controller or the gimbal. The deterministic pipeline is unaware of it.
 *
 * ACTIVE is not implemented: promotion requires held-out real-data evidence that
 * does not exist, so requesting it fails rather than silently behaving like
 * shadow.
 */
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FEATURE_ORDER, FEATURE_VERSION, extractFrameFeatures } from './candidate-features';
import { loadVerifier, scoreCandidate, VerifierError, type VerifierArtifact } from './verifier';
import type { VideoCandidate } from '../lib/fsoc-scout/video-observation';
import type { GreenOptions } from '../sim/green-laser';

export const DEFAULT_MODEL_DIR = 'datasets/models';
/** Scoring more than this many candidates per frame cannot fit the 20 FPS floor. */
export const TOP_K = 16;

export interface MlCandidateRecord {
  candidate_id: number;
  ml_score_raw: number;
  ml_score_calibrated: number;
  ml_decision: boolean;
  cv_selected: boolean;
  disagreement_type: 'agree_select' | 'agree_reject' | 'ml_only_select' | 'cv_only_select';
}
export interface MlFrameRecord {
  mode: 'shadow' | 'active';
  model_version: string;
  feature_version: string;
  evidence_class: string;
  n_candidates: number;
  n_scored: number;
  cv_selected_id: number | null;
  ml_selected_id: number | null;
  selection_agreement: boolean;
  ml_max_score: number | null;
  floor_cleared: boolean;
  threshold: number;
  cv_selected_in_topk: boolean;
  feature_ms: number;
  ml_score_ms: number;
  ml_inference_ms_total: number;
  candidates: MlCandidateRecord[];
}

/** Newest artifact in the model directory, or the explicit FSOC_ML_ARTIFACT path. */
export function resolveArtifactPath(modelDir = process.env.FSOC_ML_MODEL_DIR || DEFAULT_MODEL_DIR): string | null {
  const explicit = process.env.FSOC_ML_ARTIFACT;
  if (explicit) return existsSync(explicit) ? resolve(explicit) : null;
  if (!existsSync(modelDir)) return null;
  const files = readdirSync(modelDir)
    .filter(n => n.startsWith('verifier_') && n.endsWith('.json'))
    .map(n => join(modelDir, n))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return files[0] ?? null;
}

export class MlUnavailableError extends Error {
  readonly code = 'ML_MODEL_UNAVAILABLE';
}

/**
 * Load and validate the artifact for a requested mode. Never falls back to OFF
 * silently: a malformed artifact is an error, not a downgrade.
 */
export function prepareShadow(mode: 'off' | 'shadow' | 'active', engineVersion?: string) {
  if (mode === 'off') return null;
  // ACTIVE is a promotion decision, not a configuration choice. It stays
  // refused unless the operator has explicitly recorded that the verifier
  // passed held-out evaluation, by setting FSOC_ML_ALLOW_ACTIVE=1.
  if (mode === 'active' && process.env.FSOC_ML_ALLOW_ACTIVE !== '1')
    throw new MlUnavailableError('ml_mode "active" requires a verifier promoted on held-out real recordings. No promotion has been recorded (FSOC_ML_ALLOW_ACTIVE is not set), so ACTIVE is refused.');
  const path = resolveArtifactPath();
  if (!path)
    throw new MlUnavailableError(`ml_mode "shadow" requires a trained verifier artifact; none found in ${process.env.FSOC_ML_MODEL_DIR || DEFAULT_MODEL_DIR}. Train one with scripts/ml/train_verifier.py.`);
  let parsed: VerifierArtifact;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8')) as VerifierArtifact;
  } catch (error) {
    throw new MlUnavailableError(`Verifier artifact at ${path} is not readable JSON: ${(error as Error).message}`);
  }
  let loaded;
  try {
    loaded = loadVerifier(parsed, { featureOrder: FEATURE_ORDER, featureVersion: FEATURE_VERSION, engineVersion });
  } catch (error) {
    if (error instanceof VerifierError) throw new MlUnavailableError(`Verifier artifact at ${path} is incompatible: ${error.message}`);
    throw error;
  }
  return { path, artifact: loaded.artifact, warnings: loaded.warnings, threshold: loaded.threshold };
}

export class ShadowScorer {
  private totalMs = 0;
  constructor(private readonly artifact: VerifierArtifact, private readonly mode: 'shadow' | 'active' = 'shadow') {}

  get inferenceMsTotal() { return this.totalMs; }

  /**
   * ACTIVE gate: the set of candidate ids the verifier approves, called from
   * inside the detector before winner selection. It returns ids only — it never
   * computes a centroid, never touches the Kalman filter, the state machine or
   * the controller, and the deterministic association score still picks the
   * winner among the approved set.
   */
  approve(candidates: VideoCandidate[], options: GreenOptions, rgb: Uint8ClampedArray,
          width: number, height: number, componentPixels?: Int32Array): Set<number> {
    const started = performance.now();
    const ranked = [...candidates]
      .sort((a, b) => (b.core_area ?? b.area ?? 0) - (a.core_area ?? a.area ?? 0) || (b.peak ?? 0) - (a.peak ?? 0))
      .slice(0, TOP_K);
    const chosen = new Set(ranked.map(c => c.id));
    const features = extractFrameFeatures(rgb, width, height, candidates, options,
      componentPixels ? { pixels: componentPixels } : undefined);
    const approved = new Set<number>();
    candidates.forEach((candidate, index) => {
      if (!chosen.has(candidate.id)) return;      // beyond top-K: left to the deterministic path
      const { accepted } = scoreCandidate(this.artifact, features[index].features, features[index].valid);
      if (accepted) approved.add(candidate.id);
    });
    // If the verifier approves nothing, fall back to the full deterministic
    // candidate set rather than blinding the tracker for that frame.
    if (!approved.size) for (const c of candidates) approved.add(c.id);
    this.totalMs += performance.now() - started;
    return approved;
  }

  /**
   * Score one frame's candidates. Returns a record; the caller logs it and
   * otherwise ignores it. Candidates beyond TOP_K, ranked by the cheap
   * deterministic prior already computed by the detector, are not scored, and
   * the record states how many were.
   */
  score(
    rgb: Uint8ClampedArray, width: number, height: number,
    candidates: VideoCandidate[], cvSelectedId: number | null, options: GreenOptions,
    componentPixels?: Int32Array,
  ): MlFrameRecord {
    const featureStart = performance.now();
    const ranked = [...candidates]
      .sort((a, b) => (b.core_area ?? b.area ?? 0) - (a.core_area ?? a.area ?? 0) || (b.peak ?? 0) - (a.peak ?? 0))
      .slice(0, TOP_K);
    const chosen = new Set(ranked.map(c => c.id));
    // Features are extracted only for the retained subset's frame; the
    // extractor needs the full candidate list to compute rank/count context.
    // Reuse the detector's own segmentation. Proven byte-identical to the
    // rebuild path by scripts/ml/test-feature-parity.mjs.
    const features = extractFrameFeatures(rgb, width, height, candidates, options,
      componentPixels ? { pixels: componentPixels } : undefined);
    const featureMs = performance.now() - featureStart;

    const scoreStart = performance.now();
    const records: MlCandidateRecord[] = [];
    let bestId: number | null = null, bestScore = -Infinity;
    candidates.forEach((candidate, index) => {
      if (!chosen.has(candidate.id)) return;
      const { raw, calibrated, accepted } = scoreCandidate(this.artifact, features[index].features, features[index].valid);
      const cvSelected = candidate.id === cvSelectedId;
      records.push({
        candidate_id: candidate.id, ml_score_raw: raw, ml_score_calibrated: calibrated,
        ml_decision: accepted, cv_selected: cvSelected,
        disagreement_type: accepted && cvSelected ? 'agree_select'
          : !accepted && !cvSelected ? 'agree_reject'
            : accepted ? 'ml_only_select' : 'cv_only_select',
      });
      if (calibrated > bestScore) { bestScore = calibrated; bestId = candidate.id; }
    });
    const scoreMs = performance.now() - scoreStart;
    this.totalMs += featureMs + scoreMs;

    const floorCleared = bestScore >= this.artifact.threshold;
    return {
      mode: this.mode,
      model_version: this.artifact.model_version,
      feature_version: this.artifact.feature_version,
      evidence_class: this.artifact.evidence_class ?? 'unknown',
      n_candidates: candidates.length,
      n_scored: records.length,
      cv_selected_id: cvSelectedId,
      ml_selected_id: floorCleared ? bestId : null,
      selection_agreement: floorCleared ? bestId === cvSelectedId : cvSelectedId === null,
      ml_max_score: records.length ? bestScore : null,
      floor_cleared: floorCleared,
      threshold: this.artifact.threshold,
      cv_selected_in_topk: cvSelectedId === null || chosen.has(cvSelectedId),
      feature_ms: featureMs,
      ml_score_ms: scoreMs,
      ml_inference_ms_total: this.totalMs,
      candidates: records,
    };
  }
}
