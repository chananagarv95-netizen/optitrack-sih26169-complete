"""README.md generated from the result files (REV-B)."""
from pathlib import Path
import json,re
R=Path(__file__).resolve().parents[2]
M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text());S=json.loads((R/'VALIDATION/slicer_results.json').read_text())
V=json.loads((R/'VALIDATION/validation_results.json').read_text());C=json.loads((R/'VALIDATION/calculations.json').read_text())
Gt=json.loads((R/'VALIDATION/readiness_gate.json').read_text());P=json.loads((R/'CAD/source/parameters.json').read_text())
parts=[r for r in M['parts'] if r['printed']];co=M['coupons'];tot=Gt['totals'];E=V['E_hard_stops'];CL=M['clamp']
def secs(t):
 g=lambda u:int(m.group(1)) if (m:=re.search(r'(\d+)'+u,t or '')) else 0
 return g('h')*3600+g('m')*60+g('s')
plate_h=sum(secs(p['time']) for p in S['plates'] if not p['plate'].startswith('PLATE_1'))/3600
sup=[f"{k} (~{S['parts'][k]['support_g']} g)" for k in tot['parts_with_support']]
DS=C['dynamic_screen'];sc=C['dynamic_scenarios_CALCULATED']
L=f"""# Design 2 — MG996R Smartphone Optical Tracker · FINAL REV-B (Claude)

Revision `{M['revision']}`. REV-B is the reconciliation of `D2-FINAL-CLAUDE-R1` against the independent audit (findings D01–D17) and the clamp photographs. **Same Design 2 architecture**; only the verified problems were changed. Every file here is generated from one parametric source (`CAD/source/build_final.py` + `parameters.json`) and checked by running scripts. The previous releases, the Codex packages and Astra's work are untouched.

**Full change record, audit-finding → fix table and remaining physical items: [`FINAL-DESIGN-2-REV-B-ENGINEERING_REPORT.md`](FINAL-DESIGN-2-REV-B-ENGINEERING_REPORT.md).**

Nothing in this package has been printed or assembled. It is not physically validated.

## Workflow

1. **Print plate 1 — the {len(co)} fit coupons** (`3MF/FINAL_PRINT_PETG_PLATE_1_FIT_COUPONS.3mf`, ~{tot['coupons_time']}, {tot['coupons_g']:.0f} g).
2. **Measure with the real parts** (see the engineering report, "Fit coupons"):
   - both servos in C1;
   - both horns and their screws on C2;
   - the real clamp on C3A + C3B: lug thickness t, hole offset from the phone-back plane (design range {CL['hole_offset_range'][0]:+g} … {CL['hole_offset_range'][1]:+g} mm), jaw-face gap with feeler C6;
   - the journal on C4A/C4B with an M3 core and the DIN 985 nut;
   - hole sizes on C5.
3. If a measurement falls outside the design range, change the matching value in `parameters.json` and rebuild. Otherwise print the production plates 2–6.

## Parts

**Printed parts** (`STL/`, print orientation, mm, one file per part; STEP of each in `STEP/`):
""" + '\n'.join(f"- `{r['id']}.stl` — {r['name']} — {S['parts'][r['id']]['time']}, {S['parts'][r['id']]['filament_g']:.1f} g" for r in parts) + f"""

**Fit coupons** (`STL/FIT_COUPONS/`): """ + ', '.join(f"`{r['id']}.stl`" for r in co) + f"""

## Print

- **Totals:** {tot['printed_parts']} production parts, {tot['petg_g']:.0f} g PETG, {tot['print_time']} as single parts, or about {plate_h:.0f} h on plates 2–6. These are PrusaSlicer estimates at 1000 mm/s² acceleration.
- **Settings:** PETG, 0.4 mm nozzle, 0.2 mm layers. 40 % gyroid with 5 walls for structural parts; 100 % with 6 walls for the interface parts (06, 07, 08A, 08B, 09, 10, 12).
- **Supports:** auto-support at {tot['support_threshold_deg']}° is needed on {', '.join(sup)}; details in `PRINT_SETTINGS.md`.
- **Bed:** every extruding move of every plate — skirt, brim, support and part — was checked in the re-sliced G-code to lie inside the 220 × 220 bed: **{'YES' if S['all_extrusion_inside_bed'] else 'NO'}**.

## Hardware

- **Nuts:** plain ISO 4032 in every pocket and external position. The only nyloc is the DIN 985 on the trunnion core, which is modelled at 4.0 mm.
- **Length tables** are in `BOM/BOM.md`:
  - M4 clamp bolt and M3 keying bolt — M4 × 20 and M3 × 20 for a lug of 3–7 mm, M4 × 25 and M3 × 25 for 7–12 mm;
  - hanger bolts — M3 × 16 up to 2.4 mm of X-shim, M3 × 20 up to 4 mm.
- **Thread engagement:** every modelled joint, in every adjustment configuration, leaves at least **{V['J1_adjustment_configurations']['min_thread_protrusion_mm']} mm** of thread past its nut.
- **Supply:** external 5–6 V at ≥ 3 A (5 A recommended), with a common ground to the ESP32.

## Mechanical limits

- **Hard stops (found in CAD):** pan {E['pan_negative_deg']:.1f}° / +{E['pan_positive_deg']:.1f}°, tilt {E['tilt_negative_deg']:.1f}° / +{E['tilt_positive_deg']:.1f}°.
- **Software limits are not set by the CAD.** Commission at pan ±45° and tilt ±30°, then map each servo's real travel. TowerPro lists 159° total for this model.

## Realistic performance

Each MG996R closes its position loop internally, but no position is returned to the ESP32. The figures below are estimates:

- **Speed:** no-load 0.15 s/60° at 6 V and 0.19 s/60° at 4.8 V (published); speed under load is lower.
- **Smallest step:** 1–5 µs deadband, about 0.1–0.5°.
- **Backlash:** about 1°.
- **Repeatability:** about ±1°, which is roughly ±50 mm for a laser spot at 3 m.

Torque is derated with speed, and the coupled pan/tilt Euler terms are included. **{DS['scenarios_meeting_2x']} of {DS['scenarios']}** modelled move scenarios keep a 2× reserve over the demand; the table is in the engineering report.

## Validation A–N (digital checks only)

| | Check | Result |
|---|---|---|
""" + '\n'.join(f"| {x['id']} | {x['check']} | **{x['result']}** |" for x in Gt['A_N']) + f"""

Evidence: `VALIDATION/VALIDATION_REPORT.md` and `VALIDATION/*.json`.

## Folder map

| Folder | Contents |
|---|---|
| `STL/` | Production STL files (print orientation); `STL/FIT_COUPONS/` holds the coupons |
| `STEP/` | STEP file per printed part and coupon, in the same orientation as its STL |
| `3MF/` | PrusaSlicer projects, one per build plate, with the PETG profile embedded; `3MF/profiles/*.ini` |
| `ASSEMBLY/` | Assembly STEP, GLB and manifest; the interactive viewer `index.html`; `ASSEMBLY_INSTRUCTIONS.md`; reference STL for purchased/existing items (do not print) |
| `DRAWINGS/` | D1 overall · D2 MG996R interface · D3 clamp interface · D4 tilt axis · D5 hardware (PNG + PDF) |
| `BOM/` | `BOM.md` (with the length tables), `BOM.csv` |
| `RENDERS/` | 18 views rendered from the STL files |
| `VALIDATION/` | `VALIDATION_REPORT.md`, `validation_results.json`, `calculations.json`, `slicer_results.json`, `readiness_gate.json`, `render_mesh_proof.json`, logs |
| `CAD/source/` | Parametric source and every script; rebuild steps in `CAD/README_REBUILD.md` |

## Print order

1. **Plate 1** — the fit coupons, followed by the measurements above.
2. **Plate 2** — interface parts at 100 %: 06, 07, 08A, 08B, 09, 10 and 12. The shim thickness should match what C6 measured.
3. **Plate 3** — 03, 04 and 11.
4. **Plate 4** — 05, printed with the brim.
5. **Plate 5** — 02.
6. **Plate 6** — 01.
"""
(R/'README.md').write_text(L)
(R/'CAD/README_REBUILD.md').write_text("""# Rebuilding the release

Python 3.11 environment with `CAD/source/requirements.txt` plus `networkx`, `rtree` and `matplotlib`. Node and the `viewer-deps` packages are needed for the renders. PrusaSlicer 2.9.x is needed for slicing and the 3MF files.

Run the steps in this order from the release root:

1. `python CAD/source/build_final.py` — writes STL, STEP, the assembly and the manifest.
2. Build the viewer and render it:
   ```
   cd CAD/source
   NODE_PATH=$PWD/viewer-deps/node_modules viewer-deps/node_modules/.bin/esbuild viewer.js --bundle --minify --format=iife --outfile=viewer.bundle.js
   python package_viewer.py
   node render_views.mjs
   ```
   This writes the renders and the render proof.
3. `SLICER_BIN=/path/to/PrusaSlicer python CAD/source/slice_release.py` — slices every part, writes the 3MF plates and checks the G-code extrusion bounds against the bed.
4. `python CAD/source/check_final.py` — runs the validation.
5. Generate the calculations, drawings, documents and engineering report:
   ```
   python CAD/source/calc_final.py
   python CAD/source/make_drawings.py
   python CAD/source/make_docs.py
   python CAD/source/make_readme.py
   python CAD/source/make_report.py
   ```

Change dimensions only in `parameters.json` or `build_final.py`, then rerun every step. Every document number is read from the regenerated JSON.
""")
print('README written')
