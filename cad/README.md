# Design 2 — PRODUCTION PACKAGE (Claude)

Production export of `D2-FINAL-CLAUDE-REV-B` (frozen architecture). The geometry is byte-identical to the Rev-B release: same STL, STEP and assembly transforms (SHA-256 checked); no new design iteration. **STL is the authoritative print format.**

## Print these

| # | STL | Part |
|---|---|---|
| 1 | `STL/01_BASE.stl` | Base frame: pan servo seats, three pad posts, pan hard stops, ESP32 platform |
| 2 | `STL/08A_HORN_ADAPTER_PAN.stl` | Horn adapter (pan) - replaceable interface to the supplied round horn |
| 3 | `STL/02_PAN_DECK.stl` | Pan deck: rotating bridge on three pads, carries both uprights |
| 4 | `STL/04_TILT_SERVO_UPRIGHT.stl` | Tilt servo upright (U-channel, ears on full lands) |
| 5 | `STL/08B_HORN_ADAPTER_TILT.stl` | Horn adapter (tilt) - same design as 08A |
| 6 | `STL/03_TILT_CARRIER.stl` | Tilt carrier: driven plate + torsion beam + passive plate |
| 7 | `STL/07_TRUNNION.stl` | Passive tilt trunnion: Ø8 printed journal on an M3 core, with tilt stop lug |
| 8 | `STL/05_PASSIVE_UPRIGHT.stl` | Passive tilt upright with bushing opening and tilt stop bosses |
| 9 | `STL/06_BUSHING_CARTRIDGE.stl` | Replaceable plain tilt bushing (Ø8.4 bore) with adjustable flange |
| 10 | `STL/09_CLAMP_ADAPTER.stl` | Clamp adapter: hanger + upper cheek with captive M4 nut and keying-bolt nut |
| 11 | `STL/10_CLAMP_BACKING_PLATE.stl` | Clamp backing plate (lower cheek), keyed to 09 by the M3 keying bolt |
| 12 | `STL/12_CLAMP_ANTIROTATION_SHIM.stl` | Anti-rotation shim 2 mm (hangs on the hanger; the fixed-jaw face bears on it) |
| 13 | `STL/11_LASER_MOUNT.stl` | Removable laser V-saddle (yaw slot, pitch by shims) |

13 printed parts (08A and 08B are the same design, one each). **PETG 394 g, 33h 54m** printed one per job, or **394 g, 33h 54m** on the five plates in `3MF/`. Settings, orientation, supports and brim per part: `PRINT_SETTINGS.md`.

## Folder

| Folder | Contents |
|---|---|
| `STL/` | the 13 production STLs, in print orientation |
| `STEP/` | one STEP per production part, same orientation |
| `3MF/` | 5 production plates + `PARTS/` one project per part (PETG profile embedded, each re-sliced) + `profiles/` |
| `ASSEMBLY/` | assembly STEP/GLB, manifest, viewer `index.html`, `ASSEMBLY_INSTRUCTIONS.md`; `reference_stl/` = purchased/existing items for the assembly only (do not print) |
| `DRAWINGS/` | D1–D5 critical-dimension sheets |
| `BOM/` | hardware with the bolt-length tables |
| `VALIDATION/` | `PRODUCTION_VALIDATION_REPORT.md` + raw JSON |
| `RENDERS/` | 18 views from the same STL |
| `CAD/source/` | parametric source and scripts |

## Hardware choices that depend on the real parts (no reprint needed)

- Clamp lug thickness t: M4 × 20 + M3 × 20 keying bolt for t 3–7 mm; × 25 for 7–12 mm (`BOM/BOM.md`).
- Hanger X-shim (stacked M3 washers): M3 × 16 up to 2.4 mm, M3 × 20 up to 4 mm.
- Pad height: shim discs under the pads if the deck misses a pad; between horn and adapter only if the adapter lifts off the deck.
- Plain ISO 4032 nuts everywhere except the DIN 985 nyloc on the trunnion core.

## Motion

- Hard stops (CAD): pan -100.0° / +100.0°, tilt -70.4° / +70.4°.
- No software limit is claimed: commission at pan ±45° / tilt ±30°, then map each MG996R's real travel (TowerPro lists 159° total). Hobby-servo speed and accuracy only.

## Remaining physical uncertainties

- Clamp: lug thickness, exact hole offset from the phone back (designed for −8…+4 mm), jaw-face gap (shim 12 = 2.0 mm), real retention — check with coupons C3A/C3B/C6.
- MG996R: ear pitch (slotted 49.0–50.6 mm), supplied horn hole pattern (slots r 8–15 mm on 4 axes), real travel and backlash — coupons C1/C2.
- Passive pivot running fit Ø8 / Ø8.4 — coupons C4A/C4B.
- Printer hole shrinkage, PETG strength/creep, cable bending, camera field of view.

Fit coupons stay in `FINAL-DESIGN-2-FINAL-CLAUDE-REV-B/STL/FIT_COUPONS/`. If a coupon shows a mismatch, the affected interface part is small and replaceable (06, 07, 08A/B, 09, 10, 12); most mismatches can be absorbed by the slots, shims and washers above.

**VALIDATION: PASS** (digital) — `VALIDATION/PRODUCTION_VALIDATION_REPORT.md`. Not physically validated.
