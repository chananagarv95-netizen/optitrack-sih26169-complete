# Preliminary calculation basis

These calculations screen architectures before final hardware selection. They do not release a shaft, bearing, servo, fastener, material, tolerance or manufacturing design. The phone and servo data are assumed and must be replaced after the team selects an architecture. All values can be reproduced from [model.py](model.py) and [estimates.json](estimates.json).

## Common assumptions

- Phone: 220 g, 160 × 78 × 9 mm; evaluate actual phone/case and 180–300 g sensitivity later.
- Servo body allowance: 75 g each; two servos in every architecture. No particular footprint, spline, angular travel or support construction is selected.
- Base ballast: 600 g stationary; printed/hardware mass is additional. Electronics and most external cabling are excluded from mechanical totals.
- Angular acceleration screen: 3,000°/s² = 52.36 rad/s². Loaded speed target: 300°/s = 5.24 rad/s. These are proposed test targets.
- Residual tilt imbalance: 3 mm after adjustment. Phone offset from pan: 8 mm comparison allowance. Whole-head pan CoM can differ because of the motor and frame.
- Assumed joint friction plus cable allowances: 0.040 N·m pan and 0.025 N·m tilt. These must be measured across pose.
- Inertia uncertainty approximately ±30%; mass planning uncertainty approximately ±25%. These are broad uncertainty allowances, not confidence intervals from measurements.

## Inertia model

For the portrait rectangular phone:

```text
Ipan,phone = m (width² + thickness²) / 12 = 0.113 × 10^-3 kg·m²
Itilt,phone = m (height² + thickness²) / 12 = 0.471 × 10^-3 kg·m²
Ioptical-normal,phone = m (height² + width²) / 12 = 0.581 × 10^-3 kg·m²
```

D uses landscape orientation, so the neutral pan and tilt phone terms swap. Add m·r² for each lumped component group and 0.015 × 10⁻³ kg·m² motor self-inertia where a servo rides on pan. Cradle inertia is approximated by extra tilt-moving mass times an RMS radius squared. The cradle/phone residual CoM offset contributes its own parallel-axis term.

| Input | A | B | C | D | E |
|---|---:|---:|---:|---:|---:|
| Moving printed mass, g | 85 | 110 | 90 | 80 | 80 |
| Moving metal/link allocation, g | 32 | 85 | 45 | 60 | 90 |
| Moving servo mass, g | 75 | 75 | 75 | 75 | 0 |
| Servo center radius from pan, mm | 67 | 90 | 67 | 35 | — |
| Printed-group RMS radius, mm | 50 | 55 | 52 | 65 | 45 |
| Metal-group RMS radius, mm | 45 | 50 | 47 | 70 | 50 |
| Additional tilt-moving mass, g | 55 | 60 | 55 | 40 | 60 |
| Additional tilt RMS radius, mm | 52 | 52 | 52 | 55 | 55 |

These are auditable design allocations, not CAD-derived mass properties. The primitive drawings illustrate topology and indicative spatial allocation, not a density model. E counts conservative moving fractions of rods/joints in the metal allocation. Full link inertia and actuator-reflected inertia remain to be derived.

The broad-tilt pan allowance is:

```text
Ipan,allowance = Ipan,neutral
              + (Iphone,optical-normal - Iphone,pan-neutral)
              + mextra,tilt * rtilt²
```

This deliberately errs toward a larger pose allowance; it is not an exact multibody maximum. E only investigates ±20°, so its broad-tilt allowance is an algebraic comparison bound, not an attainable tested pose. Its real local-sector inertia must be obtained from a pose-dependent model. Do not claim a close ranking where ±30% uncertainty overlaps.

## Joint torque, transmission and servo demand

```text
tau_joint = I(q) * alpha + gravity(q) + friction + cable + coupled-axis terms
tau_gravity,max = m * g * e
```

The summary table includes inertia, 3 mm gravity imbalance for tilt, and the declared friction/cable terms. Simultaneous-axis inertial coupling, jerk transients, internal gear/rotor inertia and exact temperature-dependent friction are not resolved. Use a provisional margin of at least 2 on estimated demand **at required speed**, plus measured coupling effects; a stall-torque label is not a continuous-duty rating.

For a ratio R = actuator angle / output angle:

```text
omega_output = omega_actuator / R
tau_output ≈ efficiency * R * tau_actuator
load inertia reflected to actuator = Iload / R²
```

D assumes R = 1, with actual belt efficiency and added pulley inertia to be established. Reduction reduces speed and travel as well as reflected servo backlash. A speed-increasing ratio does the reverse and amplifies actuator lost motion at the output. E requires its Jacobian and derivative rather than a constant scalar ratio; see [parallel-drive analysis](PARALLEL_KINEMATICS.md).

## Speed, acceleration, latency and reacquisition

For a rest-to-rest ideal slew, triangular motion takes 2√(angle/acceleration) until the velocity limit is reached. At the proposed 3,000°/s² and 300°/s, 10° takes about 115 ms, 30° about 200 ms and 60° about 300 ms, before latency, jerk limits and settling. Reversing from +300°/s to −300°/s takes at least 200 ms at this acceleration.

A useful initial catch-up screen for a constant target angular rate v, latency L and camera starting from rest is `headroom > vL + v²/(2a)`, before uncertainty margin. At v = 180°/s, L = 80 ms and a = 3,000°/s², that is 19.8°. Prediction must start before the target reaches the edge. A mechanism with inadequate travel cannot recover an unreachable prediction region.

Calibrate `T_base_camera(pan, tilt)` with both rotation and the lens-to-axis translation. At short ranges, rotating around the payload CoM translates the upper camera lens. A 60 mm lever at a 2 m target distance corresponds to an order-of-magnitude angle of 1.7°; do not assume pure camera rotation without checking this approximation. Time-align exposure, joint angle estimate/readback and command time. The lens ray is independent of the tilt axle in every sheet.

Phone orientation also affects active video crop/FOV, rolling shutter and connector placement. The physical landscape/portrait change alone does not establish the streamed frame’s angular coverage. For an illustrative 1920 px / 60° horizontal FOV camera, a 300°/s slew smears roughly 8.7 px in 1 ms exposure; target detection during motion may set a lower practical slew speed. Capture and USB latency can dominate modest mechanical differences.

## Stiffness, play and base stability

An elastic allocation of 0.15° under 0.10 N·m requires approximately 38.2 N·m/rad joint stiffness. Allocate and measure gearbox lost motion, horn fit, bearing/shaft play, coupling/belt compliance and printed deflection separately. A high-resolution encoder can observe some of these errors; it does not remove their mechanics.

For A’s estimated 1.262 kg total including phone and a conservative 65 mm effective support half-width, the restoring moment is about 0.80 N·m. This exceeds the preliminary 0.20–0.30 N·m overturning screen statically, but surface friction and coupled loading still matter. A rough yaw-friction bound μmgr is only 0.12 N·m at μ = 0.15 and r = 65 mm, close to the 0.112 N·m pan demand before margin. A base can yaw-slip without tipping. Use short firm feet and bench clamps for aggressive characterization; soft tall rubber can introduce rocking.

## Source-supported distinctions

- A Savox example gives 0.13 s/60° at 7.4 V but only about 130° maximum travel. This demonstrates that speed, travel and voltage must be checked separately; it is not the selected servo. Its dual-bearing statement does not provide Darkhorse moment capacity. [Manufacturer sheet](https://cms.teamsavox.com/wp-content/uploads/2025/06/SW-1210SGP_SpecSheet.pdf).
- ROBOTIS publishes output-load and performance data for an XH430 example and distinguishes stall from practical operating performance. Its ratings cannot be transferred to another servo. [Manufacturer manual](https://emanual.robotis.com/docs/en/dxl/x/xh430-w350/).
- Belt registration depends on tensile stretch, tooth effects, support stiffness and alignment. This supports testing D’s compliance; it does not certify a generic small belt’s accuracy. [Gates design manual](https://www.gates.com/content/dam/documents-library/catalogs/powergrip-gt3-drive-design-manual-en.pdf).

Accessed 27 September 2026. These references supplement the supplied-image analysis; none authenticates the internal construction shown in those images.
