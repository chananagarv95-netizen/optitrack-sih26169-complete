# Shared hardware, payload and assumptions

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## Common comparison basis

Every architecture has the same two actuators, phone, cradle, camera location, portrait orientation, joint axes and motion target. Only the support topology and the hardware/structure it requires change. C0 is exactly A; C1 is the one-idler hybrid. C2 adds a cooperating pan support to C1. C2P is a separate two-bearing allocation: an independent pan pair with the original unsupported tilt.

| Input | Common ASSUMED value / interpretation |
|---|---|
| Phone | 220 g; 78 mm X width × 9 mm Y thickness × 160 mm Z height |
| Cradle | 55 g, including rails/pad and cradle fastener allowance; identical in A/C/B |
| Coordinates | X = tilt shaft; +Y = neutral camera line of sight; Z = vertical |
| Tilt origin O | Through the chosen payload balance region; X-axis at Y=Z=0 |
| Phone/cradle combined CoM | (0, +3, 0) mm relative to O; residual imbalance, not axial overhang |
| Phone center | (0, +5.5, 0) mm; cradle mean Y = −7 mm gives combined Y = +3 mm |
| Active camera | (+26, +10, +67) mm; ray initially +Y; ASSUMED lens location |
| USB | Bottom port at (0,+5.5,−80) mm; plug envelope to Z = −95 mm |
| Cable moving mass | Same 8 g in each concept: 4 g restrained tilt lead, 4 g pan-stage loop allocation |
| Pan axis | Vertical line through X = −18.5 mm, Y = 0; intersects the tilt axis |
| Tilt height above moving deck | 112 mm common analytical envelope; not a print dimension |
| Range targets | Pan ±120°, tilt ±60°; actual servo travel and complete cable/part clearance unverified |
| Speed / acceleration targets | 300°/s and 3,000°/s² on each axis; simultaneous motion examined |
| Reflected actuator inertia | 0.025 ×10⁻³ kg·m² per joint, identical; sensitivity required after actuator selection |
| Cable torque allowance | 0.030 N·m pan / 0.020 N·m tilt; identical in every concept |
| Friction allowance pan / tilt | A 0.010/0.005; C1 0.011/0.006; C2 0.013/0.006; C2P 0.015/0.005; B 0.015/0.008 N·m |
| Support qualification factor | 2 × the declared operating load envelope; no fatigue or impact qualification implied |
| Drive torque factor | 2 × modeled torque including gravity, coupling, friction and cable; compare at required speed |

Complete tilt-moving mass differs slightly because horns, shafts and couplings differ. These are separately itemized; no concept is given a lighter phone or cradle. Pan-moving mass includes tilt mass once, not twice. The stationary base, pan actuator, ballast, ESP32 and power supply do not enter moving mass. A stationary bearing's allocated rotating inner ring does. Wiring inertia is approximate.

## Shared provisional actuator envelope — not a product specification

| Item | ASSUMED analytical envelope / required verification |
|---|---|
| Quantity / mass | Two identical positional servos, 75 g each |
| Body | 38 mm along output axis; transverse envelope 20 × 40 mm |
| Output position | Output offset 10 mm along the 40 mm body dimension; orient this offset vertically to minimize pan radius |
| Horn plane → body CoM | 23 mm: 4 mm nose/attachment allowance + 19 mm half body depth |
| First internal support | 5 mm behind horn plane; second support another 12 mm behind; both assumed |
| Output root for local shaft screen | Solid 5 mm steel equivalent, E=200 GPa, 12 mm free length; not an actual spline section |
| Supply | Nominal 7.4 V high-speed servo class for future sourcing; regulator, current and permitted voltage must be selected together |
| External command/readback | Positional command; protocol/refresh and readback not chosen. Commanded angle is not measured output angle |
| Peak torque hypothesis | T_peak(ω)=min[0.50, 0.80(1−|ω|/480)] N·m, ω in °/s; nonnegative, 0.30 N·m at 300°/s |
| Continuous hypothesis | 0.10 N·m cap, also bounded by T_peak; used only for RMS screening, not a thermal rating |
| Peak-duration hypothesis | Short acceleration/reversal events of order 0.2 s; allowable duration/duty not established |
| Speed hypothesis | 480°/s zero-load intercept; 300°/s loaded target must be demonstrated |
| Travel | Seek a genuine position-controlled 240° pan envelope; do not use a continuous-rotation speed servo as a substitute |
| Gear stiffness / play | Stiffness proxy 20 N·m/rad; vary 5–80. No actual backlash number is known |
| Structural ratings | Radial, axial, moment, output-seat stiffness, horn retention and life all UNKNOWN |

The curve is deliberately an explicit test hypothesis, not a fit to a catalog servo and not proof that a servo with this package achieves it. There is no purchase decision. All architectures must be rerun against the same measured candidate curve. High stall torque cannot replace a measured torque-speed/duty envelope.

Keep the case saddle, mounting-ear insert, horn adapter and control interface replaceable. No spline, ear spacing, hole pattern or bearing fit is frozen. Turning a servo about its output axis changes transverse packaging; it does not shorten its axial body depth.

ROBOTIS XH430-W350 remains a **reference actuator / engineering benchmark only**. Its manufacturer documentation usefully separates radial/axial ratings and stall from operating performance. None of its ratings is assigned to this provisional servo. [ROBOTIS manual](https://emanual.robotis.com/docs/en/dxl/x/xh430-w350/). The earlier locally retained source snapshot remains in `reference-analysis/`.

## Structural assumptions and uncertainty

The equivalent local support model assumes 50 N/mm radial stiffness and 80 N·m/rad angular support stiffness at the servo horn. The C idler has 20 N/mm radial stiffness; B has 50 N/mm at each independently supported side. These represent the assembled case/seat/mount response, not bearing-catalog stiffness. A quarter-stiffness case exposes sensitivity. A separate frame-arm screen uses E=1.5 GPa and a hollow 20 × 12 mm rectangular equivalent with 2 mm walls; this is a sensitivity specimen, not a printed-part design or a material allowable.

The compact stationary pan-seat proxy uses 500 N/mm radial stiffness per independent bearing station, versus the same 50 N/mm radial servo support used above. Assumed axial stiffness is 50 N/mm for servo retention and 500 N/mm for an independent locating bearing. These different assembled-support hypotheses are declared, not measured material advantages. Pan support results must be replaced by fixture measurements before relying on them.

The response proxy uses the same 20 N·m/rad gear stiffness, 400 N·m/rad horn-interface stiffness, 60 N·m/rad frame spring for A/C, and 120 N·m/rad frame plus 120 N·m/rad coupling for B. B's two-path frame allocation is optimistic and must be measured. An idler is not credited with improved drivetrain torsional stiffness. Damping ratio 0.15 is assumed; 0.05–0.30 is the useful sensitivity range.

Structural dimensions only define equivalent mass/stiffness envelopes. FDM anisotropy, temperature, creep, assembly preload and joints are not resolved. Use ±25% structural mass allowance and at least ±30% aggregate inertia sensitivity until weighed parts and a measured actuator replace these inputs. These ranges are planning scenarios, not statistical confidence intervals.

## Reproducibility and preservation

The original Phase 1A and Phase 2 studies remain unchanged. This stage writes only the new requested lower-case analysis files, comparison files, decision document and `phase2b/`. The authoritative model is [model.py](../phase2b/source/model.py); body masses, positions and inertia tensors are in [results.json](../phase2b/data/results.json). No earlier mass allocations are presented as measured results. The supplied JPEGs are unchanged.
