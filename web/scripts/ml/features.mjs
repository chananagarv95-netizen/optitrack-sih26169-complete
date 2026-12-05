/**
 * Thin re-export of the production candidate-feature extractor.
 *
 * feature_schema_v1 lives in `src/backend/candidate-features.ts` and is compiled
 * to `.backend/backend/candidate-features.js`. The offline dataset exporter and
 * the worker therefore compute features with the same code, which is what makes
 * "the features we trained on" and "the features we score" the same thing.
 */
export {
  FEATURE_VERSION, FEATURE_ORDER, NULLABLE, NORMALIZATION, extractFrameFeatures,
} from '../../.backend/backend/candidate-features.js';
