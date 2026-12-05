#!/bin/bash
# Phase 6 entry 6-1 pipeline (detached): model predictions -> SHA appended to the prereg -> campaign -> verify -> extracts.
cd /Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE6-20261004 || exit 1
G=configs/phase6-holdout.json; D=docs/phase6/model/pred-holdout; O=docs/phase6/campaigns/phase6-holdout; L=docs/phase6/run-holdout.log
mkdir -p $D docs/phase6/campaigns
node research/acquisition-feasibility/predict.mjs specs $G confirm $D/specs.json >> $L 2>&1
for k in 0 1 2 3 4; do node research/acquisition-feasibility/paths.mjs $D/specs.json $D/cache $k/5 >> $L 2>&1 & done; wait
for k in 0 1 2 3 4; do node research/acquisition-feasibility/predict.mjs predict $G confirm $D/cache docs/phase4d/model/calibration.json $D/pred-$k.json $k/5 >> $L 2>&1 & done; wait
node -e 'const fs=require("fs");const P=[0,1,2,3,4].flatMap(k=>JSON.parse(fs.readFileSync("'$D'/pred-"+k+".json"))).filter(p=>p.arm!=="prod_baseline");P.sort((a,b)=>(a.cell+a.arm+a.seed<b.cell+b.arm+b.seed?-1:1));fs.writeFileSync("'$D'/predictions.json",JSON.stringify(P))'
echo "
**Appended by the pipeline before the first run, $(date '+%F %T'):** predictions \`$D/predictions.json\` SHA-256 \`$(shasum -a 256 $D/predictions.json | cut -c1-64)\`. Engine and calibration as in entry 6-1 (unchanged since 4D-1): engine.mjs \`$(shasum -a 256 research/acquisition-feasibility/engine.mjs | cut -c1-16)…\`, calibration \`$(shasum -a 256 docs/phase4d/model/calibration.json | cut -c1-16)…\`." >> docs/phase6/PREREGISTRATION_6.md
rm -rf $D/cache
echo "=== campaign $(date +%T)" >> $L
node scripts/fsoc-darkhorse-campaign.mjs --grid $G --seeds confirm --out $O --jobs ${JOBS:-5} >> $L 2>&1; echo "exit $?" >> $L
node scripts/fsoc-darkhorse-verify.mjs $O >> $L 2>&1; echo "verify exit $?" >> $L
node scripts/phase4c/extract.mjs $O >> $L 2>&1; node scripts/phase4d/extract-4d.mjs $O >> $L 2>&1
echo HOLDOUT_DONE >> $L
