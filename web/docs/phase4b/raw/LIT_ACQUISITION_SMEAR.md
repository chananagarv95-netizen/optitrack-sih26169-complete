# Phase 4B literature strand: acquisition search, camera-motion smear and the slew–observability tradeoff

**Date:** 2026-10-02 · **Strand:** topics A, B, C, L, M, N, O of the Phase 4B brief · **Type:** literature research and documentation only. No code, configuration, CAD or firmware was changed. No new OptiTrack simulation was run.

**Status of this file:** complete. Sections (a)–(e) and an Appendix with the scratch calculations.

**Labels** follow `BRIEF.md` §5:
- MEASURED (real or synthetic-truth measurement);
- SIMULATED (OptiTrack closed-loop runs);
- CALCULATED / DERIVED;
- THEORETICAL;
- SOURCE-REPORTED (a paper's own claim).

**Verification marks:**

| Mark | Meaning |
|---|---|
| [V-full] | full text or the relevant section read |
| [V-abs] | abstract or publisher page read |
| [V-bib] | bibliographic record confirmed (Crossref / publisher); content not read |
| UNVERIFIED | could not be confirmed |

Every DOI below was copied from a Crossref record or from a publisher / arXiv page opened during this session. Equations are restated in OptiTrack notation, not copied.

**Notation used throughout (OptiTrack symbols):**

| Symbol | Meaning | PS value |
|---|---|---|
| v | boresight slew rate, °/s | 5 (PS default); 10 tested |
| k | plate scale, px/° | 160 |
| f | frame rate, fps | 30 |
| η | shutter-open fraction of the frame period (renderer constant) | 0.6 |
| E = η/f | exposure, s | 20 ms |
| s(v) = η·(v + r_t)·k/f | smear length, px | 16 px at v = 5, r_t = 0 |
| r_t | target's own angular rate, °/s | ≤ 1.1 |
| w | beacon image size, px | 10 |
| L | detector smear tolerance (`detector_smear_tolerance_px`), px | 0 / 22 / 24 / 38 |
| F = (F_az, F_el) | detectable footprint = FOV minus beacon size, ° | 3.94 × 2.94 |
| A_S | screen (search region) area, deg² | 12.46 × 12.45 = 155.1 |
| M | acquire dwell, consecutive accepted frames | 3 (0.1 s) |
| P_d(v) | per-frame detection probability of a visible beacon | |
| Q(v) | effective sweep rate, deg²/s | |

---

## (a) Method and depth

### Databases and access routes

| Route | Used for |
|---|---|
| WebSearch (general web index) | discovery |
| Crossref REST API (`api.crossref.org/works`) | every DOI, author list, venue, year; abstracts where deposited |
| arXiv (abs pages, PDFs, export API) | full text of preprints, extracted with `pdftotext` and read in the relevant sections |
| Publisher pages | Optica (Optics Express full text via browser), MDPI (full text via browser; direct fetch returned 403), PubMed Central (Sensors), IOP / APS / IEEE abstract pages |
| RAND Corporation | the 1962 memorandum PDF (scanned; rendered page images read) |
| USCG Navigation Center | "The Theory of Search: A Simplified Explanation" (1996) PDF |

### Mechanism-first query families (WebSearch)

1. **Lasercom acquisition with integration time and scan speed:** Hechenblaikner integration time / scan speed; beaconless acquisition scan speed, CCD integration time, detection probability; Li–Yu–Ma–Tan 2011 spiral dwell time; scan-pattern comparisons (rose, segmented, hexagonal); actuator-limited raster and constant-linear-velocity spirals.
2. **Search theory, speed-dependent detection:**
   - optimal search speed when sweep width falls with speed;
   - the inverse-cube law and the speed scaling of sweep width;
   - "optimum search speed" for sonar and aircraft;
   - Naval Research Logistics, speed-dependent detection;
   - Koopman 1956 Part II;
   - speed-selective detection in random search.
3. **Star trackers:** optimal exposure at high angular rate; star-image smear and SNR loss.
4. **Astronomy:** trailing loss formula; NEO survey exposure vs sky coverage; Tonry 2011 survey speed; streak detection by matched filter.
5. **EO/IR and IRST:** scan rate, dwell, frame time vs P_d; step-stare vs continuous scan; IRST cumulative detection vs frame time.
6. **Radar:** optimum frame time and cumulative detection (Mallett & Brennan); time-on-target, scan rate, dwell vs revisit.
7. **Robotics and UAV:**
   - motion-blur-aware active perception and planning;
   - UAV search at an optimal speed with camera detection and blur;
   - coverage planning with a blur speed constraint;
   - speed-dependent sensor models in probabilistic search.
8. **Coarse-to-fine and identification:** dual-FOV acquisition cameras on FSO terminals; beacon identification by LED modulation.

### Counts

| Item | Count |
|---|---|
| WebSearch queries run | 30 |
| Crossref / arXiv-API lookups | ≈ 45 |
| Distinct documents screened (title / abstract / snippet) | ≈ 140 |
| Read [V-full] (full text or the relevant sections) | 15 (A1, B1, B4, C1, C3, D1, D2, D3, L1, L2, L3, M1, R1 in part, R2, S1) |
| [V-abs] | 10 |
| [V-bib] only | ≈ 15 |

Most decision-carrying claims below rest on [V-full] entries. No [V-bib] or UNVERIFIED reference carries an argument.

### Searches NOT run, or run only shallowly

**Not run:**
- paywalled IEEE / SPIE full texts. Koopman 1956, Liebe 2002, Shen 2010, Driggers 2018, Grossi 2018 and Jang 2015 were not read in full. Mallett & Brennan was read in its free RAND version only.
- books: Koopman 1980 *Search and Screening*, Stone 1975 / Stone–Royset–Washburn 2016, Washburn *Search and Detection*, Hudson *Infrared System Engineering*, Skolnik.
- patent searches: patents surfaced in results but were deliberately not used as evidence.
- non-English (Chinese-language) lasercom acquisition literature.
- Google Scholar citation-graph walks: no forward-citation search of Koopman's speed results or of Mallett & Brennan.

**Shallow:**
- IRST frame-time optimisation: only abstracts; no primary analytic source opened.
- robotics blur-aware exploration: two papers, not a survey.
- multi-target identification (O): abstracts only.

So "not found" statements in (d) are bounded by this depth.

### Also read: existing OptiTrack material (SOURCE-REPORTED code; SIMULATED data)

Documents and code:
- `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` §8 and its references;
- `docs/phase4a/acquisition-ab/AB_RESULTS.md` and `docs/phase4a/ACQUISITION_AB_PROTOCOL.md`;
- `src/sim/envelope.ts`, `src/sim/searchPlanner.ts`;
- `src/sim/detector.ts` (`geometryOk`, smear branch), `src/sim/engine.ts` (smear computation), `src/sim/imageSynth.ts` (streak rendering), `src/sim/config.ts`.

The existing Phase 4A per-run traces (`docs/phase4a/acquisition-ab/results.json`, `runs/*.json.gz`) were **read and aggregated, not re-run**. Any number derived from them is labelled CALCULATED (from SIMULATED traces).

---

## (b) Per-paper entries

Grouped by topic letter. Format per entry:
- **Problem**
- **Relevant equation / algorithm** (OptiTrack notation)
- **Assumptions**
- **Evidence**
- **Reusable**
- **Not transferable**

### A. Acquisition search patterns (spiral, raster, lawnmower, step-stare, hexagonal)

**A1. G. Hechenblaikner, "Analysis of performance and robustness against jitter of various search methods for acquiring optical links in space," *Appl. Opt.* 60(13), 3936–3946 (2021).** doi:10.1364/AO.419594. Erratum doi:10.1364/AO.481400 (Crossref). arXiv:2202.00784. **[V-full, §2 read]**
- **Problem:** spiral acquisition of an inter-satellite link (GRACE-FO example) with a Gaussian position prior; single vs dual scan; failure from beam jitter.
- **Equations:**
  - Archimedean spiral of pitch D_t, scanned at constant tangential speed γ. The time to reach radius r is T = r²/(2bγ), with b = D_t/2π.
  - For a circular Gaussian prior of per-axis σ, T is exponential: F(t) = 1 − exp(−λt), with λ = bγ/σ².
  - So the mean search time is σ²/(bγ), and T_P = −ln(1 − P)/λ.
- **Assumptions:** "hard sphere" detection (hit when the beam centre passes within a capture radius); stationary target; constant γ.
- **Evidence:** analytic, checked against Monte Carlo. No experiment.
- **Reusable:**
  - the closed-form CDF for a centred spiral under a Gaussian prior: the warm-search analogue of `timeToCoverS`;
  - the explicit remark that the scan speed is set by the actuator but also by detector integration time and jitter;
  - the remark that scanning-induced spot blur on the receiving sensor is small *in that system*, because the scan covers a tiny fraction of the sensor field during one integration.
- **Not transferable:** the uniform cold-search prior on a rectangular screen (OptiTrack's random start) is not Gaussian. OptiTrack's blur is *not* small (16 px against a 10 px beacon), so the paper's dismissal of blur is exactly what fails for OptiTrack.

**A2. P. Skryja and P. Barcik, "Optimal scanning pattern for initial free-space optical-link alignment," *Photonics* 11(6), 540 (2024).** doi:10.3390/photonics11060540. **[V-abs]**
- **Problem:** terrestrial FSO initial alignment from GNSS/compass uncertainty; comparison of spiral variants by execution time and number of scan points.
- **Result (SOURCE-REPORTED):** a "cut hexagonal spiral" needs 18.1 % less time than the common spiral for their transceiver.
- **Evidence:** analytic / simulation on their parameters.
- **Reusable:** confirms that pattern-shape gains of tens of percent are ordinary, published engineering. OptiTrack's lawnmower beating spiral by 3.9–4.5 s is in that class.
- **Not transferable:** point-wise (step) scanning with a position-sensitive detector, not a continuously slewing camera.

**A3. B. Jia, F. Jin, Q. Lv and Y. Li, "Improved target laser capture technology for hexagonal honeycomb scanning," *Photonics* 10(5), 541 (2023).** doi:10.3390/photonics10050541. **[V-abs]**
- **Problem:** capture probability of hexagonal patterns for a Gaussian-prior moving target.
- **Result (SOURCE-REPORTED):** +3 % capture probability over hexagonal spiral, > 98 %.
- **Evidence:** experiment.
- **Reusable:** hexagonal and honeycomb tilings are standard.
- **Not transferable:** gains are small and prior-specific.

**A4. M. Khalid, W. Ji, D. Li and L. Kun, "Mitigating the impact of satellite vibrations on the acquisition of satellite laser links through optimized scan path and parameters," *Photonics* 12(5), 444 (2025).** doi:10.3390/photonics12050444. **[V-abs]**
- **Problem:** acquisition time of spiral, raster, square-spiral and hexagonal scans under platform vibration; overlap factor and divergence chosen from an estimated vibration PSD.
- **Evidence:** simulation.
- **Reusable:** "choose pitch / overlap from the measured disturbance" is standard. It supports sizing OptiTrack's lane pitch from measured jitter and actuator error.
- **Not transferable:** no camera smear; the satellite vibration spectra do not apply.

**A5. O. M. Carrasco-Zevallos, C. Viehland, B. Keller, R. P. McNabb, A. N. Kuo and J. A. Izatt, "Constant linear velocity spiral scanning for near video rate 4D OCT…," *Biomed. Opt. Express* 9(10), 5052 (2018).** doi:10.1364/BOE.9.005052. **[V-bib; claim read only in search-result text, not used as evidence]**
- **Relevance:** the constant-linear-velocity (CLV) spiral as a known alternative to constant-angular-velocity spirals and to raster with turnaround dead time.
- **Bearing on OptiTrack:** it supports calling `spiral_cs` an ordinary CLV spiral. Not used further.

### B. Probability-based and optimal search (Koopman, Stone, Bayesian)

**B1. Soza & Company / U.S. Coast Guard Office of Search and Rescue, *The Theory of Search: A Simplified Explanation*, Oct. 1996.** https://navcen.uscg.gov/sites/default/files/pdf/Theory_of_Search.pdf **[V-full, §4.6 (inverse-cube model), §5.2 (search effort), §5.4 (random search)]**
- **Problem:** search theory for SAR planners, restating Koopman.
- **Equations (OptiTrack notation):**
  - search effort Z = W·V·T (sweep width × speed × time);
  - coverage C = Z/A;
  - random-search POD = 1 − exp(−C) (§5.4, with its three assumptions stated there).
  - Koopman's inverse-cube glimpse model: instantaneous detection rate γ(r) = k·h/r³. The lateral-range curve of a straight pass at relative speed w is p(x) = 1 − exp(−2kh/(w·x²)). The sweep width is **W = 2·√(2πkh/w)**, so **W ∝ w^(−1/2)**.
- **Key consequence (DERIVED here from the stated W):**
  - The sweep rate Q = W·w ∝ √w *rises* with speed.
  - In a pure glimpse-rate model, where the per-look detection quality does not depend on speed, faster search always wins. The loss of looks per target is more than repaid by the coverage.
  - **An interior optimum speed needs a per-look detection that *degrades* with speed.** That is exactly the OptiTrack smear mechanism, and the sonar self-noise or visual-acuity mechanisms elsewhere.
- **Assumptions:** stationary objects; inverse-cube visual detection; continuous looking.
- **Evidence:** analytic textbook derivation.
- **Reusable:** W(v)·v as the objective; Z = W·V·T as the swept-coverage law. That law is OptiTrack's `coverageBoundDeg2` with W = FOV diagonal and P_d = 1.
- **Not transferable:** the inverse-cube γ(r) (sea-surface wake geometry). OptiTrack has a discrete 30 Hz glimpse process with a deterministic, speed-dependent acceptance.

**B2. B. O. Koopman, "The theory of search. II. Target detection," *Operations Research* 4(5), 503–531 (1956).** doi:10.1287/opre.4.5.503 (Crossref). **[V-bib]**
- The primary for the lateral-range curve, sweep width and the inverse-cube law restated in B1. Not read; B1 carries the argument.
- Part III, "The optimum distribution of searching effort," *Oper. Res.* 5(5), 613–626 (1957), doi:10.1287/opre.5.5.613, is the origin of optimal effort allocation. [V-bib]

**B3. L. D. Stone, J. O. Royset and A. R. Washburn, *Optimal Search for Moving Targets*, Springer ISOR, 2016.** doi:10.1007/978-3-319-26899-6 (Crossref). **[V-bib]**
- The modern statement of Stone's theory (stationary and moving targets, detection functions). The 1975 book is ref [39] of the prior report.
- Cited only as the standard source of "optimal allocation of effort under a prior and a detection function". Not read.

**B4. M. S. Bashir and M.-S. Alouini, "Adaptive acquisition schemes for photon-limited free-space optical communications," *IEEE Trans. Commun.* 69(1), 416–428 (2021).** doi:10.1109/TCOMM.2020.3027886. arXiv:2001.04010. **[V-full, §§II–IV re-read this session]**
- **Problem:** spiral / adaptive-spiral / shotgun acquisition when the per-dwell P_D is low (photon-limited, Poisson likelihood-ratio test).
- **Equations:**
  - each dwell of fixed duration T_d gives an independent detection with P_D(λ_s, λ_n, threshold);
  - the transmit power is spread over the beam, P_s = λ_s·π·ρ². So **a wider beam (bigger swath) lowers per-dwell SNR**: a swath–SNR coupling.
  - Spiral optimality for a Rayleigh prior holds when P_D is high. The adaptive spiral re-scans high-mass sub-regions, and the shotgun is random.
- **Assumptions:** per-dwell independence; fixed dwell time; P_D independent of scan speed.
- **Evidence:** analytic + Monte Carlo.
- **Reusable:** the high-P_D vs low-P_D regime split. With the smear tolerance in place, OptiTrack's per-frame P_D of a visible beacon is ≈ 1 (see (d)), so the plain sweep is right.
- **Not transferable:**
  - The dwell is fixed, so there is no speed–detectability coupling. Scan speed does not enter P_D.
  - Bashir couples swath to SNR; OptiTrack's coupling is speed to SNR / shape.

**B5. D. Campos, V. Méndez and F. Bartumeus, "Optimal intermittence in search strategies under speed-selective target detection," *Phys. Rev. Lett.* 108, 028102 (2012).** doi:10.1103/PhysRevLett.108.028102. **[V-abs]**
- **Problem:** random search in which the detection probability on passing over a target is conditioned on the searcher's speed (it falls with speed).
- **Result (SOURCE-REPORTED):** speed-selective detection makes an optimal level of intermittence emerge: alternate fast relocation with slow detection phases.
- **Evidence:** analytic / stochastic model.
- **Reusable:**
  - the exact mechanism class "P_d falls with speed ⇒ an optimal speed or speed schedule exists", named in statistical physics and foraging theory;
  - the intermittent (fast-relocate / slow-look) result is the continuous-speed analogue of step-stare.
- **Not transferable:** random (Lévy/Brownian) search in an unbounded medium, not a planned coverage path over a finite screen.

**B6. J. Coleman and O. Morales-Ponce, "Linear search with probabilistic detection and variable speeds," arXiv:2505.09429 (2025).** **[V-abs; preprint]**
- **Problem:** an agent searching a line can move at speed 1 (detects with probability p) or at a slower speed v (detects surely).
- **Method:** competitive-ratio algorithms.
- **Reusable:** another explicit statement that the speed/detectability choice is a recognised search-theory problem.
- **Not transferable:** worst-case competitive analysis on a line, not expected time over a 2-D region.

**B7. F. Bourgault, T. Furukawa and H. F. Durrant-Whyte, "Coordinated decentralized search for a lost target in a Bayesian world," IROS 2003.** doi:10.1109/IROS.2003.1250604. **[V-bib; prior report ref 42]**
- **Also cited:** L. Lanča, K. Jakac and S. Ivić, "Model predictive altitude and velocity control in ergodic potential field directed multi-UAV search," arXiv:2401.02899, *IEEE Trans. Robot.* (2025). doi:10.1109/TRO.2025.3645884 (arXiv record). **[V-abs]** It co-optimises UAV altitude *and velocity* along ergodic search routes against sensing characteristics.
- **Reusable:** Bayesian / ergodic search with speed as a control variable is published robotics. A "belief map with speed-dependent sensing" is not new.

### C. Uncertainty-driven acquisition

**C1. G. Hechenblaikner, "Probabilistic model to spatially acquire optical links in space under the influence of band-limited beam jitter," *Appl. Opt.* 62(6), 1582 (2023).** doi:10.1364/AO.481093 (prior report). arXiv:2302.09080. **[V-full via the arXiv HTML; equations read through a summarising fetch]**
- **Problem:** the optimal spiral track width under band-limited jitter, including repeated scans.
- **Equations:**
  - single-scan mean time T_1s = 2πσ_uc²/(D_t·γ);
  - mean time over repeated scans **T_ms = T_1s·[1 + (F²/2)·P_fail/(1 − P_fail)]**, with F the ratio of scan radius to σ_uc;
  - P_fail rises steeply with D_t and falls with γ (jitter correlation between tracks).
  - The optimum D_t is found **for each fixed γ**: T_ms,min = 1.13 s at γ = 10 mrad/s, 0.08 s at 100 mrad/s (SOURCE-REPORTED).
- **Assumptions:** hard-sphere detection with a fixed radius R_d (no integration-time or energy effect in this paper); Gaussian prior; band-limited jitter.
- **Evidence:** analytic + Monte Carlo (6×10⁴–10⁵ runs per point). No experiment.
- **Reusable:** the "coverage gain vs failure-and-rescan penalty" objective. It is the template for any OptiTrack lane-pitch or tolerance optimisation over a finite search region with a coverage ceiling.
- **Not transferable:**
  - here faster scanning *helps* detection through jitter correlation, which has no OptiTrack analogue;
  - γ itself is not optimised in this paper.

**C2. X. Li, S. Yu, J. Ma and L. Tan, "Analytical expression and optimization of spatial acquisition for intersatellite optical communications," *Opt. Express* 19(3), 2381–2390 (2011).** doi:10.1364/OE.19.002381 (Crossref). **[V-bib; its multi-scan expressions were read as restated in C3 and D1]**
- The source of the multi-scan mean acquisition time used in C1, C3 and D1 (T_U = π·U²/(v·d) for a full spiral of pitch d over a field of uncertainty of radius U).
- Prior report ref [34].

**C3. S. Yang and X. Li, "SNR-based beaconless multi-scan link acquisition model with vibration for LEO-to-ground laser communication," *Appl. Phys. B* 130, 77 (2024).** doi:10.1007/s00340-024-08213-0 (Crossref). arXiv:2308.05758. **[V-full, §§1–2 read]**
- **Problem:** acquisition time with an SNR threshold, not a geometric divergence threshold, at fixed transmit power under vibration and turbulence.
- **Equations:**
  - single-scan time t_S = π·ρ_r²/(v·d);
  - multi-scan expectation T_M = T_S/P_U + (1/P_S − 1)·(T_U + T_a), with reset time T_a.
  - Divergence, pitch and field of uncertainty are optimised. The scanning speed v enters only as 1/v.
- **Evidence:** analytic + Monte Carlo.
- **Reusable:**
  - the "SNR threshold instead of geometric threshold" framing;
  - an explicit reset / turnaround term T_a, analogous to OptiTrack's lane turns and the cold-pass restart.
- **Not transferable:** v does not affect SNR here. D1 notes the same gap ("did not consider the energy accumulation during the beam scanning process").

### D. Acquisition with scan speed coupled to detection (lasercom, the closest prior formulations)

> D is not a brief topic letter. It groups the papers that bear most directly on the slew–observability question in (d).

**D1. M. Zhao, J. Shen, J. Wang, P. Li, R. Gao and Z. Luo, "Parameter design for inter-satellite laser link acquisition under weak light conditions," *Remote Sens.* 17(5), 738 (2025).** doi:10.3390/rs17050738 (Crossref). **[V-full, read on mdpi.com]**
- **Problem:** Taiji / LISA-like acquisition. The beam scans an uncertainty cone and the receiving acquisition camera must integrate enough photoelectrons in one integration window to centroid to 0.1 px.
- **Equations (OptiTrack notation):**
  - Photoelectrons collected while a Gaussian beam of waist w0 sweeps past at speed v_t are S_sig ∝ (P0·Q_e/(hν·v_t))·exp(−2x²/w0²)·∫exp(−2y²/w0²)dy over the integration window. **The collected signal falls as 1/v_t.**
  - Setting S_sig = N_s,min (the threshold set by centroid accuracy) gives a **speed-dependent maximum acquisition radius R_m(v_t, t_int)** (their Eq. 18). It is the lasercom analogue of a speed-dependent sweep width.
  - The number of independent integration windows during one pass, k_s, falls with v_t and is corrected for jitter correlation (their Eq. 19). The per-track miss probability is raised to k_s (Eq. 20).
  - Mean time over repeated scans T_ms = T_1s + [P_lost/(1 − P_lost)]·T_uc, with T_1s ∝ 1/(D_t·v_t).
  - **(v_t, D_t) are chosen jointly by minimising T_ms** at a fixed integration time of 800 ms (chosen from measured camera noise).
- **Result (SOURCE-REPORTED):** v_t = 3.31 µrad/s, D_t = 0.87 µrad, T_ms = 223.77 s. The authors stress that P_fail "varies significantly with scanning speed" once a photoelectron threshold is introduced.
- **Assumptions:**
  - the target (receiving SC) is uniform between tracks;
  - Gaussian beam and jitter;
  - integration time fixed;
  - SNR / photoelectron threshold detection.
- **Evidence:** analytic + Monte Carlo; camera noise measured on the real sensor (Tekwin SH640). No closed-loop acquisition experiment.
- **Reusable (closest structural match to OptiTrack's tradeoff):**
  - speed lowers per-pass detection (radius and number of looks);
  - speed raises coverage rate;
  - the optimum is found by minimising the expected acquisition time including rescans.
- **Not transferable:**
  - the moving thing is the transmitted beam sweeping a staring receiver, not a camera whose own slew smears the image;
  - the detection test is a photon threshold, not a shape / geometry gate;
  - integration time is fixed rather than a frame-rate-quantised video exposure;
  - there is no actuator rate ceiling in the optimum (the scan speed is limited by spacecraft attitude, which they note).

**D2. G. Hechenblaikner, S. Delchambre and T. Ziegler, "Optical link acquisition for the LISA mission with in-field pointing architecture," *Opt. Laser Technol.* 161, 109213 (2023).** doi:10.1016/j.optlastec.2023.109213 (Crossref). arXiv:2302.12109. **[V-full, §§3.2–3.6 read]**
- **Problem:** spiral acquisition with a fast pointing mirror. Scan speed (0.2–500 µrad/s) and detector integration time are varied over orders of magnitude, with a realistic detector SNR model.
- **Equations:**
  - acquisition-sensor SNR = S·Q_e/√(S·Q_e + N_pix·t_int·(N_r²·f_s + S_sl·Q_e + D_dark));
  - collected signal S = (P_max/(hν·γ))·∫₀^{γ·t_int} F(R_d, y) dy, which defines the **detection radius R_d(γ, t_int)** for SNR = 40;
  - **the optimal integration time satisfies γ·t_int ≈ R_d/3**. That is: *the beam may move about one third of the detection radius during one integration*;
  - so t_int is scaled as 1/γ when γ changes, and **R_d still shrinks by almost a factor 2 (3.3 → 1.8 µrad) from 1 to 500 µrad/s**;
  - the track width is re-chosen per γ, and T_ms(γ) is evaluated with the C1 formula.
- **Result (SOURCE-REPORTED):** T_ms falls from 240 s to 1.8 s between 1 and 200 µrad/s. Beyond that it no longer matters, because light-time constants (3 × 16.7 s) dominate.
- **Evidence:** analytic + Monte Carlo (4×10⁴–2×10⁵ per point). No experiment.
- **Reusable:**
  - (i) the **motion-per-integration ≈ fraction-of-spot rule** (γ·t_int ≈ R_d/3). It is the lasercom twin of the star-tracker effective exposure (L2) and of OptiTrack's smear-vs-beacon-size condition;
  - (ii) the explicit demonstration that detection radius falls with scan speed even with optimal integration;
  - (iii) the observation that in that regime the coverage benefit dominates, so the time optimum sits at high speed where fixed overheads take over. That is the same structure as OptiTrack's "optimum at the actuator limit" (see (d)).
- **Not transferable:** the beam-sweeps-receiver geometry; the strong benefit from jitter correlation at high γ; the light-time overheads.

**D3. G. Hechenblaikner, "Impact of spectral noise shape and correlations of laser beam jitter on acquiring optical links in space," *Appl. Opt.* 61(3), 710–720 (2022).** doi:10.1364/AO.447209 (arXiv record). arXiv:2202.01976. **[V-full, §§2, 4 and 6 read]**
- **Problem:** how jitter spectrum, detector integration time, detection radius and scan speed set P_fail.
- **Equations:**
  - energy accumulated during one integration window as the beam passes at lateral offset R_d: E_acc = (A_ap·T_l·P0/(γ·w·√(2π)))·exp(−2R_d²/w²)·erf(√2·γ·T_int/w). It is **∝ 1/γ** for long windows;
  - for a later window n the detection radius is smaller (R_d2 = 0.74·R_d);
  - the "hard-sphere model" is the T_int → 0 limit;
  - a critical jitter frequency f_crit = γ/(4R_d) separates correlated from uncorrelated integration windows;
  - a minimum scan speed γ_min exploits correlation between tracks.
- **Evidence:** analytic + Monte Carlo.
- **Reusable:**
  - the explicit integration-time × scan-speed energy model, the physical origin of "detection radius depends on speed";
  - the warning that the hard-sphere model (OptiTrack's hard geometry gate is one) misses energy effects.
- **Not transferable:** the correlation-benefit results; beam-jitter spectra.

### L. Point-source detection under image motion (star trackers, trailing loss, streaks, IRST)

**L1. X. Wei, W. Tan, J. Li and G. Zhang, "Exposure time optimization for highly dynamic star trackers," *Sensors* 14(3), 4914–4931 (2014).** doi:10.3390/s140304914 (PMC page). **[V-full; PMC full text read through a summarising fetch; equations and numbers below were confirmed there]**
- **Problem:** choose the exposure of a star tracker rotating at ω so that star detection sensitivity and centroid accuracy are best.
- **Equations:**
  - trail length l = f·ω·T_e/d_pix (in OptiTrack terms, s = k·v·E);
  - the dynamic spot is the time-integral of the static Gaussian PSF along the trail;
  - detection requires SNR ≥ V_sn;
  - increasing T_e first raises per-pixel energy, then spreads it over more pixels. **A critical exposure exists and decreases roughly as 1/ω.**
- **Results (SOURCE-REPORTED):** limiting magnitude 6.38 / 5.65 / 4.91 at 1 / 2 / 4 °/s; optimal exposure about 30 ms at 1 °/s and 20 ms at 2 °/s in night-sky tests.
- **Evidence:** analytic model + simulation + **night-sky experiment** (Xinglong Observatory).
- **Reusable:**
  - the "detection sensitivity vs angular rate" curve;
  - the result that beyond the critical exposure, *longer exposure buys nothing* under motion.
- **Not transferable:**
  - stars are dim and photon-limited; OptiTrack's beacon is bright;
  - its loss is mostly a *shape-gate* (algorithm) loss, not a photon loss (see (d)).

**L2. J. Yan, J. Jiang and G. Zhang, "Dynamic imaging model and parameter optimization for a star tracker," *Opt. Express* 24(6), 5961 (2016).** doi:10.1364/OE.24.005961 (Crossref). **[V-full, read on opg.optica.org]**
- **Problem:** an analytic pixel-level model of a smeared star (the "line-segment spread function", LSSF) and the exposure and PSF radius that minimise centroid error.
- **Equations:**
  - a streak is the static PSF across the motion, convolved with the LSSF along it;
  - **the streak's peak intensity at fixed exposure is ∝ 1/v**. As T → ∞ it tends to a limit set by the PSF radius ρ, reaching 95.4 % of the limit when the smear equals 4ρ;
  - so an **effective exposure T_e = 4ρ/v** is defined, beyond which detection does not improve;
  - optimal smear length for centroiding: L_o between two analytic bounds, e.g. 4.28 px at 1 °/s;
  - optimal exposure T_o = L_o/v, bounded by 1/fps.
- **Evidence:** analytic + Monte Carlo + **night-sky turntable experiment at 1 and 2 °/s** (optimal smear 4.24 and 5.65 px measured, against 4.28 / 5.03 predicted).
- **Reusable:**
  - (i) peak ∝ 1/v at fixed exposure. For OptiTrack's box beacon the continuous analogue is peak = A₀·min(1, w/s);
  - (ii) "smear beyond a few PSF widths is useless for detection";
  - (iii) the frame-rate bound on exposure.
- **Not transferable:** sub-pixel centroid optimisation of dim stars. OptiTrack's PS centroid budget is 10 px.

**L3. R. L. Jones, C. T. Slater, J. Moeyens et al., "The Large Synoptic Survey Telescope as a Near-Earth Object discovery machine," *Icarus* 303, 181–202 (2018).** doi:10.1016/j.icarus.2017.11.033 (Crossref). arXiv:1711.10621. **[V-full, the trailing-loss section and the survey-strategy variants]**
- **Problem:** NEO discovery yield of LSST, including losses for objects trailed during a 30 s visit.
- **Trailing loss has two parts, which they separate explicitly:**
  - (i) **SNR loss**, irreversible: more background pixels in the footprint;
  - (ii) **detection (algorithm) loss**: a point-source matched filter is used on a trailed object, which better software can recover.
- **Equations:**
  - both fit Δm = −1.25·log₁₀(1 + a·x²/(1 + b·x)), with x = v·T_exp/(24·θ) (v in °/day, T_exp in s, θ the seeing FWHM);
  - SNR loss: a = 0.67, b = 1.16. Cumulative loss with detection: a = 0.42, b = 0;
  - P_detect = logistic in (m − m5_trailed).
- **Survey trade (SOURCE-REPORTED):**
  - longer visits reach fainter magnitudes, but the gain is cancelled by larger trailing losses and fewer revisits;
  - 60 s ecliptic visits slightly *reduce* completeness unless trailed-source detection is improved.
- **Evidence:** simulation with an empirically calibrated loss model.
- **Reusable (the key conceptual import):**
  - OptiTrack's strict-gate failure is a **detection-algorithm trailing loss**: the shape gate is matched to the unsmeared square;
  - the derived smear tolerance is the analogue of "detect with a trailed-PSF filter". It recovers that loss and leaves the SNR loss.
  - The 5.27 s improvement in Phase 4A is a recovered algorithm loss, not a physics gain.
- **Not transferable:** the numeric fit coefficients (seeing-limited Gaussian PSF, background-limited sky).

**L4. G. Nir, B. Zackay and E. O. Ofek, "Optimal and efficient streak detection in astronomical images," *Astron. J.* 156, 229 (2018).** doi:10.3847/1538-3881/aaddff (arXiv record). arXiv:1806.04204. **[V-abs]**
- **Problem:** optimal detection of streaks of unknown position and angle.
- **Method:** cross-correlate with a line template broadened by the PSF, which is the matched filter for a streak in white noise. A fast Radon transform makes it N²·log N.
- **Evidence:** simulation (recovers the theoretical SNR) + real images (LEO and GPS satellite streaks).
- **Reusable:** if OptiTrack ever needs smear handling at low SNR (PS-max σ 20 DN), the principled replacement for a widened geometry gate is a **streak-matched detector along the known slew direction**. The slew direction and length are *known* from the commanded rate, which removes the angle search.
- **Not transferable:** full-image Radon search is unnecessary when the smear vector is known.

**L5. R. G. Driggers, C. E. Halford, M. J. Theisen, D. M. Gaudiosi, S. C. Olson and G. D. Tener, "Staring array infrared search and track performance with dither and stare step," *Opt. Eng.* 57(5), 053101 (2018).** doi:10.1117/1.OE.57.5.053101 (Crossref). **[V-abs]**
- **Problem:** SNR of staring IRST in basic-stare, dither and stare-step modes, compared with scanned TDI systems (large field of regard, low revisit).
- **Evidence:** analytic SNR modelling.
- **Reusable:** step-stare (stop, then expose) is the standard EO answer to scan smear. It is the IRST name for "slow down (or stop) while the shutter is open".
- **Not transferable:** IR undersampled point targets; no search-time optimisation in the abstract.

**L6. Other star-tracker smear sources, [V-bib] only (context, not evidence):**
- C. C. Liebe, "Accuracy performance of star trackers – a tutorial," *IEEE TAES* 38(2), 587–599 (2002), doi:10.1109/TAES.2002.1008988;
- J. Shen, G. Zhang and X. Wei, "Simulation analysis of dynamic working performance for star trackers," *JOSA A* 27(12), 2638 (2010), doi:10.1364/JOSAA.27.002638;
- T. Sun, F. Xing, Z. You, X. Wang and B. Li, "Smearing model and restoration of star image under conditions of variable angular velocity and long exposure time," *Opt. Express* 22(5), 6009 (2014), doi:10.1364/OE.22.006009;
- M. Shao et al., "Finding very small near-Earth asteroids using synthetic tracking," *ApJ* 782, 1 (2014), doi:10.1088/0004-637X/782/1/1. Shift-and-add along a hypothesised velocity: the track-before-detect answer to trailing loss.

### M. Actuator-limited and time-optimal coverage

**M1. S. Tankasala, C. Pehlivanturk and M. Pryor, "Near minimum time trajectory planning for surveying using UAVs," ICUAS 2022, pp. 873–880.** doi:10.1109/ICUAS54217.2022.9836132 (Crossref). arXiv:2202.11297. **[V-full, §§I–III]**
- **Problem:** the minimum-time trajectory through a given survey waypoint sequence with a quadrotor's bounded acceleration and velocity.
- **Key element:** a **motion-blur speed bound at image-capture waypoints**, v_blur = ρ/(G_x·T_s) (ρ = allowed blur in px, G_x = px per m, T_s = shutter time). It is imposed as ‖v(t_i)‖ ≤ v_blur only *at capture instants*, so the vehicle may fly faster between captures. The bound becomes redundant when v_blur exceeds the vehicle's own speed limits.
- **Method:** discrete NLP with an SOCP relaxation.
- **Evidence:** simulation + flight experiment.
- **Reusable (direct analogue of OptiTrack's two constraints):**
  - **minimise coverage time subject to v ≤ actuator limit and smear(v) ≤ tolerance**;
  - the variant of applying the smear bound only when a frame is exposed, i.e. continuous step-stare.
- **Not transferable:**
  - fixed waypoint order;
  - point-mass quadrotor dynamics;
  - photogrammetric (not detection) quality criterion;
  - no probability of detection.

**M2. S. Bochkarev and S. L. Smith, "On minimizing turns in robot coverage path planning," IEEE CASE 2016, pp. 1237–1242.** doi:10.1109/COASE.2016.7743548 (Crossref). **[V-bib]**
- **Also cited:** E. Galceran and M. Carreras, "A survey on coverage path planning for robotics," *Robot. Auton. Syst.* 61(12), 1258–1276 (2013), doi:10.1016/j.robot.2013.09.004. **[V-bib]**
- Standard sources for boustrophedon (lawnmower) coverage and turn minimisation, where turns cost time under acceleration limits.
- Cited only to mark lawnmower / boustrophedon planning, sweep orientation and turn-cost minimisation as standard.

### N. Coarse-to-fine acquisition (wide-FOV acquisition + narrow tracking)

**N1. Y. Kaymak, R. Rojas-Cessa, J. Feng, N. Ansari, M. Zhou and T. Zhang, "A survey on acquisition, tracking, and pointing mechanisms for mobile free-space optical communications," *IEEE Commun. Surveys Tuts.* 20(2), 1104–1123 (2018).** doi:10.1109/COMST.2018.2804323. **[V-full per the prior report (ref 3); not re-read here]**
- The standard survey of mobile FSO ATP: gimbal + wide-FOV camera for coarse acquisition, then QPD / FSM fine tracking.
- **Also cited:** R. Abdelfatah, N. Alshaer and T. Ismail, "A review on pointing, acquisition, and tracking approaches in UAV-based FSO communication systems," *Opt. Quantum Electron.* 54 (2022), doi:10.1007/s11082-022-03968-2. **[V-bib]**
- **Reusable:** the wide-FOV camera for coarse acquisition + narrow sensor for fine tracking architecture is the standard; OptiTrack *is* the coarse stage.

**N2. J. Wang, Z. Su, B. Li, W. Zheng and H. Gao, "High-accuracy pointing and sub-second acquisition in a space optical communication terminal with ground-based verification method," *Opt. Laser Technol.* 193, 114313 (2026).** doi:10.1016/j.optlastec.2025.114313 (arXiv record). arXiv:2508.08950. **[V-abs]**
- **Result (SOURCE-REPORTED, field experiment):** open-loop pointing error 2070 → 120 µrad after a stellar-calibrated error model; acquisition 0.908 s on average, all trials < 1 s.
- **Reusable:** sub-second acquisition comes from shrinking the uncertainty region by calibration *before* search, not from a cleverer search. That bears on OptiTrack's ≤ 2 s ceiling (45 % at 5 °/s for a blind search).
- **Not transferable:** space-terminal hardware and stellar calibration.

### O. Multi-target acquisition and designated-target identification

**O1. Z. Wang, Y. Ng, J. Henderson and R. Mahony, "Smart visual beacons with asynchronous optical communications using event cameras," arXiv:2208.01710 (2022).** **[V-abs; preprint, venue not confirmed]**
- **Problem:** identifying and decoding modulated LED beacons with an event camera; up to 4 kbps indoors and 500 bps lossless at 100 m in sunlight (SOURCE-REPORTED).
- **Reusable:** designated-beacon identity by temporal modulation is standard. Frame cameras limit the code rate to below the Nyquist rate (≤ 15 Hz at 30 fps), so an ID code costs several frames, i.e. acquisition time.
- **Not transferable:** event cameras as a sensor swap (already judged not novel in the brief).

**O2. Identity-by-geometry.** No primary source was opened for designated-target identification by shape or size alone (depth stated in (a)). The OptiTrack identity gate (`REJECT_IMPLAUSIBLE`, physical plausibility) is covered by other Phase 4B strands.

### Robotics: blur-aware perception (supports L and M)

**R1. X. Wu, S. Chen, K. Sreenath and M. W. Mueller, "Perception-aware receding horizon trajectory planning for multicopters with visual-inertial odometry," *IEEE Access* 10, 87911–87922 (2022).** doi:10.1109/ACCESS.2022.3200342 (Crossref). **[V-full in part: abstract, the blur model section and the experiment discussion]**
- **Problem:** choose among sampled trajectories by speed-to-goal and perception quality.
- **Blur model:** a feature becomes a line of length t_exp·|image velocity|, which inflates its measurement uncertainty. So the planner automatically flies less aggressively when exposure is long (low light).
- **Evidence:** simulation + indoor and outdoor flights (e.g. 0.5 ms exposure outdoors made blur small).
- **Reusable:** "speed vs perception quality, with exposure as the coupling parameter, traded in the planner objective" is published robotics.
- **Not transferable:** VIO feature tracking, not single-beacon detection.

**R2. L. Lanča, M. Mališa, K. Jakac and S. Ivić, "Optimal flight speed and height parameters for computer vision detection in UAV search," *Drones* 9(9), 595 (2025).** doi:10.3390/drones9090595 (Crossref). **[V-full, read on mdpi.com; equation images were not rendered in the text extraction, so formulas are described, not transcribed]**
- **Problem:** choose UAV search speed and ground sampling distance (GSD) to maximise the YOLO-detection-weighted coverage rate.
- **Method:**
  - covered-area rate ȧ(v, GSD) from camera geometry and capture interval Δt;
  - detection confidence c(v, GSD) by quadratic regression on 35,410 annotated targets in 4,468 real images (0–10.7 m/s);
  - **effective coverage = ȧ × c**, maximised;
  - coverage saturates when v·Δt exceeds the image length (frame-interval quantisation): faster flight then only degrades detection.
- **Result (SOURCE-REPORTED):** optimum ≈ 5.5 m/s and 1.4–1.8 cm/px. A longer capture interval shifts the optimum to lower speed.
- **Evidence:** **experimental** (real flights) + regression + analytic coverage model.
- **Reusable (very close in form):**
  - J(v) = coverage rate(v) × P_d(v), with motion blur as the stated mechanism of P_d's fall;
  - the frame-interval saturation condition. It is OptiTrack's frame-rate-quantised dwell: N(v) = F_along·f/v frames per pass, and gaps appear if v/f > F_along.
- **Not transferable:**
  - the confidence regression is detector- and target-specific;
  - consecutive frames are treated as near-duplicates, not as M-of-N looks;
  - no actuator limit enters the optimum;
  - "confidence" is not a calibrated probability.

### Radar and survey cadence (support for (d))

**S1. J. D. Mallett and L. E. Brennan, "Cumulative probability of detection for targets approaching a uniformly scanning search radar," *Proc. IEEE* 51(4), 596–601 (1963).** doi:10.1109/PROC.1963.2207 (Crossref). Correction doi:10.1109/PROC.1964.3053. **[V-full: the free RAND memorandum RM-3095-PR (Apr. 1962) read, Summary and §§I–III]**
- **Problem:** the probability that an approaching target is detected at least once by a given range, for a radar scanning uniformly with frame time T_f.
- **Mechanism (their Eq. 3–5):**
  - with a fixed search solid angle, the dwell (coherent integration time) per beam position is ∝ T_f. So **a longer frame time (slower scan) raises per-look SNR but lowers the number of looks** before the target arrives;
  - cumulative P_c is the average over the frame of 1 − Π(1 − p(per-look SNR));
  - "there is an optimum value" of the normalised frame time, tabulated against the desired P_c for three Swerling cases.
- **Evidence:** analytic / numerical.
- **Reusable:** this is the **earliest primary source found for "scan rate trades looks against per-look detectability, with an interior optimum"**. In radar the per-look loss is *time-on-target*; in OptiTrack it is smear. For a trailed beacon these are the same quantity: the time the image dwells on one beacon footprint is ≈ w/(k·v) once s > w.
- **Not transferable:**
  - in radar the energy per look scales with dwell, whereas OptiTrack's exposure is fixed per frame (only its distribution over pixels changes);
  - the objective is detection by a range, not time-to-acquire in a bounded region.

**S2. D.-S. Jang, H.-L. Choi and J.-E. Roh, "Search optimization for minimum load under detection performance constraints in multi-function phased array radars," *Aerosp. Sci. Technol.* 40, 86–95 (2015).** doi:10.1016/j.ast.2014.10.005 (Crossref); arXiv:1308.2272. **[V-bib]**
- **Also cited:** E. Grossi, M. Lops and L. Venturino, "Design of transmit beamwidth and dwell time under K-distributed clutter and Gaussian noise," *IEEE TAES* 54(5), 2437–2447 (2018), doi:10.1109/TAES.2018.2818598. **[V-bib]**
- Modern radar dwell / revisit / beamwidth optimisation under cumulative-detection constraints (title-level; not read).
- Cited to show the frame-time / dwell / swath optimisation lineage continues.

---

## (c) Prior art for ordinary techniques: standard, never to be called novel

| Technique in OptiTrack | Standard source(s) | Status |
|---|---|---|
| Archimedean / constant-linear-velocity spiral search; spiral optimal for a centred Rayleigh prior at high P_d | Li et al. 2011 (C2); Hechenblaikner 2021 (A1: closed-form exponential CDF); Bashir & Alouini 2021 (B4); CLV spirals in scanning optics (A5) | standard |
| Raster / lawnmower / boustrophedon coverage; choosing lane orientation and start corner; turn-cost minimisation | Galceran & Carreras 2013; Bochkarev & Smith 2016 (M2); lasercom raster scans (Wang–Kahn–Lau 2002, prior report [38]) | standard |
| Square-spiral, hexagonal, honeycomb, rose, Lissajous, segmented scans | Skryja & Barcik 2024; Jia et al. 2023; Khalid et al. 2025 (A2–A4) | standard; pattern gains of 3–20 % are ordinary |
| Swept-coverage bound A(T) ≤ A_fov + D·v·T; "effort = sweep width × speed × time" | Koopman (B2); USCG Theory of Search Z = W·V·T (B1) | standard (Koopman) |
| Random-search law P = 1 − exp(−W·v·t/A) | Koopman; B1 §5.4 | standard |
| Stone optimal allocation of effort; greedy "prior mass swept per unit time" planner (`greedy` arm) | Koopman Part III 1957; Stone 1975; Stone–Royset–Washburn 2016 (B3) | standard |
| Bayesian / belief-map / ergodic search; posterior-centred warm search | Bourgault et al. 2003 (B7); Lanča–Jakac–Ivić TRO 2025; prior report [41], [42] | standard (and already listed as not novel in the brief) |
| Multi-scan mean time with rescan penalty, T_ms = T_1s + [P/(1 − P)]·T_full | Li et al. 2011; Hechenblaikner 2023 (C1); Zhao et al. 2025 (D1); Yang & Li 2024 (C3) | standard |
| Detection radius / sweep width that shrinks with scan speed; integration-time choice "motion per integration ≈ fraction of spot" | Hechenblaikner 2022 / 2023 (D2, D3); Zhao et al. 2025 (D1) | standard in lasercom acquisition |
| Optimal exposure under angular rate; peak ∝ 1/v; effective exposure ≈ (few PSF widths)/v | Wei et al. 2014; Yan et al. 2016 (L1, L2); Liebe 2002 | standard in star trackers |
| Trailing loss = SNR loss + detection-algorithm loss; trailed-PSF / streak-matched detection | Jones et al. 2018 (L3); Nir et al. 2018 (L4); Shao et al. 2014 | standard in asteroid surveys |
| Step-stare (stop while exposing) vs continuous scan | Driggers et al. 2018 (L5); Tankasala et al. 2022 (blur bound only at capture instants, M1) | standard |
| A motion-blur speed bound in a time-optimal coverage plan | Tankasala et al. 2022 (M1) | standard (robotics / UAV survey) |
| Speed chosen to maximise detection-weighted coverage, with blur as the cause | Lanča et al. 2025 (R2); Wu et al. 2022 (R1) | published, experimental |
| Look count vs per-look detectability → optimal scan / frame time | Mallett & Brennan 1962/63 (S1); radar dwell / revisit literature (S2) | standard (radar since 1962) |
| Wide-FOV acquisition camera + narrow fine sensor (coarse-to-fine) | Kaymak et al. 2018 (N1); Abdelfatah et al. 2022 | standard architecture |
| Beacon identity by temporal modulation (blink codes) | O1 and the optical-camera-communication literature | standard |
| Shrinking the uncertainty region (calibration, prior) before search to get sub-second acquisition | Wang et al. 2026 (N2) | standard engineering |

---

## (d) The acquisition slew–observability tradeoff

### d.1 The OptiTrack formulation, restated

**Speed benefit.** A faster slew v sweeps new ground faster: Q₀(v) = F_⊥·v_flown deg²/s.

**Observability penalty.** A faster slew smears the beacon during the exposure, s(v) = η·(v_flown + r_t)·k/f. The detector then accepts fewer frames. The candidate formulation is:

> v* = argmax over v of E[P_acq per unit time], subject to v ≤ v_act and a smear-based detection constraint.

### d.2 Closest prior formulations, side by side

Notation is mapped to OptiTrack symbols. "Same" and "different" are judged against d.1.

**Evidence type of each source:**

| Source | Evidence |
|---|---|
| Koopman sweep rate (B1, B2) | analytic |
| Mallett & Brennan 1962/63 (S1) | analytic / numerical |
| Hechenblaikner–Delchambre–Ziegler 2023 (D2) | analytic + Monte Carlo |
| Zhao et al. 2025 (D1) | analytic + Monte Carlo; camera noise measured |
| Lanča et al. 2025 (R2) | experimental (35k real targets) + regression |
| Tankasala et al. 2022 (M1) | optimisation + flight test |
| Wei 2014 / Yan 2016 (L1, L2) | analytic + simulation + night-sky experiments |
| Jones et al. 2018 (L3) | simulation, empirical loss fit |

**Objective:**

| Source | Objective |
|---|---|
| B1, B2 | maximise effective sweep rate Q(v) = W(v)·v; POD = 1 − exp(−Q·t/A) |
| S1 | maximise the range at which cumulative P_c reaches a target value, over frame time T_f |
| D2 | minimise mean multi-scan time T_ms(γ, D_t) |
| D1 | minimise T_ms(v_t, D_t) |
| R2 | maximise effective coverage = ȧ(v, GSD) × c(v, GSD) |
| M1 | minimise coverage time |
| L1, L2 | maximise detection sensitivity / minimise centroid error over exposure |
| L3 | discovery yield vs exposure and cadence |

**How speed helps coverage:**

| Source | Mechanism |
|---|---|
| B1, B2 | Q ∝ v |
| S1 | more looks per approach as T_f falls |
| D2 | T_1s ∝ 1/γ |
| D1 | T_1s ∝ 1/v_t |
| R2 | ȧ ∝ v, saturating when v·Δt exceeds the image length |
| M1 | time ∝ path length / v |
| L1, L2 | (exposure, not speed, is optimised) |
| L3 | shorter exposures cover more sky |

**How speed hurts observability:**

| Source | Mechanism |
|---|---|
| B1, B2 | W(v) speed-dependent; inverse-cube W ∝ v^(−1/2), so Q ∝ √v and no interior optimum without extra degradation |
| S1 | dwell (energy) per look ∝ T_f: faster scan, lower per-look SNR |
| D2 | collected energy ∝ 1/γ, so R_d(γ) shrinks (×0.55 over 1→500 µrad/s) even with t_int ∝ 1/γ |
| D1 | photoelectrons ∝ 1/v_t, so R_m(v_t) shrinks; fewer windows k_s |
| R2 | motion blur (fixed exposure): c falls with v |
| M1 | hard bound: blur ≤ ρ px at capture, v ≤ ρ/(G_x·T_s) |
| L1, L2 | peak ∝ 1/v at fixed exposure; beyond T_e = 4ρ/v exposure buys nothing |
| L3 | trailing loss Δm(v·T_exp/θ): SNR part + detection-algorithm part |

**Detection model:**

| Source | Model |
|---|---|
| B1, B2 | glimpse rate γ(r) or definite range |
| S1 | Swerling P_d per look, independent looks |
| D2 | SNR ≥ 40 on accumulated photons |
| D1 | photoelectron threshold from centroid accuracy |
| R2 | YOLO confidence (empirical) |
| M1 | none (photogrammetry quality) |
| L1, L2 | SNR threshold / centroid error |
| L3 | logistic in m − m5 |

**Actuator ceiling and finite region:**

| Source | Treatment |
|---|---|
| B1, B2 | no actuator limit; region A |
| S1 | none; approach geometry |
| D2 | γ range swept; spiral over σ_uc; light-time constants |
| D1 | v_t limited by spacecraft attitude (noted, not modelled); spiral over the cone |
| R2 | none; open area |
| M1 | yes (v, a bounds); fixed waypoints |
| L1, L2 | none |
| L3 | n/a |

**Frame / look quantisation:**

| Source | Treatment |
|---|---|
| B1, B2 | continuous |
| S1 | discrete scans (looks) |
| D2 | integration windows per pass |
| D1 | k_s windows per pass, with correlation correction |
| R2 | capture interval Δt saturation |
| M1 | capture instants |
| L1, L2 | exposure ≤ 1/fps |
| L3 | visit cadence |

**What is the same as OptiTrack:**

| Source | Same |
|---|---|
| B1, B2 | the objective W(v)·v is exactly d.1's "probability per unit time" |
| S1 | the full tradeoff structure (looks vs per-look detectability) with an interior optimum |
| D2 | speed lowers per-pass detectability; integration matched to motion; expected-time objective |
| D1 | all three ingredients (coverage ∝ v, detectability falls with v, expected-time objective with rescans), optimised jointly with pitch |
| R2 | camera-motion blur as the mechanism; product objective; optimum speed exists |
| M1 | the two constraints v ≤ v_act and smear ≤ tolerance in a coverage-time minimisation |
| L1, L2 | the smear-vs-detectability physics (OptiTrack's penalty side) |
| L3 | the decomposition that explains OptiTrack's strict-gate failure |

**What differs from OptiTrack:**

| Source | Differs |
|---|---|
| B1, B2 | no camera smear; no M-of-N looks |
| S1 | per-look energy scales with dwell; in OptiTrack exposure is fixed and only spread over pixels |
| D2 | the beam moves over a staring receiver; no shape gate; correlation effects dominate |
| D1 | beam over receiver; photon threshold, not shape gate; no actuator ceiling in the optimum |
| R2 | no rescan / finite-region ceiling; no M-of-N; confidence is not a probability; no actuator ceiling |
| M1 | no detection probability; photogrammetry criterion |
| L1, L2 | no search / coverage term |
| L3 | survey of a whole sky, not a bounded search |

**Extracted closest-match equations (own notation):**

- **Zhao et al. 2025 (D1):**
  - P_lost(v, D_t) = 1 − (1 − P_out)(1 − P_miss(v, D_t)), with P_miss = (2/D_t)·∫₀^{D_t/2} Π_k [per-track miss(R_m(v), x, k·D_t)]^{k_s(v)} dx;
  - T_ms(v, D_t) = 2πσ²/(D_t·v) + [P_lost/(1 − P_lost)]·π·r_max²/(D_t·v);
  - (v*, D_t*) = argmin T_ms.
- **Hechenblaikner et al. 2023 (D2):**
  - R_d(γ) is defined by SNR(S(R_d, γ, t_int)) = 40, with S ∝ (1/γ)·∫₀^{γ t_int} F(R_d, y) dy and γ·t_int ≈ R_d/3;
  - T_ms(γ) = T_1s(γ)·[1 + (F²/2)·P_fail/(1 − P_fail)].
- **Lanča et al. 2025 (R2):**
  - J(v, GSD) = ȧ(v, GSD)·c(v, GSD), maximised; ȧ ∝ v until v·Δt reaches the image length.
- **Mallett & Brennan (S1):**
  - P_c(T_f) = average over the frame of 1 − Π_m [1 − p(SNR_m(T_f))], with SNR per look ∝ T_f;
  - optimum normalised frame time tabulated against the required P_c.

### d.3 Derived OptiTrack model of P_acq(T; v) (DERIVED / THEORETICAL; numbers CALCULATED)

**Inputs** (BRIEF numbers and code constants, SOURCE-REPORTED):
- 4° × 3° FOV at k = 160 px/°; f = 30 fps; η = 0.6;
- beacon w = 10 px box; renderer peak A₀ = 210 DN; detector threshold 5σ; acquire dwell M = 3 frames;
- screen 12.46° × 12.45°; the planner flies at β = 0.9 of the slew limit;
- lawnmower lanes run along elevation (the planner's faster orientation on this screen), so F_⊥ = F_az = 3.94° and F_∥ = F_el = 2.94°;
- target rate r_t ≤ 1.1 °/s.

**Model (written from first principles):**

1. **Smear.** s(v) = η·(β·v + r_t)·k/f px.
   - At v = 5 °/s: 14.4 px (r_t = 0) to 17.9 px (r_t = 1.1).
   - At v = 10 °/s: 28.8 to 32.3 px.
   - The BRIEF's 16 px uses the full 5 °/s.
2. **Geometric acceptance (hard gate).** The smear branch of `geometryOk` accepts a uniformly smeared square when its bounding box along the motion, w + s, is ≤ w + 2 + L. For a uniform streak the moment tests are looser than this.
   - So p_geo(v) = 1 if s(v) ≤ L + 2, else 0.
   - That gives the gate edge **v_gate(L) = [(L + 2)·f/(η·k) − r_t]/β**.
3. **Photometric acceptance (soft, trailing-loss).** The box streak's continuous peak is a(s) = A₀·min(1, w/s) (the analogue of Yan's peak ∝ 1/v, L2).
   - The single-pixel proxy for per-frame detection is p_snr = Φ((a(s) − 5σ)/σ).
   - The photometric edge, where a = 5σ, is **s\* = w·A₀/(5σ)**, so v_SNR(σ) = [s\*·f/(η·k) − r_t]/β.
4. **Looks per pass (frame-quantised dwell).** N(v) = ⌊F_∥·f/(β·v)⌋ frames, with P_pass(v) = P(at least M consecutive accepted frames among N).
   - If p is a deterministic function of v (the hard gate), the looks are perfectly correlated. P_pass is then 1 or 0: extra looks cannot rescue a gate-rejected streak. This is the correlated-window failure mode Hechenblaikner analyses for jitter (D3).
5. **Effective sweep rate.** Q(v) = F_⊥·β·v·P_pass(v): Koopman's W(v)·v with W(v) = F_⊥·P_pass(v).
6. **Probability of acquisition by T.** With an initial view A_view = F_az·F_el and a post-detection handover time h:
   - **P_acq(T; v) = [A_view + P_pass(v)·(min(A_S, A_view + F_⊥·β·v·(T − h)) − A_view)]/A_S** for T ≥ h.
   - It is an upper bound: it ignores the transit to the lawnmower start corner, lane-end turns, overlap and target motion during search.
7. **Optimum.** v* = argmax over v ≤ v_act of Q(v), or of P_acq(T; v) at fixed T.

**Results (CALCULATED; script `model.py`, reproduced in the Appendix; its self-check asserts pass):**

Gate and photometric edges (r_t = 1.1 °/s):

| Quantity | Value |
|---|---|
| v_gate, strict L = 0 | < 0 |
| v_gate, L = 22 | 7.1 °/s |
| v_gate, L = 24 | 7.8 °/s |
| v_gate, L = 38 | 12.7 °/s |
| v_SNR, σ = 3.2 DN (clean) | 44 °/s (s\* = 131 px) |
| v_SNR, σ = 10 DN (PS noise) | 13.4 °/s (s\* = 42 px) |
| v_SNR, σ = 20 DN (PS-max) | 6.1 °/s (s\* = 21 px) |

The strict gate (L = 0) has no admissible speed: even a stationary camera smears a 1.1 °/s target by 3.5 px, above the 2 px allowance.

The renderer's 7-sample streak is slightly dimmer than the continuous model (90 DN instead of 105 DN at s = 20 px), so the simulator's own σ = 20 cliff sits near 5.7 °/s (CALCULATED, `render_peak.py` in the Appendix).

Optimum and P_acq(2 s), with r_t = 1.1 °/s:

| Case | v* at v_act = 5 | v* at v_act = 10 | P_acq(2 s; v*), h = 1.1 s | h = 0.367 s |
|---|---|---|---|---|
| strict gate (L = 0) | none (Q = 0) | none | initial-view only (≤ 7.5 %) | ≤ 7.5 % |
| L = 22 (sD for 5 °/s), clean or σ 10 | **5 (actuator)** | 7 (**gate cliff**) | 17.7 % / 21.8 % | 26.1 % / 33.6 % |
| L = 38 (sD for 10 °/s), clean or σ 10 | **5 (actuator)** | **10 (actuator)** | 17.7 % / 28.0 % | 26.1 % / 44.8 % |
| L = 38, σ = 20 DN (PS-max) | 5 (actuator) | **5.5 (SNR cliff; interior)** | 17.7 % / 18.2 % | 26.1 % / 27.0 % |

Per-pass P_pass(v) at L = 38, σ = 20 DN, from the per-frame proxy:

| v (°/s) | P_pass |
|---|---|
| 5 | 0.999 |
| 6 | 0.74 |
| 7 | 0.18 |
| 8 | 0.03 |
| 10 | 0.00 |

Looks per pass: N = 19 at 5 °/s and 9 at 10 °/s. Both are well above M = 3, so frame quantisation is not binding below ≈ 29 °/s.

### d.4 What the existing Phase 4A traces say (CALCULATED from SIMULATED traces; script `decompose.py` in the Appendix, read-only over `docs/phase4a/acquisition-ab/`)

| Arm | P(first visible ≤ 2 s) | P(first true acceptance ≤ 2 s) | P(lock ≤ 2 s) | median visible → accept | median accept → lock (p90) | runs visible but never accepted in 15 s |
|---|---|---|---|---|---|---|
| acq5 cgt_s0_lawn | 18.2 % | 9.1 % | 0.0 % | 0.40 s | 0.68 s (0.87) | 50.0 % |
| acq5 cgt_sD_lawn | 18.2 % | 18.2 % | 14.4 % | **0.00 s** | **1.10 s (1.17)** | 0.0 % |
| acq10 cgt_s0_lawn | 39.4 % | 19.7 % | 0.0 % | 0.38 s | 0.63 s (0.70) | 51.5 % |
| acq10 cgt_sD_lawn | 39.4 % | 39.4 % | 12.1 % | **0.00 s** | **1.03 s (1.13)** | 0.0 % |
| acq5 / acq10 cgt_sD_spiral | 12.1 % / 12.1 % | 12.1 % / 12.1 % | 9.1 % / 9.1 % | 0.00 s | 1.10 / 1.07 s | 0.0 % |

Over all frames in which the beacon was visible:
- s0 arms missed **84–91 %** of them;
- sD and s24 arms missed **0.0 %**.

12 of 132 runs (9.1 %) start with the beacon already in view.

**Reading of the traces:**
1. **The derived tolerance removes the observability penalty completely at the tested speeds.** The beacon is accepted in the first frame it is visible. With the strict gate, half of all runs see the beacon and never accept it in 15 s, which is Jones's detection-algorithm trailing loss (L3).
2. **At 5 °/s the binding term is coverage.** Only 18.2 % of runs even see the beacon by 2 s.
3. **At 10 °/s the binding term is the post-detection handover.** The beacon is seen by 2 s in 39.4 % of runs, but first acceptance → lock takes a median 1.03 s (p90 1.13 s), against the nominal 0.367 s of acquire + lock dwells. So only 12.1 % lock by 2 s. This explains why 10 °/s gives a lower P(≤ 2 s) than 5 °/s (12.1 % against 14.4 %) while its RMST is better (4.32 s against 6.58 s).
4. **Counterfactual bound from the same traces:** if the handover took only the nominal 0.367 s, P(≤ 2 s) could be at most 15.9 % at 5 °/s and **31.8 %** at 10 °/s.
5. **Inference, not verified:** with the strict gate the accept → lock time is shorter (0.63–0.68 s). That suggests ≈ 0.4 s of the sD handover is braking and settling after a detection made at full slew. The strict gate accepts only when the camera is already slow.
6. **Model vs traces:** d.3's upper bound (17.7 % at 5 °/s, 28.0 % at 10 °/s with h = 1.1 s) overestimates the measured 14.4 % / 12.1 %. The remaining gap is path geometry (start-corner transit, turns) that d.3 ignores.

### d.5 Where the optimum lies, and whether the derived-tolerance rule sits at it

**Hard gate, clean or PS noise (σ ≤ 10 DN):**
- Q(v) rises linearly up to v_gate(L) and drops to zero there. The optimum is a **boundary optimum**: v* = min(v_act, v_gate(L)).
- The derived rule L_D = ⌈η·(v_act + 1.1)·k/f⌉ + 2 places v_gate above v_act by construction: 7.1 > 5 for L = 22, and 12.7 > 10 for L = 38.
- So **under this model the derived rule sits at the optimum.** It is the smallest tolerance that makes the actuator limit the binding constraint. A larger L adds no coverage and only raises false-accept exposure. This is consistent with S2 (sD vs s24: Δ RMST +0.019 s [0.000, 0.050]).
- The rule must be recomputed per actuator setting. The 5 °/s tolerance (22 px) used at a 10 °/s actuator would put the cliff at 7.1 °/s.

**PS-max noise (σ = 20 DN), photometric (trailing) loss:**
- The SNR cliff (≈ 5.5–6 °/s) lies **below** the 10 °/s actuator limit. The optimum becomes **interior** (≈ 5.5 °/s), set by observability, not by the actuator.
- The derived rule is geometry-only. It would admit a 9 °/s flown search whose frames then fail photometrically (P_pass ≈ 0).
- **So at PS-max noise the derived rule does not sit at the optimum.** A noise-dependent speed cap v ≤ v_SNR(σ̂) would be needed.
- This regime was **not tested**: the A/B "psnoise" case used σ = 10 DN.

**Untested at 10 °/s in the simulator:**
- `engine.ts` caps the rendered smear at 24 px (SOURCE-REPORTED code). The physical smear at 10 °/s (29–32 px) was therefore never rendered.
- Both s24 and sD accepted every rendered streak.
- The 38 px derived tolerance has **not been exercised** against its own design smear (see (e), E2).

**Over long horizons:** Q ∝ v dominates (RMST 6.58 → 4.32 s from 5 to 10 °/s, lawnmower). This agrees with the high-speed regime of D2, where the coverage benefit outweighs a shrinking detection radius.

### d.6 Verdict on the slew–observability tradeoff

**KNOWN, in neighbouring fields. Not novel.**

- **In its general form** ("faster scanning buys more looks / coverage per unit time but lowers per-look detectability, so an optimal scan rate exists"), it has a primary source since **Mallett & Brennan (RAND RM-3095-PR 1962; *Proc. IEEE* 1963)**. Search theory states it as the speed dependence of Koopman's sweep width and the sweep rate W(v)·v (B1, B2). Campos et al. (PRL 2012) state it as speed-selective detection.
- **With camera motion blur as the mechanism and a detection-weighted coverage-rate objective:** Lanča et al., *Drones* 2025 (experimental). This is the closest match in mechanism and objective.
- **In lasercom acquisition, with speed-dependent detection radius and an expected-acquisition-time objective including rescans:** Zhao et al., *Remote Sens.* 2025 (joint scan-speed / track-width optimisation) and Hechenblaikner, Delchambre & Ziegler, *Opt. Laser Technol.* 2023 (R_d(γ), integration matched to motion, T_ms(γ)).
- **With "v ≤ actuator limit and smear ≤ tolerance" as constraints of a time-optimal coverage plan:** Tankasala et al., ICUAS 2022.
- **The observability side (smear → peak ∝ 1/v → detection loss; algorithm vs SNR trailing loss):** Wei et al. 2014, Yan et al. 2016 and Jones et al. 2018.

Not found after the stated search: a *single* source combining all of the following.
- a camera's own slew smearing a bright beacon;
- a shape / geometry acceptance gate as the observability constraint;
- an M-of-N frame dwell;
- a finite search screen with a coverage ceiling;
- an actuator rate ceiling.

Every element is in the sources above, and the combination is a straightforward composition of them. By the brief's standard ("a combination can still anticipate"), it is an application, not an invention.

### d.7 Useful adaptation for the PS (an application, stated as such)

1. **Geometry-gate edge instead of an SNR threshold.**
   - v_gate(L) = [(L + 2)·f/(η·k) − r_t]/β is a closed-form admissibility condition for search speed.
   - Its inverse, L ≥ η·(β·v_act + r_t)·k/f − 2, is the derived rule (the present rule uses β = 1, a 10 % margin).
   - It is the detection-algorithm-loss half of Jones et al.'s trailing loss, written for OptiTrack's gate.
2. **Photometric speed cap from the trailing loss of a box beacon.**
   - v_SNR(σ) = [w·A₀/(5σ)·f/(η·k) − r_t]/β.
   - This is the SNR-loss half. It binds only at PS-max noise (σ ≈ 20 DN).
   - Its inputs (A₀ and σ) could be estimated online from the detector's background σ and the last accepted peak.
3. **Search speed rule:** v_search = min(v_act, v_gate(L), v_SNR(σ̂)). This is Tankasala's constrained minimum-time coverage with Lanča's / Zhao's detectability term.
4. **Finite-screen coverage ceiling + handover:** P_acq(T; v) as in d.3, with a measured handover h. This is Li / Zhao's multi-scan form specialised to a rectangle and a camera.
5. **Frame-quantised dwell:** N(v) = ⌊F_∥·f/(β·v)⌋ ≥ M, so v ≤ F_∥·f/M ≈ 29 °/s. This is Lanča's capture-interval saturation; it is not binding for the PS.

**Is it merely an application? Yes.** The only OptiTrack-specific content is the plugging-in of the detector's own geometry test and the PS constants. The decision-relevant output is the pair of numeric edges:
- v_gate(38 px) = 12.7 °/s;
- v_SNR(20 DN) ≈ 6 °/s.

Together with the measured fact (d.4) that the handover, not observability, now limits 10 °/s acquisition, these are useful engineering conclusions, not claims of novelty.

---

## (e) Implications for OptiTrack, and the smallest experiment that could reject each idea

Weakness numbers refer to `BRIEF.md` §3. All experiments below are *proposals* for a later phase; Phase 4B changes nothing.

### E1. The handover, not smear, now limits ≤ 2 s acquisition at 10 °/s

- **Bears on:** weakness 1 (acquisition ≤ 2 s); weakness 2.
- **Source:** CALCULATED (d.4).
- **Finding:** median first-acceptance → lock is 1.03–1.10 s, against 0.367 s of nominal dwells. Trace bound if it were nominal: ≤ 31.8 % at 10 °/s and ≤ 15.9 % at 5 °/s, against measured 12.1 % / 14.4 %.
- **Literature:**
  - D2: fixed per-acquisition overheads dominate once scanning is fast;
  - M1 and L5: slow or stop only when exposing / confirming (step-stare).
- **Smallest rejecting experiment:** from the *existing* traces, split accept → lock time by boresight speed at first acceptance and by CGT state transitions. Then run one paired arm (acq10, cgt_sD_lawn, 132 runs) with a "brake-to-hold on first acceptance" handover.
  - **Prediction:** median accept → lock < 0.6 s and P(≤ 2 s) > 20 %.
  - **The idea is rejected if** accept → lock does not depend on the speed at acceptance, or the arm does not improve P(≤ 2 s).

### E2. The 24 px renderer smear cap hides the 10 °/s stratum's real smear

- **Bears on:** weakness 2; the validity of the "derived 38 px" decision.
- **Source:** SOURCE-REPORTED code (`engine.ts` clamps smear at 24 px); CALCULATED physical smear of 29–32 px at 10 °/s.
- **Literature:** L1–L3 (smear length grows linearly with rate; no physical cap).
- **Smallest rejecting experiment:** with the cap raised to ≥ 40 px (or removed), rerun the acq10 sD vs s24 lawn pair.
  - **Prediction:** s24 collapses at 10 °/s (rejects 29–32 px streaks); sD does not.
  - **The gate model (d.3, item 2) is rejected if** s24 still matches sD.
  - It must be pre-registered, because it changes the physics fingerprint.

### E3. At PS-max noise, a photometric speed cap ≈ 5.5–6 °/s should beat full 10 °/s search

- **Bears on:**
  - weakness 1 under PS-max;
  - weakness 3 (PS-max detection 47–72 %);
  - weakness 5 (motion blur on video).
- **Source:** CALCULATED from the single-pixel trailing-loss proxy (d.3). THEORETICAL for the real detector, which has median filtering and connected components.
- **Literature:** L2 (peak ∝ 1/v); L3 (SNR trailing loss is irreversible).
- **Smallest rejecting experiment:** cold acquisition at σ = 20 DN, actuator 10 °/s, lawnmower sD. Commanded search speed ∈ {4, 5.5, 7, 10} °/s, paired seeds, RMST and P(acquired in 15 s).
  - **Prediction:** the optimum is at 5.5 (± 1.5) °/s, and 10 °/s is worse than 5.5 °/s.
  - **Rejected if** 10 °/s is best or tied.

### E4. Part of the PS-max video detection loss may be a photometric trailing loss from jitter + platform motion

- **Bears on:** weakness 3; weakness 5.
- **Source:** THEORETICAL hypothesis.
- **Reasoning:**
  - at σ = 20 DN the 5σ threshold is ≈ 100 DN;
  - a 10 px box at A₀ = 210 DN falls below it once s > ≈ 21 px, i.e. per-frame image motion > ≈ 35 px/frame at η = 0.6;
  - ±20 px/frame jitter plus 20 px/frame platform motion can exceed that.
  - This presumes the video renderer uses the same exposure model. That was **not checked** (depth).
- **Literature:** L3 (SNR vs algorithm loss); L4 (a streak-matched filter recovers the algorithm part, not the SNR part).
- **Smallest rejecting experiment, no new simulation:** on existing GT-1 PS-max videos, bin per-frame detection outcome by the ground-truth per-frame image displacement.
  - **Prediction:** a sharp drop in detection above ≈ 35 px/frame at σ = 20 DN, and none at σ ≤ 10 DN.
  - **Rejected if** detection is flat in displacement.

### E5. Replacing the widened shape gate with a streak-matched test along the known slew vector should keep recall and cut false accepts

- **Bears on:**
  - weakness 5 (the 24 px allowance helped 80–100 % but hurt one PS-max video);
  - weakness 3 (false-lock frames under coast search).
- **Source:** THEORETICAL, by analogy with L3 and L4. The slew vector is *known* from the commanded rate, so no angle search is needed.
- **Literature:** Nir et al. 2018; Jones et al. 2018 ("trailed PSF filters"); Shao et al. 2014.
- **Novelty:** not novel; a standard trailed-source detector.
- **Smallest rejecting experiment:** offline, on the existing blur videos, compare the current gate (L = 24) with a direction-constrained streak template (axis = commanded image-motion vector; length = predicted s).
  - Measure accepted true detections and accepted false candidates per frame.
  - **Rejected if** the template does not lower false accepts at equal recall.

### E6. On the real rig the smear term is small; the PS virtual camera exaggerates it

- **Bears on:** weakness 8 (hardware); the transfer of the tradeoff to hardware.
- **CALCULATED:** rig plate scale is 18.95 px/° (prior report table). The smear is 18.95·v·E: ≈ 4.7 px at 25 °/s servo sweep with a 10 ms exposure, against the PS camera's 160 px/° (8.4× larger).
- **NOT MEASURED:** the phone's actual exposure time.
- **Literature:** L1, L2 (exposure is the free variable; peak saturates beyond T_e ≈ few PSF/v). Exposure-domain active sensing is already on the brief's not-novel list.
- **Smallest rejecting experiment:** read the phone's per-frame exposure (Camera2 / EXIF metadata) during a constant-rate pan and measure the streak length of the beacon.
  - The claim "smear is negligible on the rig" is **rejected if** the streak exceeds ≈ 1 beacon width at the servo's working speed.

### E7. Sub-second acquisition comes from shrinking the uncertainty region, not from a better pattern

- **Bears on:** weakness 1 (the DERIVED blind ceiling of 45 % at 5 °/s); weakness 4 (reacquisition ≤ 1 s).
- **Literature:**
  - N2: open-loop pointing error 2070 → 120 µrad gave 0.908 s mean acquisition;
  - C1, D1: the rescan penalty grows with the region size F;
  - A2–A4: pattern-shape gains are only 3–20 %.
- **OptiTrack reading:** a blind cold start on a 155 deg² screen at 5 °/s cannot exceed 45 % within 2 s by any pattern (the DERIVED envelope). Only prior information can move PS-16 substantially: a warm prior, a declared start sector, or a wide-FOV first look (topic N).
- **Smallest rejecting experiment:** a paired arm with the cold prior restricted to the PS's declared start region (if the PS fixes one) or to a ±1σ sector.
  - **Prediction:** P(≤ 2 s) scales with A_view/A_prior, consistent with the envelope.
  - **Rejected if** gains are much smaller than the area ratio predicts.

### E8. Lawnmower over spiral is consistent with standard coverage theory; nothing to claim

- **Bears on:** weakness 2 (lawnmower beat spiral by 3.9–4.5 s).
- **Literature:**
  - for a *uniform* prior on a rectangle, boustrophedon coverage at the rate limit is the standard minimum-overlap pattern (M2);
  - spiral optimality (A1, B4) holds for a centred Gaussian or Rayleigh prior, which the PS random start is not;
  - the old spiral also commanded r·ω above the slew limit beyond r = 2.08°.
- **Not novel.** No experiment is needed beyond what Phase 4A ran.

---

## Summary of references used to carry arguments

Every argument-carrying reference is [V-full]:

| Topic | References |
|---|---|
| Lasercom | D1, D2, D3, C1, C3 |
| Search theory | B1 (USCG / Koopman restatement), B4 |
| Star tracker / astronomy | L1, L2, L3 |
| Robotics / UAV | M1, R1, R2 |
| Radar | S1 |

[V-abs] and [V-bib] entries are context only.

---

## Appendix: scratch calculations (reproduced here because the scratchpad is temporary)

Run with `python3`. Both scripts are read-only and start no OptiTrack simulation. Their output is CALCULATED.

### `model.py` (the d.3 model; its asserts are the self-check)

```python
# DERIVED / THEORETICAL model of P_acq(T; v) for OptiTrack's PS geometry. Output is CALCULATED.
# Not an OptiTrack simulation. Lawnmower with lanes along el (planner's faster orientation).
from math import erf, sqrt, floor
k, f, eta, w, A0, kS = 160.0, 30.0, 0.6, 10.0, 210.0, 5.0   # px/deg, fps, shutter frac, beacon px, DN, k-sigma
Faz, Fel = 4 - w/k, 3 - w/k              # detectable footprint, deg
AS = 12.46 * 12.45; Aview = Faz * Fel
M = 3                                     # acquire dwell (frames)
Phi = lambda z: 0.5 * (1 + erf(z / sqrt(2)))

def smear(v, rt): return eta * (0.9 * v + rt) * k / f          # px (planner flies at 0.9 v)
def p_frame(v, rt, L, sigma):
    s = smear(v, rt)
    gate = 1.0 if (L is None or s <= L + 2) else 0.0          # L=None: no geometry gate
    if sigma is None: return gate
    a = A0 * min(1.0, w / max(s, 1e-9))                       # continuous box-streak peak, DN
    return gate * Phi((a - kS * sigma) / sigma)               # single-pixel SNR proxy
def p_pass(p, N):
    # P(at least one run of M consecutive successes in N iid trials)
    if N < M: return 0.0
    q = [0.0] * (M)  # q[j]: prob of current run length j, no success-run yet
    q[0] = 1.0; done = 0.0
    for _ in range(N):
        nq = [0.0] * M
        for j, pr in enumerate(q):
            nq[0] += pr * (1 - p)
            if j + 1 == M: done += pr * p
            else: nq[j + 1] += pr * p
        q = nq
    return done
def looks(v): return floor(Fel * f / (0.9 * v))
def Q(v, rt, L, sigma): return Faz * 0.9 * v * p_pass(p_frame(v, rt, L, sigma), looks(v))  # deg^2/s
def P_acq(T, v, rt, L, sigma, h):
    if T < h: return 0.0
    new = min(AS, Aview + Faz * 0.9 * v * (T - h)) - Aview
    return (Aview + p_pass(p_frame(v, rt, L, sigma), looks(v)) * new) / AS

# --- self-check ---
assert abs(eta * 5 * k / f - 16.0) < 1e-9
assert p_pass(1.0, 3) == 1.0 and p_pass(0.0, 30) == 0.0 and p_pass(1.0, 2) == 0.0
assert abs(p_pass(0.5, 3) - 0.125) < 1e-12

vs = [x / 2 for x in range(1, 61)]
def argmax(fn, vmax): 
    c = [v for v in vs if v <= vmax]; return max(c, key=fn)
print('smear px at v=5,10 (rt=0 / 1.1):', [round(smear(v, r), 1) for v in (5, 10) for r in (0, 1.1)])
print('looks per pass at 5,10 deg/s:', looks(5), looks(10))
print('gate edge v (deg/s, rt=1.1) for L=0,22,24,38:', [round(((L + 2) * f / (eta * k) - 1.1) / 0.9, 2) for L in (0, 22, 24, 38)])
print('SNR edge s* = w*A0/(k*sigma) px and v (rt=1.1):', [(sg, round(w * A0 / (kS * sg), 1), round((w * A0 / (kS * sg) * f / (eta * k) - 1.1) / 0.9, 2)) for sg in (3.2, 10, 20)])
for name, L, sg in [('strict L=0, clean', 0, 3.2), ('L=22, clean', 22, 3.2), ('L=38, clean', 38, 3.2),
                    ('L=22, sigma10', 22, 10), ('L=38, sigma10', 38, 10), ('no gate, sigma20', None, 20), ('L=38, sigma20', 38, 20)]:
    for vact in (5, 10, 30):
        vb = argmax(lambda v: Q(v, 1.1, L, sg), vact)
        print(f'{name:18s} vact={vact:>2} v*={vb:5.1f} Q(v*)={Q(vb,1.1,L,sg):6.2f} deg2/s  P_acq(2s;v*,h=1.1)={P_acq(2,vb,1.1,L,sg,1.1):.3f}  h=0.367: {P_acq(2,vb,1.1,L,sg,0.367):.3f}')
print('P_pass profile, L=38 sigma=20, rt=1.1:', [(v, round(p_frame(v,1.1,38,20),3), round(p_pass(p_frame(v,1.1,38,20), looks(v)),3)) for v in (2,3,4,5,6,7,8,10)])
print('P_acq(T) ideal hard gate L=D, clean, h=1.1 / 0.367:', [(v, T, round(P_acq(T,v,1.1,38,3.2,1.1),3), round(P_acq(T,v,1.1,38,3.2,0.367),3)) for v in (5,10) for T in (2,5,10)])
```

### `render_peak.py` (the renderer streak peak in d.3)

```python
# CALCULATED: peak DN of the renderer's discretised box streak (imageSynth.block, 7-sample cap), 1-D along motion.
from math import ceil
A0, w = 210.0, 10
def peak(s, u0=0.3):
    steps = max(1, min(7, round(s))); per = A0 / steps
    acc = {}
    for kk in range(steps):
        f = 0 if steps == 1 else kk / (steps - 1) - 0.5
        u = u0 + s * f
        for x in range(ceil(u - w / 2), ceil(u + w / 2)): acc[x] = acc.get(x, 0) + per
    vals = sorted(acc.values()); return max(vals), vals[len(vals)//2]
for s in (0, 8, 12, 16, 20, 24, 32):
    pk, med = peak(s); print(f's={s:2d}px rendered peak={pk:6.1f} DN median-along-streak={med:6.1f}  continuous A0*min(1,w/s)={A0*min(1,w/max(s,1e-9)):6.1f}')
```

### `decompose.py` (the d.4 trace decomposition; reads `docs/phase4a/acquisition-ab/`)

```python
# CALCULATED from existing Phase 4A SIMULATED traces (read-only). No simulation is run.
import json, gzip, statistics as st, collections, os
D='/Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4B-20261002/docs/phase4a/acquisition-ab'
res=json.load(open(f'{D}/results.json'))
ARMS={'cgt_sD_lawn','cgt_s0_lawn','cgt_sD_spiral','cgt_sD_spiralcs'}
out=collections.defaultdict(list)
for x in res:
    if x['arm'] not in ARMS: continue
    st_=x['cell_id'].split('_')[0]
    d=json.load(gzip.open(f"{D}/runs/{x['run_id']}.json.gz"))
    c={k:i for i,k in enumerate(d['columns'])}
    tvis=tacc=None; vis0=False
    for r in d['rows']:
        t=r[c['t']]
        if r[c['truth_visible']]:
            if tvis is None: tvis=t
        if r[c['accepted']] and r[c['truth_visible']] and tacc is None: tacc=t
    vis0 = d['rows'][0][c['truth_visible']]
    out[(st_,x['arm'])].append((tvis,tacc,x['metrics'].get('acquisition_s'),vis0))
def frac(v,T=2.0): return sum(1 for a in v if a is not None and a<=T)/len(v)
for k in sorted(out):
    v=out[k]; n=len(v)
    tv=[a[0] for a in v]; ta=[a[1] for a in v]; tl=[a[2] for a in v]
    h=[a[2]-a[1] for a in v if a[1] is not None and a[2] is not None]
    va=[a[1]-a[0] for a in v if a[0] is not None and a[1] is not None]
    print(k, 'n=%d'%n, 'vis@t0=%.3f'%(sum(a[3] for a in v)/n),
          'P(vis<=2)=%.3f'%frac(tv), 'P(acc<=2)=%.3f'%frac(ta), 'P(lock<=2)=%.3f'%frac(tl),
          'med vis->acc=%s'%(round(st.median(va),3) if va else None),
          'med acc->lock=%s'%(round(st.median(h),3) if h else None),
          'p90 acc->lock=%s'%(round(sorted(h)[int(.9*len(h))],3) if h else None),
          'P(vis<=15 & never acc)=%.3f'%(sum(1 for a in v if a[0] is not None and a[1] is None)/n))
print('--- counterfactual: P(first visible <= 2 - h) for handover h (CALCULATED bound) ---')
for k in sorted(out):
    tv=[a[0] for a in out[k]]
    print(k, ' '.join('h=%.3f:%.3f'%(h,frac(tv,2-h)) for h in (0.0,0.367,0.6,0.9,1.1)))
```
