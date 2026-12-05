# Phase 4C A3 — fresh test of the confirmation-edge revision (pre-registered entry 3; SIMULATED)

Frozen edges: σ10 s_c = 27.8 px, s_d = 40.0 px; σ20 s_c = 14.4 px, s_d = 20.7 px. Gate edge L + 2 = 40 px (not binding: s ≤ 32 px).

| σ DN | commanded °/s | sweep smear px | predicted regime | runs | U per run | predicted U ≥ 5 | measured U ≥ 5 | RMST(15 s) | P(lock ≤ 2 s) | acquired ≤ 15 s |
|---|---|---|---|---|---|---|---|---|---|---|
| 10 | 3 | 9.6 | R1 | 100 | 1.6 | no | no | 9.73 | 8.0 % | 72.0 % |
| 10 | 4 | 12.8 | R1 | 100 | 1.9 | no | no | 8.33 | 8.0 % | 98.0 % |
| 10 | 5 | 16.0 | R1 | 100 | 2.0 | no | no | 7.56 | 5.0 % | 98.0 % |
| 10 | 6 | 19.2 | R1 | 100 | 1.9 | no | no | 6.82 | 0.0 % | 98.0 % |
| 10 | 7 | 22.4 | R1 | 100 | 2.1 | no | no | 5.89 | 0.0 % | 100.0 % |
| 10 | 8 | 25.6 | R1 | 100 | 3.0 | no | no | 5.22 | 3.0 % | 100.0 % |
| 10 | 9 | 28.8 | R2 | 100 | 12.9 | yes | yes | 9.76 | 0.0 % | 63.0 % |
| 10 | 10 | 32.0 | R2 | 100 | 16.8 | yes | yes | 11.48 | 0.0 % | 45.0 % |
| 20 | 3 | 9.6 | R1 | 100 | 1.9 | no | no | 10.24 | 4.0 % | 69.0 % |
| 20 | 4 | 12.8 | R1 | 100 | 3.6 | no | no | 9.06 | 0.0 % | 97.0 % |
| 20 | 5 | 16.0 | R2 | 100 | 15.7 | yes | yes | 11.31 | 0.0 % | 64.0 % |
| 20 | 6 | 19.2 | R2 | 100 | 17.9 | yes | yes | 12.50 | 0.0 % | 35.0 % |
| 20 | 7 | 22.4 | R3 | 100 | 3.0 | no | no | 12.92 | 0.0 % | 31.0 % |
| 20 | 8 | 25.6 | R3 | 100 | 0.9 | no | no | 12.78 | 0.0 % | 32.0 % |
| 20 | 9 | 28.8 | R3 | 100 | 1.4 | no | no | 12.63 | 0.0 % | 35.0 % |
| 20 | 10 | 32.0 | R3 | 100 | 1.2 | no | no | 11.61 | 0.0 % | 43.0 % |

| prediction | rule | measured | result |
|---|---|---|---|
| P1 pile-up marks R2 | U ≥ 5 exactly in R2 cells, ≥ 14 of 16 cells | 16/16 | PASS |
| P2 σ20 optimum / worst | RMST minimum in R1, maximum in R2 | min 4 °/s (R1), max 7 °/s (R3) | FAIL |
| P3 σ20 lane-end regime | Spearman ρ(v, RMST) ≤ −0.8 over R3 speeds | ρ = -1.000 over 7, 8, 9, 10 °/s | PASS |
| P4 σ10 actuator limit is not optimal | paired RMST(10 °/s) − RMST(8 °/s), 95 % CI > 0 | 6.263 [5.258, 7.261] s, n = 100 | PASS |

**Decision (pre-registered: all four must pass):** the confirmation-edge revision is **REJECTED** on fresh seeds 104000–104024.

---

## Provenance and verification (added locally; the table and decision above are the cloud output, byte-identical to a local re-run)

| Item | Value |
|---|---|
| Where it ran | Cloud session (second account), 4 cores, Node v22.22.0, 2026-10-03 06:25–06:53 UTC |
| Code | Frozen RUN2 code, private repo `chananagarv95-netizen/optitrack-phase4c-chain2` at commit `3d280f0`; results branch `chain3-results` at `ef5daea` |
| Grid / decision SHA-256 | `3a3edaf0…` / `39df5735…`, both printed by the cloud run and equal to pre-registration entry 3 |
| Cloud recompute-and-verify | 1,600 raw logs, 0 differences |
| Local (Node v24.13.1, `optitrack-web-PHASE4C-RUN2/docs/phase4c/campaigns-cloud/LOCAL_VERIFY_A3.txt`) | Raw logs and per-run evaluations identical. 6 / 6 sampled runs replay IDENTICAL frame by frame. The cell summary differs in 6 of 10,688 numbers, all Clopper–Pearson `ci95.low` bounds (max abs 1.1e-15): V8 last-bit, as for D2 / Phase 7. |
| Local re-run of `decide-a3.mjs` | identical to the cloud `A3_CONFIRM.md` |

## Sensitivity (correction 4C-4; not part of the pre-registered decision)

| Item | Value |
|---|---|
| P4, seed-clustered 95 % CI (25 seeds) | +4.35 to +8.09 s. It still excludes 0. |
| Other predictions | P1–P3 use no CI |

**Verdict unchanged:** REJECTED, because P2 fails.

## Reading (descriptive; it changes no verdict)

**P2 fails.** At σ 20 the worst speed is 7 °/s (RMST 12.92 s), the first speed past the detection edge (R3). The R2 speeds are not worst: 5 °/s scores 11.31 s and 6 °/s 12.50 s.
- The R3 cells at 7–9 °/s (12.63–12.92 s) are all worse than R2 at 5 °/s.
- The model ranked R2 below R3. The data rank the region just past the detection edge as worst: there the sweep neither detects nor gains enough lane ends per second.
- The R2 / R3 ordering claim is therefore wrong.

**P1 passes in all 16 cells.** The accepted-but-unconfirmed pile-up appears exactly where the frozen confirmation edge puts it. That includes the σ 10 boundary between 8 °/s (25.6 px, U = 3.0) and 9 °/s (28.8 px, U = 12.9).

**P4 passes.** At σ 10 DN with a 10 °/s actuator, sweeping at the actuator limit costs +6.26 s RMST against 8 °/s: 11.48 vs 5.22 s, acquired 45 % vs 100 %. Phase 4B hypothesis 2 ("at σ ≤ 10 DN the optimum is the actuator limit") is **contradicted** on fresh seeds.

**P(lock ≤ 2 s)** is 0–8 % in every cell. This seed set has 1 / 25 targets starting in the first field of view (correction 4C-4).
