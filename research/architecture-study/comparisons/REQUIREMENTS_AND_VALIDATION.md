# System requirements, implementation principles and next gates

## System purpose

This is a stationary-base **optical tracking prototype**. The smartphone is the present imaging payload, not the product identity. The system chain is:

```text
External laser / optical target
→ smartphone camera → USB video → laptop
→ detection → target position/state → velocity/trajectory prediction
→ FOV-loss prediction → proactive pan/tilt trajectory
→ ESP32 → high-speed positional servos → camera movement
→ local predicted-region search → confirmed reacquisition → state correction
```

Prediction must compensate for camera motion using calibrated intrinsics, extrinsics and time-aligned actual/estimated joint pose. A conventional three-wire servo internally senses position but does not make that position readable by the ESP32. Separate commanded, estimated and measured angles in logs. External encoders remain optional during the first concept build; temporary test instrumentation is valuable.

## Proposed targets, not achieved performance

| Item | Provisional requirement / interpretation |
|---|---|
| Axes | Pan + tilt; no baseline roll motor |
| Payload | 220 g phone assumption; adjust and qualify for the actual phone/case |
| Loaded speed | 300°/s qualification target; begin commissioning at 120–180°/s |
| Acceleration | 3,000°/s² target; smooth jerk-limited trajectories |
| Full-joint lost motion | ≤0.5° proposed acceptance; measure gear play, compliance and control lag separately |
| Elastic allocation | ≤0.15° under 0.10 N·m initial structure test |
| Settling | After a 10° move, enter and remain within ±0.5° in 100 ms after planned motion ends; log overshoot |
| A–D travel | Target ±120° pan and −60°/+80° tilt, subject to actual actuator, cable and collision checks |
| E travel | ±20° local sector analyzed numerically; initial hardware trials would be narrower; does not meet A–D broad reacquisition target |
| Continuous operation | 60-minute mixed tracking/search demonstration with no resets, loosening, snagging or excessive temperature; not a life rating |
| Fabrication | Ordinary FDM; assumed 220 × 220 mm bed only for planning; actual printer/material remains unlocked |

A positional servo must provide at least 240° usable pan travel plus margins for ±120° at 1:1. A 180° servo cannot do this directly. A continuous-rotation RC servo usually controls speed rather than absolute angle. Verify the exact selected interface and hardware revision instead of overdriving pulse limits. No tethered USB concept promises continuous unlimited pan.

## Payload and axis integration

Use a removable lightweight carrier with one fixed padded jaw, one screw-adjusted padded jaw, positive lips, a bottom catch or equivalent landscape end retention, and a secondary keeper for early tests. Target roughly 65–95 mm clamping width and 7–13 mm thickness as accommodation ranges, to be revised around the phone and case. Leave rear lenses, buttons, USB plug and thermal surfaces clear. Do not rely solely on friction or magnets.

Use sliding slots or a short indexed balance rail to place combined cradle/payload CoM near tilt. A removable adapter lets a USB camera, high-speed camera or optical receiver replace the phone without redesigning the entire structure. A future roll module attaches through this interface; its mass/inertia requires a fresh calculation and does not belong in the baseline BOM.

The concept drawings use generic servo blocks, not exact selected envelopes. Plan interchangeable shoes and replaceable horn adapters around a standard-size class, with approximately 45 × 25 × 45 mm body accommodation where possible, plus tabs, output horn, cable exit and tool access. The final fit may enlarge the envelope. Spline tooth count, output height, mounting tabs, allowable loads and servo ventilation must be locked before designing those adapters.

## Printed structure, bearing interfaces and base

Print cheeks with continuous perimeter load paths and favorable layer orientation. Prefer short deep ribs, root radii and local box sections over long thin walls or high infill everywhere. PETG/ASA remain candidate materials; properties depend on the actual printer, temperature, orientation and geometry, so no filament allowable is assigned here. Print fit/stiffness coupons before committing to bearing seats or servo tabs.

Use metal shafts and matching metal horns, split/clamped bearing pockets, compression sleeves where structural bolts clamp plastic, and positive axial retention. Do not force an interference fit that cracks a layer line. Keep one tilt side axially accommodating during alignment to avoid binding. A tiny rigid coupling can transmit unwanted structural load if axes are misaligned.

The base uses a shallow ribbed tray, low steel ballast, a removable electronics cover and short firm feet. Axis loads flow through structural ribs into ballast/base mounting bolts, not through a decorative lid. Provide bench holes. D/E’s 220 mm base dimension leaves no brim margin on an assumed 220 mm bed, so their BOMs include split trays; the metal ballast and bolted seam must carry the joint load. Confirm usable printer volume rather than assuming nominal bed dimensions are printable extents.

## USB and servo harness routing

Phone connector → short strain relief on moving carrier → free tilt loop anchored near tilt → fixed routing on pan frame → separate free pan loop → stationary base relief → laptop. E still needs these loops, despite its base-fixed motors. D’s landscape phone exits at a side, which changes retention and cable lever arms.

The cyan lines in the drawings identify this topology; they are not minimum-bend-radius shapes or validated cable lengths. During detailing, give actual loops smooth curves and check every joint-range corner. Keep loops away from D’s belt, E’s rods, exposed threads and optical ray. Measure cable torque versus angle with a lever arm and force scale; it can exceed the residual gravity torque of a well-balanced phone. Track cumulative pan rotation and schedule unwinding within soft/hard limits. Do not assume a cheap slip ring will transport the required USB video reliably.

## Power, temperature and controls

Use a separately rated servo power rail, appropriate logic supply, shared signal reference, strain relief and protection. The references’ “5V” label and controller-board image do not specify suitable power for high-performance servos. Supply peak current, wiring gauge, connector ratings and cooling depend on the selected pair. Keep the ESP32 and power distribution in the stationary base and provide an accessible service cover and ventilation.

Implement command timeout, bounded acceleration, mechanical/soft limits and a controlled park strategy. Power loss must not drop an unbalanced phone into the base; provide a transport catch/soft park and positive payload retention. Frequency-response identification and careful outer-loop tuning precede aggressive predictions. Adding thick soft isolation under the whole head can create a low-frequency pointing mode.

## Practical validation sequence after architecture selection

| Test | Measurement | Decision it supports |
|---|---|---|
| Actual phone and camera | Mass, dimensions, CoM, active FOV/crop, exposure, rolling shutter, USB latency distribution | Replaces payload/optical assumptions; selects portrait vs landscape |
| Servo characterization | Exact travel, loaded angle/speed/current/temperature and support construction | Whether the chosen actuator can meet the task at all |
| A versus C fixture | Same servo/horn, dummy payload and trajectory; structural rocking, current and reversal | Whether one idler buys enough benefit to justify its mass/alignment |
| B supported benchmark | Same payload/command class; independently measured output angle | Separates actuator error from structural support error |
| Stiffness and backlash | Known alternating torque, dial indicator/temporary encoder, powered/off and cold/hot | Tests full-joint targets without confusing elasticity and gear clearance |
| Motion/resonance | Small sweeps and 10°/30° moves across pose; settling and vibration | Sets acceleration/jerk/vision-loop limits |
| D transmission | Input/output angle under alternating torque; tension, belt vibration and thermal drift | Whether faster tilt is worth compliance and service effort |
| E closure/articulation | Continuous branch, swept clearance, actual rod-end limits and output response | Whether the local-sector hypothesis warrants hardware |
| USB/base test | Full reachable pose grid with connector/cable forces; base position marks | Prevents tether constraints and yaw slip from invalidating tracking |
| Endurance | 10k reversal screen, then 100k shortlisted events; inspect gear/horn/print/seat drift | Evidence for the tested duty only; proposed play-growth limit ≤0.1° |
| Prediction demonstration | Matched repeatable target paths, reactive vs predictive controller with identical motion limits | Compare FOV retention, time lost, reacquisition distribution, pointing error, overshoot and energy/thermal duty |

No physical tests in this table have been performed. A numerical kinematic screen for E is included, with its limitations. The sequence after this concept review remains: team selection → actual hardware/requirements locked → detailed mechanical calculations → CAD → printability review → prototype → test → iterate.
