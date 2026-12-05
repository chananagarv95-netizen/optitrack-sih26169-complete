"""README.md, PRINT_SETTINGS.md and VALIDATION/PRODUCTION_VALIDATION_REPORT.md for the production export (numbers from JSON)."""
from pathlib import Path
import json,re
R=Path(__file__).resolve().parents[2]
M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text());S=json.loads((R/'VALIDATION/slicer_results.json').read_text())
V=json.loads((R/'VALIDATION/validation_results.json').read_text());A=json.loads((R/'VALIDATION/production_stl_audit.json').read_text())
parts=[r for r in M['parts'] if r['printed']];REV=M['revision'];H=V['H_serviceability']
def secs(t):
 g=lambda u:int(m.group(1)) if (m:=re.search(r'(\d+)'+u,t or '')) else 0
 return g('d')*86400+g('h')*3600+g('m')*60+g('s')
hm=lambda s:f"{s//3600}h {s%3600//60:02d}m"
ORIENT={'01_BASE':'Flat underside down','02_PAN_DECK':'Flat underside down, rib up','03_TILT_CARRIER':'On its camera-side face (flat face at y=+24)',
 '04_TILT_SERVO_UPRIGHT':'On the web inner face, flanges up','05_PASSIVE_UPRIGHT':'Standing on its foot (6 mm brim)','06_BUSHING_CARTRIDGE':'Flange down, bore vertical',
 '07_TRUNNION':'Disc down, journal vertical','08A_HORN_ADAPTER_PAN':'Flat','08B_HORN_ADAPTER_TILT':'Flat','09_CLAMP_ADAPTER':'On its side (M4 hole horizontal)',
 '10_CLAMP_BACKING_PLATE':'Flat','11_LASER_MOUNT':'Base down','12_CLAMP_ANTIROTATION_SHIM':'Flat face down, hook lip up'}
INF={'STRUCTURAL':('5','40 % gyroid','none'),'STRUCTURAL_BRIM':('5','40 % gyroid','6 mm'),'INTERFACE_SOLID':('6','100 %','none')}
thr=re.search(r'support_material_threshold = (\d+)',(R/'3MF/profiles/STRUCTURAL_PETG_0.4n_0.2mm.ini').read_text()).group(1)
tot_t=sum(secs(S['parts'][r['id']]['time']) for r in parts);tot_g=sum(S['parts'][r['id']]['filament_g'] for r in parts)
plate_t=sum(secs(p['time']) for p in S['plates']);plate_g=sum(p['filament_g'] for p in S['plates'])
eb=lambda b:f"X {b['x'][0]:.1f}–{b['x'][1]:.1f} / Y {b['y'][0]:.1f}–{b['y'][1]:.1f}" if b else 'n/a'
# ---------- PRINT_SETTINGS ----------
L=[f'# Print settings — Design 2 PRODUCTION (Claude) · source `{REV}`','',
 f"PETG · 0.4 mm nozzle · 0.20 mm layers · 240 °C / 80 °C bed · line width 0.45 mm · auto-support at {thr}° overhang. Estimates from {S['slicer']} (1000 mm/s² acceleration); not measured prints.",'',
 '| Part (STL) | Qty | Orientation | Supports | Walls | Infill | Brim | PETG | Time | 3MF |','|---|---|---|---|---|---|---|---|---|---|']
for r in parts:
 s=S['parts'][r['id']];w,i,b=INF[s['profile']]
 L.append(f"| `STL/{r['id']}.stl` | 1 | {ORIENT[r['id']]} | {'yes, ~'+str(s.get('support_g'))+' g' if s['has_support'] else 'no'} | {w} | {i} | {b} | {s['filament_g']:.1f} g | {s['time']} | `3MF/PARTS/PART_{r['id']}.3mf` |")
L+=['',f"**Total, {len(parts)} parts printed one per job:** {tot_g:.0f} g PETG, {hm(tot_t)}. **On the five production plates:** {plate_g:.0f} g, {hm(plate_t)}.",'',
 '## Production plates','','| 3MF | Parts | Profile | Re-sliced from the 3MF | Extrusion extent (G-code) | PETG | Time |','|---|---|---|---|---|---|---|']
L+=[f"| `{p['3mf']}` | {', '.join(p['parts'])} | {p['profile']} | {'yes' if p['reslice_from_3mf_ok'] else 'NO'} | {eb(p['extrusion_bounds'])} | {p['filament_g']} g | {p['time']} |" for p in S['plates']]
L+=['',f"Every extruding move (skirt, brim, support, part) of every plate and every single-part 3MF stays ≥ {S['edge_margin_required_mm']} mm inside the 220 × 220 bed: **{'YES' if S['all_extrusion_inside_bed'] else 'NO'}**.",'',
 '## Notes','','- STL is the authoritative format. The 3MF files are PrusaSlicer projects with the PETG profile embedded; each one was re-sliced from the 3MF to prove it loads.',
 '- Do not scale. Holes are modelled at clearance size (M3 Ø3.4, M4 Ø4.5); drill/file to size if your printer closes them up.',
 f"- `12_CLAMP_ANTIROTATION_SHIM` is {M['clamp']['shim_thickness']} mm (CAD/photo gap). If feeler C6 shows a different gap, reprint it at that thickness (regenerate) or use a thinner shim plus tape — it is a 10-minute part.",
 '- Profiles: `3MF/profiles/*.ini` (identical to Rev-B).']
(R/'PRINT_SETTINGS.md').write_text('\n'.join(L)+'\n')
# ---------- validation report ----------
pf=lambda x:'PASS' if x else 'FAIL'
paths=H['insertion_removal_paths']+V['J6_horn_installation_paths'];P_=lambda kw:[p for p in paths if kw in p['path']]
J1=V['J1_adjustment_configurations'];J2=V['J2_laser_adjustment'];E=V['E_hard_stops'];D=V['D_pose_sweep'];K=V['K_step_stl_consistency']
chk=[('1','All production STLs exist',pf(not A['missing_from_STL'] and not A['non_production_files_in_STL']),f"{A['stl_files']} STL for {A['production_parts_in_assembly']} production parts; no reference/coupon geometry in STL/"),
 ('2','All STLs valid',pf(all(p['pass'] for p in A['parts']) and all('manifold = yes' in S['parts'][p['part']]['prusaslicer_info'] for p in A['parts'])),'watertight, manifold, 1 body, no degenerate/duplicate faces, no self-intersection (boolean re-evaluation), mm units, PrusaSlicer manifold = yes'),
 ('3','All production parts appear in the final assembly',pf(all(p['in_assembly'] and p['hash_matches_assembly'] for p in A['parts'])),'manifest record + SHA-256 per part'),
 ('4','STEP / STL geometry consistent',pf(K['max_volume_rel_err']<5e-3 and K['max_bbox_err_mm']<0.1 and V['L_render_consistency'].get('all_match')),f"max volume error {K['max_volume_rel_err']:.1e}, max bbox error {K['max_bbox_err_mm']:.4f} mm; render proof {V['L_render_consistency'].get('all_match')}"),
 ('5','Screw access',pf(not H['tool_blocked'] and not H['nut_unreachable']),f"{len(H['tool_access'])} driver corridors clear; nuts all reachable (lower tilt-ear nuts: ≤ 50 mm open-end spanner)"),
 ('6','Servo installation',pf(all(p['pass'] for p in P_('servo'))),'; '.join(p['path'] for p in P_('servo'))),
 ('7','Horn installation',pf(all(p['pass'] for p in P_('horn'))),'; '.join(p['path'] for p in P_('horn'))),
 ('8','Clamp installation',pf(all(p['pass'] for p in P_('clamp')+P_('shim')+P_('slide'))),'; '.join(p['path'] for p in P_('clamp')+P_('shim')+P_('slide'))),
 ('9','Passive pivot installation',pf(all(p['pass'] for p in P_('carrier')+P_('bushing')) and V['J5_thread_engagement']['all_pass']),f"carrier drops into the U-slot, cartridge slides on; core M3x35 + DIN 985, {V['J4_passive_pivot']['core_stack']['protrusion_past_nut_mm']} mm thread past the nut"),
 ('10','Phone clearance',pf(all(p['pass'] for p in P_('phone')+P_('USB')) and not any(v['collisions'] for v in V['I_phone_width_variants']) and J1['min_phone_back_to_beam_mm']>=2.0),f"insert/remove paths, 55/78 mm phones, phone back ≥ {J1['min_phone_back_to_beam_mm']} mm from the beam in all {J1['configs']} adjustment configurations"),
 ('11','Laser clearance',pf(not J2['any_collision'] and not J2['any_obstruction'] and not V['F_optics']['laser_beam_600mm_obstructions_at_neutral'] and not V['F_optics']['camera_zone_intrusions']),'yaw ±6°, pitch ±3°; 600 mm beam clear; camera keep-out clear'),
 ('12','Pan motion',pf(not D['unplanned_collisions']),f"hard stops {E['pan_negative_deg']:.1f}° / +{E['pan_positive_deg']:.1f}°; samples {D['required_grid']['pan']}"),
 ('13','Tilt motion',pf(not D['unplanned_collisions']),f"hard stops {E['tilt_negative_deg']:.1f}° / +{E['tilt_positive_deg']:.1f}°; samples {D['required_grid']['tilt']}"),
 ('14','Combined motion',pf(not D['unplanned_collisions'] and not J1['configs_with_collision'] and D['required_grid_all_included']),f"{D['poses']} poses / {D['cross_stage_boolean_tests']} boolean tests + {J1['configs']} clamp configurations × 25 poses: 0 collisions"),
 ('15','220 × 220 mm bed',pf(S['all_extrusion_inside_bed'] and all(p['fits_220_bed'] for p in A['parts'])),'every part fits; every extruding G-code move of every plate and single-part 3MF inside the bed')]
ok=all(c[2]=='PASS' for c in chk)
X=[f'# Production validation — Design 2 PRODUCTION (Claude) · source `{REV}`','','Automated checks run on the files in this folder with the Rev-B validation framework (`CAD/source/check_final.py`, `validate_production.py`, `slice_production.py`). Digital checks only: nothing here was measured on hardware.','',
 '| # | Check | Result | Evidence |','|---|---|---|---|']+[f"| {a} | {b} | **{c}** | {d} |" for a,b,c,d in chk]
X+=['',f"**VALIDATION: {'PASS' if ok else 'FAIL'}**",'','Raw results: `validation_results.json`, `production_stl_audit.json`, `slicer_results.json`. Full Rev-B engineering report and coupon plan: `FINAL-DESIGN-2-FINAL-CLAUDE-REV-B/FINAL-DESIGN-2-REV-B-ENGINEERING_REPORT.md`.']
(R/'VALIDATION/PRODUCTION_VALIDATION_REPORT.md').write_text('\n'.join(X)+'\n')
json.dump({'validation_pass':ok,'checks':[{'id':a,'check':b,'result':c} for a,b,c,_ in chk],'parts':len(parts),'petg_g_single':round(tot_g,1),'time_single':hm(tot_t),'petg_g_plates':round(plate_g,1),'time_plates':hm(plate_t)},open(R/'VALIDATION/production_status.json','w'),indent=1)
# ---------- README ----------
U=['# Design 2 — PRODUCTION PACKAGE (Claude)','',f"Production export of `{REV}` (frozen architecture). The geometry is byte-identical to the Rev-B release: same STL, STEP and assembly transforms (SHA-256 checked); no new design iteration. **STL is the authoritative print format.**",'',
 '## Print these','','| # | STL | Part |','|---|---|---|']+[f"| {i} | `STL/{r['id']}.stl` | {r['name']} |" for i,r in enumerate(parts,1)]
U+=['',f"{len(parts)} printed parts (08A and 08B are the same design, one each). **PETG {tot_g:.0f} g, {hm(tot_t)}** printed one per job, or **{plate_g:.0f} g, {hm(plate_t)}** on the five plates in `3MF/`. Settings, orientation, supports and brim per part: `PRINT_SETTINGS.md`.",'',
 '## Folder','','| Folder | Contents |','|---|---|','| `STL/` | the 13 production STLs, in print orientation |','| `STEP/` | one STEP per production part, same orientation |',
 '| `3MF/` | 5 production plates + `PARTS/` one project per part (PETG profile embedded, each re-sliced) + `profiles/` |','| `ASSEMBLY/` | assembly STEP/GLB, manifest, viewer `index.html`, `ASSEMBLY_INSTRUCTIONS.md`; `reference_stl/` = purchased/existing items for the assembly only (do not print) |',
 '| `DRAWINGS/` | D1–D5 critical-dimension sheets |','| `BOM/` | hardware with the bolt-length tables |','| `VALIDATION/` | `PRODUCTION_VALIDATION_REPORT.md` + raw JSON |','| `RENDERS/` | 18 views from the same STL |','| `CAD/source/` | parametric source and scripts |','',
 '## Hardware choices that depend on the real parts (no reprint needed)','',
 '- Clamp lug thickness t: M4 × 20 + M3 × 20 keying bolt for t 3–7 mm; × 25 for 7–12 mm (`BOM/BOM.md`).',
 '- Hanger X-shim (stacked M3 washers): M3 × 16 up to 2.4 mm, M3 × 20 up to 4 mm.',
 '- Pad height: shim discs under the pads if the deck misses a pad; between horn and adapter only if the adapter lifts off the deck.',
 '- Plain ISO 4032 nuts everywhere except the DIN 985 nyloc on the trunnion core.','',
 '## Motion','',f"- Hard stops (CAD): pan {E['pan_negative_deg']:.1f}° / +{E['pan_positive_deg']:.1f}°, tilt {E['tilt_negative_deg']:.1f}° / +{E['tilt_positive_deg']:.1f}°.",
 '- No software limit is claimed: commission at pan ±45° / tilt ±30°, then map each MG996R\'s real travel (TowerPro lists 159° total). Hobby-servo speed and accuracy only.','',
 '## Remaining physical uncertainties','',
 '- Clamp: lug thickness, exact hole offset from the phone back (designed for −8…+4 mm), jaw-face gap (shim 12 = 2.0 mm), real retention — check with coupons C3A/C3B/C6.',
 '- MG996R: ear pitch (slotted 49.0–50.6 mm), supplied horn hole pattern (slots r 8–15 mm on 4 axes), real travel and backlash — coupons C1/C2.',
 '- Passive pivot running fit Ø8 / Ø8.4 — coupons C4A/C4B.',
 '- Printer hole shrinkage, PETG strength/creep, cable bending, camera field of view.',
 '','Fit coupons stay in `FINAL-DESIGN-2-FINAL-CLAUDE-REV-B/STL/FIT_COUPONS/`. If a coupon shows a mismatch, the affected interface part is small and replaceable (06, 07, 08A/B, 09, 10, 12); most mismatches can be absorbed by the slots, shims and washers above.','',
 f"**VALIDATION: {'PASS' if ok else 'FAIL'}** (digital) — `VALIDATION/PRODUCTION_VALIDATION_REPORT.md`. Not physically validated."]
(R/'README.md').write_text('\n'.join(U)+'\n')
print('VALIDATION',ok,[c[:3] for c in chk if c[2]!='PASS'])
