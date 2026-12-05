# Physics-informed FSOC research for OptiTrack (SIH26169)

**Date:** 2026-10-01 · **Type:** literature research, documentation only (no code, configuration or hardware was changed or re-measured) · **Scope:** the physics behind a coarse camera pointing/tracking loop for mobile free-space optical communication (FSOC), checked against published sources, and an evaluation of the proposed quantity Π_O.

**Labels used in this document**

| Label | Meaning |
|---|---|
| **MEASURED** | Observed on OptiTrack software or the physical rig. Each one carries its source (handoff = `docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md`, methodology = `docs/METHODOLOGY.md`). None was re-measured for this document. |
| **SIMULATED** | Closed-loop runs of the virtual system, as reported in the methodology. |
| **SOURCE-REPORTED** | Read from a code constant, an OptiTrack document or a cited paper. |
| **THEORETICAL** | A value or law from physics or the literature, not observed on OptiTrack. |
| **CALCULATED** | Derived in this document from a cited formula, with the assumption stated. It is THEORETICAL unless every input is MEASURED. |
| **UNKNOWN / NOT MEASURED** | Not observed yet. |

**What OptiTrack is, in physical terms.** OptiTrack is a *coarse* stage. A camera observes a beacon. A detector finds it, a Kalman/CGT estimator tracks it (physical plausibility gate, joint NIS gate, adaptive R, bounded Q, estimate-based lock, posterior retention), a search supervisor reacquires it (spiral by default), and a pan/tilt controller points the camera. **OptiTrack has no transmit beam and no declared link distance.** Every link-level quantity in this document (beam width, received-power fraction, outage, turbulence at range) is therefore THEORETICAL for OptiTrack.

**OptiTrack hardware numbers cited below (MEASURED unless marked; from the handoff §4, §9, §12 and the methodology §P, §Q, §T):**

| Quantity | Value | Source |
|---|---|---|
| Phone capture→host latency (scrcpy, median) | 111.6 ms at 1280×720 (p95 121.5 ms); other 1280×720 runs 101–110 ms; 117.3 / 118.2 ms at 640×480 / 1920×1080 | handoff §9 "Phone camera over USB" |
| Frame age p50 in real sessions | 115–138 ms | handoff §9 "Runs and sessions" |
| Serial round trip (median) | 21.2 ms | handoff §9, tracking report for run `123928` |
| Cardboard firmware BOTH reply | ~22 ms unchanged; 65–90 ms for 1°; 117–190 ms for 3° (reply arrives after the servo sweep) | handoff §9 "Cardboard firmware behaviour" |
| End-to-end photon→servo latency | **NOT MEASURED** | handoff §13 |
| Camera scale | 18.952 px per real degree at 1280×720, i.e. 0.0528° per px | handoff §9 "Tilt level and calibration" |
| Command resolution | whole servo degrees; tilt gain 0.876 real ° per servo ° | handoff §9, §12 |
| Tilt backlash | 2.081 servo ° | handoff §9 |
| Servo sweep | ~20–30 °/s | handoff §9, §12 |
| Compensated tilt pointing | 0.782° / 0.781° RMS relative (constant offset removed); 0.852° / 0.889° absolute RMS (two runs) | handoff §9 "Pointing verification" |
| Controller deadband (cardboard profile) | 0.5° (SOURCE-REPORTED, configuration value) | handoff §4 Controller table |
| Darkhorse lock gate on the rig | 0.64° (SOURCE-REPORTED, recorded configuration) at 1920×1080 (`lock_enter_deg` 0.6409, run `035811`) | handoff §12, §20 |

**What OptiTrack already does that this research touches** (SOURCE-REPORTED from the code and methodology):

- `src/sim/envelope.ts` already holds an analytic error budget. `jitterFloor()` gives the uniform-jitter floor: per-axis σ = J/√3, radial RMS = J·√(2/3), supremum J·√2. The PS-17 row uses the lag budget `lag_budget_px = relRate·(lagS + 1/fps)/ifov` and declares FEASIBLE when jitter supremum + lag ≤ threshold. `coastSigmaDeg()` is the constant-velocity (CV) prediction sigma √(q·t³/3). `coverageBoundDeg2()` is the ideal swept-coverage bound A(T) ≤ A_fov + D·v·T. `timeToCoverS()` is the spiral cover time π·a·b/(p·v).
- The simulation controller is a PID plus 0.96 feed-forward of the estimated target rate (methodology §O). The Python hardware loop computes `aim = trk.predicted(lead · tracker.lead_fraction)`, where `lead = t_cmd_eff − t_exp` is the exposure-to-command interval (hardware `software/pipeline.py`, lines 239–252). The predictor itself is `estimate + rate · lead` (`tracker/darkhorse.py`). `lead_fraction = 0.0` by design (`config/default.json`; handoff §11), so **latency lead is implemented but disabled**.

---

## 1. Gaussian-beam pointing loss

**Physics.** A TEM00 beam at range z has intensity I(ρ; z) = (2/(π w_z²))·exp(−2ρ²/w_z²), where w_z is the 1/e² radius. Farid & Hranilovic [1] integrate this over a circular aperture of radius a whose centre is displaced by r from the beam centre (their Eq. 8). They show that the collected fraction is well approximated by a Gaussian (their Eq. 9):

```
h_p(r; z) ≈ A0 · exp( −2 r² / w_zeq² )
v       = √π · a / (√2 · w_z)
A0      = [erf(v)]²                                 (fraction collected at r = 0)
w_zeq²  = w_z² · √π · erf(v) / (2 v · exp(−v²))      (equivalent beam width)
```

- The approximation error is NMSE < 10⁻³ when w_z/a > 6 ([1], Table I).
- As w_z/a → ∞ it reduces to h_p → π a² I_beam(r; z), the "point-detector" model of earlier work [1].

**Angular link-budget form (CALCULATED from [1]).** Put r = L·θ and w_zeq ≈ L·θ_eq, where θ_eq is the equivalent 1/e² half-angle; this holds in the far field, where w_z grows linearly with L. Then h_p/A0 = exp(−2θ²/θ_eq²). With the full-angle divergence Θ = 2θ_eq this becomes exp(−8θ²/Θ²). For a diffraction-limited beam, θ_half ≈ λ/(π w0) (THEORETICAL, standard Gaussian optics).

**Citations.** [1] (full text read), [2], [3], [4]. Standard textbook treatments: [5], [6], [7].

**Relevance to OptiTrack.** OptiTrack scores pointing in pixels against the PS-17 threshold: 10 px = 0.0625° on the PS profile (methodology §A, CALCULATED there). That threshold is not a beam width. To express OptiTrack error as received power, you would have to declare a terminal's w_zeq, a and L. The natural home for this would be a separate, link-level analytic row beside `src/sim/envelope.ts`, not the tracker. This is not implemented.

**MEASURED vs THEORETICAL.** Everything in this section is THEORETICAL for OptiTrack. No beam, aperture or received power has been measured.

---

## 2. Angular-to-spatial pointing error: boresight vs jitter

**Physics.**

- **Geometry.** r = L·tan θ ≈ L·θ. CALCULATED: tan θ/θ − 1 is 0.01 % at 1° and 0.37 % at 6°.
- **Jitter.** The horizontal and vertical displacements are independent, identical, zero-mean Gaussians with per-axis σ_s. The radial displacement is then Rayleigh, f_r(r) = (r/σ_s²)·exp(−r²/(2σ_s²)) ([1], Eq. 10). Here σ_s² is the jitter variance at the receiver; in angular terms σ_s = L·σ_θ, with σ_θ per axis. Farid & Hranilovic modelled σ_s as building sway, following Arnon [16].
- **Boresight.** A constant mean offset s (a bias, for example a mis-calibrated mount) makes the radial displacement Rician rather than Rayleigh. Yang, Cheng & Tsiftsis [8] derived the pointing-loss pdf for this "nonzero boresight" case. Ansari, Alouini & Cheng [9] quote it as their Eq. (2): f_p(I_p) = (ξ²/A0^{ξ²})·exp(−s²/(2σ_s²))·I_p^{ξ²−1}·I₀((s/σ_s)·√(−2 ξ² ln(I_p/A0))), with ξ = w_zeq/(2σ_s). With s = 0 it reduces to the zero-boresight pdf ([9], Eq. 3).
- **Budget conventions.** Kaushal & Kaddoum [4] write the total pointing error as the sum of tracking error and point-ahead error, σ_p = σ_track + σ_pa. A bias and a random jitter do not combine like two variances: the bias shifts the Rician mean, the jitter sets its spread.

**Citations.** [1], [4], [8], [9], [16].

**Relevance to OptiTrack.** The rig calibration already separates bias from jitter. In the handoff, "relative RMS" has the constant offset removed and "absolute RMS" does not. Using mean-square = variance + bias²:

- Run 1: bias ≈ √(0.852² − 0.782²) ≈ **0.34°**.
- Run 2: bias ≈ √(0.889² − 0.781²) ≈ **0.42°**.

These are CALCULATED from MEASURED values (handoff §9 "Pointing verification"). The calculation assumes the removed offset is the mean of the 10-target pass.

This split matters for any link-level model. On the rig, a bias of about 0.4° belongs in s of the nonzero-boresight model [8], [9], not in σ_s.

**MEASURED vs THEORETICAL.**

- MEASURED: tilt pointing RMS, relative and absolute.
- CALCULATED from those: the implied bias.
- THEORETICAL: the Rayleigh/Rician received-power consequences. No link was closed.

---

## 3. Beam wander

**Physics.** Turbulence of size comparable to or larger than the beam deflects the whole beam, so its short-term centroid wanders. For infinite-outer-scale Kolmogorov turbulence, the radial beam-wander variance is the Andrews–Phillips result [2], as reproduced by Cox et al. [10] (their Eqs. 2–3):

```
<r_c²> = 2.42 · Cn² · L³ · W0^(−1/3) · 2F1(1/3, 1; 4; 1 − |Θ0|)
<r_c²> = 2.42 · Cn² · L³ · W0^(−1/3)          (collimated beam, Θ0 = 1)
W_LT²  = W_ST² + <r_c²>                         (long-term vs short-term beam size, [10] Eq. 1)
```

**Why it folds into the pointing model.** Cox et al. give the beam-wander-induced fading pdf at the long-term-beam centre as p(I) = γ·I^{γ−1} ([10], Eq. 7). This is the same power-law form as the zero-boresight pointing pdf of [1]. So if beam wander and mount jitter are independent Gaussians, they add as displacement variances. **Watch the factor 2:** ⟨r_c²⟩ is a two-axis (radial) variance, so its per-axis contribution is ⟨r_c²⟩/2 (CALCULATED).

**When it dominates.**

- The L³ scaling makes beam wander a long-path effect.
- For uplinks from inside the atmosphere, beam wander and angle-of-arrival fluctuation are the principal turbulence degradations [11].
- For GEO uplinks, the downlink angle of arrival can pre-correct the beam. For LEO this does not work, because the point-ahead angle decorrelates the two paths [18].

**Illustrative numbers.** THEORETICAL, CALCULATED with the collimated formula and an assumed W0 = 1 cm (not an OptiTrack parameter):

| Cn² (m^−2/3) | L | rms ⟨r_c²⟩^½ | angular √⟨r_c²⟩/L |
|---|---|---|---|
| 1e−14 | 100 m | 0.34 mm | 3.4 µrad (0.00019°) |
| 1e−14 | 1 km | 1.06 cm | 10.6 µrad (0.00061°) |
| 1e−13 | 1 km | 3.35 cm | 33.5 µrad (0.0019°) |

Compare the rig camera scale, 0.0528° per px (MEASURED). Even the strongest case is about 1/27 of a pixel.

**Citations.** [2] (formula via [10]), [10] (preprint read), [11], [18], [45].

**Relevance to OptiTrack.** At demo ranges, beam wander is invisible to the coarse camera loop. It matters only to the beam budget of a future fine stage. A camera that observes the beacon cannot measure the wander of its own outgoing beam at the far receiver, unless the path is reciprocal [18]. Predicting beam wander (for example with recurrent networks [45]) is fine-stage research, not a coarse-loop task.

**MEASURED vs THEORETICAL.** All THEORETICAL. Beam wander was never measured. OptiTrack has no outgoing beam.

---

## 4. Turbulence strength, Cn² and regimes

**Physics.**

- **Rytov variance.** σ_R² = 1.23·Cn²·k^{7/6}·L^{11/6}, with k = 2π/λ ([1], quoting [2]).
- **Regimes.** Farid & Hranilovic use the log-normal model for weak turbulence (σ_R² < 0.3) and Gamma–Gamma for strong turbulence [1]. Andrews & Phillips [2] place the conventional weak/strong boundary at σ_R² ≈ 1.
- **Cn² values.** Near-ground horizontal links have almost constant Cn² along the path. Typical values are about 10⁻¹⁷ m^−2/3 (weak) up to 10⁻¹³ m^−2/3 or more (strong) [4]. The source prints the unit as "m^−3/2", which is a typographic error.
- **Hufnagel–Valley profile (HV-21, often called "HV 5/7").** An empirical mid-latitude fit for slant and vertical paths [12], [13]:

```
Cn²(h) = 0.00594·(v/27)²·(1e−5·h)^10·exp(−h/1000) + 2.7e−16·exp(−h/1500) + A·exp(−h/100)
A = 1.7e−14 m^−2/3,  v = 21 m/s   (v = 57 m/s is sometimes used for strong wind)   [13]
```

**What a camera loop sees.** The camera loop is affected by **angle-of-arrival (AoA)** jitter of the beacon at the camera aperture. It is not affected by beam wander. Shaik [11] gives the phase structure function D_S(ρ) = 2.91·b₁·Cn²·k²·L·ρ^{5/3} (b₁ = 1 for a plane wave, 0.375 for a spherical wave; [11] Eq. 13) and the small-angle relation Δs = k·d·α ([11] Eq. 16). From these, CALCULATED:

```
σ_α² ≈ D_S(d)/(k d)² = 2.91·b₁·Cn²·L·d^(−1/3)
     ≈ 2.91·Cn²·L·d^(−1/3)   (plane wave)
     ≈ 1.09·Cn²·L·d^(−1/3)   (spherical wave, i.e. a point beacon)
```

Treat the coefficient as an order-of-magnitude estimate: single-axis vs two-axis and G-tilt vs Z-tilt conventions differ between sources.

**Tracking bandwidth.** The tilt (AoA) component has its own characteristic frequency, the Tyler frequency f_T ([18] Eq. 8.32, after Tyler [19]). A closed tracking loop with 3-dB bandwidth f_3dB leaves a residual jitter σ_TJ² = (f_T/f_3dB)²·(λ/D)² ([18] Eq. 8.33). This is the established form of a *bandwidth-limited* (and therefore latency-limited) residual; it is used in §9.

**Illustrative numbers.** THEORETICAL, CALCULATED. The camera aperture is assumed to be d = 5 mm (ASSUMPTION; the phone lens aperture is not measured). The wavelength is assumed to be 650 nm.

| Cn² | L | σ_R² (650 nm) | spherical-wave AoA σ_α | in rig pixels (0.0528°/px) |
|---|---|---|---|---|
| 1e−14 | 100 m | 0.008 (weak) | 2.5 µrad | 0.003 px |
| 1e−14 | 1 km | 0.55 (weak–moderate) | 8.0 µrad | 0.009 px |
| 1e−13 | 1 km | 5.5 (strong) | 25 µrad | 0.027 px |

**Citations.** [1], [2], [4], [11], [12], [13], [18], [19].

**Relevance to OptiTrack.**

- **No Cn² model is needed in the coarse loop at any plausible SIH demo range.** AoA is three or more orders of magnitude below the measured pixel scale.
- Turbulence matters to OptiTrack through **scintillation**, which makes the beacon blob's intensity flicker and can cause missed detections (`src/sim/detector.ts` thresholds). It does not matter through AoA. In weak fluctuations the plane-wave scintillation index is about σ_R² [2] (THEORETICAL).
- Any residual AoA jitter would be absorbed automatically by the adaptive R̂ in `src/sim/estimator.ts`. R̂ grows with white innovation scatter (methodology §E).
- The PS "atmosphere" disturbances in the simulation are image-domain models (haze, jitter, noise), not Cn² models. That is appropriate for the PS, and it should be stated as such.

**MEASURED vs THEORETICAL.** All THEORETICAL. Cn² was never measured. OptiTrack runs were indoor or short range.

---

## 5. Latency-induced pointing error

**Physics (THEORETICAL, kinematics).**

- **Basic error.** If the loop acts on a measurement that is τ old, the error is e ≈ θ(t) − θ(t−τ) ≈ ω·τ + ½·α·τ², where ω is the relative angular rate and α the angular acceleration.
- **Random rate.** For a zero-mean random rate with standard deviation σ_ω, the rms lag is ≈ τ·σ_ω.
- **Mean rate.** A non-zero mean rate produces a *bias*, not jitter (see §2).
- **Delay and bandwidth.** A pure delay adds phase lag ω·τ at frequency ω. This caps the usable crossover frequency and therefore the loop bandwidth [24]. Through the Tyler-type residual (f_T/f_3dB)² [18], [19], latency feeds back into the error even without the explicit ω·τ term.
- **Visual servo loops.** Corke & Good [20] identify sensing and processing latency as a dominant dynamic effect in camera-in-the-loop servo systems.
- **Light-time point-ahead is a different effect.** It is geometric, φ = 2v_t/c: about 51 µrad for a 500-km LEO and 18 µrad for GEO [18]. For a 1-km terrestrial link, L/c = 3.3 µs (CALCULATED), so it is negligible. OptiTrack's latency is processing and transport latency, not light time.

**OptiTrack latency (MEASURED components, see the header table).**

- Capture→host is about 101–118 ms (median).
- Serial round trip is 21 ms.
- Firmware blocking is 65–190 ms per move.
- Real-session frame age is 115–138 ms.
- End-to-end latency is NOT MEASURED.

So τ ≥ ~0.1 s is a lower bound (THEORETICAL inference). The true loop delay also includes processing, command transport and servo travel.

**Illustrative lag.** THEORETICAL, CALCULATED with τ = 0.101–0.118 s:

| Relative rate | Lag | Rig px (0.0528°/px) | If on the PS camera (0.006253°/px) |
|---|---|---|---|
| 1.1 °/s (≈ fastest PS scene motion; methodology §C) | 0.11–0.13° | 2.1–2.5 px | 18–21 px, above the 10 px PS-17 threshold (hypothetical: the PS simulation does not have phone latency) |
| 5 °/s | 0.51–0.59° | 9.6–11 px | — |
| 27.89 °/s (MEASURED median hand-held target speed, run `123928`) | 2.8–3.3° | 53–62 px | — |

For the last row, the MEASURED median moving-target error in the same session was 4.78° (handoff §9). An uncompensated 0.1-s lag alone accounts for the same order of magnitude. Servo saturation (20–30 °/s sweep against a 28 °/s median target) and the 76 % of frames at an end stop also contribute. **This is a consistency check, not a validation.** There is no ground truth, and the motion was hand-held.

**Citations.** [18], [19], [20], [24].

**Relevance to OptiTrack.**

- The analytic home is `src/sim/envelope.ts`. Its PS-17 `lag_budget_px` already uses relRate·(lagS + 1/fps).
- A hardware profile of the envelope would need lagS set to the measured end-to-end τ, once it exists (handoff priority 5).
- The controller-side home is the existing `lead` hook in `pipeline.py` (§6).

**MEASURED vs THEORETICAL.**

- MEASURED: the latency components and the session target speed.
- CALCULATED (THEORETICAL): every lag value.
- NOT MEASURED: end-to-end τ.

---

## 6. Predictive pointing control: lead, feed-forward, Kalman prediction, Smith predictor

**Physics (THEORETICAL).**

- **CV prediction to command time.** With the constant-velocity model [23], the predicted bearing is θ̂(t+τ) = θ̂ + ω̂·τ. Its prediction variance is P_θθ + 2τ·P_θω + τ²·P_ωω + q·τ³/3. The last term is `coastSigmaDeg()` in `envelope.ts`.
- **What prediction leaves behind.** The residual latency error after prediction is (ω − ω̂)·τ + ½·α·τ². Prediction therefore replaces the *target-rate* spread σ_ω by the *rate-estimate error* σ_ω̃, plus an acceleration term. It cannot remove the acceleration term without a higher-order model.
- **Smith predictor.** It feeds back a model-predicted output so that the dead time drops out of the closed-loop characteristic equation, at least in the nominal case [22]; original paper [21]. Its known limits: it relies on an accurate plant and delay model, and it cannot be used for open-loop unstable plants [22].
- **Feed-forward.** Target-velocity feed-forward combined with axis velocity control gave robust, high-performance visual tracking in Corke & Good's experiments and simulations [20]. This statement comes from the indexed abstract; the full text was not read.

**Evidence of benefit.**

- Soysal & Efe [25] (simulation, quadrant-detector cooperative beam tracking): Kalman prediction gave "about 15 % improvement in azimuth and 31 % improvement in elevation" over the raw detector output. Full text read.
- Li [26] (SOURCE-REPORTED, abstract only): a CNN + Kalman camera loop with 98.5 % tracking accuracy and 1 Gbps up to 2 km. The abstract lists predictive tracking as *future* work, so it is not evidence for latency lead.
- Rüddenklau et al. [46] address feed-forward compensation of body-pointing uncertainties in laser terminals. Only the title and venue were verified.
- Briantcev et al. [45] predict turbulence beam wander with RNNs.

**Risk (MEASURED on OptiTrack).** Extrapolating a wrong rate is harmful. In run `034137`, a hand-held laser drove the estimated rate to −46 °/s and the coasting prediction drove the gimbal into its end stops (handoff §4 CGT; `pipeline.py` comment). This is why `coast_motion = false` and the `lead_min_speed_deg_s` gate exist.

**Citations.** [20], [21] (UNVERIFIED REFERENCE, bibliographic details), [22], [23], [24], [25], [26], [45], [46].

**Relevance to OptiTrack.**

- The CV lead hook already exists: `aim = estimate + rate · lead · lead_fraction`, with `lead = t_cmd_eff − t_exp`. It is a first-order Smith-style predictor on the estimator state, disabled by `lead_fraction = 0`.
- The simulation controller already uses rate feed-forward (0.96).
- The research supports enabling lead only after three things:
  - the end-to-end latency is measured (handoff priority 5);
  - the rate estimate is shown to be accurate enough that σ_ω̃ ≪ σ_ω;
  - lead is evaluated with the held/moving split in `tracking_report.py` (handoff priority 9).

**MEASURED vs THEORETICAL.**

- MEASURED: the run `034137` failure mode.
- SIMULATED (in the literature): the benefit figures of [25].
- NOT MEASURED: any lead benefit on OptiTrack.

---

## 7. Track-before-detect (TBD) and temporal evidence accumulation

**Physics.**

- **The two paradigms.** *Detect-then-track* (DTT) thresholds every frame and hands point detections to the tracker. OptiTrack does this, with a threshold at background mean + 5 sd (methodology §B). *TBD* removes the per-frame detection and feeds the sensor data to the tracker, so evidence is integrated along hypothesised trajectories before any decision is made [30].
- **Established approaches:**
  - dynamic programming / Viterbi-style integration (Barniv [27]; performance analysis by Tonissen & Evans [28]);
  - 3-D (space–time) matched filtering for optical moving targets (Reed, Gagliardi & Shao [47]; Reed, Gagliardi & Stotts [31]);
  - particle-filter TBD (Salmond & Birch [29]), extended to fluctuating target amplitude (Rutten, Gordon & Maskell [32]).
- **Comparison.** Davey, Rutten & Cheung [30] compare Bayesian-grid, dynamic-programming, particle-filter and H-PMHT TBD on detection performance and computation cost.
- **Ideal gain (THEORETICAL, matched-filter argument).** For a non-fluctuating target in white Gaussian noise, coherently summing N frames along the *correct* trajectory raises the power SNR by up to a factor N. Real gains are smaller, for three reasons:
  - velocity and trajectory mismatch;
  - the multiple-testing penalty of searching many trajectory hypotheses, which raises the false-alarm rate;
  - amplitude fluctuation, such as scintillation [32].
- **When TBD wins.** At low per-frame SNR, where a per-frame threshold would miss the target. **When it does not.** When the beacon is bright, or when it is simply *absent*: TBD cannot recover a source that is switched off.
- **Cost.** A multi-frame window adds decision latency, which works against §5.

**Citations.** [27], [28], [29], [30] (abstract read), [31], [32], [47].

**Relevance to OptiTrack (MEASURED, real recordings without ground truth; handoff §8).**

| Recording | Detection | What it means for TBD |
|---|---|---|
| `064558` | 98.3 % | DTT is enough. |
| `065047` | 67.5 % | The laser was switched off and on several times, so most misses are true absences that TBD cannot fix. |
| `063934` | 94.4 % | Blur at 24 FPS; this is the only plausible TBD candidate. |
| Rig session `123928` | 47.5 % | Hand-held laser, 76 % of frames at an end stop (handoff §9). |

OptiTrack already accumulates temporal evidence *at decision level*: ROI segmentation around the prediction, estimate-based lock with time dwell, and posterior retention (methodology §B, §I–K). Pixel-level TBD would belong in `src/sim/detector.ts`, as a prediction-gated multi-frame ROI stack. It must stay behind the physical and NIS gates (handoff priority 10), and it can only be evaluated once there is ground truth (handoff priority 1).

**MEASURED vs THEORETICAL.**

- MEASURED: detection rates.
- THEORETICAL: TBD gains.
- NOT MEASURED: any TBD on OptiTrack.

---

## 8. Active, uncertainty-driven reacquisition and search

**Physics.**

- **Classical search theory.** Koopman's random-search law gives P_d(t) = 1 − exp(−W·v·t/A), for sweep width W, speed v and area A [40]. Stone's theory allocates search effort to maximise the detection probability, given the prior and the detection function [39]. The formula and the theory are given in their standard textbook form; the book texts were not consulted.
- **FSO acquisition scans:**
  - For a circular uncertainty region with Rayleigh-distributed (circular-Gaussian) receiver location, the Archimedean **spiral is optimal** in acquisition time: it scans the contours of higher probability mass first. This is argued by Bashir & Alouini [33], citing Li, Yu, Ma & Tan [34].
  - An elliptical uncertainty with known covariance can be linearly mapped to a circular one [33].
  - When the per-dwell **probability of detection is low** (photon-limited), an *adaptive spiral* that prioritises subregions of higher probability mass, and a *shotgun* Gaussian random search, both beat the plain spiral. The adaptive spiral needs higher pointing accuracy [33].
- **Jitter during the scan.** Hechenblaikner [35]–[37] derives the probability of failing to acquire because of beam jitter, and the maximum tolerable jitter for a given track overlap and success probability [35]. He also analyses its dependence on the jitter spectrum, detector integration time and scan speed [36], [37].
- **Raster scans.** Wang, Kahn & Lau [38] optimise raster scans and beam divergence for short-range (1–3 km) covert links.
- **Information-driven search.** Mutual-information control with particle filters [41] and Bayesian search for a lost target [42] are the robotics counterparts.

**Citations.** [33] (arXiv full text read), [34], [35]–[37], [38], [39], [40], [41], [42].

**Relevance to OptiTrack.**

- **What already exists** (SOURCE-REPORTED / CALCULATED / SIMULATED, methodology §L–N):
  - spiral is the default;
  - the envelope implements the swept-coverage bound and the spiral cover time;
  - warm search runs around the retained posterior;
  - on the PS profile the posterior outgrows the screen by the 2.6-s coast limit (σ = 3.75°, 99 % semi-axis 11.4°, against an 8.77° screen half-diagonal; CALCULATED there), so long losses fall back to cold search;
  - the hybrid planner improved cold acquisition but is not promoted (one envelope contradiction);
  - 58 % of spiral frames request more than the 5 °/s slew limit (SIMULATED).
- **The literature agrees with the default.** When the beacon is in the field of view, OptiTrack's per-frame detection probability is high, which is the regime where the spiral is the right default [33]. Probability-weighted or adaptive search is worth testing only for faint or low-P_d beacons. That matches the "not promoted" decision.
- **Scan pitch on the rig.** Hechenblaikner's overlap condition [35] implies that the effective scan pitch on the rig must include actuator error: 0.78° RMS tilt plus whole-degree steps (THEORETICAL inference).
- **Modules:** `src/sim/searchPlanner.ts`, `src/sim/searchSupervisor.ts`, `src/sim/envelope.ts`.

**MEASURED vs THEORETICAL.**

- SIMULATED: the search results above.
- THEORETICAL: optimality arguments.
- NOT MEASURED: search on the real rig (all real-rig sessions used `--search hold`; handoff §4).

---

## 9. Evaluation of the proposed quantity Π_O (a PROPOSED OptiTrack MODEL)

```
Π_O = ( σ_m² + τ²·σ_θdot² + σ_turb² ) / (w_eq/L)²
```

- σ_m: measurement (centroid) angular noise.
- τ: total loop latency.
- σ_θdot: standard deviation of the target angular rate.
- σ_turb: turbulence-induced angular wander.
- w_eq/L: equivalent beam half-width, expressed as an angle.

### 9.1 What it represents (derivation)

Model the per-axis angular pointing error as the sum of three independent zero-mean terms: θ_err = n_m + τ·ω + n_turb. Its variance is the numerator, σ_θ,tot². The receiver-plane displacement standard deviation is σ_s = L·σ_θ,tot (§2), and the equivalent beam radius is w_zeq = L·θ_eq (§1). Therefore:

```
Π_O = σ_θ,tot² / θ_eq² = σ_s² / w_zeq²
```

**Π_O is the ratio of the total per-axis pointing-error variance to the squared equivalent beam radius.** With the Farid & Hranilovic parameter γ = w_zeq/(2σ_s) ([1], Eq. 11; called ξ in [9]):

```
Π_O = 1 / (4 γ²)          (exactly, for per-axis σ and 1/e² equivalent radius)
```

This is a monotone, decreasing function of γ. If Π_O were defined with the *radial* variance 2σ_s² instead, it would be 1/(2γ²). The definition must fix this convention.

**Consequences under the zero-boresight model of [1]** (CALCULATED from [1], Eq. 11):

```
f(h_p)          = γ² · h_p^(γ²−1) / A0^(γ²),   0 ≤ h_p ≤ A0
E[h_p] / A0     = γ² / (1 + γ²)  = 1 / (1 + 4 Π_O)
P(h_p < η A0)   = η^(γ²)          = η^(1 / (4 Π_O))          (pointing-only outage)
requirement P_out ≤ P*  at fade depth η   ⇔   Π_O ≤ ln η / (4 ln P*)
```

Example (THEORETICAL): a 3-dB fade (η = 0.5) at P* = 10⁻³ requires Π_O ≤ 0.025 (γ ≥ 3.16). At P* = 10⁻² it requires Π_O ≤ 0.038.

### 9.2 Assumptions it silently makes

1. **Small angles.** r = L·tan θ ≈ L·θ.
2. **Far field and a fixed geometry.** w_zeq ∝ L, so w_eq/L is a range-independent angle. The Gaussian h_p approximation also needs w_z/a > 6 [1].
3. **Every term zero-mean, Gaussian, independent and circularly symmetric.** Each axis is identical, so the radial error is Rayleigh.
4. **The rate is constant over τ** (no ½·α·τ² term) **and τ itself is fixed** (no latency jitter).
5. **Measurement noise reaches the pointing error one-to-one.** That is, no closed-loop filtering. It is an upper bound for white noise, but it is wrong for correlated noise.
6. **No actuator error.** No quantisation, backlash or deadband.
7. **No boresight bias.**
8. **Stationarity** over the evaluation window.
9. **σ_turb is a single, well-defined quantity.** In fact, AoA at the tracking camera (§4) and beam wander at the far receiver (§3) are different physical terms that enter the loop differently.

### 9.3 Relation to established quantities

| Established quantity | Definition in source | Relation to Π_O (same per-axis, 1/e² conventions) |
|---|---|---|
| Farid & Hranilovic γ [1] (ξ in [8], [9]) | γ = w_zeq/(2σ_s), "ratio between the equivalent beam radius at the receiver and the pointing error displacement standard deviation" | Π_O = 1/(4γ²), **identical information** |
| Pointing-loss pdf, mean loss and outage [1] | f(h_p), E[h_p], P_out above | closed-form functions of Π_O (§9.1) |
| Nonzero-boresight model [8], [9] | adds bias s; ξ as above | Π_O covers only the jitter part; the bias needs a second ratio s/w_zeq |
| Toyoshima et al. [14] | optimum "ratio of the beam divergence angle to the random angular jitter", (w0/σ)_opt; Table 1: 4.12 (BER 10⁻²), 6.53 (10⁻⁶), 8.96 (10⁻¹²) | if w0 is the 1/e² divergence half-angle and σ the per-axis jitter, Π_O,opt = (σ/w0)² ≈ 0.059 / 0.023 / 0.012. The conventions were not checked in the paywalled full text. |
| Kaushal & Kaddoum [4], Fig. 7 | BER vs SNR for θ_div/σ_jitter = 3, 5, 7, 10 | the same normalised jitter; Π_O = (σ/θ)², with a factor 4 if θ_div is the full angle |
| Carrasco-Casado & Mata-Calvo [18], Eq. 8.35 | pointing impact factor β_pointing = √(σ²_pointing)/ϑ_beam (ϑ_beam = 1/e² divergence radius); "pointing errors can be usually assumed negligible when β < 0.2" | Π_O ≈ β², so the β < 0.2 rule means Π_O < 0.04, up to the radial/per-axis convention ([18] Eq. 8.34 uses the Rayleigh variance) |
| Chen & Gardner [15]; Arnon [16]; Kiasaleh [17] | link design and BER or pdf with random pointing jitter relative to the beam | same design parameter family (titles and abstracts only; full texts not read) |
| Tyler / Carrasco-Casado residual [18], [19] | σ_TJ² = (f_T/f_3dB)²·(λ/D)², bandwidth-limited tracking residual | the **established counterpart of the latency term**: limited loop bandwidth (and latency limits bandwidth, §5) leaves a residual variance that is added to the budget |
| Hechenblaikner [35] | maximum tolerable jitter for a given scan-track overlap and success probability | the acquisition-side analogue (jitter normalised to capture radius / track width) |
| OptiTrack `envelope.ts` PS-17 | FEASIBLE if jitter supremum + relRate·(lagS + 1/fps)/ifov ≤ 10 px; RMS variant: jitter RMS floor vs threshold | **the worst-case, linear-sum version of the same budget, already in the code**, with the PS threshold in place of a beam width |

The 2025 forward-looking survey on pointing errors [43] was searched for a latency-inclusive normalised pointing metric, as were general pointing-error models for directional links [44]. None was found in the parts that could be read.

**Interpretation.** In each of these sources, the jitter-to-beam-width ratio is the design quantity. Π_O is that ratio squared and inverted, expressed in angle, with the jitter variance written out as a sum of named contributions.

### 9.4 Weaknesses, and a corrected form (PROPOSED, THEORETICAL, not validated)

1. **Latency term.**
   - Without prediction, use E[ω²] = μ_ω² + σ_ω². The μ_ω·τ part is a bias and belongs in the nonzero-boresight model [8], [9].
   - With the CV predictor (§6), replace σ_θdot by the rate-estimate error σ_ω̃, and add ¼·τ⁴·σ_α².
2. **Measurement term.** Use σ_m²·G_m, where G_m is the closed-loop noise gain. For white measurement noise sampled at the frame rate, G_m = (1/π)·∫₀^π |T(e^{jΩ})|² dΩ, with T the complementary sensitivity (standard linear-systems result; T as in [24]). G_m < 1 for a low-bandwidth loop, and it reaches 1 only if the loop passes all noise.
3. **Missing actuator term σ_act².** For uniform quantisation alone, q = 0.876° per whole servo degree gives q/√12 = 0.25° (CALCULATED). Add backlash residual and deadband (0.5°) on top. The MEASURED compensated tilt RMS of 0.78° is three times the quantisation-only value, so other mechanical error dominates. **On the cardboard rig this term dwarfs every term in Π_O.**
4. **Turbulence term.** Split it into two parts:
   - σ_AoA², which enters through the measurement and is partly tracked out when f_3dB > f_T;
   - the per-axis beam wander ⟨r_c²⟩/(2L²), which a camera watching the beacon cannot correct (§3).
5. **Bandwidth residual.** Where turbulence or platform tilt dominates, add the Tyler-type residual (f_T/f_3dB)²·(λ/D)² [18], [19].
6. **Distribution shape.** The model assumes Gaussian errors. Several OptiTrack terms are not Gaussian:
   - quantisation and the PS uniform jitter are uniform (`envelope.ts` uses U(−J, J));
   - slew saturation and end stops give clipped errors;
   - heavy-tailed (Laplace) and Markov tracking-error models are also used in the literature [43].

```
PROPOSED corrected form (THEORETICAL):
Π_O' = [ σ_m²·G_m + τ²·σ_ω̃² + ¼·τ⁴·σ_α² + σ_AoA²·G_m + ⟨r_c²⟩/(2L²) + σ_act² ] / θ_eq²
with a separate bias ratio  b = (μ_ω·τ + θ_boresight) / θ_eq   →  nonzero-boresight model [8], [9]
```

### 9.5 Verdict

**A REPACKAGING OF AN ESTABLISHED METRIC.**

- With consistent conventions, Π_O = 1/(4γ²) = σ_s²/w_zeq², exactly. It is also the inverse square of Toyoshima's w0/σ [14] and of Kaushal & Kaddoum's θ_div/σ_jitter [4], and the square of Carrasco-Casado & Mata-Calvo's β_pointing [18], up to the per-axis/radial and half/full-angle factors.
- **The explicit latency term τ²·σ_θdot² is not physically new.**
  - Rate × delay is elementary kinematics.
  - Latency as a dominant dynamic effect of camera-in-the-loop control is established [20].
  - Bandwidth-limited residual jitter is a standard term in lasercom tracking budgets [18], [19].
  - OptiTrack's own envelope already budgets relRate·(lagS + 1/fps).
- Writing the latency term inside a link-normalised ratio for a *camera coarse loop* is at most a **presentational, application-specific decomposition**. This search did not find that exact grouping under any name, but absence from one search is not evidence of novelty.
- **No novelty claim is supported.** As written, the term also mis-models the bias and the predicted case (§9.4).

### 9.6 Estimating Π_O from OptiTrack data: what is measurable now

**None of Π_O has been measured.** The status of each term:

| Term | Status | What exists | How it could be estimated |
|---|---|---|---|
| σ_m | **NOT MEASURED** | Camera scale 18.952 px/° (MEASURED). HOLD check 0.4 px image shift (MEASURED, `cardboard_test` run `035543`): a drift indicator, not centroid noise. R̂ converges to 5.6 px on ±10 px PS jitter (SIMULATED). | Record a static beacon with the gimbal held; compute the per-axis centroid standard deviation from the per-frame centroids in `runs/phone-*/frames.csv` / `telemetry.csv`; convert to degrees. Measurable now. |
| τ | **PARTIALLY MEASURED** | Capture→host 101–118 ms, serial RTT 21 ms, firmware reply 65–190 ms (MEASURED). End-to-end NOT MEASURED. | A photon→servo test (LED step plus servo encoder or image of a fiducial), handoff priority 5. |
| σ_θdot (or σ_ω̃) | **NOT MEASURED under control** | Run `123928`: median 27.89 °/s, p90 101.11 °/s (MEASURED from detections, hand-held, no ground truth). Estimated rates are logged in `darkhorse.jsonl`. | Controlled sweeps at ≤ 20 °/s (handoff priority 3). σ_ω̃ needs ground-truth rate. |
| σ_turb | **NOT MEASURED** | THEORETICAL: ≤ 0.03 px even at 1 km with Cn² = 10⁻¹³ (§4). | Outdoor static-beacon recording; AoA variance after removing mount motion; or a scintillometer. |
| w_eq/L | **UNDEFINED for OptiTrack** | No transmit beam, no link distance. | Declare from a target terminal design (THEORETICAL). Or substitute a capture half-angle: rig lock gate 0.64° (SOURCE-REPORTED), PS lock-enter 0.11°, or PS-17 10 px = 0.0625°. With a capture angle, Π_O is an RMS capture index, not a link metric. |
| σ_act (missing) | **MEASURED proxy** | Compensated tilt 0.78° RMS relative; implied bias 0.34–0.42° (CALCULATED, §2). | Already in the calibration logs. |

**Illustration only** (THEORETICAL, CALCULATED; this is *not* a measurement of Π_O):

- **Rig against its own lock gate.** Take the actuator term alone against the rig lock gate as a capture half-angle: Π ≈ (0.78/0.64)² ≈ 1.5, so γ ≈ 0.41. This matches the handoff observation that "TRACK is rarely declared on this rig" (§12).
- **Rig against a narrow beam.** Against a hypothetical 1-mrad (0.057°) beam half-angle, Π ≈ 185. Under the §9.1 model, the link would essentially never close.
- **Conclusion from both.** A whole-degree coarse stage alone cannot hold a mrad-class beam. A fine stage is required, as in the gimbal + FSM hybrids surveyed by Kaymak et al. [3].

---

## 10. Implications for OptiTrack

1. **Do not present Π_O as novel.** If you use it, define it as Farid & Hranilovic's γ (Π_O = 1/(4γ²)), or as β_pointing², in OptiTrack notation. Cite [1], [14] and [18], and state the per-axis, 1/e² conventions.
2. **If it is ever implemented, put it beside `src/sim/envelope.ts`** as a separate, THEORETICAL, link-level RMS row. Reuse `jitterFloor()` and the lag term. Add σ_act and a separate bias ratio. Do not mix it into the PS-16..20 rows.
3. **Measure end-to-end latency first** (handoff priority 5). It sets the τ term, decides whether `lead_fraction` should ever be non-zero, and gives `envelope.ts` a real lagS for the hardware.
4. **On the cardboard rig, the actuator dominates the budget.** 0.78° RMS compares with ~0.1° of lag per °/s of target rate and with far less than one pixel of turbulence. Hardware (the centidegree Codex gimbal, handoff priority 7) improves the pointing budget more than any estimator change.
5. **Prediction.** The CV lead hook already exists. Enable it only with the speed gate, after latency is measured. Judge it on the held/moving split, and expect benefit only for moving targets of a few °/s or more, where τ·σ_ω dominates.
6. **No Cn² or beam-wander model is needed for the coarse loop** at demo ranges (both are ≪ 1 px). Turbulence matters only through scintillation affecting detection.
7. **TBD only for faint or blurred beacons** (for example `063934`). It must be gated behind the physical and NIS gates, it needs ground truth to evaluate, and it costs latency. It cannot help when the beacon is off (`065047`).
8. **Keep spiral search as the default.** This is consistent with [33] at high P_d. Adaptive or probability-weighted search is worth testing only for low per-dwell P_d. The scan pitch must allow for actuator error [35].

---

## References

Verification legend: **[V-full]** full text or the relevant section read; **[V-abs]** abstract or publisher page read; **[V-bib]** bibliographic record verified (Crossref or the publisher), content not read; **UNVERIFIED REFERENCE** could not be confirmed online.

1. A. A. Farid and S. Hranilovic, "Outage capacity optimization for free-space optical links with pointing errors," *J. Lightwave Technol.*, vol. 25, no. 7, pp. 1702–1710, 2007. doi:10.1109/JLT.2007.899174. [V-full]
2. L. C. Andrews and R. L. Phillips, *Laser Beam Propagation through Random Media*, 2nd ed., SPIE Press (PM152), 2005. doi:10.1117/3.626196. [V-bib; the formulas used here were checked via [1], [10] and [11], not in the book]
3. Y. Kaymak, R. Rojas-Cessa, J. Feng, N. Ansari, M. Zhou, and T. Zhang, "A survey on acquisition, tracking, and pointing mechanisms for mobile free-space optical communications," *IEEE Commun. Surveys Tuts.*, vol. 20, no. 2, pp. 1104–1123, 2018. doi:10.1109/COMST.2018.2804323. [V-full]
4. H. Kaushal and G. Kaddoum, "Optical communication in space: Challenges and mitigation techniques," *IEEE Commun. Surveys Tuts.*, vol. 19, no. 1, pp. 57–96, 2017. doi:10.1109/COMST.2016.2603518. [V-full, arXiv:1506.04836 version]
5. H. Kaushal, V. K. Jain, and S. Kar, *Free Space Optical Communication*, Springer (Optical Networks), 2017. doi:10.1007/978-81-322-3691-7. [V-bib]
6. A. K. Majumdar, *Advanced Free Space Optics (FSO): A Systems Approach*, Springer Series in Optical Sciences, 2015. doi:10.1007/978-1-4939-0918-6. [V-bib]
7. M. A. Khalighi and M. Uysal, "Survey on free space optical communication: A communication theory perspective," *IEEE Commun. Surveys Tuts.*, vol. 16, no. 4, pp. 2231–2258, 2014. doi:10.1109/COMST.2014.2329501. [V-bib]
8. F. Yang, J. Cheng, and T. A. Tsiftsis, "Free-space optical communication with nonzero boresight pointing errors," *IEEE Trans. Commun.*, vol. 62, no. 2, pp. 713–725, 2014. doi:10.1109/TCOMM.2014.010914.130249. [V-bib; the model was read as quoted in [9]]
9. I. S. Ansari, M.-S. Alouini, and J. Cheng, "Ergodic capacity analysis of free-space optical links with nonzero boresight pointing errors," *IEEE Trans. Wireless Commun.*, vol. 14, no. 8, pp. 4248–4264, 2015. doi:10.1109/TWC.2015.2418285. [V-full, arXiv:1805.05571]
10. M. A. Cox, L. Gailele, L. Cheng, and A. Forbes, "Modelling the memory of turbulence-induced beam wander," arXiv:1907.10519, 2019. [V-full, preprint; journal version not verified]
11. K. S. Shaik, "Atmospheric propagation effects relevant to optical communications," *TDA Progress Report* 42-94, JPL, Apr.–Jun. 1988. https://ntrs.nasa.gov/citations/20040191353 [V-full]
12. G. C. Valley, "Isoplanatic degradation of tilt correction and short-term imaging systems," *Appl. Opt.*, vol. 19, no. 4, p. 574, 1980. doi:10.1364/AO.19.000574. [V-abs]
13. J. K. Lawson and C. J. Carrano, "Using historic models of Cn² to predict r0 and regimes affected by atmospheric turbulence for horizontal, slant and topological paths," LLNL UCRL-CONF-222540 (SPIE Optics & Photonics), 2006. https://www.osti.gov/servlets/purl/897959 [V-full; source of the HV formula and parameters]
14. M. Toyoshima, T. Jono, K. Nakagawa, and A. Yamamoto, "Optimum divergence angle of a Gaussian beam wave in the presence of random jitter in free-space laser communication systems," *J. Opt. Soc. Am. A*, vol. 19, no. 3, pp. 567–571, 2002. doi:10.1364/JOSAA.19.000567. [V-abs; abstract and Table 1 read on the publisher page; the definitions of w0 and σ in the full text were not checked]
15. C.-C. Chen and C. S. Gardner, "Impact of random pointing and tracking errors on the design of coherent and incoherent optical intersatellite communication links," *IEEE Trans. Commun.*, vol. 37, no. 3, pp. 252–260, 1989. doi:10.1109/26.20099. [V-bib]
16. S. Arnon, "Effects of atmospheric turbulence and building sway on optical wireless-communication systems," *Opt. Lett.*, vol. 28, no. 2, pp. 129–131, 2003. doi:10.1364/OL.28.000129. [V-abs]
17. K. Kiasaleh, "On the probability density function of signal intensity in free-space optical communications systems impaired by pointing jitter and turbulence," *Opt. Eng.*, vol. 33, no. 11, pp. 3748–3757, 1994. doi:10.1117/12.181939. [V-bib]
18. A. Carrasco-Casado and R. Mata-Calvo, "Space optical links for communication networks," in *Springer Handbook of Optical Networks*, Springer, 2020, pp. 1057–1103. doi:10.1007/978-3-030-16250-4_34. [V-full, arXiv:2012.13166, titled there "Free-space optical links for space communication networks"]
19. G. A. Tyler, "Bandwidth considerations for tracking through turbulence," *J. Opt. Soc. Am. A*, vol. 11, no. 1, p. 358, 1994. doi:10.1364/JOSAA.11.000358. [V-bib; content used via [18]]
20. P. I. Corke and M. C. Good, "Dynamic effects in visual closed-loop systems," *IEEE Trans. Robot. Autom.*, vol. 12, no. 5, pp. 671–683, 1996. doi:10.1109/70.538973. [V-bib; abstract summary from a search index]
21. O. J. M. Smith, "Closer control of loops with dead time," *Chem. Eng. Prog.*, vol. 53, no. 5, pp. 217–219, 1957. **UNVERIFIED REFERENCE** (journal, volume and pages not confirmed online; the existence of "Smith 1957" as the Smith-predictor origin is confirmed by [22]).
22. J. E. Normey-Rico, T. L. M. Santos, R. C. C. Flesch, and B. C. Torrico, "Control of dead-time process: From the Smith predictor to general multi-input multi-output dead-time compensators," *Front. Control Eng.*, vol. 3, 953768, 2022. doi:10.3389/fcteg.2022.953768. [V-full]
23. Y. Bar-Shalom, X. R. Li, and T. Kirubarajan, *Estimation with Applications to Tracking and Navigation*, Wiley, 2001. doi:10.1002/0471221279. [V-bib]
24. K. J. Åström and R. M. Murray, *Feedback Systems: An Introduction for Scientists and Engineers*, Princeton Univ. Press, 2008. doi:10.1515/9781400828739. [V-bib]
25. G. Soysal and M. Efe, "Kalman filter aided cooperative optical beam tracking," *Radioengineering*, vol. 19, no. 2, pp. 242–248, 2010. https://www.radioeng.cz/fulltexts/2010/10_02_242_248.pdf [V-full]
26. S. Li, "Computer vision-based laser communication system for robust optical beam tracking and alignment," *Sci. Rep.*, vol. 15, art. 35417, 2025. doi:10.1038/s41598-025-17695-7. [V-abs; results are SOURCE-REPORTED]
27. Y. Barniv, "Dynamic programming solution for detecting dim moving targets," *IEEE Trans. Aerosp. Electron. Syst.*, vol. AES-21, no. 1, pp. 144–156, 1985. doi:10.1109/TAES.1985.310548. [V-bib]
28. S. M. Tonissen and R. J. Evans, "Performance of dynamic programming techniques for track-before-detect," *IEEE Trans. Aerosp. Electron. Syst.*, vol. 32, no. 4, pp. 1440–1451, 1996. doi:10.1109/7.543865. [V-bib]
29. D. J. Salmond and H. Birch, "A particle filter for track-before-detect," in *Proc. American Control Conf.*, 2001, pp. 3755–3760. doi:10.1109/ACC.2001.946220. [V-bib]
30. S. J. Davey, M. G. Rutten, and B. Cheung, "A comparison of detection performance for several track-before-detect algorithms," *EURASIP J. Adv. Signal Process.*, vol. 2008, 428036, 2008. doi:10.1155/2008/428036. [V-abs]
31. I. S. Reed, R. M. Gagliardi, and L. B. Stotts, "Optical moving target detection with 3-D matched filtering," *IEEE Trans. Aerosp. Electron. Syst.*, vol. 24, no. 4, pp. 327–336, 1988. doi:10.1109/7.7174. [V-bib]
32. M. G. Rutten, N. J. Gordon, and S. Maskell, "Recursive track-before-detect with target amplitude fluctuations," *IEE Proc. Radar Sonar Navig.*, vol. 152, no. 5, pp. 345–352, 2005. doi:10.1049/ip-rsn:20045041. [V-bib]
33. M. S. Bashir and M.-S. Alouini, "Adaptive acquisition schemes for photon-limited free-space optical communications," *IEEE Trans. Commun.*, vol. 69, no. 1, pp. 416–428, 2021. doi:10.1109/TCOMM.2020.3027886. [V-full, arXiv:2001.04010]
34. X. Li, S. Yu, J. Ma, and L. Tan, "Analytical expression and optimization of spatial acquisition for intersatellite optical communications," *Opt. Express*, vol. 19, no. 3, pp. 2381–2390, 2011. doi:10.1364/OE.19.002381. [V-bib; the optimality claim was read as cited in [33]]
35. G. Hechenblaikner, "Analysis of performance and robustness against jitter of various search methods for acquiring optical links in space," *Appl. Opt.*, vol. 60, no. 13, p. 3936, 2021. doi:10.1364/AO.419594. Erratum: *Appl. Opt.*, vol. 61, no. 36, p. 10801, 2022, doi:10.1364/AO.481400. [V-abs]
36. G. Hechenblaikner, "Impact of spectral noise shape and correlations of laser beam jitter on acquiring optical links in space," *Appl. Opt.*, vol. 61, no. 3, p. 710, 2022. doi:10.1364/AO.447209. [V-abs]
37. G. Hechenblaikner, "Probabilistic model to spatially acquire optical links in space under the influence of band-limited beam jitter," *Appl. Opt.*, vol. 62, no. 6, p. 1582, 2023. doi:10.1364/AO.481093. [V-bib]
38. J. Wang, J. M. Kahn, and K. Y. Lau, "Minimization of acquisition time in short-range free-space optical communication," *Appl. Opt.*, vol. 41, no. 36, p. 7592, 2002. doi:10.1364/AO.41.007592. [V-abs]
39. L. D. Stone, *Theory of Optimal Search*, Academic Press (Mathematics in Science and Engineering), 1975. [V-bib via Crossref record of the front matter, doi:10.1016/S0076-5392(08)60541-X; the book text was not read]
40. B. O. Koopman, *Search and Screening: General Principles with Historical Applications*, Pergamon Press, 1980. [V-bib via the SIAM Review book review, doi:10.1137/1023109; the random-search formula is given in its standard form, not checked against the book]
41. G. M. Hoffmann and C. J. Tomlin, "Mobile sensor network control using mutual information methods and particle filters," *IEEE Trans. Autom. Control*, vol. 55, no. 1, pp. 32–47, 2010. doi:10.1109/TAC.2009.2034206. [V-bib]
42. F. Bourgault, T. Furukawa, and H. F. Durrant-Whyte, "Coordinated decentralized search for a lost target in a Bayesian world," in *Proc. IEEE/RSJ IROS*, 2003, vol. 1, pp. 48–53. doi:10.1109/IROS.2003.1250604. [V-bib]
43. M. Ghanbari, M. T. Dabiri, O. S. Badarneh, M. Hasna, Y. H. Al-Badarneh, M. K. Alshawaqfeh, and K. Qaraqe, "When future communications shift toward narrow beams: A forward looking survey on pointing errors and alignment limits," arXiv:2512.20874, 2025. [V-full in part; preprint]
44. M. T. Dabiri, M. Hasna, N. Zorba, T. Khattab, and K. A. Qaraqe, "A general model for pointing error of high frequency directional antennas," *IEEE Open J. Commun. Soc.*, vol. 3, pp. 1978–1990, 2022. doi:10.1109/OJCOMS.2022.3217465. [V-bib; further reading on pointing-error models]
45. D. Briantcev, M. A. Cox, A. Trichili, B. S. Ooi, and M.-S. Alouini, "Beam wander prediction with recurrent neural networks," *Opt. Express*, vol. 31, no. 18, pp. 28859–28873, 2023. doi:10.1364/OE.496690. [V-bib]
46. R. Rüddenklau, S. Barone, E. Garbagnati, S. Spier, and G. Schitter, "Feed-forward compensation of body-pointing uncertainties for laser communication terminals," *J. Guid. Control Dyn.*, vol. 49, no. 6, pp. 1810–1819, 2026. doi:10.2514/1.G009261. [V-bib; title and venue only]
47. I. S. Reed, R. M. Gagliardi, and H. M. Shao, "Application of three-dimensional filtering to moving target detection," *IEEE Trans. Aerosp. Electron. Syst.*, vol. AES-19, no. 6, pp. 898–905, 1983. doi:10.1109/TAES.1983.309401. [V-bib]

**References that could not be verified:**

- [21] Smith 1957 is marked UNVERIFIED REFERENCE. Its bibliographic details are the standard citation and were not confirmed online.

**Partly verified, with limits stated in the entry:**

- [14]: the definitions of w0 and σ were not checked in the full text.
- [2]: equations were checked via secondary sources, not in the book.
- [39], [40]: the books were not read.
- [10]: preprint only.

**Searched for and not used:** sources with no verifiable venue (search-engine summaries, competitor GitHub repositories, patents).
