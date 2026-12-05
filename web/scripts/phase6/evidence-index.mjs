// Phase 6 §10: evidence index. For each curated item: source path, date (campaign plan.json created_utc, else file mtime),
// SHA-256 (first 16 hex; a directory gets its plan.json / RESULTS file hashed), code / version, and the label.
//   node scripts/phase6/evidence-index.mjs > docs/FINAL_EVIDENCE_INDEX.body.md
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
const T = resolve(import.meta.dirname, '../..'), P = resolve(T, '..'), RIG = resolve(T, '../../OPTITRACK-REAL-CAMERA-IMPL/software'), MB = join(P, 'optitrack-web-PHASE4D-MB');
const S = 'SIMULATED', M = 'MEASURED', D = 'DERIVED', SY = 'SYNTHETIC (self-check)', DOC = 'DOCUMENT';
const E = {
  'SIH requirement evidence': [
    ['PS source text', 'docs/audit/ps26169-20260924T192532Z-f310d486/official.txt', '—', DOC],
    ['Requirements matrix (77 rows, verbatim quotes)', 'docs/SIH26169_REQUIREMENTS_MATRIX.md', 'Phase 2', DOC],
    ['Final gap matrix (Phase 6 audit)', 'docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md', 'Phase 6 tree', D],
    ['Regression suite on the baseline code', 'docs/phase5/results/regression/dh.txt', 'engine fsoc-83445eb3a5406e2f', M],
    ['PS check 18 / 18 (live backend)', 'docs/phase5/results/regression/ps-check.json', 'engine fsoc-83445eb3a5406e2f', M],
    ['60 s cadence, Phase 6 re-measure', 'docs/phase6/remeasure/cadence-60s.json', 'Phase 6 tree (baseline code)', M],
    ['FPS under 7-shard load, Phase 6 re-measure', 'docs/phase6/remeasure/fps/phase6-7shards.json', 'Phase 6 tree (baseline code)', M],
    ['60 s cadence (Phase 4A)', 'docs/phase4a/checks/cadence-60s.json', 'Phase 4A', M],
    ['Portable package test 11 / 11', 'docs/phase4a/checks/portable-test.json', 'Phase 4A package', M],
    ['Hosted Benchmark Lab FPS-1', 'docs/phase4c/fps1/FPS1_RESULTS.md', 'Phase 4C FPS-1', M],
  ],
  'GT-1 synthetic-truth video benchmark': [
    ['Protocol', 'benchmarks/gt-ps-v1/PROTOCOL.md', 'gt-ps-v1', DOC],
    ['eval-01 results', 'benchmarks/gt-ps-v1/results/eval-01/RESULTS.md', 'gt-ps-v1 harness', S + ' (synthetic-truth video)'],
    ['Blink / occlusion results', 'benchmarks/gt-ps-v1/results/blink-01/BLINK_RESULTS.md', 'gt-ps-v1 harness', S + ' (synthetic-truth video)'],
    ['eval-03 (26 fresh videos)', 'docs/phase4c/results/EXP_A_EVAL03.md', 'Phase 4C RUN3', S + ' (synthetic-truth video)'],
  ],
  'eval-02': [
    ['eval-02 protocol', 'docs/phase4a/EVAL02_PROTOCOL.md', 'Phase 4A', DOC],
    ['eval-02 results (90 rows)', 'benchmarks/gt-ps-v1/results/eval-02/RESULTS.md', 'gt-ps-v1 harness', S + ' (synthetic-truth video)'],
  ],
  'Acquisition experiments': [
    ['Phase 4A acquisition A/B (corrected)', 'docs/phase4d/corrected/phase4a_acquisition-ab', 'plan.json', S],
    ['Evidence cleanup (24 px smear clamp)', 'docs/PHASE4D_EVIDENCE_CLEANUP.md', 'Phase 4D', S],
    ['Two acquisition metrics (cold vs first visibility)', 'docs/phase4c/results/P2_TWO_METRICS.md', 'Phase 4C', S],
    ['Pull-in study D2', 'docs/phase4c/results/D2_PULLIN.md', 'Phase 4C', S],
    ['Search comparison 4D-1 / 4D-2', 'docs/PHASE4D_SEARCH_COMPARISON.md', 'frozen tree optitrack-web-PHASE4D-RUN / -RUN2', S],
    ['Operating-point study', 'docs/PHASE4D_OPERATING_POINT_STUDY.md', 'frozen tree optitrack-web-PHASE4D-RUN', S],
    ['Phase 5 search comparison', 'docs/phase5/results/P5_SEARCH.md', 'engine fsoc-d328dab480a74955', S],
  ],
  'Fast-centring experiments': [
    ['Phase 5 promotion campaign (4,800 runs)', 'docs/phase5/campaigns/phase5-promotion', 'plan.json', S],
    ['Phase 5 promotion result', 'docs/phase5/results/P5_PROMOTION.md', 'scripts/phase5/analyse-promotion.mjs', S],
    ['Promotion reaches the GUI', 'docs/phase5/results/regression/form.txt', 'scripts/phase5/promotion-form-check.mjs', M],
    ['Phase 6 held-out campaign (2,000 runs)', 'docs/phase6/campaigns/phase6-holdout', 'plan.json', S],
    ['Phase 6 held-out arm comparison (descriptive)', 'docs/phase6/results/P6_FASTCENTER_HOLDOUT.md', 'scripts/phase6/compare-arms.mjs', S],
    ['Mechanism record', 'docs/PHASE6_FAST_CENTERING.md', 'Phase 6', DOC],
  ],
  'Competitor integration tests': [
    ['Hold / cap / report fields self-check 5 / 5', 'docs/phase5/results/regression/hold.txt', 'scripts/phase4d/hold-cap-selfcheck.mjs', M],
    ['Video first-visibility 5 / 5', 'docs/phase5/results/regression/vfv.txt', 'scripts/phase5/video-first-visibility-check.mjs', M],
    ['End-to-end MP4 reference score', 'docs/phase5/results/regression/p1b-runtime-summary.json', 'scripts/fsoc-phase1b-check.mjs', M],
    ['Observability decision support 12 / 12', 'docs/phase5/results/regression/obs.txt', 'scripts/phase5/observability-selfcheck.mjs', M],
    ['Final accounting', 'docs/FINAL_COMPETITOR_FEATURE_ACCOUNTING.md', 'Phase 6', DOC],
  ],
  'Multi-beacon experiment': [
    ['Confirm campaign (1,024 runs)', join(MB, 'docs/phase4d/multibeacon/campaign-confirm'), 'plan.json', S],
    ['Results and verdict', join(MB, 'docs/phase4d/multibeacon/MB_RESULTS.md'), 'MB tree', S],
    ['Phase 5 exact rerun 32 / 32', 'docs/phase5/multibeacon/RERUN_FIG8_SEP1_PHASE5.txt', 'engine fsoc-54142e2477bc0286', S],
    ['Phase 6 exact rerun 32 / 32', 'docs/phase6/multibeacon/RERUN_FIG8_SEP1_PHASE6.txt', 'engine fsoc-54142e2477bc0286', S],
    ['Phase 6 mechanism diagnosis (32 runs)', 'docs/phase6/multibeacon/diag-fig8-sep1-confirm.jsonl', 'scripts/phase4d/mb-diag.mjs', S + ' (scorer truth, post hoc)'],
  ],
  'Hardware tests': [
    ['Rig operator sessions, 14 REAL_HARDWARE runs', 'docs/phase6/hil/rig-sessions-measured.json', 'rig software 1.0.0-softwareonly; scripts/phase6/rig-measured.py', M],
    ['Cardboard calibration profile (tilt gain, backlash)', join(RIG, 'config/profiles/cardboard.json'), 'cardboard_calibrate.py', M],
    ['A recorded demo session (video)', join(RIG, 'runs/phone-20261004-004013/annotated.mp4'), 'rig software 1.0.0-softwareonly', M + ' (recording)'],
    ['HIL checklists (pre-registered rules)', 'docs/phase4c/hil/HIL_CHECKLISTS.md', 'Phase 4C', DOC],
    ['HIL self-checks re-run in Phase 6', 'docs/phase6/hil/selfchecks/RUN_LOG.txt', 'scripts fingerprinted 15 / 15', SY],
    ['HIL status', 'docs/PHASE6_HIL.md', 'Phase 6', DOC],
  ],
  'Research model validation': [
    ['Model and its 4D validation', 'docs/PHASE4D_ACQUISITION_MODEL.md', 'engine.mjs fa5e5640…', S],
    ['Calibration tables', 'docs/phase4d/model/calibration.json', 'calibrate.mjs', S],
    ['Phase 5 validation', 'docs/phase5/results/MODEL_VALIDATION_5.md', 'engine.mjs fa5e5640…', S],
    ['Phase 6 held-out validation', 'docs/phase6/results/MODEL_VALIDATION_6.md', 'engine.mjs fa5e5640…', S],
    ['Physics model (domain)', 'docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md', 'Phase 5', DOC],
    ['Hardware-to-model mapping', 'docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md', 'Phase 6', D],
  ],
  'Screenshots / videos': [
    ['Technical-report figures', 'docs/figures', '—', S],
    ['Hosted Benchmark Lab screenshots (FPS-1)', 'docs/phase4c/fps1', 'Phase 4C', M],
    ['Portable package UI screenshot', join(P, 'portable-test-20261003-124203/ui.cgt.png'), 'portable package', M],
    ['GT-1 videos (the rest are re-renderable from scenarios.json + render.py)', 'benchmarks/gt-ps-v1/out', 'gt-ps-v1', S + ' (synthetic video)'],
  ],
  'Benchmark reports': [
    ['Real-video library results (no ground truth)', 'src/lib/benchmark/real-video-results.json', 'Phase 4A', M],
    ['FPS under load (Phase 4A)', 'docs/phase4a/fps/phase4a-7shards-v2.json', 'Phase 4A', M],
    ['Disturbance campaign', 'docs/phase4a/DISTURBANCE_CAMPAIGN.md', 'engine fsoc-a92f8b9bd99727b1', S],
    ['Disturbance (atmosphere) 4C', 'docs/phase4c/results/DIST_4C.md', 'Phase 4C', S],
  ],
};
const abs = p => (p.startsWith('/') ? p : join(T, p));
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16);
const date = d => new Date(d).toISOString().slice(0, 10);
const out = [];
for (const [cat, items] of Object.entries(E)) {
  out.push(`## ${cat}`, '', '| Item | Source | Date | SHA-256 (16) | Code / version | Label |', '|---|---|---|---|---|---|');
  for (const [name, p, ver, label] of items) {
    const f = abs(p), rel = p.startsWith('/') ? p.replace(resolve(T, '../..') + '/', '~/SIH-Optical-Tracking-Phase1/') : p;
    if (!existsSync(f)) { out.push(`| ${name} | \`${rel}\` | — | **MISSING** | ${ver} | ${label} |`); continue; }
    let dt = date(statSync(f).mtime), h = '—', v = ver;
    if (statSync(f).isDirectory()) {
      const plan = join(f, 'plan.json');
      if (existsSync(plan)) { const j = JSON.parse(readFileSync(plan, 'utf8')); dt = j.created_utc ? date(j.created_utc) : dt; h = sha(plan) + ' (plan)'; v = `${j.engine}; ${j.runs} runs${existsSync(join(f, 'verify.json')) ? `; verified ${JSON.parse(readFileSync(join(f, 'verify.json'), 'utf8')).runs_checked} / 0 diff` : ''}`; }
    } else h = sha(f);
    out.push(`| ${name} | \`${rel}\` | ${dt} | ${h} | ${v} | ${label} |`);
  }
  out.push('');
}
console.log(out.join('\n'));
