# Design sensitivity study

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## Interpret the offset correctly

“CoM offset” can mean two mechanically different distances. Both requested 30/40/50/60/70 mm sweeps are shown:

1. **Perpendicular offset e** from the tilt axis: changes gravity drive torque and tilt inertia.
2. **Axial overhang L** from a support along the tilt shaft: changes bending and internal support reactions, even with zero gravity drive torque.

The baseline residual perpendicular imbalance is only 3 mm. A 50 mm servo pan radius is neither of those distances.

## Perpendicular CoM offset

For the common 275 g phone/cradle: `τg=mg e`; parallel-axis contribution `ΔI=me²`. The last column uses A's baseline tilt inertia, replaces the 3 mm payload offset with e, and adds gravity plus the baseline 0.025 N·m friction/cable allowance. It omits cross-axis coupling and is therefore a one-axis sensitivity, not the full envelope.

| e mm | Gravity N·m | Parallel-axis I ×10⁻³ | One-axis raw tilt demand at 3000°/s² N·m |
| --- | --- | --- | --- |
| 3 | 0.0081 | 0.002 | 0.0685 |
| 30 | 0.0809 | 0.247 | 0.1541 |
| 40 | 0.1079 | 0.440 | 0.1912 |
| 50 | 0.1349 | 0.688 | 0.2311 |
| 60 | 0.1619 | 0.990 | 0.2739 |
| 70 | 0.1888 | 1.348 | 0.3196 |

With the assumed 0.30 N·m available at 300°/s and a 2× margin, raw demand must stay below 0.15 N·m. Large 30–70 mm imbalance can consume or exceed that budget before coupling. All three architectures have almost the same gravity sensitivity because the payload is identical. B has the least residual pan acceleration margin; extra bearings do not cure tilt imbalance.

## Axial support overhang

These values use the common 275 g payload and hypothetical 12 mm internal support spacing, not an actual servo rating. Bearings, horn and frame must be evaluated together.

| L mm | Static bending N·m | Upper internal reaction N | Lower internal reaction N |
| --- | --- | --- | --- |
| 30 | 0.081 | 9.44 | -6.74 |
| 40 | 0.108 | 11.69 | -8.99 |
| 50 | 0.135 | 13.94 | -11.24 |
| 60 | 0.162 | 16.19 | -13.49 |
| 70 | 0.189 | 18.43 | -15.74 |

A is most sensitive structurally to this axial overhang. C can share the load across the cradle, provided its idler and brace are aligned/stiff. B defines an independent load path. This differs from drive-torque sensitivity to perpendicular offset, which is shared by all.

## Servo moving radius: keep phone motion in the calculation

| Servo radius mm | Phone offset from pan mm | A neutral pan I ×10⁻³ |
| --- | --- | --- |
| 40 | 27 | 0.638 |
| 50 | 17 | 0.599 |
| 60 | 7 | 0.644 |
| 70 | 3 | 0.773 |

This sweep moves pan relative to the fixed phone/servo assembly. It has an optimum around 49–50 mm servo radius. For a truly isolated motor relocation with every other component fixed, the familiar `ΔI=m(r1²−r2²)` still applies, but that hypothetical gain cannot override shaft alignment or motor/phone interference.

## Phone mass, with rebalancing to the same 3 mm phone/cradle CoM

| Phone g | Neutral pan I ×10⁻³ | Tilt I ×10⁻³ | Neutral tilt gravity N·m | Payload bending at 49 mm N·m |
| --- | --- | --- | --- | --- |
| 180 | 0.565 | 0.589 | 0.0073 | 0.113 |
| 220 | 0.600 | 0.675 | 0.0085 | 0.132 |
| 260 | 0.634 | 0.762 | 0.0097 | 0.151 |
| 300 | 0.669 | 0.848 | 0.0108 | 0.171 |

The 55 g cradle remains unchanged; the analytical rebalance translates the phone/cradle group enough to keep its combined perpendicular CoM at 3 mm. It does not certify an adjustable mount for every phone. The camera/lens and cable geometry must be remeasured for a real replacement payload.

## Servo mass, same body and position

| Each servo g | A pan-moving mass g | Neutral pan I ×10⁻³ |
| --- | --- | --- |
| 50 | 400 | 0.537 |
| 75 | 425 | 0.600 |
| 100 | 450 | 0.662 |

Only one servo moves about pan; both remain the same assumed type. This sweep changes mass only, not torque capacity. It must not be used to claim a lighter real servo has identical performance.

## Acceleration and reversal

| Acceleration °/s² | A max-pose pan Iα N·m | A tilt Iα N·m | Ideal +300 to −300 reversal s |
| --- | --- | --- | --- |
| 1000 | 0.019 | 0.012 | 0.600 |
| 2000 | 0.037 | 0.024 | 0.300 |
| 3000 | 0.056 | 0.035 | 0.200 |
| 5000 | 0.093 | 0.059 | 0.120 |
| 8000 | 0.149 | 0.094 | 0.075 |

These are inertia-only terms. Add gravity, cross-axis coupling, friction and cable before applying the margin. Doubling acceleration doubles inertia torque, but the shortened move can excite structural modes or lose camera visibility through blur/latency.

## Arm length and horn radius

For the ASSUMED equivalent hollow FDM beam, `δ=F L³/(3EI)` and `θ=F L²/(2EI)` under lateral tip force. Under a pure end moment, `θ=M L/(EI)`. E=1.5 GPa is an assumed effective modulus; print orientation and hot behavior are unverified. Do not apply lateral bending results to an axial compressive load without changing the model.

| Arm L mm | Lateral deflection at 3 N mm | Slope at 3 N ° | Rotation at 0.15 N·m ° |
| --- | --- | --- | --- |
| 60 | 0.066 | 0.094 | 0.156 |
| 80 | 0.155 | 0.167 | 0.209 |
| 100 | 0.303 | 0.261 | 0.261 |
| 120 | 0.524 | 0.375 | 0.313 |

For two equally loaded horn attachments at radius rh, each tangential force is `τ/(2rh)`; a bending couple likewise produces approximately `M/(2rh)` force magnitude. This is an interface-load screen, not a bolt/preload calculation.

| Effective horn bolt radius mm | Each force at 0.15 N·m drive N | Each force at 0.30 N·m bending couple N |
| --- | --- | --- |
| 8 | 9.38 | 18.75 |
| 12 | 6.25 | 12.50 |
| 16 | 4.69 | 9.38 |
| 20 | 3.75 | 7.50 |

A larger horn can reduce attachment force while increasing packaging radius, rotating mass and flange flexibility. It does not reduce the moment entering the output support. A very small horn trades compactness for higher interface force; avoid a single screw being the only anti-rotation feature.

## Cable force × lever arm

| Cable force N | 10 mm lever N·m | 20 mm | 40 mm | 60 mm |
| --- | --- | --- | --- | --- |
| 0.05 | 0.001 | 0.001 | 0.002 | 0.003 |
| 0.10 | 0.001 | 0.002 | 0.004 | 0.006 |
| 0.25 | 0.003 | 0.005 | 0.010 | 0.015 |
| 0.50 | 0.005 | 0.010 | 0.020 | 0.030 |
| 1.00 | 0.010 | 0.020 | 0.040 | 0.060 |
| 2.00 | 0.020 | 0.040 | 0.080 | 0.120 |

0.5 N acting at 40 mm already creates **0.020 N·m**: a substantial fraction of the approximately 0.035 N·m tilt inertia torque at the target acceleration. A 1 N pull at a 95 mm port lever would create 0.095 N·m, overwhelming the cable allowance. The connector therefore needs local strain relief; the free loop must enter the moving cradle close to the axis.

Use two controlled loops: phone → restrained lead on cradle → tilt loop → pan-stage anchor → pan loop → fixed base anchor → laptop. Route the tilt loop outside the cradle/cheek sweep and keep the pan loop low. Provisionally allow a bend radius of at least 20 mm, then replace this with the actual cable's requirement and measured force. Pan ±120° is limited travel, not continuous rotation; check both extremes and reversal after repeated twists. No slip ring is assumed.

## Dominant sensitivities

- **Drive torque:** perpendicular CoM offset is the largest avoidable penalty in the requested 30–70 mm range; acceleration and payload inertia follow. Cable torque can be comparable to inertial demand.
- **Pan inertia:** motor radius matters quadratically, but whole-head mass balance prevents blindly minimizing that radius. B's outboard stack deserves attention.
- **Structural load:** A's axial overhang and internal support spacing dominate bending reactions. C's idler stiffness/alignment determine whether support sharing is beneficial.
- **Deflection:** beam length enters lateral deflection as L³, and uncertain assembled stiffness scales response directly. Bearing count alone does not determine stiffness.
- **Acceleration and settling:** the real torque-speed curve, gearbox compliance/deadband, reflected inertia and damping can overturn close model rankings. No assumed response proxy supports a lifetime or tracking guarantee.

Machine-readable numerical sweeps are in [phase2b/data](../phase2b/data). These are one-variable studies unless explicitly stated; they do not replace a coupled worst-case tolerance/load analysis.
