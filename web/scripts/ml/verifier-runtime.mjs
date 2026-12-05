/**
 * Thin re-export of the production verifier runtime.
 *
 * The model semantics live in `src/backend/verifier.ts` and are compiled to
 * `.backend/backend/verifier.js` by `npm run backend:build`. Tooling and the
 * worker therefore score through one implementation, never two.
 */
export {
  SUPPORTED_ARTIFACT_SCHEMA, VerifierError, loadVerifier,
  vectorFor, rawScore, calibrate, scoreCandidate,
} from '../../.backend/backend/verifier.js';
