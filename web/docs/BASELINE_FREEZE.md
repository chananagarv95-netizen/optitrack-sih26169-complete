# Baseline freeze - SIH26169 Phase 0

**Baseline source preserved; application implementation untouched.** This is an audit freeze, not a claim that all PS requirements passed.

| Identity | Value |
|---|---|
| Repository | `/Users/garvchanana/Projects/OptiTrack-RED-DEMO` |
| Branch | `feature/red-light-demo` |
| Commit | `f310d486172fdcbfe99a817a3b0b39301a8abc31` |
| Original working tree | Clean, including untracked status |
| Logical freeze ID | `ps26169-20260924T192532Z-f310d486` |
| First capture |2026-09-24T19:25:32Z (2026-09-25 IST) |
| Current source status | Only new documentation/audit artifacts; no tracked source/test/config changes |
| Identification mechanism | Full commit + immutable source archive + per-file SHA-256 inventory + evidence ledger. No git tag/branch/commit or deployment changed |

Source and tests were snapshotted before builds/runs and before authoring the requested documents. Testing used a separate git-archive checkout under `/private/tmp/ps26169-20260924T192532Z-f310d486/checkout`, freshly compiled from that snapshot. Original `.backend`, `.next`, `runs`, existing scout results and datasets were left intact. Tracked media symlinks are preserved as links, not silently dereferenced into the source archive.

## Baseline build and test state

| Check | Result | Evidence / limit |
|---|---|---|
| Backend build |PASS | `npm run backend:build`, clean snapshot |
| Typecheck |PASS | `node node_modules/typescript/lib/tsc.js --noEmit --incremental false`; no npm typecheck script |
| Frontend build |PASS with warning | `npm run build`, unmodified snapshot, network permitted for configured Google Fonts; one Turbopack file-tracing warning |
| Lint |FAIL | `npm run lint`:380 problems,128errors,252warnings; includes compiled `.backend` because ESLint does not ignore it, plus existing source/vendor issues; nothing suppressed |
| Existing regression scripts selected |12/12 PASS | Specific scripts listed below; not “all tests pass” |
| Existing PS assertions |18/18 PASS | Several assertions validate acceptance or existence only; no comprehensive performance verdict |
| New forensic diagnostics |37 scenarios executed | Observed functional/performance failures retained; not a new production compliance suite |
| Proposed compliance suite |NOT IMPLEMENTED |118 declarative case families in PS26169_TEST_CASES.json, next phase only |
| Hardware/live UI/packaging |NOT VERIFIED | No physical camera opened, no browser UI interaction/clean-machine binary test |

Initial blocked attempts are retained: snapshot dependency symlink caused a Turbopack root error; copied dependencies fixed the harness. Sandboxed Google Fonts fetch failed; authorized network build passed. Sandboxed localhost tests failed with EPERM; authorized reruns passed. These environmental attempts are not application test failures and were not deleted or relabeled. Source-proven lint failures remain FAIL.

Logs/results: [ps26169-20260924T192532Z-f310d486](audit/ps26169-20260924T192532Z-f310d486/baseline.json). [Source archive](audit/ps26169-20260924T192532Z-f310d486/baseline-source.tar.gz), [tracked-source inventory](audit/ps26169-20260924T192532Z-f310d486/source-inventory.json), [compiled JS inventory](audit/ps26169-20260924T192532Z-f310d486/compiled-inventory.json), [freeze identity](audit/ps26169-20260924T192532Z-f310d486/freeze-identity.json). Gzip archive SHA-256: `baa259e4b1d0676a146d99d136876ce1d00ca515fc96592b82f3e7de65dc3c7e`. Uncompressed source archive SHA-256: `884dab5d55fcf142c2979fc7071e69dd62d0a2e268fb2d37674b990b3c5e33eb`.

## Existing test inventory and current execution status

| Script | Status | Evidence or reason |
|---|---|---|
| `fsoc-backend-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/backend-network.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/backend-network.result.json) |
| `fsoc-backend-edge-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/backend-edge-network.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/backend-edge-network.result.json) |
| `fsoc-backend-restart-check.mjs` | NOT VERIFIED | Not executed: backend restart/lifecycle-specific test; primary stop/partial-report tests did execute |
| `fsoc-cloud-tracker-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/cloud-tracker.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/cloud-tracker.result.json) |
| `fsoc-demo-smoke.mjs` | NOT VERIFIED | Not executed; requires additional lifecycle/hardware/ML or before-after setup; no claim carried forward from historical reports |
| `fsoc-demo.mjs` | Utility, not a general test gate | Demo launcher/performance harness; inventoried, not counted among12 scripts |
| `fsoc-final-demo.mjs` | Utility, not a general test gate | Demo launcher/performance harness; inventoried, not counted among12 scripts |
| `fsoc-flashlight-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/flashlight.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/flashlight.result.json) |
| `fsoc-frame-source-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/frame-source.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/frame-source.result.json) |
| `fsoc-green-live-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/green-live.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/green-live.result.json) |
| `fsoc-green-p0-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/green-p0.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/green-p0.result.json) |
| `fsoc-live-camera-check.mjs` | NOT VERIFIED | Not executed: live camera/hardware capture not required for frozen SIM/MP4 audit |
| `fsoc-ml-shadow-check.mjs` | NOT VERIFIED | Not executed; requires additional lifecycle/hardware/ML or before-after setup; no claim carried forward from historical reports |
| `fsoc-mp4-p0-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/mp4-p0-network.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/mp4-p0-network.result.json) |
| `fsoc-performance-preview-check.mjs` | NOT VERIFIED | Not executed; requires additional lifecycle/hardware/ML or before-after setup; no claim carried forward from historical reports |
| `fsoc-performance-run.mjs` | Utility, not a general test gate | Demo launcher/performance harness; inventoried, not counted among12 scripts |
| `fsoc-ps-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/ps-network.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/ps-network.result.json) |
| `fsoc-real-laser-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/real-laser-synthetic-network.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/real-laser-synthetic-network.result.json) |
| `fsoc-red-profile-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/red-profile.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/red-profile.result.json) |
| `fsoc-scout-check.mjs` | PASS | [log](audit/ps26169-20260924T192532Z-f310d486/scout.log), [command/exit](audit/ps26169-20260924T192532Z-f310d486/scout.result.json) |
| `fsoc-sih-p0-check.mjs` | NOT VERIFIED | Not executed: requires pre-sprint compiled comparison; Phase 0 is establishing this new freeze, not comparing against itself |
| `fsoc-stream-payload-check.mjs` | NOT VERIFIED | Not executed; requires additional lifecycle/hardware/ML or before-after setup; no claim carried forward from historical reports |

`src/sim/validate.ts`, `src/sim/generateResults.ts`, telemetry validation harness and `scripts/ml/*` also exist; they were source-inventoried, not used to certify the current PS envelope. Historical tracked `scout-output/*.json` and `results.generated.ts` remain preserved in the source archive; their old PASS claims were not adopted as new evidence.

## Small known benchmark set and deterministic replay

The existing `/api/benchmarks/run` set ran for8s/seed42: figure8-clear, circular-clear, Gaussian2, salt10%+median, Poisson2,1s dropout and haze. All completed; capability success does not imply every PS performance criterion. The backend regression's own assertions and raw reports are preserved. Additional forensic scenarios covered three seeds of each mandatory motion, square5/10/20, Gaussian0/5/10/15/20, jitter5/10/15/20, all atmospheres, linear platform20, noise with/without preprocessing, dropout and combined disturbance extremes.

- `figure8-seed42` and `figure8-seed42-repeat`: identical normalized non-timing telemetry SHA-256 `23db6c11bb52a7e7419c77d4dda35069f1f46896729e4cfa027cf2f5f2817446`. Excluded only SIM `processingMs` and cumulative timing `fps`; exact config/seed and240rows matched.
- Straight-line seed1/42/4242 acquisition2.400/2.333/2.333s exceeds2s. Square20, Gaussian20, jitter10/15/20 and both combined scenarios never acquired in8s.
- Jitter5 acquired at7.867s with40% loss over the very short post-acquisition denominator. Do not interpret this as a long-run statistical estimate.
- Platform20 retained state lock but max truth-pointing error while TRACKING17.019px. Centroid accuracy alone would have hidden this failure.
- One-second dropout total reacquisition1.033333s and13.596% post-acquisition state loss. Recovery after detector return0.066667s is a different metric.
- Combined maximum disturbance: core20.1FPS, wall19.997281FPS on this single short run; no lock. The tiny speed margin is not robust performance evidence.

Detailed37-case table and every run UUID/config/error population are in [gap analysis](PS26169_GAP_ANALYSIS.md). Exact raw observations and72 audit evidence manifests include stopped/failed/negative cases; no failure was replaced by a synthetic PASS.

## Environment and test isolation

macOS 26.3.1 arm64; Apple M2 MacBook Air,8 cores,8 GB memory; Node v26.4.0, npm 11.17.0. ffmpeg version and installed dependency tree are captured. Unique backend port14269 and unique evidence runs directory; existing demo services were not used/stopped. ML off for diagnostic experiments. Native camera not opened. Generated MP4s are explicitly synthetic and retained with hashes/truth; they are not real/evaluator data.

The old source media descriptors contain absolute symlinks to external recordings; source archive alone cannot recreate those recordings. They were not needed for the synthetic baseline. No unprovided evaluator input or independent real-video ground truth was invented. Optional ML/hardware claims remain unverified.

Tests were run in the order recorded by timestamped result files. The built-in benchmark API uses up to2workers; individual diagnostic calls were sequential. Short browser-profile regression activity overlapped early diagnostic timing, so timing comparisons remain exploratory. The accepted build used a copied installed dependency tree after the symlink-root attempt failed; no dependency versions were installed/upgraded.

## Reproduction and preservation

1. Verify hashes against the final evidence ledger before reuse. Keep this directory immutable; new runs belong in a new dated evidence directory.
2. Extract the source archive to a fresh directory. Inspect absolute media symlinks before using; do not assume their targets travel with the archive. Restore the exact locked/recorded dependencies and ffmpeg/runtime versions.
3. Run recorded build/typecheck/lint commands. Network access is required by current Google Fonts build configuration. Do not “fix” the baseline to make lint pass.
4. Start a new isolated backend with a new port/runs directory. Replay full normalized configurations from `experiments/*.json` or `manifests/*.json`; source seed is explicit. Use the archived existing scripts with their recorded environment/arguments.
5. Audit harness copies are evidence utilities, not an installed compliance feature. Their `/private/tmp/optitrack-ps-audit-current.json` pointer must be recreated with new checkout/evidence paths if rerun. They should never point to this frozen evidence directory. Avoid self-comparison as an alleged historical regression.
6. Compare frame/source hashes and non-timing telemetry, then separately benchmark throughput under the same hardware/load policy. Exact timing reproduction is not promised.

No source branch was switched, no application commit/tag/deployment made, and no existing test was weakened. The logical baseline ID plus archived source and SHA inventories satisfy the requested baseline identification without overwriting it.
