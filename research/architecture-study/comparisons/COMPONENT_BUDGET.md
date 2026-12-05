# Component, mass and effort comparison

| Item | A | B | C | D | E |
| --- | --- | --- | --- | --- | --- |
| Servos | 2 | 2 | 2 | 2 | 2 |
| Rotary support bearings | 0 | 4 | 1 | 6 | 4 |
| Spherical rod-end bearings | 0 | 0 | 0 | 0 | 4 |
| All external bearings | 0 | 4 | 1 | 6 | 8 |
| Rotary shafts / stubs | 0 | 3 | 1 | 4 | 3 |
| Pushrods | 0 | 0 | 0 | 0 | 2 |
| Torque couplings | 0 | 2 | 0 | 2 | 0 |
| External gears | 0 | 0 | 0 | 0 | 0 |
| Belts | 0 | 0 | 0 | 1 | 0 |
| Pulleys | 0 | 0 | 0 | 2 | 0 |
| Metal horns / adapters | 2 | 2 | 2 | 2 | 2 |
| Collars / retainers | 0 | 4 | 1 | 5 | 4 |
| Printed parts | 7 | 11 | 8 | 12 | 13 |
| Screws / bolts | 24 | 40 | 30 | 46 | 48 |
| Nuts / inserts | 12 | 20 | 16 | 24 | 28 |
| Washers | 16 | 24 | 20 | 28 | 30 |
| All fastener pieces | 52 | 84 | 66 | 98 | 106 |
| Printed mass (g) | 190 | 240 | 205 | 220 | 270 |
| Pan-moving mass incl. phone (g) | 412 | 490 | 430 | 435 | 390 |
| Tilt-moving mass, subset (g) | 275 | 280 | 275 | 260 | 280 |
| Mechanical mass excl. phone (kg) | 1.04 | 1.16 | 1.07 | 1.14 | 1.25 |
| Mechanical mass incl. phone (kg) | 1.26 | 1.38 | 1.29 | 1.36 | 1.47 |
| Assembly after good prints | 1.5–2.5 h | 3–5 h | 2–3.5 h | 4–6 h | 5–8 h + kinematic calibration |
| Mechanical budget (INR) | 7,400–16,400 | 8,400–18,100 | 7,650–16,850 | 8,900–18,800 | 9,400–19,800 |

All concepts have 1 ESP32, 1 power-distribution assembly, 1 external regulated servo-power unit/channel, a suitable logic-power channel, 1 phone USB data cable and 1 laptop-to-controller command link. Encoders and roll are optional and excluded. Power modules are functional allocations, not selected products. Electronics and most cable mass are excluded from mechanical totals; most are stationary.

The 600 g ballast, two 75 g servos and 220 g phone are common assumptions. Tilt mass is a subset of pan mass: do not add them. E allocates some moving-link mass conservatively to its moving-metal budget, but does not include actuator-reflected inertia in the joint-inertia figures. Printed and moving masses carry ±25% planning uncertainty. Counts may change after real hardware selection.

Costs retain Phase 1A provisional allowances: two servos ₹6,000–14,000 plus concept-specific print/hardware budgets. Add a common ₹1,500–3,000 electrical/cable allowance and contingency. These are not new vendor quotations. Darkhorse may need a more expensive structurally qualified servo; E may need costly high-articulation rod ends. Neither is automatically the cheapest build. Assembly excludes printing, sourcing, tuning and failed iterations.
