#!/bin/bash
# Phase 4C eval-03 (fresh GT-1, pre-registered entry 2), two workers, CGT arms only. Detached (nohup) so no tool time limit applies.
cd /Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4C-20261002 || exit 1
G=benchmarks/gt-ps-v1; P=ps-benchmark-local
ALL=$P,$P-h1,$P-h2,$P-h1-h2,$P-e1,$P-fullsearch-h1-h2,$P-smear24,$P-smear24-b2
H=$P,$P-h1,$P-h2,$P-h1-h2,$P-e1,$P-fullsearch-h1-h2
B=$P,$P-smear24,$P-smear24-b2
( GT_POLICIES=cgt SCEN=$G/scenarios-eval03.json VID=$G/out-eval03 PATHS=$ALL $G/run-eval.sh eval-03 linear_clean linear_noise linear_psmax circular_clean circular_noise circular_psmax figure8_clean figure8_noise figure8_psmax random_clean random_noise random_psmax > $G/eval-03.w1.log 2>&1 ) &
( GT_POLICIES=cgt SCEN=$G/scenarios-eval03-ext.json VID=$G/out-eval03 PATHS=$H $G/run-eval.sh eval-03-ext > $G/eval-03.w2.log 2>&1
  GT_POLICIES=cgt SCEN=$G/scenarios-eval03.json VID=$G/out-eval03 PATHS=$B $G/run-eval.sh eval-03 blur_v120 blur_v240 blur_v360 blur_v240_s20 blur_v360_s20 blur_v240_psmax >> $G/eval-03.w2.log 2>&1 ) &
wait; echo EVAL03_DONE > $G/eval-03.done
