# Print settings — Design 2 PRODUCTION (Claude) · source `D2-FINAL-CLAUDE-REV-B`

PETG · 0.4 mm nozzle · 0.20 mm layers · 240 °C / 80 °C bed · line width 0.45 mm · auto-support at 45° overhang. Estimates from PrusaSlicer-2.9.6 based on Slic3r (with GUI support) (1000 mm/s² acceleration); not measured prints.

| Part (STL) | Qty | Orientation | Supports | Walls | Infill | Brim | PETG | Time | 3MF |
|---|---|---|---|---|---|---|---|---|---|
| `STL/01_BASE.stl` | 1 | Flat underside down | yes, ~0.1 g | 5 | 40 % gyroid | none | 119.8 g | 10h 56m 37s | `3MF/PARTS/PART_01_BASE.3mf` |
| `STL/08A_HORN_ADAPTER_PAN.stl` | 1 | Flat | no | 6 | 100 % | none | 8.9 g | 43m 56s | `3MF/PARTS/PART_08A_HORN_ADAPTER_PAN.3mf` |
| `STL/02_PAN_DECK.stl` | 1 | Flat underside down, rib up | yes, ~0.38 g | 5 | 40 % gyroid | none | 66.7 g | 5h 33m 1s | `3MF/PARTS/PART_02_PAN_DECK.3mf` |
| `STL/04_TILT_SERVO_UPRIGHT.stl` | 1 | On the web inner face, flanges up | yes, ~0.57 g | 5 | 40 % gyroid | none | 43.6 g | 3h 24m 11s | `3MF/PARTS/PART_04_TILT_SERVO_UPRIGHT.3mf` |
| `STL/08B_HORN_ADAPTER_TILT.stl` | 1 | Flat | no | 6 | 100 % | none | 8.9 g | 43m 58s | `3MF/PARTS/PART_08B_HORN_ADAPTER_TILT.3mf` |
| `STL/03_TILT_CARRIER.stl` | 1 | On its camera-side face (flat face at y=+24) | yes, ~3.9 g | 5 | 40 % gyroid | none | 58.6 g | 5h 6m 9s | `3MF/PARTS/PART_03_TILT_CARRIER.3mf` |
| `STL/07_TRUNNION.stl` | 1 | Disc down, journal vertical | no | 6 | 100 % | none | 6.3 g | 34m 9s | `3MF/PARTS/PART_07_TRUNNION.3mf` |
| `STL/05_PASSIVE_UPRIGHT.stl` | 1 | Standing on its foot (6 mm brim) | yes, ~1.86 g | 5 | 40 % gyroid | 6 mm | 52.4 g | 4h 24m 58s | `3MF/PARTS/PART_05_PASSIVE_UPRIGHT.3mf` |
| `STL/06_BUSHING_CARTRIDGE.stl` | 1 | Flange down, bore vertical | no | 6 | 100 % | none | 4.1 g | 21m 36s | `3MF/PARTS/PART_06_BUSHING_CARTRIDGE.3mf` |
| `STL/09_CLAMP_ADAPTER.stl` | 1 | On its side (M4 hole horizontal) | yes, ~1.35 g | 6 | 100 % | none | 12.9 g | 1h 8m 58s | `3MF/PARTS/PART_09_CLAMP_ADAPTER.3mf` |
| `STL/10_CLAMP_BACKING_PLATE.stl` | 1 | Flat | no | 6 | 100 % | none | 4.7 g | 22m 11s | `3MF/PARTS/PART_10_CLAMP_BACKING_PLATE.3mf` |
| `STL/12_CLAMP_ANTIROTATION_SHIM.stl` | 1 | Flat face down, hook lip up | no | 6 | 100 % | none | 1.9 g | 9m 42s | `3MF/PARTS/PART_12_CLAMP_ANTIROTATION_SHIM.3mf` |
| `STL/11_LASER_MOUNT.stl` | 1 | Base down | no | 5 | 40 % gyroid | none | 4.7 g | 24m 59s | `3MF/PARTS/PART_11_LASER_MOUNT.3mf` |

**Total, 13 parts printed one per job:** 394 g PETG, 33h 54m. **On the five production plates:** 394 g, 33h 54m.

## Production plates

| 3MF | Parts | Profile | Re-sliced from the 3MF | Extrusion extent (G-code) | PETG | Time |
|---|---|---|---|---|---|---|
| `3MF/PROD_PLATE_1_INTERFACE_PARTS_100pct.3mf` | 06_BUSHING_CARTRIDGE, 07_TRUNNION, 08A_HORN_ADAPTER_PAN, 08B_HORN_ADAPTER_TILT, 09_CLAMP_ADAPTER, 10_CLAMP_BACKING_PLATE, 12_CLAMP_ANTIROTATION_SHIM | INTERFACE_SOLID | yes | X 9.8–202.7 / Y 9.8–100.2 | 47.72 g | 4h 3m 7s |
| `3MF/PROD_PLATE_2_CARRIER_UPRIGHT_LASER.3mf` | 03_TILT_CARRIER, 04_TILT_SERVO_UPRIGHT, 11_LASER_MOUNT | STRUCTURAL | yes | X 5.9–182.2 / Y 6.2–193.2 | 106.87 g | 8h 57m 4s |
| `3MF/PROD_PLATE_3_PASSIVE_UPRIGHT.3mf` | 05_PASSIVE_UPRIGHT | STRUCTURAL_BRIM | yes | X 3.8–46.2 / Y 3.8–76.2 | 52.35 g | 4h 24m 55s |
| `3MF/PROD_PLATE_4_PAN_DECK.3mf` | 02_PAN_DECK | STRUCTURAL | yes | X 9.8–199.2 / Y 9.8–145.2 | 66.74 g | 5h 33m 0s |
| `3MF/PROD_PLATE_5_BASE.3mf` | 01_BASE | STRUCTURAL | yes | X 9.8–198.2 / Y 9.8–168.2 | 119.83 g | 10h 56m 27s |

Every extruding move (skirt, brim, support, part) of every plate and every single-part 3MF stays ≥ 1.0 mm inside the 220 × 220 bed: **YES**.

## Notes

- STL is the authoritative format. The 3MF files are PrusaSlicer projects with the PETG profile embedded; each one was re-sliced from the 3MF to prove it loads.
- Do not scale. Holes are modelled at clearance size (M3 Ø3.4, M4 Ø4.5); drill/file to size if your printer closes them up.
- `12_CLAMP_ANTIROTATION_SHIM` is 2.0 mm (CAD/photo gap). If feeler C6 shows a different gap, reprint it at that thickness (regenerate) or use a thinner shim plus tape — it is a 10-minute part.
- Profiles: `3MF/profiles/*.ini` (identical to Rev-B).
