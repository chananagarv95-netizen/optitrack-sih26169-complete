# Phase 4B literature strand: channel, pointing-error models, link budget, divergence, outage, and the Π_O prior-art / whitespace search

**Date:** 2026-10-02 · **Strand:** topics I, J, K, R, S, T of the Phase 4B brief, plus the Π_O re-verification and whitespace search · **Type:** research and documentation only. No code, configuration, hardware or other document was changed. This file is the strand's only output.

**Labels** follow BRIEF §5: MEASURED, SIMULATED, CALCULATED / DERIVED, THEORETICAL, SOURCE-REPORTED. **Verification marks:** [V-full] full text or the relevant section read; [V-abs] abstract or publisher page read; [V-bib] bibliographic record confirmed (Crossref / Semantic Scholar / PubMed), content not read; UNVERIFIED could not be confirmed. A V-bib or UNVERIFIED reference never carries an argument below. DOIs were copied only from Crossref, Semantic Scholar, PubMed or the opened document.

**Notation used throughout (OptiTrack-side, my own):**

| Symbol | Meaning |
|---|---|
| σ | per-axis standard deviation of the angular pointing error (the Rayleigh parameter when both axes are i.i.d. zero-mean Gaussian) |
| r | radial angular error; E[r²] = 2σ²; Var(r) = ((4−π)/2)σ² |
| θ_e | 1/e² intensity half-angle of a Gaussian beam (far field), so h(θ) = exp(−2θ²/θ_e²) |
| Θ_e = 2θ_e | 1/e² full angle; Θ_FWHM = θ_e·√(2 ln 2) is the FWHM full angle |
| θ_c | capture half-angle of a downstream stage (fine-stage FOV, lock gate, PS threshold) |
| γ | Farid & Hranilovic ratio, γ = w_zeq/(2σ_s) = θ_eq/(2σ) in angle |
| Π_O | the proposed quantity, Π_O = σ_tot²/θ_eq², with σ_tot² = σ_m² + τ²σ_θ̇² + σ_turb² |

---

## Interim headline (kept as the executive summary)

1. **Π_O re-verified as a repackaging.** With per-axis σ and the 1/e² half-angle, Π_O = 1/(4γ²) exactly (Farid & Hranilovic). The same number appears under at least five other names. A 2026 preprint calls it the "dimensionless stability parameter" φ = θ_div²/(4σ²), so Π_O = 1/(4φ) exactly (Safi et al. 2026, [V-full]). DLR's link-budget recipe uses β = θ_FWHM²/(4 ln2 σ_BW²) (Giggenbach et al. 2023, [V-full]). The Carrasco-Casado & Mata-Calvo chapter quotes β = θ_div²/(8 ln2 σ²) (Eq. 8.39, after Toyoshima et al. 2005).
2. **One correction to the 2026-10-01 document.** It said Carrasco-Casado's β_pointing satisfies Π_O ≈ β², so that their rule β < 0.2 means Π_O < 0.04. That is wrong by the factor (4−π)/2 ≈ 0.429. Their Eq. 8.34 normalises the *variance of the Rayleigh radial magnitude*, ((4−π)/2)σ², not σ² and not 2σ². The correct relation is β² = 0.429·Π_O, so β < 0.2 means Π_O < 0.093 (γ > 1.64). See §(d).
3. **Toyoshima 2002 is still not read in full** (paywalled; no open copy found).
   - Its conventions were tested indirectly. I reproduced the optimisation numerically under the per-axis-σ, 1/e² half-angle reading (CALCULATED).
   - This gives optimum ratios of the same size as its Table 1, which the other readings do not.
   - The exact detection model differs, so the convention remains UNVERIFIED.
4. **The latency term also has prior art outside FSO.**
   - The ECSS / ESA pointing-error "stability" metric, E[(e(t) − e(t+Δt_s))²], is exactly the lag-error variance when the stability time Δt_s is the loop latency τ.
   - Radar's Van Keuk–Blackman "track sharpness" is a beamwidth-normalised angular track error that is set jointly with the revisit (sampling-latency) interval.
   - τ²σ_θ̇² is only the small-lag limit of the structure function D_θ(τ) = 2[R(0) − R(τ)]. It is wrong for PS-style white per-frame jitter.
5. **No candidate extension survives as a new derived invariant.** The best one is NARROWED: a camera coarse-stage operating window that combines lag against the capture cone, smear against detectability, and the slew limit. Its closest prior art is star-tracker exposure-vs-rate optimisation (Wei et al. 2014), ECSS windowed metrics, Van Keuk revisit control, and OptiTrack's own `envelope.ts`. See §(d).

---

## (a) Method and depth

**Databases and tools used:**
- WebSearch (general web);
- arXiv PDFs, downloaded and converted with `pdftotext`, so the full text was available locally;
- Crossref REST API (bibliographic confirmation, DOIs);
- Semantic Scholar Graph API (abstracts, open-access links, arXiv IDs);
- PubMed E-utilities (JOSA A abstracts);
- publisher / agency pages: Optica abstract pages, NASA JPL DESCANSO and IPN Progress Reports, ESA PEET, DLR elib, PMC.
- No login, no form submission, no personal data sent. The scratch copies of the PDFs are in the session scratchpad (temporary).

**Queries (counted):**

| Channel | Count | Examples |
|---|---|---|
| WebSearch | 20 | Farid–Hranilovic full text; Toyoshima 2002 full text and conventions (×4); Van Keuk–Blackman track sharpness (×2); CubeSat pointing budget; ESA pointing error handbook; star-tracker ATP (IPN); lasercom budget + coarse/fine handover (×2); camera latency vs divergence; Hoyt / Beckmann models; Basu–Voelz tilt anisoplanatism; Z-/G-tilt variance constants (×2); star-tracker smear vs rate; tilt-jitter Strehl; LCR/AFD of pointing fading |
| Crossref bibliographic lookups | ≈ 27 | every DOI in §(b) not taken from an opened document |
| Semantic Scholar paper lookups | 19 | abstracts and open-PDF links |
| PubMed fetches / searches | 3 | Basu & Voelz 2008; Toyoshima 2002 |
| WebFetch of publisher / agency pages | ≈ 8 | Optica abstract pages, PMC, DESCANSO, ESA PEET, DLR elib (several returned 403 or a JavaScript gate) |

**Screening and reading:**

| Stage | Count |
|---|---|
| Records screened (titles/snippets) | ≈ 150 |
| Documents opened and read in full or for the relevant sections in this pass ([V-full]) | 21 distinct documents (listed in §(b)); two more (Farid 2007, Cox et al. 2019) carry [V-full] from the 2026-10-01 pass and were not re-read |
| Abstract or publisher-page level ([V-abs]) | 6 |
| Bibliographic only ([V-bib]) | 16 |

**Cross-domain coverage actually searched:**
- FSO / lasercom (terrestrial, UAV, HAP, LEO/GEO, deep space);
- spacecraft pointing engineering (ECSS / ESA PEEH);
- star trackers (smear vs angular rate; star-tracker-based ATP);
- phased-array radar (Van Keuk–Blackman revisit / track sharpness);
- adaptive optics / astronomy (Z-/G-tilt, tilt anisoplanatism, Tyler bandwidth, exposure-time trade-off);
- fading-channel second-order statistics (LCR/AFD).

**Searches NOT run or NOT completed (stated so the depth is not overstated):**

- **Full texts that could not be opened.** All behind a paywall or a JavaScript gate:
  - Toyoshima et al. 2002 JOSA A, and Toyoshima 2006 JOSA A;
  - Farid & Hranilovic 2007 (re-opened this session: no; the 2026-10-01 pass marked it [V-full]; its definitions were re-checked here through two independent open restatements opened in this pass, Ansari et al. 2015 (arXiv) and Safi et al. 2026, and through my own derivation in §(d));
  - Yang–Cheng–Tsiftsis 2014; Boluda-Ruiz 2016; Gappmair–Hranilovic–Leitgeb 2011 (Hoyt); AlQuwaiee 2016;
  - Huang & Safari 2017; Dabiri–Sadough–Khalighi 2018 (HAL returned HTML);
  - Van Keuk & Blackman 1993 primary; Basu & Voelz 2008; Andrews et al. 2006; Churnside & Lataitis 1990; Fried 1982; Tyler 1994; Liebe 2002;
  - Barry & Mecherle 1985; Arnon 2003; Polishuk & Arnon 2004; Kiasaleh 1994;
  - the MIT CLICK / Grenfell SmallSat 2018 PAT paper (HTTP 403); the MIT DSpace beam-pointing PDF (HTML gate).
- **Lasercom programme pointing budgets.** OPALS, LLCD, TBIRD, OSIRIS, SOTA, LUCE / OICETS pointing-budget papers were only reached through secondary sources:
  - Carrasco-Casado chapter (SOTA, OSIRIS, OICETS / LUCE descriptions);
  - Gerard et al. 2025 (TBIRD / LLCD / DSOC PAT delays);
  - Chen in DESCANSO vol. 7.
  - The mission papers themselves were not opened. A dedicated mission-budget search (NTRS full texts for OPALS / LLCD / TBIRD) was not run.
- **Patent databases** (Google Patents, Espacenet) were not searched. This strand is literature-only. BRIEF §5 requires patents to be treated as a separate claim-level search.
- **Acquisition / search** was searched only lightly (another strand covers it).
- **Book texts** were not read: Andrews & Phillips; Hemmati (ed.) *Near-Earth Laser Communications*; Lambert & Casey; Hardy.
- **Chinese-language literature** (CNKI) and Russian literature were not searched.

**Method rules applied:**
- Mechanism-first queries (for example "predicted error normalised by beamwidth with revisit interval", "stability metric over a time lag", "smear vs angular rate optimal exposure"), not only FSO vocabulary.
- Each candidate in §(d) was attacked first by naming its closest prior art.
- "Not found" is reported as "not found after the stated search", never as novelty.

---

## (b) Per-paper entries

Grouped by topic letter. Topic X collects the cross-domain sources found by the Π_O whitespace search. Each entry gives the topic and mark, the physical problem, the relevant equations (in my notation), the assumptions, the evidence type, what OptiTrack can reuse and what does not transfer. "Earlier doc" means `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` (2026-10-01).

### I. Beam wander

**I-1. A. Carrasco-Casado, R. Mata-Calvo, "Space optical links for communication networks" (arXiv title: "Free-space optical links for space communication networks"), *Springer Handbook of Optical Networks*, 2020, pp. 1057–1103. doi:10.1007/978-3-030-16250-4_34; arXiv:2012.13166.**
- **Mark:** [V-full] §8.1.3 (link budget) and §8.2.2 (turbulence, beam wander, correlation time, pointing jitter, fading) read.
- **Problem:** ground–satellite lasercom budgets with turbulence and pointing.
- **Beam wander (their Eq. 8.28, in my notation):** σ_BW = 0.73·(λ/(2W₀))·(2W₀/r₀)^{5/6}. This is the RMS uplink beam wander for open-loop pointing; W₀ is the transmit beam radius and r₀ the Fried parameter.
- **Tracking residual (their 8.32–8.33):**
  - Tyler tracking frequency f_TA ∝ (1/(D^{1/6} λ √cos ζ))·[∫Cn²V² dh]^{1/2};
  - closed-loop residual σ_TJ² = (f_TA/f_3dB)²·(λ/D)², for a first-order loop H(f) = 1/(1 + i f/f_3dB);
  - this is stated as one-axis and normally distributed.
- **Other statements:**
  - For GEO, the downlink AoA can pre-correct the uplink. For LEO, the point-ahead angle decorrelates the paths.
  - Rule of thumb: LEO needs a divergence 5–10 times larger than GEO.
  - A divergence ten times the beam wander costs a "huge penalty" in received power, so coding plus a narrower beam is preferred.
- **Assumptions:** Kolmogorov turbulence, Hufnagel–Valley profile, far field, Gaussian beam.
- **Evidence:** analytic, with computed curves (their Figs. 8.15–8.17). Mission descriptions (SOTA, OSIRIS, OICETS) are SOURCE-REPORTED.
- **OptiTrack can reuse:**
  - the normalised form σ_TJ/(λ/D) = f_TA/f_3dB, i.e. a bandwidth ratio, as the template for a bandwidth-limited residual;
  - the reciprocity caveat: a camera that watches the beacon measures AoA on the *downlink* path, which equals the uplink wander only when point-ahead is inside the isoplanatic angle.
- **Not transferable:**
  - OptiTrack has no outgoing beam (no W₀) and no declared range, so σ_BW cannot be evaluated.
  - The HV profile is a slant-path model; the PS is a camera task with image-domain "atmosphere".

**I-2. M. A. Cox, L. Gailele, L. Cheng, A. Forbes, "Modelling the memory of turbulence-induced beam wander," arXiv:1907.10519, 2019.**
- **Mark:** [V-full in the 2026-10-01 pass; not re-read in this pass]. The journal version was not verified.
- **Problem:** the temporal correlation of beam wander, and its fading pdf.
- **Equations (quoted by the earlier doc, not re-checked here):**
  - collimated beam: ⟨r_c²⟩ = 2.42·Cn²·L³·W₀^{−1/3};
  - W_LT² = W_ST² + ⟨r_c²⟩;
  - beam-wander fading pdf p(I) = γ'·I^{γ'−1}, the same power-law family as Farid's pointing pdf.
- **Assumptions:** Kolmogorov turbulence, infinite outer scale.
- **Evidence:** experimental with a laboratory turbulence emulation, plus theory (as reported in the earlier doc).
- **Reusable:**
  - beam wander enters the pointing budget as a *radial* variance, so the per-axis share is ⟨r_c²⟩/2;
  - its memory makes it a correlated (Markov-like) error, not white noise (see topic K).
- **Not transferable:** an L³ path effect, far below a pixel at demo ranges (earlier doc §3, CALCULATED there).

**I-3. L. C. Andrews, R. L. Phillips, R. J. Sasiela, R. Parenti, "Strehl ratio and scintillation theory for uplink Gaussian-beam waves: beam wander effects," *Opt. Eng.* 45, 2006. doi:10.1117/1.2219470.**
- **Mark:** [V-bib].
- Listed because it is the standard source for *tracked vs untracked* beam statistics. It was not read, so it carries no argument here.

**I-4. J. H. Churnside, R. J. Lataitis, "Wander of an optical beam in the turbulent atmosphere," *Appl. Opt.* 29, 926, 1990. doi:10.1364/AO.29.000926.**
- **Mark:** [V-bib].
- The classic beam-wander derivation. Not read.

### J. Angle-of-arrival (AoA) at a tracking sensor vs wander at the far receiver; tilt anisoplanatism

**J-1. S. Basu, D. Voelz, "Tracking in a ground-to-satellite optical link: effects due to lead-ahead and aperture mismatch, including temporal tracking response," *J. Opt. Soc. Am. A* 25(7), 1594–1608, 2008. doi:10.1364/JOSAA.25.001594.**
- **Mark:** [V-abs] (PubMed abstract).
- **Problem:** a ground tracker senses the tilt of a satellite beacon, but the tilt that matters is the one on the outgoing (point-ahead) path, through a possibly different aperture.
- **Content (abstract level):** the sensed tilt is not the tilt required for optimal transmission. Setting the tracking servo's low-pass cutoff properly *minimises* the combined tracking error. Results are given for several tracker/pointer configurations, for GEO and LEO.
- **Evidence:** analytic model.
- **Reusable (the key point for topic J):**
  - when the sensor's measurement and the quantity to be corrected are only partly correlated (anisoplanatism, aperture mismatch), *more bandwidth is not always better*;
  - there is an optimal tracking cutoff;
  - for OptiTrack the analogue is camera-measured beacon motion vs the line of sight a co-boresighted transmitter would need.
- **Not transferable:** the turbulence magnitudes. At SIH demo ranges, AoA is ≪ 1 px (earlier doc §4, CALCULATED there), so the optimum is set by *mount and actuator* error, not turbulence.

**J-2. S. Basu, D. Voelz, D. K. Borah, "Fade statistics of a ground-to-satellite optical link in the presence of lead-ahead and aperture mismatch," *Appl. Opt.* 48, 1274, 2009. doi:10.1364/AO.48.001274.**
- **Mark:** [V-bib].
- The second-order (fade-duration) companion of J-1. Not read; cited only as the existence of fade-duration analysis for tracking-limited links (see T and §(d) C4).

**J-3. R. C. Hardie, M. A. Rucci, S. Bose-Pillai, R. Van Hook, "Application of tilt correlation statistics to anisoplanatic optical turbulence modeling and mitigation," arXiv:2108.00528, 2021.**
- **Mark:** [V-full] §3. The journal version was not verified.
- **Problem:** spherical-wave (point-source) Z-tilt statistics across a camera's field, expressed in pixels.
- **Equations (in my notation):**
  - the two-axis tilt correlation r_T(θ) = r_∥(θ) + r_⊥(θ);
  - the one-axis Z-tilt variance is σ_T² = r_T(0)/2, in rad²;
  - in pixel units, divide by ξ², with ξ the angle subtended by one pixel;
  - the path weighting favours turbulence near the aperture for a spherical wave (point source at z = 0).
- **Assumptions:** Kolmogorov turbulence, isotropic, weak turbulence.
- **Evidence:** analytic, with simulation of registration residuals.
- **Reusable:**
  - this is the correct conversion of AoA to *camera pixels* (per-axis vs two-axis is made explicit: one-axis = half the two-axis);
  - anisoplanatic tilt decorrelates across the FOV, which bounds how far a whole-frame (global-shift) jitter model like the PS's ±20 px is physical.
- **Not transferable:** OptiTrack's PS jitter is an *imposed* image-domain disturbance, not turbulence tilt. Its magnitude (20 px at 160 px/°, i.e. 2.2 mrad) is orders of magnitude above any turbulence tilt at demo ranges.

**J-4. M. T. Dabiri, M. Rezaee, I. S. Ansari, V. Yazdanian, "Channel modeling for UAV-based optical wireless links with nonzero boresight pointing errors," *IEEE Trans. Veh. Technol.* 69, 14238–14246, 2020. doi:10.1109/TVT.2020.3037308; arXiv:2004.10071.**
- **Mark:** [V-full] §II and §V (FOV / AoA model) read. Volume and pages from Crossref. The arXiv shows three authors and Crossref four (Crossref list used).
- **Problem:** hovering-UAV FSO links where transmitter and receiver orientation fluctuations, plus position errors, have non-zero means.
- **Equations:**
  - AoA loss as a hard capture cone: h_pa = 1 if θ_a < θ_FOV, else 0 (their Eq. 25);
  - θ_a is Beckmann-distributed: per-axis means from the boresight offsets, per-axis variances σ_tx² + σ_rx² added;
  - the link "survives" with probability P(θ_a < θ_FOV), a double integral of a bivariate Gaussian over a disc. This is a generalised Marcum-Q-type quantity.
- **Assumptions:** small angles, independent axes, large FOV (for the indicator approximation), log-normal or Gamma–Gamma turbulence.
- **Evidence:** analytic, verified by Monte Carlo.
- **Reusable:** *this is already the "probability the residual stays inside a capture cone" model, with bias and unequal axes.* Any OptiTrack coarse→fine handoff probability is an instance of it (§(d) C1).
- **Not transferable:** UAV hovering statistics; there is no camera loop, no latency and no smear in the model.

**J-5. M. Najafi, H. Ajam, V. Jamali, P. D. Diamantoulakis, G. K. Karagiannidis, R. Schober, "Statistical modeling of the FSO fronthaul channel for UAV-based communications," *IEEE Trans. Commun.* 68, 3720–3736, 2020. doi:10.1109/TCOMM.2020.2981560; arXiv:1905.12424.**
- **Mark:** [V-full in part] (introduction, system model, outage section).
- **Problem:** the beam is not orthogonal to the lens plane; UAV position and orientation fluctuate; the receiver is a photodetector array with a large FoV.
- **Content:**
  - geometric and misalignment loss for *independent Gaussian, correlated Gaussian and uniform* fluctuations;
  - outage and ergodic rate;
  - a wider beam is preferable against outage, at a cost in SNR.
- **Evidence:** analytic plus simulation.
- **Reusable:**
  - uniform-distribution pointing fluctuations are already modelled, so the PS's uniform ±J jitter is not a new channel model;
  - correlated axes matter.
- **Not transferable:** fronthaul geometry; no tracking loop.

**J-6. M. T. Dabiri, S. M. S. Sadough, M. A. Khalighi, "Channel modeling and parameter optimization for hovering UAV-based free-space optical links," *IEEE J. Sel. Areas Commun.* 36, 2104–2113, 2018. doi:10.1109/JSAC.2018.2864416.**
- **Mark:** [V-abs] (Semantic Scholar).
- Joint turbulence + position + **AoA** fluctuations, *in the absence of active tracking*. The survey K-1 calls it the foundational UAV-FSO model.
- **Reusable:** with no tracking, AoA at the focal plane cannot be ignored. This is the "coarse-only" regime.
- **Not read:** the optimisation results.

**J-7. S. Huang, M. Safari, "Free-space optical communication impaired by angular fluctuations," *IEEE Trans. Wireless Commun.* 16, 7475–7487, 2017. doi:10.1109/TWC.2017.2749219.**
- **Mark:** [V-bib] (the open copy returned HTTP 403).
- Listed as the AoA-vs-FOV primary that the later UAV papers build on. Carries no argument.

### K. Pointing-error models: zero / nonzero boresight; Hoyt, Rician, Beckmann; heavy-tailed and Markov; the 2025 survey and the Dabiri papers

**K-1. M. Ghanbari, M. T. Dabiri, O. S. Badarneh, M. Hasna, Y. H. Al-Badarneh, M. K. Alshawaqfeh, K. Qaraqe, "When future communications shift toward narrow beams: A forward-looking survey on pointing errors and alignment limits," arXiv:2512.20874, 24 Dec 2025.**
- **Mark:** [V-full for the sections read]: introduction; the error taxonomy; Table III; §on tracking-system error distributions; stabiliser response speed and accuracy; the optical pointing-distribution overview (§V-A); FSM / hybrid; beam-divergence control (§D). The OAM and quantum sections were not read.
- **Problem:** a cross-technology (FSO / mmWave / THz) taxonomy of pointing errors, their distributions, and mitigation.
- **Content relevant here:**
  1. *Tracking-error distributions* (citing their ref. [21]):
     - Gaussian, when many small independent errors add;
     - **Laplace**, for "sharp changes or impulsive behaviors", i.e. heavy tails;
     - uniform, when bounded;
     - **Markov processes**, when the error at one step depends on the previous step, as with feedback delay or prediction error;
     - the tracking update rate changes the error between updates.
  2. *Stabiliser response speed:* it must be faster than the coherence time of the angular fluctuations, otherwise the correction lags. The survey notes this coherence time "is often overlooked in analytical models".
  3. *Gimbals alone* cannot meet long-range optical precision. A 1 mrad gimbal error is 100 m at 100 km. Hence hybrid gimbal + FSM, with the gimbal bringing the beam "within range" of the FSM.
  4. *Divergence control:* adaptive lenses change θ_div in real time. The optimal divergence trades pointing robustness against received power (qualitative, no new formula).
  5. Reviews the foundational models: Farid & Hranilovic (Rayleigh); Dabiri et al. 2018 (UAV, AoA); Najafi et al. 2020; Dabiri et al. 2020 (nonzero boresight); Safi et al. 2020 (ground-to-HAP, with AoA); Ghanbari et al. 2024 (optimal beamwidth for outage).
- **Was a latency-inclusive normalised metric found?** None was found in the sections read. This confirms the earlier doc's partial reading.
- **Evidence:** survey, with some illustrative numerical results.
- **Reusable:**
  - the Laplace / Markov options for OptiTrack's non-Gaussian residuals, such as slew-saturation episodes and coast segments;
  - the explicit statement that update rate and response delay belong in pointing models.
- **Not transferable:** the mmWave / THz array models.

**K-2. A. A. Farid, S. Hranilovic, "Outage capacity optimization for free-space optical links with pointing errors," *J. Lightwave Technol.* 25(7), 1702–1710, 2007. doi:10.1109/JLT.2007.899174.**
- **Mark:** [V-full in the 2026-10-01 pass]. Not re-opened in this pass (Optica / IEEE gate). Its definitions were re-checked here against two open restatements, K-3 and T-1, and against my own derivation (§(d)).
- **Problem:** received-power fluctuation from a Gaussian beam with jitter at a finite circular aperture.
- **Equations (in my notation):**
  - h_p(r) ≈ A₀·exp(−2r²/w_zeq²);
  - r is Rayleigh, with per-axis σ_s;
  - γ = w_zeq/(2σ_s);
  - f(h_p) = γ²·h_p^{γ²−1}/A₀^{γ²};
  - E[h_p] = A₀·γ²/(1+γ²);
  - P(h_p < ηA₀) = η^{γ²}.
- **Assumptions:** zero boresight; identical independent Gaussian axes; Gaussian approximation valid for w_z/a > 6 (Table I of the paper, per the earlier doc).
- **Evidence:** analytic, with numerical optimisation of beam width.
- **Reusable:** the whole zero-boresight algebra. This is the anchor of the Π_O equivalence.
- **Not transferable:** a beam and an aperture at a known range, neither of which OptiTrack declares.

**K-3. I. S. Ansari, M.-S. Alouini, J. Cheng, "Ergodic capacity analysis of free-space optical links with nonzero boresight pointing errors," *IEEE Trans. Wireless Commun.* 14, 4248–4264, 2015. doi:10.1109/TWC.2015.2418285; arXiv:1805.05571.**
- **Mark:** [V-full] §II (pointing models).
- **Equations:**
  - Nonzero boresight (their Eq. 2, after Yang et al.): f_p(I) = (ξ²/A₀^{ξ²})·e^{−s²/(2σ_s²)}·I^{ξ²−1}·I₀((s/σ_s)·√(−2ξ² ln(I/A₀))).
  - Zero boresight (their Eq. 3): f_p(I) = ξ² I^{ξ²−1}/A₀^{ξ²}.
- **Convention hazard found:**
  - The paper's *verbal* definition calls ξ "the ratio between the equivalent beam radius at the receiver and the pointing error displacement standard deviation". That reads as w_zeq/σ_s.
  - The exponent ξ² is only consistent with the Gaussian-beam + Rayleigh derivation if ξ = w_zeq/(2σ_s). See the §(d) derivation.
  - A reader who takes the words literally is off by a factor 4 in Π_O.
- **Reusable:** the bias ratio s/σ_s enters only through the Bessel factor. Bias and jitter must be kept as two numbers.
- **Not transferable:** the turbulence compositions (Gamma–Gamma, M).

**K-4. F. Yang, J. Cheng, T. A. Tsiftsis, "Free-space optical communication with nonzero boresight pointing errors," *IEEE Trans. Commun.* 62, 713–725, 2014. doi:10.1109/TCOMM.2014.010914.130249.**
- **Mark:** [V-bib]. The model was read as restated in K-3.
- Rician radial displacement: equal-variance axes with a boresight offset s.
- **Reusable:** the rig's implied bias of 0.34–0.42° (earlier doc §2, CALCULATED there) belongs in s, not σ.

**K-5. W. Gappmair, S. Hranilovic, E. Leitgeb, "OOK performance for terrestrial FSO links in turbulent atmosphere with pointing errors modeled by Hoyt distributions," *IEEE Commun. Lett.* 15, 875–877, 2011. doi:10.1109/LCOMM.2011.062911.102083.**
- **Mark:** [V-bib]. The model was read as described by K-6 and K-7.
- Zero-mean axes with *different* variances σ_x ≠ σ_y, giving a Hoyt (Nakagami-q) radial distribution.
- **Reusable:** OptiTrack's pan and tilt axes are physically different (backlash, servo gain 0.876, whole-degree steps), so the rig is a Hoyt / Beckmann case, not Rayleigh.

**K-6. R. Boluda-Ruiz, A. García-Zambrana, C. Castillo-Vázquez, B. Castillo-Vázquez, "Novel approximation of misalignment fading modeled by Beckmann distribution on free-space optical links," *Opt. Express* 24, 22635, 2016. doi:10.1364/OE.24.022635.**
- **Mark:** [V-abs] (the full text was JavaScript-gated).
- **Content:** an approximation of Beckmann misalignment fading that keeps beam width, different jitters per axis and per-axis boresight. It delimits regimes where turbulence or pointing dominates.
- **Reusable:** the most general standard model for an OptiTrack-like two-axis stage (bias + unequal jitter).
- **Not read:** the approximation's form. It is therefore not used in any formula here.

**K-7. M. Kim, H. Nam, B. Ko, H. Park, H. Kim, D.-H. Jung, J. Choi, "Analysis of beam misalignment effect in inter-satellite FSO links," arXiv:2511.02189, 2025.**
- **Mark:** [V-full] introduction.
- Taxonomy statement: Rayleigh (zero-mean, equal variance) ⊂ Hoyt (unequal variance) / Rician (non-zero mean) ⊂ Beckmann (both). It uses a Rician radial model for inter-satellite links.
- A confirmation source only.

**K-8. H. Zhao, M.-S. Alouini, "On the transmission probabilities in quantum key distribution systems over FSO links," arXiv:2010.04457, 2020.**
- **Mark:** [V-full] introduction.
- Same Beckmann ⊃ {Rayleigh, Hoyt, Rice} taxonomy. It derives an asymptotic generalised Marcum-Q, giving outage diversity order and array gain under Beckmann pointing.
- **Reusable:** Marcum-Q asymptotics are the tool for any "probability inside a capture cone with bias" statement (§(d) C1).

**K-9. H. AlQuwaiee, H.-C. Yang, M.-S. Alouini, "On the asymptotic capacity of dual-aperture FSO systems with generalized pointing error model," *IEEE Trans. Wireless Commun.* 15, 6502–6512, 2016. doi:10.1109/TWC.2016.2585486.**
- **Mark:** [V-bib].
- The generalised (Beckmann) pointing model as cited by K-7 and K-8. Not read.

**K-10. G. Hechenblaikner, "Analysis of performance and robustness against jitter of various search methods for acquiring optical links in space," *Appl. Opt.* 60(13), 3936, 2021. doi:10.1364/AO.419594; arXiv:2202.00784v2.**
- **Mark:** [V-full] abstract and §on jitter robustness. The earlier doc had V-abs; this upgrades it.
- **Problem:** the probability of failing to acquire during a spiral scan because of beam jitter.
- **Equations and numbers (in my notation):**
  - the jitter σ_n and the track width D_t are expressed **in units of the detection (capture) radius R_d**;
  - non-detection on adjacent tracks involves products of erfc((·)/(√2σ_n)) terms (their Eq. 27);
  - worked design: D_t = 1.3·R_d with σ_n = 0.25·R_d brings the two-track failure below the "3σ" target;
  - correlated jitter (relative to the integration windows) changes the result; the uncorrelated limit multiplies the window probabilities.
- **Evidence:** analytic, validated by Monte Carlo, applied to GRACE-FO parameters (SOURCE-REPORTED).
- **Reusable:**
  - a published *capture-normalised jitter* design number, σ/R_d = 0.25, i.e. (σ/R_d)² = 0.0625;
  - the explicit role of jitter correlation versus integration window.
- **Not transferable:** the spiral and track geometry is the acquisition strand's topic. OptiTrack's capture radius is a pixel-domain lock gate, not a beam footprint.

### R. Optical link budget coupled to pointing error

**R-1. Carrasco-Casado & Mata-Calvo 2020** (entry I-1).
- **Mark:** [V-full]. Link-budget part.
- **Budget (their Eqs. 8.15–8.19):**
  - P_R = P_T·G_T·L_T·L_P·L_S·L_A·L_R·G_R, with G_T = 16/Θ_T² (Θ_T the *full* divergence angle), G_R = (πD_R/λ)², L_S = (λ/(4πL))²;
  - pointing loss **L_P = exp(−2(ΔΘ/Θ_T)²)**.
- **Pointing normalisation (8.34–8.35):**
  - σ²_pointing = ((4−π)/2)·σ_TJ², the variance of a Rayleigh magnitude;
  - β_pointing = √σ²_pointing / ϑ_beam, with ϑ_beam the **1/e² radius** divergence, ϑ_beam = λ/(πW₀);
  - "negligible when β < 0.2".
- **Fading (8.39, after Kiasaleh 1994 and Toyoshima et al. 2005):** log-normal × beta pdf with β = θ_div²/(8 ln2·σ_jitter²), θ_div being the "equivalent beam divergence".
- **Convention hazards (CALCULATED; see §(d)):**
  1. With Θ_T a full 1/e² angle, the Gaussian-beam loss is exp(−8ΔΘ²/Θ_T²). Eq. 8.18 is consistent only if Θ_T there is read as the half-angle.
  2. G_T = 16/Θ_T² is the uniform-cone gain. A Gaussian beam's on-axis gain is 8/θ_e² = 32/Θ_e², a 3-dB difference.
  3. The 8 ln 2 in Eq. 8.39 makes β equal Farid's γ² only if θ_div is the **FWHM full angle**.
- **SOTA example budget (their Table 8.1):** pointing loss 5.70 dB (SOURCE-REPORTED).
- **Reusable:** the three-convention warning. Any OptiTrack link row must state its angle convention in the variable name.

**R-2. D. Giggenbach, M. T. Knopp, C. Fuchs, "Link budget calculation in optical LEO satellite downlinks with on/off-keying and large signal divergence: A simplified methodology," *Int. J. Satell. Commun. Netw.*, 2023. doi:10.1002/sat.1478.**
- **Mark:** [V-full] §III.B (pointing loss) and the measured-pass comparison. Read from the DLR elib erratum version v20241015.
- **Problem:** a practical mean-power budget for LEO direct-to-Earth OOK downlinks with medium/large divergence.
- **Equations (their 11–12, my notation):**
  - jitter assumed "radially homogeneously distributed" (Rayleigh), far field, receiver ≪ beam;
  - f_I(I) ≈ β·I^{β−1}, with β = ½·(θ_e/σ_BW)² = θ_FWHM²/(4 ln2·σ_BW²);
  - mean pointing loss a_BW = 10·log₁₀(β/(β+1)).
- **Convention:** consistent with Farid's γ² = θ_e²/(4σ²) only if σ_BW is the radial RMS √E[r²] = √2·σ. The paper calls it the sigma of the radial (Rayleigh) beam-wander angle, which is ambiguous. This is the per-axis/radial factor 2, live in the literature.
- **Measured (SOURCE-REPORTED):** in a measured LEO downlink with 1.0 mrad FWHM divergence:
  - the ground station was never illuminated on-axis; a pointing offset at about the FWHM diameter was observed;
  - they attribute it mostly to the satellite's high rotation rate (up to 1 °/s at zenith), which challenges star cameras and attitude control;
  - fast vibration jitter was negligible against the wide beam;
  - a −3 dB mean pointing-loss allowance was compared with the data.
- **Evidence:** analytic budget plus measured downlink comparison.
- **Reusable:**
  - a recent, practitioner-grade measurement in which a **rate-driven offset (a lag-type bias at about 1 °/s), not jitter, dominated a real wide-beam downlink**;
  - this is direct support for treating μ_ω·τ as boresight (nonzero-mean) and not as jitter, as the earlier doc §9.4(1) proposed. The rig's own bias is about 0.4° (earlier doc §2);
  - the mean-loss form β/(1+β), which is Farid's E[h]/A₀.
- **Not transferable:** the orbital geometry; APD receiver details.

**R-3. C.-C. Chen, "Link and system design," Chapter 2 in H. Hemmati (ed.), *Deep Space Optical Communications*, JPL DESCANSO Monograph Series, vol. 7. https://descanso.jpl.nasa.gov/monograph/series7/Descanso%207_chap02.pdf**
- **Mark:** [V-full] §2.1–2.3 read. Publisher, year and DOI were not confirmed; URL only.
- **Problem:** deep-space lasercom link and pointing-system design.
- **Content:**
  - L_TP and L_RP are defined as ratios of off-axis to peak gain;
  - transmitter pointing error must be "a small fraction of the transmit beamwidth";
  - platform jitter and attitude deadband can be orders of magnitude larger than the requirement;
  - **the jitter-sensor update rate is "in general an order of magnitude higher" than the closed-loop bandwidth**;
  - a beacon-referenced loop must either have power margin or a pointing bandwidth low enough to average turbulence-induced beacon fades;
  - in step-scan acquisition, platform drift over the scan period must be ≤ the scanning beamwidth;
  - hybrid inertial + celestial / beacon sensing.
- **Evidence:** engineering design text, no data.
- **Reusable:**
  - the **10× sampling-to-bandwidth rule**. At 30 fps this caps OptiTrack's camera-only loop at about 3 Hz closed-loop bandwidth (CALCULATED, rule of thumb);
  - the drift ≤ scan-beamwidth acquisition rule (light coordination with the search strand).
- **Not transferable:** deep-space magnitudes (µrad / nrad).

**R-4. H. Kaushal, G. Kaddoum, "Optical communication in space: Challenges and mitigation techniques," *IEEE Commun. Surveys Tuts.* 19(1), 57–96, 2017. doi:10.1109/COMST.2016.2603518; arXiv:1506.04836.**
- **Mark:** [V-full] pointing-loss subsection re-read in this pass.
- **Content:**
  - total pointing error σ_p = σ_track + σ_pa;
  - tracking error comes from sensor noise and platform vibration;
  - point-ahead error comes from ephemeris, point-ahead sensor or calibration error, or insufficient transit-time allowance;
  - Fig. 7 shows BER vs SNR for "ratio of beam divergence angle to random jitter" = 3, 5, 7, 10.
- **Convention:** the figure does **not** define θ_div or σ_jitter. Elsewhere the paper writes θ_div = 2.44 λ/D_R, an Airy first-null full angle. The earlier doc's mapping ("factor 4 if full angle") is therefore not checkable; see the corrections table.
- **Reusable:**
  - the point-ahead error is structurally a *velocity-knowledge error × light-time* term. That is the lasercom twin of Π_O's τ·σ_ω̃ (§(d));
  - the summing of track and point-ahead as standard deviations, not variances, is a worst-case convention.
- **Not transferable:** space-segment specifics.

**R-5. S. Lee, G. G. Ortiz, J. W. Alexander, "Star tracker-based acquisition, tracking, and pointing technology for deep-space optical communications," *IPN Progress Report* 42-161, 15 May 2005. https://ipnpr.jpl.nasa.gov/progress_report/42-161/161L.pdf**
- **Mark:** [V-full] abstract and §I–III.
- **Problem:** pointing knowledge for a lasercom terminal from a *camera* (star tracker) instead of a ground beacon.
- **Content:**
  - star trackers give accurate but low-bandwidth (5 Hz) knowledge;
  - gyros fill 10–50 Hz and angle sensors > 50 Hz;
  - errors combine as RSS by band;
  - 150 nrad (single axis, 1σ) with an 8 cm aperture is SOURCE-REPORTED;
  - link availability > 98 % with one tracker.
- **Evidence:** analysis.
- **Reusable:**
  - the established architecture for a camera-limited pointing loop is **band-split blending** (camera low band, inertial high band);
  - OptiTrack's phone has an IMU. Camera + IMU blending is therefore conventional prior art, not a differentiator.
- **Not transferable:** star-field centroiding at nrad level.

**R-6. J. Gerard, J. A. Fraire, S. Céspedes, "Modeling pointing, acquisition, and tracking delays in free-space optical satellite networks," arXiv:2511.16063, 2025.**
- **Mark:** [V-full] introduction and model sections.
- **Problem:** the time cost of PAT before data flows.
- **Content:**
  - coarse slew to the field of uncertainty (FOU);
  - fine pointing within the receiver FOV;
  - handover to tracking;
  - the delay is grounded in TBIRD, LLCD, DSOC and ESA lunar-terminal data (SOURCE-REPORTED);
  - PAT delays are multimodal and scale non-linearly with FOU and beam width;
  - fine pointing "begins once" the coarse system has brought the terminal into the FOU / acquisition region.
- **Reusable:** the coarse → fine handover is defined in operational practice as *coarse residual inside the fine stage's acquisition region*. This anticipates any OptiTrack "handoff criterion" (§(d) C1).
- **Not transferable:** network-scheduling context.

### S. Adaptive beam divergence and variable-focus transmitters

**S-1. A. Carrasco-Casado, K. Shiratama, D. Kolev, P. V. Trinh, T. Fuse, S. Fuse, K. Kawaguchi, Y. Hashimoto, M. Hyodo, T. Sakamoto, T. Kunisada, M. Toyoshima, "Prototype development and validation of a beam-divergence control system for free-space laser communications," arXiv:2205.06776, 2022.**
- **Mark:** [V-full] §1–3. The journal venue was not verified.
- **Problem:** the true pointing accuracy of a small satellite is not known before launch, so a fixed divergence is either wasteful or risky.
- **Content:**
  - pointing loss written in β = 2σ_p/θ_d (the base of the exponent is ambiguous in the extracted text, so the form is not used here);
  - "optimum divergence θ_d ≈ 5σ_p", attributed to Kiasaleh 1994;
  - G_T = 16/θ_d² gain (the uniform-cone form, see R-1);
  - prototype (NICT + Tamron, zoom-lens heritage): divergence 90–6250 µrad FWHM, setting speed ≥ 10 µrad/ms, accuracy ≤ ±1 %, 20 mm aperture, insertion loss about 0.03 dB;
  - ±100 µrad wedge-prism fine steering against vibration up to 100 Hz.
- **Evidence:** experimental (bench validation with a shearing interferometer).
- **Reusable:**
  - divergence control as the *design-side* answer to unknown pointing accuracy;
  - for OptiTrack, the camera-measured residual (once measured) is exactly the σ_p such a controller needs;
  - the convention again mixes FWHM (device spec) and an unspecified θ_d in the rule.
- **Not transferable:** OptiTrack has no transmitter.

**S-2. A. Carrasco-Casado, E. Otón, R. Vergaz, M. A. Geday, J. M. Sánchez-Pena, J. M. Otón, "Low-impact air-to-ground free-space optical communication system design and first results," Proc. IEEE ICSOS 2011, pp. 109–112. doi:10.1109/ICSOS.2011.5783652; arXiv:1507.08637.**
- **Mark:** [V-full].
- **Problem:** a ground station to a UAV carrying a modulating retroreflector.
- **Content:**
  - a **pan-tilt gimbal** (FLIR, up to 100 °/s, 0.0064° resolution) tracks the UAV, aided by GPS;
  - the retro-reflected IR beacon is watched by an **IR camera** (with a variable zoom);
  - fine pointing uses an FSM, driven by a one-to-one mapping from the beacon's camera focal-plane position to the FSM command;
  - a motorised-lens **divergence control** keeps the beam footprint constant with range;
  - the communication beam must be wide enough to "make up for the movements of the UAV that the FSM can not correct in time".
- **Evidence:** design and partial build. No tracking-performance data.
- **Reusable:**
  - an early published *camera-coarse + FSM-fine + divergence-control* architecture;
  - the explicit, qualitative coupling "uncorrected motion during the loop delay sets the beam width";
  - this anticipates the shape of any OptiTrack "latency sets the beam" argument.
- **Not transferable:** no numbers for the latency/beam-width link.

**S-3. M. Toyoshima, T. Jono, K. Nakagawa, A. Yamamoto, "Optimum divergence angle of a Gaussian beam wave in the presence of random jitter in free-space laser communication systems," *J. Opt. Soc. Am. A* 19(3), 567–571, 2002. doi:10.1364/JOSAA.19.000567.**
- **Mark:** [V-abs] (publisher page and PubMed). **Full text not accessible** (Semantic Scholar: closed; no open copy found in 5 searches).
- **Content (abstract and Table 1):** minimises the power penalty for average BER under circularly symmetric Gaussian jitter. The optimum ratio (w₀/σ)_opt is 4.12 (BER 10⁻²), 6.53 (10⁻⁶) and 8.96 (10⁻¹²). Table 2 gives coefficients of an analytic approximation.
- **Convention test (CALCULATED, this pass):**
  - I re-ran the optimisation: the u = exp(−2θ²/w₀²) beta law with exponent w₀²/(4σ²) and gain ∝ 1/w₀², minimising the required power for a target average BER;
  - under the per-axis-σ, 1/e²-half-angle reading, the optimum ratio is 3.35 / 5.99 / 8.37 with a thermal-noise OOK receiver (Q ∝ P);
  - it is 3.65 / 6.56 / 8.84 with Q ∝ P²;
  - a *full-angle* reading of w₀ would need model optima near 2.1 / 3.3 / 4.5, and a *radial-σ* reading near 5.8 / 9.2 / 12.7, both far from any detection model tried.
  - **Conclusion:** per-axis σ and 1/e² half-angle is the only reading consistent in size, but Toyoshima's receiver model is unknown. The convention stays **UNVERIFIED**, and Toyoshima carries no exact-factor argument.
  - The script is in the session scratchpad (`lit/toyo_check.py`; temporary).
- **Reusable:** the existence of an optimum divergence-to-jitter ratio that depends only on the target BER.

**S-4. S. Arnon, "Optimization of urban optical wireless communication systems," *IEEE Trans. Wireless Commun.*, 2003, pp. 626–629. doi:10.1109/TWC.2003.814351.**
- **Mark:** [V-bib].
- Optimum divergence under building sway (title-level). No argument.

**S-5. A. Polishuk, S. Arnon, "Optimization of a laser satellite communication system with an optical preamplifier," *J. Opt. Soc. Am. A* 21, 1307, 2004. doi:10.1364/JOSAA.21.001307.**
- **Mark:** [V-bib].
- Divergence and gain optimisation with jitter (title-level).

**S-6. M. Ghanbari, M. Ataee, S. M. S. Sadough, "Outage probability minimization by optimal beamwidth selection for UAV-to-HAP FSO links under pointing inaccuracies," *Optik* 312, 171953, 2024. doi:10.1016/j.ijleo.2024.171953.**
- **Mark:** [V-bib]. Summarised by the K-1 survey as optimising UAV beamwidth and altitude for outage.

**S-7. H. Safi, A. Dargahi, J. Cheng, M. Safari, "Analytical channel model and link design optimization for ground-to-HAP free-space optical communications," *J. Lightwave Technol.* 38, 5036–5047, 2020. doi:10.1109/JLT.2020.2997806.**
- **Mark:** [V-bib]. Summarised by K-1 as including turbulence, pointing loss and AoA fluctuations, with link design.

**S-8. J. D. Barry, G. S. Mecherle, "Beam pointing error as a significant design parameter for satellite-borne, free-space optical communication systems," *Opt. Eng.* 24, 1049–1054, 1985. doi:10.1117/12.7973628.**
- **Mark:** [V-bib]. Authors from Semantic Scholar (Crossref lists none).
- An early statement of the beam-width-vs-pointing-error design trade (title-level only).

**S-9. K. Kiasaleh, "On the probability density function of signal intensity in free-space optical communications systems impaired by pointing jitter and turbulence," *Opt. Eng.* 33, 3748–3757, 1994. doi:10.1117/12.181939.**
- **Mark:** [V-bib].
- The beta-law pointing pdf combined with log-normal scintillation, as cited by R-1 (Eq. 8.39) and S-1 (θ_d ≈ 5σ_p).

### T. Outage probability under pointing errors

**T-1. H. Safi, Z. Wang, S. Mast, H. Haas, I. Tavakkolnia, "Analytical channel modeling and stability aware optimization of optical inter satellite links," arXiv:2609.17431, 15 Sep 2026.**
- **Mark:** [V-full] §I–III, with parts of §IV–VI read.
- **Problem:** inter-satellite links with independent pointing jitter at both terminals.
- **Equations (their 9–13, 54; my notation):**
  - normalised losses: L̃_i(θ_i) ≈ exp(−G_p,i·θ_i²), with G_p,tx = 2/θ_div² (θ_div = **1/e² half-angle**) and G_p,rx = 2/θ_fov² (θ_fov = 1/e² half-angle of a Gaussian receiver acceptance);
  - the radial error is Rayleigh with per-axis σ_i, giving the power law f(l) = φ_i·l^{φ_i−1};
  - the **"dimensionless stability parameter"** is φ_i = 1/(2G_p,i·σ_i²), so **φ_tx = θ_div²/(4σ_tx²)** and **φ_rx = θ_fov²/(4σ_rx²)**;
  - the closed-form channel pdf and outage are built from the two power laws;
  - **weakest-link principle:** at high margin M = G_peak/G_th, outage decays with the exponent set by min(φ_tx, φ_rx). Improving the stronger terminal only gives a power offset;
  - the Gaussian approximation is within 0.5 dB for θ/θ_div < 0.7. The tail probability of leaving that validity radius is P(Θ > β·θ_ref) = exp(−2β²φ);
  - an operational FOV ceiling arises because background noise ∝ θ_fov² and because **false-lock probability grows with the angular search space**.
- **Evidence:** analytic, validated by Monte Carlo and by exact diffraction / Airy calculations.
- **Reusable:**
  1. φ_tx = γ² exactly, so **Π_O = 1/(4φ_tx)**. This is a new, explicitly named equivalent (§(d)).
  2. φ_rx is the **capture-cone (receiver-FOV) version of the same ratio**. That is the natural shape of any coarse→fine handoff index (§(d) C1).
  3. The weakest-link exponent: the outage slope is set by the worse stage.
  4. The false-lock argument for not widening a capture cone, which matches OptiTrack's own false-lock concerns in its search supervisor.
- **Not transferable:** space links, no turbulence, no loop dynamics (static σ).

**T-2. H.-A. D. Le, A. T. Pham, "Level crossing rate and average fade duration of satellite-to-UAV FSO channels," *IEEE Photonics J.* 13, 2021. doi:10.1109/JPHOT.2021.3057198.**
- **Mark:** [V-abs].
- **Content:** level crossing rate (LCR) and average fade duration (AFD) for LEO-to-UAV links, with misalignment modelled by a **four-parameter Beckmann** distribution plus turbulence. Monte Carlo validation.
- **Reusable:** the *time-domain* counterpart of a capture probability, i.e. how long the residual stays outside or inside a cone (§(d) C4).
- **Not read:** the derivations.

**T-3. H. G. Sandalidis, T. A. Tsiftsis, G. K. Karagiannidis, M. Uysal, "BER performance of FSO links over strong atmospheric turbulence channels with pointing errors," *IEEE Commun. Lett.* 12, 44–46, 2008. doi:10.1109/LCOMM.2008.071408.**
- **Mark:** [V-bib].
- Farid's pointing pdf composed with strong turbulence. An "ordinary technique" (§(c)).

**T-4. The outage algebra of K-2** (zero boresight) is reproduced and used in §(d):
- P(h < ηA₀) = η^{γ²};
- the requirement P_out ≤ P* gives γ² ≥ ln P*/ln η;
- equivalently Π_O ≤ ln η/(4 ln P*).
- With bias it becomes a Marcum-Q expression (K-3, K-8).

### X. Cross-domain sources found by the Π_O whitespace search

**X-1. T. Ott, A. Benoit, P. Van den Braembussche, W. Fichter, "ESA pointing error engineering handbook," conference paper (GNC 2011), 12 pp. http://peet.estec.esa.int/files/ESA_Pointing_Error_Engineering_Handbook_GNC2011.pdf**
- **Mark:** [V-full]. The handbook itself (ESSB-HB-E-003, 2011) and ECSS-E-ST-60-10C (2008) are [V-bib] via this paper. The conference name was not confirmed beyond "GNC 2011".
- **Problem:** a standard methodology to specify, budget and verify spacecraft pointing errors.
- **Content:**
  - pointing-error sources (PES), contributors (PEC) and their transfer;
  - **indices**:
    - APE / AKE, instantaneous error;
    - MPE / MKE, mean over a **window time Δt**, which "usually corresponds to the CCD integration time";
    - RPE / RKE, deviation within the window;
    - PDE / PRE, drift and reproducibility between windows separated by a **stability time Δt_s**;
  - **metrics**:
    - ABS;
    - windowed mean (WM), E[ē_Δt²];
    - windowed variance (WV), E[(e − ē_Δt)²];
    - windowed-mean stability (WMS), E[(ē_Δt(t) − ē_Δt(t+Δt_s))²];
    - **stability (STA), E[(e(t) − e(t+Δt_s))²]**;
  - each metric equals (1/2π)∫G_ee(ω)·F_metric(ω)dω, with a spectral weighting filter;
  - the RPE filter is a high-pass with corner near (2Δt)⁻¹;
  - time-constant errors contribute only to bias.
- **Evidence:** methodology and standard, with a worked PSD example.
- **Reusable (important for Π_O):**
  - **the camera's exposure smear is an RPE over Δt = t_exp;**
  - **the latency error is the STA (or WMS with Δt = t_exp) metric at Δt_s = τ;**
  - the bias/random split is formal;
  - budgets are built from PSDs, not from a single σ_θ̇.
  - This is established space-industry prior art for every term of Π_O's numerator *and* for the corrected form.
- **Not transferable:** spacecraft-AOCS specifics; ECSS summation rules (statistical interpretation levels) are more elaborate than OptiTrack needs.

**X-2. G. van Keuk, S. S. Blackman, "On phased-array radar tracking and parameter control," *IEEE Trans. Aerosp. Electron. Syst.* 29(1), 186–194, 1993. doi:10.1109/7.249124.**
- **Mark:** [V-bib]. Primary not read. Content via X-3.

**X-3. P. B. Cox, W. L. van Rossum, "Split-aperture phased array radar resource management for tracking tasks," arXiv:2501.17873 (accepted, IEEE TAES, 2025); and P. B. Cox, W. L. van Rossum, "Radar resource management for active tracking using split-aperture phased arrays," arXiv:2402.17607 (IEEE Radar Conf. 2024).**
- **Mark:** [V-full] §III of both.
- **Problem:** choosing the revisit rate and dwell of a phased-array radar track.
- **Content (the Van Keuk–Blackman strategy, KBS, as restated):**
  - the track quality is q = θ_bw·v₀, where θ_bw is the (broadened) half beamwidth and **v₀ the "track sharpness"**, i.e. the angular track error in beamwidth units;
  - v₀ is the root of an empirical equation that couples the **update (revisit) rate f_t**, the target's Singer manoeuvre parameters (Σ, Θ), range, beamwidth and SNR / false-alarm terms;
  - the expected number of looks per update grows as 1 + γ'·v₀², a beam-pointing loss penalty;
  - the KBS keeps a maximum major axis of the track covariance in angle space.
- **Evidence:** empirical / analytic model (Van Keuk), used in simulation.
- **Reusable:** **radar already uses a beamwidth-normalised angular track error that is set jointly with the update interval (a latency) and the target's manoeuvre statistics.** Structurally that is Π_O^{1/2} with a CV / Singer-predicted latency term. It is the closest cross-domain anticipation of the latency-inclusive grouping that the earlier doc reported as not found.
- **Not transferable:** radar detection physics; the exact empirical coefficients (not read in the primary).

**X-4. X. Wei, W. Tan, J. Li, G. Zhang, "Exposure time optimization for highly dynamic star trackers," *Sensors* 14(3), 4914–4931, 2014. doi:10.3390/s140304914.**
- **Mark:** [V-full] (PMC HTML full text, read through a fetch summary; quotes were not verified word for word).
- **Problem:** star-spot smear at high angular rate trades against SNR.
- **Content:**
  - the trail is linear in the angular velocity × exposure;
  - two critical exposure times exist: detection-sensitivity saturation, and minimum location error;
  - the optimal exposure decreases roughly as 1/ω: about 30.7 ms at 1 °/s, 17.6 ms at 2 °/s and 10 ms at 4 °/s (SOURCE-REPORTED);
  - simulation is confirmed by night-sky tests on a rotating table.
- **CALCULATED from those numbers:** the optimal trail angle ω·T_opt is 0.031°, 0.035° and 0.040°, i.e. **roughly constant smear length**.
- **Reusable:**
  - the camera-domain coupling of rate, exposure and detectability that Phase 4A found for OptiTrack (BRIEF §3.1–3.2) is established star-tracker prior art;
  - a constant-trail rule is the known invariant.
- **Not transferable:** star-tracker optics and SNR numbers.

**X-5. F. Cheyssial, L. M. Mugnier, C. Petit, "Optimal exposure time for satellite imaging? A trade-off between residual tip-tilt and registration accuracy," arXiv:2609.17023, 2026 (to appear in Proc. SPIE 14150, Adaptive Optics Systems X).**
- **Mark:** [V-abs].
- Exposure time chosen from the residual-jitter PSD (tip-tilt, vibration, object motion), flux and noise.
- **Reusable:** PSD-based exposure choice against in-exposure jitter. This is the same structure as the ECSS RPE (X-1).

**X-6. C. C. Liebe, "Accuracy performance of star trackers — a tutorial," *IEEE Trans. Aerosp. Electron. Syst.* 38, 587–599, 2002. doi:10.1109/TAES.2002.1008988.**
- **Mark:** [V-bib].
- Standard star-tracker accuracy reference. Not read.

**Not used (screened, no verifiable venue or out of scope):**
- a SIH-related GitHub repository surfaced by a search (`hanith-dev/FSOC-AI-PAT-PHASE7-HANDOVER`); competitor code is another strand's scope and was not opened;
- an MZA "Strehl / jitter quick-reference" note (the fetch returned a marketing page);
- the tilt-jitter Strehl relation S ≈ 1/(1 + (π²/2)(σ/(λ/D))²) seen only in a search snippet. It is UNVERIFIED and carries no argument.

---

## (c) Prior-art list: ordinary techniques that must not be called novel

Each item is established in the sources named. A "?" source means the item is standard but was not read in this pass.

| # | Technique | Established in |
|---|---|---|
| 1 | Gaussian-beam pointing loss h = exp(−2θ²/θ_e²); aperture-averaged equivalent width w_zeq | K-2, R-1, R-2 |
| 2 | Rayleigh jitter → power-law (beta) received-power pdf; mean loss γ²/(1+γ²); outage η^{γ²}; optimum beam width for outage | K-2, R-2, T-1, T-4 |
| 3 | Nonzero boresight (Rician), unequal axes (Hoyt), general (Beckmann); Marcum-Q outage and diversity-order asymptotics | K-3–K-9 |
| 4 | Optimum divergence-to-jitter ratio for a BER / outage target | S-3, S-1 (θ_d ≈ 5σ_p), S-4, S-5, S-8, S-9, K-2 |
| 5 | Adaptive / variable divergence (motorised or zoom lens) and divergence sized to the uncorrected motion during loop delay | S-1, S-2, K-1 §D |
| 6 | Beam-wander variance (∝ Cn²L³W₀^{−1/3}); long- vs short-term beam; uplink beam-wander formula; beam wander folded into the pointing variance | I-1, I-2, I-3?, I-4? |
| 7 | AoA (tilt) variance ∝ Cn²·L·D^{−1/3}; Z- vs G-tilt; one-axis = half of two-axis; spherical-wave path weighting; tilt anisoplanatism | J-3, earlier doc §4 (Shaik) |
| 8 | Greenwood / Tyler frequencies; bandwidth-limited tracking residual σ² = (f_T/f_3dB)²(λ/D)² | I-1 |
| 9 | Sensed tilt ≠ required tilt (point-ahead, aperture mismatch) → optimal tracking cutoff; GEO reciprocity pre-correction, not for LEO | J-1, I-1 |
| 10 | AoA vs receiver FOV as a hard capture cone (indicator loss), with Beckmann statistics | J-4, J-5, J-6, J-7? |
| 11 | Link budget with a pointing-loss term; design-control table; a fixed −3 dB mean pointing-loss allowance | R-1, R-2, R-3 |
| 12 | σ_p = σ_track + σ_pa; the point-ahead angle 2v_⊥/c and its error | R-4, I-1 |
| 13 | Coarse (gimbal / body) + fine (FSM) hybrid, with handover once the coarse residual is inside the fine stage's acquisition region / FOU | K-1, R-6, S-2 |
| 14 | Jitter-sensor update rate ≈ 10× closed-loop bandwidth; latency limits bandwidth | R-3, earlier doc §5 |
| 15 | Camera (star tracker) + inertial band-split blending for pointing knowledge | R-5, R-3 |
| 16 | Windowed pointing metrics (APE, MPE, RPE, PDE, PRE; ABS, WM, WV, WMS, STA) and PSD-weighted budgets; window = detector integration time | X-1 |
| 17 | Radar revisit / dwell control that holds a beamwidth-normalised track error (track sharpness) | X-2, X-3 |
| 18 | Star-spot smear vs angular rate; optimal exposure ≈ ∝ 1/ω (constant trail) | X-4, X-6?, X-5 |
| 19 | Capture-normalised jitter for acquisition (σ_n / R_d); the effect of jitter correlation vs integration window | K-10 |
| 20 | Laplace (heavy-tailed), uniform and Markov tracking-error models | K-1, J-5 |
| 21 | Level-crossing rate / average fade duration of pointing-induced fading | T-2, J-2 |
| 22 | Terminal "stability parameters" φ = θ²/(4σ²) for transmitter and receiver, and the weakest-link outage exponent | T-1 |
| 23 | Separating bias from jitter by mean-square = variance + bias² | elementary statistics |

**Not novel for OptiTrack in particular:** a link-normalised ratio of any OptiTrack error to any beam or capture width, in whatever named form. See §(d).

---

## (d) The Π_O section: re-verification, new equivalents, corrections, candidate extensions

### d.1 The exact convention algebra (CALCULATED, this pass)

Take a Gaussian beam seen by a point receiver, h(r) = exp(−2r²/θ_e²); for a finite aperture replace θ_e by Farid's θ_eq. Let both axes be i.i.d. N(0, σ²). Then r² is exponential with mean 2σ², and

```
P(h < x) = P( r² > (θ_e²/2)·ln(1/x) ) = exp( −θ_e² ln(1/x) / (4σ²) ) = x^κ ,   κ = θ_e²/(4σ²)
```

So the power-law exponent is κ = θ_e²/(4σ²). **Every source below is the same κ, written with different angle and jitter conventions:**

| Write the angle as … | … and the jitter as … | then κ = |
|---|---|---|
| 1/e² half-angle θ_e | per-axis σ | θ_e²/(4σ²) |
| 1/e² half-angle θ_e | radial RMS σ_r = √(E r²) = √2·σ | θ_e²/(2σ_r²) |
| FWHM full angle Θ_FWHM = θ_e·√(2 ln 2) | per-axis σ | Θ_FWHM²/(8 ln2·σ²) |
| FWHM full angle | radial RMS σ_r | Θ_FWHM²/(4 ln2·σ_r²) |
| 1/e² full angle Θ_e = 2θ_e | per-axis σ | Θ_e²/(16σ²) |
| 1/e² half-angle θ_e | SD of the Rayleigh magnitude s_r = √((4−π)/2)·σ | θ_e²·(4−π)/(8·s_r²) |

With the per-axis / half-angle convention, **Π_O = σ²/θ_e² = 1/(4κ)**. The derived quantities are:
- mean loss E[h] = κ/(1+κ) = 1/(1+4Π_O);
- outage P(h < η) = η^{1/(4Π_O)};
- requirement P_out ≤ P* ⇔ Π_O ≤ ln η/(4 ln P*).

These are unchanged from the earlier doc §9.1 and re-derived here.

### d.2 Re-verified equivalences (primary or open restatement, with exact conventions)

| Source | Quantity as defined there | Angle convention | Jitter convention | Relation to Π_O (per-axis σ, θ_e) | Mark | Status after this pass |
|---|---|---|---|---|---|---|
| Farid & Hranilovic 2007 (K-2) | γ = w_zeq/(2σ_s) | 1/e² equivalent radius at the receiver | per-axis σ_s | **Π_O = 1/(4γ²) exactly** | V-full (2026-10-01); restated in K-3 and T-1 | **Confirmed** |
| Ansari, Alouini, Cheng 2015 (K-3) | ξ in f = ξ² I^{ξ²−1}/A₀^{ξ²} | same as Farid | per-axis | Π_O = 1/(4ξ²) | V-full | Confirmed. **Hazard:** the verbal definition omits the factor 2 |
| **Safi et al. 2026 (T-1)** | **φ_tx = θ_div²/(4σ_tx²), the "dimensionless stability parameter"** | 1/e² half-angle | per-axis (Rayleigh parameter) | **Π_O = 1/(4φ_tx) exactly** | V-full | **NEW equivalent (Sep 2026)** |
| **Giggenbach, Knopp, Fuchs 2023 (R-2)** | β = ½(θ_e/σ_BW)² = θ_FWHM²/(4 ln2·σ_BW²) | radial 1/e² half-angle and FWHM full | "σ of the radial beam-wander angle" (ambiguous) | Π_O = 1/(4β) if σ_BW is radial RMS; 1/(2β) if per-axis | V-full | **NEW equivalent**, with a factor-2 ambiguity in the source |
| Carrasco-Casado & Mata-Calvo 2020, Eq. 8.39 (R-1; after Kiasaleh 1994 and Toyoshima et al. 2005) | β = θ_div²/(8 ln2·σ_jitter²) | "equivalent beam divergence"; consistent only as FWHM full angle | per-axis | Π_O = 1/(4β) | V-full (chapter); primaries V-bib | Consistent (newly noted) |
| Carrasco-Casado & Mata-Calvo 2020, Eqs. 8.34–8.35 (R-1) | β_pointing = √σ²_pointing/ϑ_beam, with σ²_pointing = ((4−π)/2)·σ_TJ² | ϑ_beam = 1/e² radius = λ/(πW₀) | per-axis σ_TJ (one-axis Tyler residual) | **β² = ((4−π)/2)·Π_O = 0.429·Π_O** | V-full | **CORRECTED** (earlier doc had Π_O ≈ β²) |
| Carrasco-Casado et al. 2022 (S-1) | β = 2σ_p/θ_d; optimum θ_d ≈ 5σ_p | θ_d "beam divergence" (full; FWHM used for the device) | σ_p "pointing accuracy" (statistic not stated) | β² = Π_O only if θ_d is the 1/e² full angle and σ_p per-axis | V-full | NEW, conventions unstated |
| Toyoshima et al. 2002 (S-3) | (w₀/σ)_opt = 4.12 / 6.53 / 8.96 at BER 10⁻² / 10⁻⁶ / 10⁻¹² | not read | not read | if 1/e² half-angle and per-axis: Π_O,opt = 0.059 / 0.023 / 0.012 | V-abs | **Still UNVERIFIED.** My numerical reproduction supports this reading in magnitude only |
| Kaushal & Kaddoum 2017, Fig. 7 (R-4) | θ_div/σ_jitter = 3, 5, 7, 10 | **undefined** in the figure; θ_div = 2.44λ/D elsewhere (Airy full angle) | undefined | no exact mapping | V-full | **Downgraded** |

**Π_O numbers implied by the corrected rule (CALCULATED):**
- Carrasco-Casado's "negligible when β < 0.2" is Π_O < 0.0932, i.e. γ > 1.64, σ/θ_e < 0.305.
- Under the zero-boresight model that is a mean pointing loss of −1.38 dB, with 15.6 % of the time below −3 dB.
- The earlier doc's reading (Π_O < 0.04) would have meant γ = 2.5, −0.64 dB and 1.3 %.
- **So "negligible" in that rule is a loose design threshold, not a sub-dB guarantee.**

### d.3 Equivalents and near-equivalents newly found (beyond the earlier doc)

1. **Safi et al. 2026, φ_tx and φ_rx.**
   - φ_tx is Π_O exactly (as above).
   - φ_rx = θ_fov²/(4σ_rx²) is the **receiver capture-cone version**. A camera coarse loop handing off to a fine stage would be an instance of φ_rx.
   - The weakest-link result says the outage slope is set by min(φ).
2. **Giggenbach et al. 2023, β** (DLR's practical budget recipe). The same as above, plus the measured dominance of a rate-driven offset over jitter (R-2).
3. **Hechenblaikner 2021, σ_n/R_d (K-10).**
   - Jitter normalised to the *capture (detection) radius*, with a published design point σ_n = 0.25·R_d, i.e. (σ_n/R_d)² = 0.0625.
   - A single-sample Rayleigh exceedance at that point is exp(−8) = 3.4 × 10⁻⁴ (CALCULATED).
   - This is a published capture-angle stability parameter.
4. **The latency term has three precedents:**
   - **ECSS / ESA stability metric (X-1).** σ²_STA(Δt_s) = E[(e(t) − e(t+Δt_s))²], and its windowed form WMS with window Δt (the detector integration time). With Δt_s = τ these are *by definition* the lag-error variance. They are evaluated from the error PSD with a spectral weighting filter, not from one σ_θ̇.
   - **Radar track sharpness (X-2, X-3).** v₀ is the angular track error in beamwidth units, held by choosing the update interval against the target's manoeuvre statistics. This is a beamwidth-normalised error that includes latency (revisit time) and is used for control. It is the cross-domain form of the grouping the earlier doc reported as "not found under any name".
   - **Lasercom point-ahead error (R-4, I-1).** σ_pa follows from the point-ahead angle 2v_⊥/c. Its error from velocity knowledge is (2L/c)·σ_ω̃ (CALCULATED from the PAA definition), i.e. **τ·σ_ω̃ with τ = the round-trip light time**. That is the structure of Π_O's predicted latency term, already a named line in lasercom budgets.
5. **Bandwidth residual normalised to λ/D (I-1, already in the earlier doc).** σ_TJ/(λ/D) = f_TA/f_3dB. Its share of Π_O is (f_TA/f_3dB)²·(λ/D)²/θ_e².
6. **Camera-coarse + divergence sized for the uncorrected loop motion (S-2), qualitative.** This anticipates the *argument shape* "the camera loop's residual sets the beam".

**Verdict after re-verification: A REPACKAGING, now more firmly than on 2026-10-01.**
- The ratio itself appears under at least six names: γ, ξ, φ, β (DLR), β (Toyoshima / Kiasaleh lineage) and β_pointing.
- Its latency-inclusive version has precedents in spacecraft pointing standards (ECSS STA / WMS), radar (track sharpness) and lasercom (point-ahead error).
- No novelty claim is supported.

### d.4 Corrections table against the 2026-10-01 document (append-only)

The earlier document is not edited. This table names what changes and why.

| # | Location in `PHYSICS_INFORMED_FSOC_RESEARCH.md` | Said | Should say | Why (source) |
|---|---|---|---|---|
| 1 | §9.3 row "Carrasco-Casado & Mata-Calvo [18]"; §9.5 bullet 1; §10 item 1 | Π_O ≈ β², so β < 0.2 means Π_O < 0.04, "up to the radial/per-axis convention" | **β² = ((4−π)/2)·Π_O = 0.429·Π_O; β < 0.2 ⇔ Π_O < 0.093 (γ > 1.64)** | Eq. 8.34 normalises the *variance of the Rayleigh magnitude*, ((4−π)/2)σ², neither σ² nor 2σ². R-1, V-full. This is an exact factor, not a convention ambiguity. |
| 2 | §9.3 row "Kaushal & Kaddoum [4], Fig. 7" | Π_O = (σ/θ)², with a factor 4 if θ_div is the full angle | **No exact mapping: the source does not define θ_div or σ_jitter in Fig. 7**, and elsewhere uses θ_div = 2.44λ/D (Airy first-null full angle) | R-4, V-full re-read. Downgrade to "same design family, conventions unstated". |
| 3 | §9.3 row "Toyoshima et al. [14]" | "conventions were not checked in the paywalled full text" | Still not checked (no open copy). Add: a CALCULATED reproduction (S-3) finds the per-axis / 1/e² half-angle reading the only one consistent in magnitude. Add the Toyoshima-lineage form β = θ_div²/(8 ln2 σ²) quoted in Carrasco-Casado Eq. 8.39, which equals γ² when θ_div is the FWHM full angle. | S-3, R-1. |
| 4 | §9.1 / §9.2 assumption 4 / §9.4 item 1 | latency term τ²·σ_θdot² (or τ²σ_ω̃² + ¼τ⁴σ_α²) | **Use the lag structure function D_θ(τ) = E[(θ(t) − θ(t−τ))²] = 2[R_θ(0) − R_θ(τ)]**, the ECSS STA metric at Δt_s = τ. τ²σ_θ̇² is only its small-lag limit for differentiable motion with τ ≪ the motion's correlation time. For PS-style white per-frame jitter, D_θ(τ) = 2σ_J² for any τ ≥ one frame, and σ_θ̇ is undefined. With a predictor, apply the same to the prediction residual. | X-1 (V-full). Elementary for stationary processes. |
| 5 | §9.3 closing sentence; §9.5 bullet 3 ("did not find that exact grouping under any name") | latency-inclusive normalised grouping not found | **Partially superseded.** Cross-domain precedents exist: radar track sharpness held by revisit-rate control (X-3); ECSS windowed / stability metrics (X-1); lasercom point-ahead error (R-4). Camera-coarse + divergence sized for uncorrected loop motion appears qualitatively in S-2. | This pass's whitespace search. The verdict ("repackaging") is unchanged and strengthened. |
| 6 | §9.4 item 4 (AoA "partly tracked out when f_3dB > f_T") | more bandwidth tracks AoA out | Add: when the *sensed* tilt differs from the tilt that must be corrected (point-ahead, aperture mismatch, or a camera vs a co-boresighted transmitter), **an optimal, finite tracking cutoff exists**. More bandwidth can raise the error. | J-1 (V-abs). |
| 7 | Reference [35] (Hechenblaikner 2021) | [V-abs] | [V-full] via arXiv:2202.00784v2; adds the design point σ_n = 0.25·R_d | K-10. |
| 8 | §2 "Budget conventions" | σ_p = σ_track + σ_pa | Correct as written (re-verified, R-4). Note it is a linear (worst-case) sum of standard deviations. | No change. |
| 9 | §1 angular form | exp(−8θ²/Θ²) for the full 1/e² angle | Correct. Note that Carrasco-Casado Eq. 8.18 writes exp(−2(ΔΘ/Θ_T)²) with Θ_T called the full angle (×4 different in the exponent), and G_T = 16/Θ² is the uniform-cone gain (Gaussian on-axis gain is 32/Θ_e²). **Do not mix these formulas in one budget.** | R-1. No change to the earlier doc; a hazard note. |
| 10 | §2 "nonzero boresight" | bias belongs in s | Strengthened: R-2 reports a measured LEO downlink whose loss was dominated by a rate-driven offset (≈ 1 °/s slews), not jitter. | R-2 (SOURCE-REPORTED). |

### d.5 Candidate extensions for the camera coarse loop, with verdicts

Each candidate was attacked first. "Closest prior art" names the reference that comes closest to anticipating it.

**C1. Coarse→fine handoff index.**
- **Proposal:** Π_c = σ_res²/θ_c², where σ_res is the per-axis coarse residual (jitter floor, lag, quantisation, smear-centroid error) and θ_c the fine stage's capture half-angle. Then:
  - P_in = 1 − exp(−1/(2Π_c)) with zero bias;
  - P_in = 1 − Q₁(b/σ, θ_c/σ) with bias b;
  - hand off when P_in ≥ P*.
- **Closest prior art:**
  - Safi et al. 2026 φ_rx (T-1);
  - Dabiri et al. 2020, the hard-FOV capture indicator with Beckmann statistics (J-4);
  - Hechenblaikner's σ_n/R_d (K-10);
  - the operational handover definition (R-6, K-1, S-2);
  - OptiTrack's own `jitterExceedProbability()` (the exact uniform-jitter version).
- **Verdict: KILLED (anticipated).** Only the substitution of camera-loop terms into it remains, which is an application.

**C2. Closed-form condition for when coarse-only pointing can close a link.**
- **Proposal:** Π_tot ≤ ln η/(4 ln P*), with Π_tot including actuator quantisation and the bias handled by Marcum-Q.
- **Closest prior art:**
  - Farid & Hranilovic 2007 (K-2);
  - Toyoshima 2002 (S-3);
  - Kiasaleh 1994 / Carrasco-Casado 2022 (θ_d ≈ 5σ_p);
  - Giggenbach 2023 (−3 dB allowance);
  - operational coarse-only examples (SOURCE-REPORTED in R-1):
    - OPALS used a 2-axis gimbal, with 300 µrad accuracy enough for a ~1 mrad beam;
    - SOTA's 980 nm downlinks and QKD were coarse-pointing only;
    - VSOTA used body pointing with a 1.3 mrad beam.
- **Verdict: KILLED.**

**C3. Latency term as a stability metric.**
- **Proposal:** σ²_lag = D_θ(τ_eff), with τ_eff = photon-to-motion latency (+ half the exposure, since the centroid refers to mid-exposure). For a predicted loop, use the structure function of the prediction residual.
- **Closest prior art:** ECSS / ESA STA and WMS (X-1); radar revisit control (X-3); lasercom σ_pa (R-4).
- **Verdict: KILLED as a metric.** It is the most useful **correction** to Π_O (d.4 #4). It removes the meaningless τ²σ_θ̇² for PS white jitter and makes the term computable from logged error PSDs.

**C4. Handoff dwell criterion.**
- **Proposal:** require the mean residence time of the coarse residual inside the capture cone to exceed the fine stage's acquisition / lock time T_f. Use Rice level-crossing rates of the residual envelope: T_in = P_in/N⁺(θ_c).
- **Closest prior art:**
  - LCR / AFD of Beckmann pointing fading (T-2);
  - fade statistics of tracking-limited links (J-2);
  - with Dabiri's indicator loss (J-4), a "fade" is exactly "outside the cone", so this is the same mathematics.
- **Verdict: KILLED as mathematics; NARROWED as an OptiTrack application** (residual statistics from the camera loop, T_f from a declared fine stage).

**C5. Camera coarse-stage operating window (the best candidate).**
- **Proposal:** for a camera that is both the sensor and the moved element, three limits on the relative angular rate ω close in closed form:
  1. **lag-to-capture:** ω·τ_eff + k·σ_floor ≤ θ_c (worst case), or D_θ(τ_eff) + σ_floor² ≤ θ_c²/(2 ln(1/P_out)) (Rayleigh / RMS);
  2. **smear-to-detectability:** κ_exp·ω_img/(fps·IFOV) ≤ s_tol, where ω_img is the *image-plane* rate. It equals ω during search or slew and the residual rate while tracking, and κ_exp = 0.6 in the PS;
  3. **actuator:** ω ≤ v_slew.

  So ω_max = min{(θ_c − kσ_floor)/τ_eff, s_tol·fps·IFOV/κ_exp, v_slew}.
- **Example with PS numbers (CALCULATED):** IFOV = 0.006253 °/px and θ_c = 10 px give:
  - limit (1), with τ_eff = 1/30 s and no jitter: about 1.9 °/s;
  - smear: 3.5 px at 1.1 °/s and 16.0 px at 5 °/s.
  - Hence the Phase 4A finding that the search slew, not the target, is what smears the beacon.
- **Closest prior art:**
  - OptiTrack's own `envelope.ts` PS-17 row (jitter supremum + relRate·(lagS + 1/fps)/IFOV ≤ threshold; relRate > slew ⇒ INFEASIBLE);
  - the Phase 4A derived smear tolerance (BRIEF §3.2);
  - star-tracker exposure-vs-rate optimisation with a roughly constant optimal trail (X-4, X-6);
  - ECSS RPE (in-window) and STA (lag) metrics (X-1);
  - radar revisit control (X-3);
  - Hechenblaikner on integration time vs scan speed (K-10; the 2022–2023 papers in the earlier doc [36], [37]).
- **Verdict: NARROWED.** It survives only as the specific *combination* for a camera coarse loop whose own slew is the smear source. It is a design envelope assembled from known constraints, not a new invariant. A claim-level search is not justified on this evidence.

**C6. The PS threshold as a capture-cone index, Π_PS = σ²/(10 px)².**
- **What it shows (CALCULATED):**
  - "RMS ≤ 10 px" does not mean "inside a 10 px cone": at a radial RMS of 10 px, 37 % of Rayleigh samples lie outside 10 px;
  - 99 % inside 10 px needs a per-axis σ ≤ 3.3 px (radial RMS 4.7 px);
  - under PS-max uniform jitter (J = 20 px), 80.4 % of frames lie outside 10 px even with perfect pointing (`jitterExceedProbability(20, 10)`).
- **Closest prior art:** OptiTrack's `jitterExceedProbability()` (already exact for uniform jitter); the Rayleigh tail (T-1 Eq. 54 form).
- **Verdict: KILLED** (already in OptiTrack's own code and standard). Useful as documentation.

**C7. Bandwidth-optimal coarse loop under anisoplanatic sensing.**
- **Proposal:** a camera measures the beacon, but a co-boresighted transmitter needs a different correction.
- **Closest prior art:** Basu & Voelz 2008 (J-1).
- **Verdict: KILLED** (mechanism anticipated); NARROWED as an application.

**C8. Per-axis Hoyt / Beckmann model of the rig from calibration logs.**
- **Closest prior art:** K-5, K-6, K-9.
- **Verdict: KILLED.**

**C9. Camera + phone-IMU band-split coarse loop.**
- **Closest prior art:** R-5, R-3.
- **Verdict: KILLED** (out of this strand's scope in any case).

**C10. Smear-limited sweep rate.**
- **Proposal:** coverage rate ≤ W·s_tol·fps·IFOV/κ_exp.
- **Closest prior art:** Hechenblaikner (integration time vs scan speed); Koopman's sweep law (earlier doc [40]); star-tracker smear (X-4).
- **Verdict: NARROWED.** Hand to the search strand.

**No candidate reached SURVIVES RESEARCH.** Even in the derived-invariant shape that BRIEF §4 recommends (C2, C5, C6), every candidate was anticipated or reduced to a combination of known constraints. Nothing here is asserted to be patentable.

### d.6 What does NOT transfer, and what would have to be declared

**OptiTrack has no transmit beam and the PS declares no link distance.** The PS is a camera tracking task. For any link metric to mean anything, the following must be declared (all THEORETICAL until then):

1. **A terminal design.** Wavelength, beam waist or 1/e² half-angle θ_e (and M², truncation), receiver aperture radius a. For a finite aperture, θ_eq replaces θ_e, and Farid's Gaussian approximation needs w_z/a > 6.
2. **A range L.**
   - The angular Π_O is range-free only in the far field with w_z ∝ L and a ≪ w_z.
   - Range is still required for:
     - w_zeq at a finite aperture;
     - beam wander (∝ L³);
     - AoA and scintillation (∝ Cn²·L);
     - the Rytov regime;
     - the light-time point-ahead (L/c).
3. **What the PS jitter physically is.** The PS "camera jitter ±20 px/frame" can be read two ways:
   - a shake of the *line of sight* of a platform that also carries the transmitter, in which case it enters Π;
   - a sensor-only image disturbance, in which case it does not.

   At PS-max this choice changes Π against a 10 px cone from 1.33 (per-axis σ = 11.5 px) to near zero. It must be declared, not assumed.
4. **A fine stage,** if handoff metrics are wanted: its capture half-angle θ_c and its acquisition / lock time T_f.
5. **A detection model and target** (BER or outage P* at fade depth η) for any closure condition.

**How the PS 10 px threshold maps to a capture half-angle:**
- The arithmetic: 10 px ÷ 160 px/° = 0.0625° = **1.091 mrad**. With the pinhole centre IFOV, 0.006253 °/px, it is 0.06253° (CALCULATED).
- As a cone, this is the size of the ~1 mrad beams flown on coarse-pointing-only terminals. R-1 (SOURCE-REPORTED) says OPALS pointed a ~1 mrad beam with 300 µrad gimbal accuracy, and VSOTA a 1.3 mrad beam by body pointing.
- So the PS threshold, read as a capture half-angle, sits in the regime where a *coarse-only* loop is known to suffice operationally. 300 µrad is about 2.75 PS pixels (CALCULATED).
- But the PS scores the *maximum* (campaign default) or RMS error while tracking, which are not a probability-of-capture. Whether this relation holds for a real OptiTrack-plus-transmitter depends entirely on items 1–3.

---

## (e) Implications for OptiTrack

This section is conceptual only. No code was changed. Function names refer to `src/sim/envelope.ts` as read on 2026-10-02.

### Where each finding plugs into `src/sim/envelope.ts`

| Finding | Existing hook | What it means conceptually |
|---|---|---|
| Capture-cone probability (C1, C6; T-1 φ_rx, J-4) | `jitterExceedProbability(J, E)` and `p_run_max_within` in the PS-17 row | These *already are* the capture-cone exceedance for uniform per-axis jitter, and its dwell for independent frames, (1 − p)^frames. A Gaussian-residual sibling would use the Rayleigh tail exp(−E²/(2σ²)), or Marcum-Q with a bias. The rig needs that sibling, the PS does not. Nothing here is new; it is a labelling of what exists. |
| Bias vs jitter (K-3, K-4, R-2; d.4 #10) | PS-17 `lag_budget_px = relRate·(lagS + 1/fps)/ifov` added to `jitter_sup_px` | A constant relative rate gives a lag *offset* (boresight), not jitter. The FEASIBLE row's linear sum is a valid worst-case (sufficient) condition. A probabilistic row would put the lag in the offset b and the jitter in σ (offset-aware exceedance; for uniform jitter, the area of an offset disc inside the square). |
| Latency term (C3; X-1 STA / WMS) | `lagS`, `fps`, `relRate` | For non-constant motion, the RMS lag should be the structure function D_θ(τ_eff) of the relative bearing, not (rate·τ)². For PS white jitter it saturates at 2σ_J², so latency does not add to the jitter floor beyond one frame. A hardware profile needs `lagS` = measured photon-to-motion τ. |
| Track sharpness / coast limit (X-3) | `coastSigmaDeg(q, t)` against `lockEnterDeg` | Van Keuk's rule: hold predicted σ / beam ≤ v₀ by choosing the update interval. The OptiTrack analogue is: coast (DEGRADED) is safe while `coastSigmaDeg(q, t)` / lock half-angle ≤ v₀. That gives a derived coast limit to compare with the configured 2.6 s. It is an application, not new. |
| Smear vs rate (C5, C10; X-4) | the PS-16 acquisition row (search speed = `searchSpeedFraction`·slew) and the Phase 4A smear-tolerance formula | Smear = κ_exp·ω_img/(fps·IFOV), with κ_exp = 0.6, sets a ceiling on image-plane rate for a given `detector_smear_tolerance_px`. With a fixed exposure fraction (PS model), only the speed or the tolerance can adapt. Star trackers instead adapt the exposure (constant optimal trail). |
| Bandwidth from frame rate (R-3) and from delay (earlier doc §5) | `fps`, `lagS` | Rule of thumb: closed-loop bandwidth ≈ fps/10 ≈ 3 Hz at 30 fps. A pure delay of τ ≈ 0.1–0.13 s at 45° phase margin caps the crossover near 1/(8τ) ≈ 0.9–1.25 Hz (CALCULATED, standard delay–phase relation, assuming an integrator-like open loop). On the rig, latency, not frame rate, is the binding bandwidth limit. |
| Link-level Π (d.1–d.3) | none; deliberately not in the PS rows | If ever added, it should be a separate THEORETICAL row. Inputs: a declared θ_e (with the convention in the variable name, e.g. 1/e² half-angle), per-axis σ, bias b, and the declared jitter semantics (line of sight vs sensor-only, d.6 #3). Outputs: κ = 1/(4Π), mean loss 1/(1+4Π), outage η^κ, and capture P_in for a declared θ_c. It must never feed PS-16..20. |
| Anisoplanatic sensing (J-1) | none | If a transmitter is co-boresighted with the camera, the camera-sensed motion and the motion the transmitter must correct are only partly correlated, so an optimal (finite) loop bandwidth exists. At demo ranges, mount and actuator error, not turbulence, set that optimum. |
| Turbulence (I, J) | `src/sim/disturbances.ts` (OU AoA wander, scintillation, PSF broadening) | Nothing in this strand changes the earlier conclusion. AoA and beam wander are ≪ 1 px at demo ranges, and turbulence matters to OptiTrack through scintillation-driven detection loss. |

### What must be measured first (in order)

1. **Photon-to-motion latency τ** (LED step + servo encoder or fiducial; handoff priority 5). It sets τ_eff, D_θ(τ), the delay-limited bandwidth, and whether any lead or prediction is worth enabling.
2. **Static centroid noise σ_m, per axis.** Record a static beacon with the gimbal held. This gives the rig's measurement floor.
3. **Per-axis bias and jitter of the stage**, pan and tilt separately. The axes differ (servo gain, backlash, whole-degree steps), so the rig is a Hoyt / Beckmann case. Existing calibration logs give a first estimate: 0.78° RMS relative, 0.34–0.42° implied bias (earlier doc §2, CALCULATED there).
4. **A closed-loop error time series under controlled target motion with ground truth** (GT-0 for real data; GT-1 synthetic truth for SIMULATED). From it, compute:
   - the error PSD;
   - the ECSS metrics: RPE over t_exp (smear) and STA at τ (lag);
   - D_θ(τ);
   - the level-crossing rate at a stated θ_c (dwell).
   These replace the single σ_θ̇ of Π_O.
5. **Only if a fine stage is planned:** its capture half-angle θ_c and acquisition time T_f (for C1 / C4 as applications).
6. **Only if a link is declared:** θ_e (with convention), receiver aperture a, range L, wavelength, and whether the PS jitter is a line-of-sight disturbance. Without these, no link metric is meaningful for OptiTrack.

### Bottom line for the team

- **Π_O is a repackaging** of a ratio that appears under at least six names. Its latency term is an ECSS stability metric and a radar track-sharpness design rule.
- The earlier document's β_pointing mapping was off by the factor 0.429 (corrected above).
- The useful takeaways are four corrections:
  - use the per-axis / 1/e² half-angle convention in every variable name;
  - treat rate × latency as bias, not jitter;
  - replace τ²σ_θ̇² by the lag structure function;
  - recognise that OptiTrack's own `envelope.ts` already contains the capture-cone exceedance for uniform jitter.
- **Measure latency and per-axis bias / jitter before building any link-level metric.**
