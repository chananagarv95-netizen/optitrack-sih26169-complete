# E — original parallel-actuated pointing-head model

Concept E uses a passive pan/tilt support to constrain the payload to `Rz(pan) Rx(tilt)`. Two fixed servo cranks and two spherical-ended rods actuate the two rotations in a coupled manner. This is an original simplified closure model, not a copy of the supplied reference geometry. It is intended to test whether removing moving motors justifies extra joints and a smaller workspace.

## Geometric model

All dimensions below are **model parameters**, not manufacturing dimensions. Coordinates are relative to pan/tilt intersection O, with X along tilt, Z up and the neutral optical ray along −Y.

| Parameter | Left | Right |
|---|---|---|
| Payload rod attachment P, mm | (−55, 45, 10) | (55, 45, 10) |
| Fixed servo output center B, mm | (−85, 65, −100) | (85, 65, −100) |
| Servo output axis | X | X |
| Horn radius | 35 mm | 35 mm |
| Neutral horn tip from servo center | (0, −35, 0) mm | (0, −35, 0) mm |
| Rod center-to-center length | 115 mm | 115 mm |

Let `q = [pan, tilt]`, `beta_i` be servo angle, `u = (0,−1,0)`, `v = (0,0,1)`, and `r = 0.035 m`.

```text
payload point: p_i(q) = Rz(q_pan) Rx(q_tilt) P_i
horn tip:      c_i(beta_i) = B_i + r(u cos beta_i + v sin beta_i)
closure:       ||p_i(q) - c_i(beta_i)||² = L_i²
```

Writing `d = p_i - B_i`, each inverse equation becomes:

```text
(d·u) cos beta_i + (d·v) sin beta_i
    = (||d||² + r² - L_i²) / (2r)
```

The script evaluates the two trigonometric branches and selects the angle nearest neutral. The selected sampled branch must still be followed continuously by a real planner; endpoint reachability alone is insufficient.

## Numerical screen

The code evaluates **1,681 poses** on a 1° grid covering both axes from −20° to +20°. Results:

- All sampled poses have an inverse solution.
- Servo angles span approximately **−33.11° to +37.35°**.
- Maximum sampled Jacobian condition number is **3.17**; minimum singular value is **0.580**.
- Maximum rod-length closure residual is approximately **2.8 × 10⁻¹⁷ m**, a floating-point consistency result, not manufactured accuracy.
- A separate adjacent-grid check found no large sampled branch jumps; the largest actuator change over one 1° output grid step was about **1.58°**. This is not a proof between samples.

At neutral, for `beta_dot = J q_dot`:

```text
J ≈ [ -0.565    1.247 ]
    [  0.565    1.247 ]
```

Pure pan therefore drives the two servos in opposite directions; pure tilt drives them together. Commands are not “servo 1 = pan, servo 2 = tilt.” The ESP32 receives or computes a synchronized two-actuator trajectory using the calibrated model.

## The important limits

**Travel:** ±20° is only the analyzed local pointing sector. It does not meet the primary broad ±120° pan goal. Adding another axis would change the two-servo architecture and its entire component budget. E is only a candidate if the demonstration explicitly accepts a known local sector.

**Speed:** actuator speed is `beta_dot = J(q) q_dot`. At neutral, pure 300°/s pan needs about ±169°/s actuator speed, while pure 300°/s tilt needs about 374°/s from both. Across the sampled grid, the worst sign combination of 300°/s on both output axes requires about **822°/s** at one actuator. That exceeds the transit-derived 462°/s reference class even before load. A planner must enforce actuator-space speed limits; the concept cannot claim simultaneous 300°/s output performance.

**Acceleration:** `beta_ddot = J q_ddot + J_dot q_dot`. Low head inertia does not eliminate crank, rod, servo gear/rotor inertia or the second term. Dynamic torque and heating are not solved by the position model.

**Rod-end articulation:** for the depicted stud axes along the servo X axes and moving payload X axes, the grid demands up to **25.27° base-end misalignment** and **19.08° payload-end misalignment**. The chosen joints, spacers, shanks and bolt heads must actually permit these angles with margin under load. If not, reduce travel or revise attachment geometry. Generic rod ends cannot be assumed to provide the required angle.

**Collision and branches:** the model does not check rod-to-frame, phone, USB, horn or servo-body collision; no continuous workspace or singularity-free path is certified. Carry out swept-envelope and joint-limit analysis before mechanical detailing. Startup must choose a known branch and home safely.

## Force and torque screen

Let each unit rod direction be nᵢ, and `G_ij = n_i · ∂p_i/∂q_j`. For ideal virtual work:

```text
tau_output = Gᵀ F_rods = Jᵀ tau_servos
```

For each combination of ±0.10 N·m output torque on both axes, the sampled model requires up to **5.49 N rod force** or **0.174 N·m individual servo torque**. These are ideal quasi-static mapping results, not peak design loads, thermal ratings or complete dynamic reactions. The servo horns see radial and axial link-force components even though the motors are fixed to the base.

As a limited buckling screen, a straight solid 3 mm steel rod of 115 mm effective pinned length gives ideal Euler buckling load of approximately 594 N with E = 200 GPa. This says only that such a solid shank would not be the obvious weak link under the ideal 5.49 N load; threaded roots, rod-end strength, eccentricity, plastic fittings, joint articulation, bending and dynamic loads remain. Do not substitute this ideal value for a rated rod assembly.

Four spherical interfaces and threaded length adjusters can introduce substantial reversal play. A 0.05 mm effective link error at 50 mm leverage is roughly 0.057° before coupling and amplification. Use output-angle measurement for identification and wear checks; lock rod adjustments mechanically. Avoid claiming lower backlash solely because there is no belt or added gear train.

## Why keep it, and why not select it now?

The mechanism provides a concrete, mathematically testable route to stationary actuators and low moving mass. It also exposes genuine disadvantages: restricted range, actuator-speed amplification, articulation requirements, additional bearing interfaces and calibration. It deserves further kinematic/clearance work only if a local-sector experiment has value; A/C/B are more direct routes to the primary predictive reacquisition prototype.

General context, not a source for this geometry: [Kinematic and Dynamic Analysis of the 2-DOF Spherical Wrist of Orthoglide 5-axis](https://arxiv.org/abs/0904.0145). This paper supports treating parallel pointing as a kinematics/dynamics problem rather than inferring performance from appearance.
