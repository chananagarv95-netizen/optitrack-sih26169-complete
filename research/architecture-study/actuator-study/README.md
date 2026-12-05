# Actuator-driven mechanical study

Completed analytical stage: 27 September 2026. **Preliminary engineering estimates; no physical test, actuator selection, purchase or manufacturing CAD.** Phase 2B and prior references remain unchanged.

| Deliverable | Contents |
| --- | --- |
| [ACTUATOR_REQUIREMENTS.md](ACTUATOR_REQUIREMENTS.md) | Separate pan/tilt peak, acceleration, gravity, hold and defined continuous-cycle requirements; margins and realistic envelope recalculation |
| [SERVO_SHORTLIST.md](SERVO_SHORTLIST.md) | Manufacturer evidence, output-support gaps, speed/travel screening, thermal caveats, revision distinctions and cost scale |
| [DARKHORSE_LOAD_ANALYSIS.md](DARKHORSE_LOAD_ANALYSIS.md) | Component bending contributions, shaft/bearing/print loads, required support capability and packaging optimization |
| [C1_LOAD_ANALYSIS.md](C1_LOAD_ANALYSIS.md) | Idler reaction, stiffness/misalignment sensitivity, dynamic relief, B benchmark and discriminating test |
| [ACTUATOR_INTERFACE.md](ACTUATOR_INTERFACE.md) | Modular axis/horn/shoe strategy, assumed envelopes, clearance, USB routing and pre-CAD gates |

For the common Phase 2B geometry, peak drive requirements with the stated 2× margin are:

| Concept | Pan N·m | Tilt N·m |
| --- | --- | --- |
| A | 0.224 | 0.151 |
| C1 | 0.235 | 0.153 |
| B | 0.278 | 0.157 |

These are loaded-speed requirements, not advertised stall ratings. The new 30°/30° continuous-cycle proxy requires about 0.132/0.106 N·m for A, 0.140/0.108 for C1 and 0.171/0.112 for B after the same margin. Temperature/current testing remains necessary.

Under the declared elastic-support assumptions, C1 removes about 40% of static tilt radial load and 80% of static first-support bending, while adding 18 g. Dynamic+cable bending falls about 75%. Pan loads and gearbox backlash remain. B retains the strongest independent structural support; A retains the lowest moving inertia and component count.

The next test is the same actuator/horn/payload with a removable opposite-side idler and the actual USB service loop. Measure stiffness, play, achieved motion and thermal equilibrium. Exact servo support properties, cable forces, phone COM and the optical-error budget are still needed before hardware selection and detailed CAD.

Reproducible calculations: [source/analyse.py](source/analyse.py), [source/write_reports.py](source/write_reports.py), [data/analysis.json](data/analysis.json). Validation: [data/verification.json](data/verification.json). Source captures and manufacturer documents are in `evidence/`; URL provenance is recorded in [evidence/sources.json](evidence/sources.json). A failed X430 drawing link is retained as retrieval evidence, not treated as a usable drawing.
