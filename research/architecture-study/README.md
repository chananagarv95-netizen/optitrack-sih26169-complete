# Phase 2 — reference-informed optical tracking architectures

Local workspace: `/Users/garvchanana/SIH-Optical-Tracking-Phase1`. All prior work remains preserved as **Phase 1A — Initial Architecture Exploration**. This iteration follows review of three supplied reference images, not the previous generated appearance sheets.

[Reference analysis](../REFERENCE_ANALYSIS.md) · [Workspace verification](../WORKSPACE_MANIFEST.md) · [Visual gallery](index.html) · [Component budget](comparisons/COMPONENT_BUDGET.md) · [Technical comparison](comparisons/TECHNICAL_COMPARISON.md) · [Calculation methods](calculations/METHODS.md) · [Darkhorse qualification](calculations/DARKHORSE_ASSESSMENT.md) · [Parallel kinematics](calculations/PARALLEL_KINEMATICS.md)

## What changed after seeing the references?

The references emphasize direct actuator mounting, replaceable brackets, removable clamps and a protected base. They do not prove servo output load capacity or the claimed internal gear/control details. The response is to investigate a shorter horn stack and inward servo packaging, expose the one-bearing alternative as its own concept, simplify the transmission branch, and make the unconventional branch mechanically distinct. Long offset arms, mandatory roll, handle-like bases and unverified reduction stages are not carried forward.

## Five architectures

| Concept | Architecture | External bearings | Pan-moving mass |
| --- | --- | --- | --- |
| [A — DARKHORSE](concepts/A-Darkhorse/README.md) | Close-coupled direct-servo head | 0 | 412 g |
| [B — SUPPORTED FORK](concepts/B-Supported-Fork/README.md) | Four-bearing bridge trunnion | 4 | 490 g |
| [C — HYBRID](concepts/C-Hybrid/README.md) | One-idler direct-drive bridge | 1 | 430 g |
| [D — COMPACT HIGH-SPEED](concepts/D-High-Speed/README.md) | Landscape elevation blade with inboard drive | 6 | 435 g |
| [E — NOVEL](concepts/E-Novel/README.md) | Twin-base-actuator parallel pointing head | 8 (4 rotary + 4 spherical) | 390 g |

## Deliverables

Each concept directory contains a README, component-budget JSON, six individual engineering views in PNG and SVG, and one combined six-view PNG sheet. All views come from the same original primitive scene for that concept; they show front, right side, rear, top, exploded modules, and axes/load path. These are engineering concept illustrations, with simplified generic actuator blocks and exposed support seats. No final STL, STEP or manufacturing model is supplied. No reference image was modified.

The complete comparison records servos, both types of bearings, rotary shafts, pushrods, couplings, external gears, belts, pulleys, fasteners, printed parts, electronics, mass, cost allowances, assembly and maintenance. The calculation script stores assumptions and independently reproducible results.

## Design basis and limits

Nominal phone: 220 g, 160 × 78 × 9 mm. Servo mass allowance: 75 g each. Stationary ballast: 600 g. Proposed qualification targets remain 300°/s loaded speed, 3,000°/s² acceleration, ≤0.5° full-joint lost motion and a 60-minute tracking/search demonstration. None is claimed as achieved. A–D seek broad pan/tilt coverage subject to actual actuator and cable limits; E deliberately explores a ±20° local sector and cannot currently satisfy broad reacquisition.

Tilt is near combined payload CoM. The active rear camera lens remains offset from that center; software must use calibrated camera extrinsics and time-aligned joint pose. Ribs, short load paths and secure datum interfaces take precedence over styling. Servo footprint, spline, phone dimensions, FOV, bearing/shaft fits, material, printer bed and final motion envelope remain unlocked.

## Evidence before CAD

A/C output support and B stiffness are the first useful comparisons. D needs belt/optics justification. E needs further kinematic, articulation and clearance work. See [requirements and validation](comparisons/REQUIREMENTS_AND_VALIDATION.md). Selection by the team and locked hardware precede detailed mechanical calculations, manufacturing CAD, printability review and physical tests. No hardware has been manufactured or physically tested in this iteration.

## Reproduce this iteration

Run from the local project root using Python with NumPy, Matplotlib and Pillow:

```sh
python3 Phase2-Architecture/calculations/model.py
python3 Phase2-Architecture/source/draw_concepts.py
python3 Phase2-Architecture/source/write_study.py
```

Do not run the legacy `source/` scripts to generate Phase 2. The new scripts resolve their output directory from their own local path and do not write to Documents.
