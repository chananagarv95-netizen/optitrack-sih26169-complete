/**
 * Controlled reason-code vocabulary shared by the state machine, telemetry,
 * reports, UI and replay. Only codes the code actually emits are listed.
 */
export const MEASUREMENT_DECISIONS = {
  NO_DETECTION: 'No candidate passed the detector this frame.',
  ACCEPT_STATISTICAL: 'Physically plausible and inside the chi-square gate with the SNR-derived noise.',
  ACCEPT_NOISE_ADAPT: 'Inside the gate only because the adaptive measurement noise R-hat exceeds the SNR rule.',
  ACCEPT_MANEUVER: 'Physically plausible but statistically surprising: covariance opened and process noise raised (bounded).',
  REJECT_IMPLAUSIBLE: 'Candidate would need a jump beyond the physical motion + jitter bound: treated as not the beacon.',
  REJECT_STATISTICAL: 'Baseline policy: innovation beyond the per-axis NIS gate (25).',
  REJECT_LOW_SNR: 'Detection below the SNR required in the current state.',
  NOT_TRACKING: 'No estimator update this frame (loop stopped or estimator reset).',
} as const;
export type MeasurementDecision = keyof typeof MEASUREMENT_DECISIONS;

export const TRANSITION_REASONS = {
  STARTED: 'Run started; searching.',
  STOPPED: 'Run stopped.',
  CANDIDATE: 'Strong detections for the acquisition dwell: closing on the candidate.',
  ACQUIRED: 'Error inside the lock threshold for the lock dwell: first lock.',
  REACQUIRED_WARM: 'Lock restored from the retained posterior (warm).',
  REACQUIRED_COLD: 'Lock restored after a cold search.',
  RELOCKED: 'Lock restored after a short degradation without a search.',
  DROPOUT: 'No usable measurement beyond the miss tolerance: coasting on the prediction.',
  POINTING_EXCEEDED: 'Error above the unlock threshold for the unlock dwell.',
  CANDIDATE_LOST: 'Candidate lost before lock.',
  SEARCH_WARM: 'Coast limit or uncertainty exceeded the field of view: searching the posterior ellipse.',
  SEARCH_COLD: 'No valid posterior: FOV-spaced cold search.',
  WARM_EXPIRED: 'Warm search covered its region or timed out: cold search.',
} as const;
export type TransitionReason = keyof typeof TRANSITION_REASONS;

/** T1-C+ target-loss / search sequence, derived per frame from the loop state:
 *  TRACK -> HOLD -> (confidence: posterior retained?) WARM_SEARCH | COLD_SEARCH
 *  -> REASSESS -> REACQUIRED, bounded by SEARCH_EXHAUSTED. */
export const PLANNER_MODES = {
  COLD_SEARCH: 'Searching the screen with no usable posterior (uniform prior).',
  WARM_SEARCH: 'Searching the retained posterior region (prior = posterior mean and covariance).',
  SEARCH_EXHAUSTED: 'Search budget used (cold passes since the last lock): gimbal holds; only a detection restarts.',
  REASSESS: 'Candidate confirmed; closing on it before lock (ACQUIRING).',
  HOLD: 'Detection lost: holding and coasting on the prediction (DEGRADED).',
  ACQUIRED: 'First lock of the run.',
  REACQUIRED: 'Lock restored after a loss.',
  CANDIDATE_HOLD: 'Opt-in candidate hold: accepted detection during a cold search; search rate held at zero so it can be confirmed.',
} as const;
export type PlannerMode = keyof typeof PLANNER_MODES;

/** Planner events (log column planner_reason; planner arms only). */
export const PLANNER_REASONS = {
  SEARCH_COLD: 'Cold pass planned over the whole screen.',
  SEARCH_WARM: 'Warm pass planned over the posterior region, ordered by the posterior.',
  SEARCH_LOCAL: 'Hybrid: the existing spiral searches around the loss point (the default behaviour) before the planner covers the screen.',
  WARM_EXPIRED: 'Warm region covered: expanded to a cold pass of the screen.',
  SEARCH_PASS_COMPLETE: 'Cold pass complete without a candidate: next pass (the target may have moved into swept ground).',
  SEARCH_EXHAUSTED: 'Maximum cold passes since the last lock: search stopped.',
  SEARCH_STALLED: 'The camera did not follow the plan for 1 s (actuator not executing): search stopped, unrecoverable.',
} as const;

/** Evaluation-layer classification of a search failure (acquisition or reacquisition
 *  not achieved by its deadline), decided from the raw log in this order. */
export const SEARCH_FAILURE_CLASSES = {
  FALSE_LOCK: 'A wrong-target lock occurred before the deadline.',
  INFEASIBLE_PHYSICS: 'The envelope lower bound on (first hit + dwells) already exceeds the deadline: no policy could meet it.',
  COMMAND_LIMIT: 'Target never in view in time while the search requested rates beyond the actuator limit (pattern not executable).',
  SEARCH_TIMEOUT: 'Target never in view in time: the executed search did not reach it (or was exhausted).',
  DETECTOR_FAILURE: 'Target was in view in time but no candidate was confirmed in time (missed passes).',
  FILTER_FAILURE: 'Candidate confirmed in time but lock not achieved in time (estimator / lock loop).',
  UNKNOWN: 'None of the above rules applies.',
} as const;
export type SearchFailureClass = keyof typeof SEARCH_FAILURE_CLASSES;

/** Evaluation-layer codes (campaign/report), never emitted by the live loop. */
export const EVALUATION_CODES = {
  FEASIBILITY_FAIL: 'The analytic envelope says the PS threshold is not reachable under its assumptions.',
  IN_ENVELOPE_FAILURE: 'A PS threshold was missed although the envelope did not exclude it: tracker defect to investigate.',
  ENVELOPE_CONTRADICTION: 'Measured pass where the envelope said infeasible: the derivation must be reviewed.',
  FALSE_LOCK: 'TRACKING while scorer truth was outside the lock-exit threshold for >= 3 frames.',
} as const;
