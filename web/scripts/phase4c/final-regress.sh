#!/bin/bash
# Phase 4C final regression on the main tree (same suites as docs/phase4c/baseline/regression-summary.txt).
cd /Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4C-20261002 || exit 1
O=docs/phase4c/checks/final; S=$O/regression-summary.txt
run() { local n=$1; shift; "$@" > $O/regress-$n.txt 2>&1; echo "$n exit $?" >> $S; }
run fsoc-darkhorse-check node scripts/fsoc-darkhorse-check.mjs
run fsoc-phase1a-check node scripts/fsoc-phase1a-check.mjs
run fsoc-phase1b-check node scripts/fsoc-phase1b-check.mjs
run fsoc-benchmark-check node scripts/fsoc-benchmark-check.mjs
FSOC_PORT=4011 node .backend/backend/server.js > $O/ps-server.log 2>&1 & SP=$!
for i in $(seq 1 30); do curl -s http://127.0.0.1:4011/ >/dev/null 2>&1 && break; sleep 1; done
FSOC_TEST_URL=http://127.0.0.1:4011 run fsoc-ps-check node scripts/fsoc-ps-check.mjs
kill $SP
run median-check node scripts/phase3/median-check.mjs
run poisson-check node scripts/phase4a/poisson-check.mjs
run misstol-sim-identity node scripts/phase4a/misstol-sim-identity.mjs
run library-reverify node scripts/phase3/library-reverify.mjs
run p1-smear-identity node scripts/phase4c/p1-smear-identity.mjs
run tsc-app node node_modules/typescript/lib/tsc.js --noEmit -p tsconfig.json
run tsc-backend node node_modules/typescript/lib/tsc.js --noEmit -p tsconfig.backend.json
run eslint-changed npx eslint src/sim/engine.ts src/sim/config.ts src/sim/estimator.ts src/sim/searchSupervisor.ts src/sim/detector.ts src/sim/types.ts src/backend/sim-run.ts src/backend/schema.ts src/backend/disturbance-contract.ts src/lib/fsoc-scout/video-tracker.ts src/lib/fsoc-scout/video-decoder.ts src/lib/fsoc-scout/runner.ts src/lib/benchmark/ps-benchmark.ts src/components/benchmark/BenchmarkRunner.tsx
echo FINAL_REGRESSION_DONE >> $S
