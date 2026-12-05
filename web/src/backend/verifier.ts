/**
 * Candidate-verifier inference for the Node/TypeScript runtime.
 *
 * THIS IS THE SINGLE IMPLEMENTATION of the model semantics on the JS side.
 * `scripts/ml/verifier-runtime.mjs` re-exports the compiled form, so the parity
 * test and the production worker score through exactly the same code.
 *
 * Training happens in Python; production scores here. The artifact is data, not
 * code, and is validated before use: a feature-order mismatch, an unknown
 * artifact schema or an engine/feature version mismatch FAILS LOUDLY rather
 * than silently scoring garbage.
 *
 * This module has no side effects on tracking. It returns a score; what the
 * pipeline does with it is decided by ml_mode.
 */
export const SUPPORTED_ARTIFACT_SCHEMA = 'verifier_artifact_v1';

export interface VerifierArtifact {
  artifact_schema: string; model_version: string; feature_version: string;
  engine_version?: string; evidence_class?: string;
  feature_order: string[]; validity_order?: string[];
  model_type: string; model: Record<string, unknown>; threshold: number;
  calibration?: { method: string; x: number[]; y: number[] };
}
interface LogisticModel { coef: number[]; intercept: number; standardize: { mean: number[]; scale: number[] } }
interface TreeNodes { feature: number[]; threshold: number[]; left: number[]; right: number[]; value: number[]; is_leaf?: number[]; missing_left?: number[] }
interface ForestModel { trees: TreeNodes[] }
interface HgbModel { baseline: number; trees: TreeNodes[] }

export class VerifierError extends Error {}

/** Validate an artifact against the runtime's own feature schema. */
export function loadVerifier(
  artifact: VerifierArtifact,
  { featureOrder, featureVersion, engineVersion }: { featureOrder?: string[]; featureVersion?: string; engineVersion?: string } = {},
): { artifact: VerifierArtifact; warnings: string[]; threshold: number } {
  if (!artifact || typeof artifact !== 'object') throw new VerifierError('Verifier artifact is not an object');
  if (artifact.artifact_schema !== SUPPORTED_ARTIFACT_SCHEMA)
    throw new VerifierError(`Unsupported artifact schema "${artifact.artifact_schema}"; this runtime speaks ${SUPPORTED_ARTIFACT_SCHEMA}`);
  for (const field of ['model_version', 'feature_version', 'feature_order', 'model_type', 'model', 'threshold'] as const)
    if ((artifact as unknown as Record<string, unknown>)[field] === undefined) throw new VerifierError(`Verifier artifact is missing required field "${field}"`);
  if (featureVersion && artifact.feature_version !== featureVersion)
    throw new VerifierError(`Artifact was trained on feature schema "${artifact.feature_version}" but this runtime provides "${featureVersion}"`);
  if (featureOrder) {
    if (featureOrder.length !== artifact.feature_order.length)
      throw new VerifierError(`Feature-order length mismatch: artifact ${artifact.feature_order.length}, runtime ${featureOrder.length}`);
    for (let i = 0; i < featureOrder.length; i++)
      if (featureOrder[i] !== artifact.feature_order[i])
        throw new VerifierError(`Feature-order mismatch at index ${i}: artifact "${artifact.feature_order[i]}", runtime "${featureOrder[i]}"`);
  }
  // An engine mismatch is a warning, not a refusal: the detector that produced
  // the training candidates may legitimately have been rebuilt.
  const warnings: string[] = [];
  if (engineVersion && artifact.engine_version && artifact.engine_version !== engineVersion)
    warnings.push(`Artifact trained against engine ${artifact.engine_version}; runtime is ${engineVersion}`);
  if (artifact.evidence_class === 'synthetic_only')
    warnings.push('Artifact evidence_class is synthetic_only: it must not be treated as evidence of real-world quality');
  return { artifact, warnings, threshold: artifact.threshold };
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** Build the model input vector: declared features, then validity flags. */
export function vectorFor(artifact: VerifierArtifact, features: Record<string, number>, valid: Record<string, number> = {}): number[] {
  const x = artifact.feature_order.map(name => {
    const v = features[name];
    if (v === undefined) throw new VerifierError(`Feature "${name}" is absent from the candidate`);
    return Number.isFinite(v) ? v : 0;
  });
  for (const name of artifact.validity_order ?? []) x.push(Number(valid[name] ?? 1));
  return x;
}

function scoreLogistic(model: LogisticModel, x: number[]) {
  const { mean, scale } = model.standardize;
  let z = model.intercept;
  for (let i = 0; i < model.coef.length; i++) z += model.coef[i] * ((x[i] - mean[i]) / scale[i]);
  return sigmoid(z);
}

function scoreForest(model: ForestModel, x: number[]) {
  let total = 0;
  for (const t of model.trees) {
    let n = 0;
    while (t.left[n] !== -1) n = x[t.feature[n]] <= t.threshold[n] ? t.left[n] : t.right[n];
    total += t.value[n];
  }
  return total / model.trees.length;
}

function scoreHgb(model: HgbModel, x: number[]) {
  let raw = model.baseline;
  for (const t of model.trees) {
    let n = 0;
    while (!t.is_leaf![n]) {
      const v = x[t.feature[n]];
      n = !Number.isFinite(v) ? (t.missing_left![n] ? t.left[n] : t.right[n])
        : v <= t.threshold[n] ? t.left[n] : t.right[n];
    }
    raw += t.value[n];
  }
  return sigmoid(raw);
}

/** Raw model probability for one candidate. */
export function rawScore(artifact: VerifierArtifact, x: number[]): number {
  switch (artifact.model_type) {
    case 'logistic_regression': return scoreLogistic(artifact.model as unknown as LogisticModel, x);
    case 'random_forest': return scoreForest(artifact.model as unknown as ForestModel, x);
    case 'hist_gradient_boosting': return scoreHgb(artifact.model as unknown as HgbModel, x);
    default: throw new VerifierError(`Unknown model_type "${artifact.model_type}"`);
  }
}

/** Isotonic calibration: piecewise-linear interpolation with clipping. */
export function calibrate(artifact: VerifierArtifact, raw: number): number {
  const c = artifact.calibration;
  if (!c || c.method !== 'isotonic' || !c.x?.length) return raw;
  const { x, y } = c;
  if (raw <= x[0]) return y[0];
  if (raw >= x[x.length - 1]) return y[y.length - 1];
  let lo = 0, hi = x.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (x[mid] <= raw) lo = mid; else hi = mid; }
  const span = x[hi] - x[lo];
  return span <= 0 ? y[lo] : y[lo] + (y[hi] - y[lo]) * (raw - x[lo]) / span;
}

/** Score one candidate end to end. */
export function scoreCandidate(artifact: VerifierArtifact, features: Record<string, number>, valid?: Record<string, number>) {
  const raw = rawScore(artifact, vectorFor(artifact, features, valid));
  const calibrated = calibrate(artifact, raw);
  return { raw, calibrated, accepted: calibrated >= artifact.threshold };
}
