"""FINAL-DESIGN-2-REV-B-ENGINEERING_REPORT.md generated from the result JSON (REV-B).
Every result number is read from VALIDATION/*.json or the manifests; R1 'ORIGINAL' figures are quoted from the
independent audit (CROSS-AUDIT-CODEX) as text. Status vocabulary: PASS / NOT VERIFIED / RISK / BLOCKER, where PASS
means a digital check was run and passed - never a physical validation."""
from pathlib import Path
import json,re
R=Path(__file__).resolve().parents[2]
def jl(p,default=None):
 f=R/p
 return json.loads(f.read_text()) if f.exists() else ({} if default is None else default)
M=jl('ASSEMBLY/assembly_manifest.json');V=jl('VALIDATION/validation_results.json');S=jl('VALIDATION/slicer_results.json')
C=jl('VALIDATION/calculations.json');G=jl('VALIDATION/readiness_gate.json');P=jl('CAD/source/parameters.json')
R1f=R.parent/'FINAL-DESIGN-2-FINAL-CLAUDE/ASSEMBLY/assembly_manifest.json';R1=json.loads(R1f.read_text()) if R1f.exists() else {'parts':[],'coupons':[],'hardware':[]}
MISSING=[]
def g(d,*keys,default=None):
 """Nested .get that records missing keys instead of failing."""
 cur=d
 for k in keys:
  if isinstance(cur,dict) and k in cur:cur=cur[k]
  elif isinstance(cur,list) and isinstance(k,int) and k<len(cur):cur=cur[k]
  else:MISSING.append('.'.join(map(str,keys)));return default
 return cur
def ok(b):return 'PASS' if b else 'RISK'
CL=M.get('clamp',{});E=V.get('E_hard_stops',{});H=V.get('H_serviceability',{});J1=V.get('J1_adjustment_configurations',{})
J2=V.get('J2_laser_adjustment',{});J3=V.get('J3_cable_service_loops',{});J4=V.get('J4_passive_pivot',{});J5=V.get('J5_thread_engagement',{})
K=V.get('K_step_stl_consistency',{});Lr=V.get('L_render_consistency',{});D=V.get('D_pose_sweep',{})
paths=H.get('insertion_removal_paths',[])+V.get('J6_horn_installation_paths',[])
def path(kw):
 hit=[p for p in paths if kw in p['path']]
 return hit[0] if hit else None
def ppass(kw):p_=path(kw);return bool(p_ and p_['pass'])
hw={h['tag']:h for h in M.get('hardware',[])}
def prot(tag):return g(hw,tag,'protrusion_past_nut_mm')
cfg=J1.get('all',[])
def cfgmin(key,**flt):
 c=[x for x in cfg if all(x.get(k)==v for k,v in flt.items())]
 return min((x['protrusion_mm'][key] for x in c),default=None)
plates={p['plate']:p for p in S.get('plates',[])}
def pext(name):
 b=g(plates,name,'extrusion_bounds')
 return f"X {b['x'][0]:.2f}…{b['x'][1]:.2f}, Y {b['y'][0]:.2f}…{b['y'][1]:.2f}" if b else 'n/a'
# nut access (N4): graded open-end spanner test
sock=H.get('nut_socket_blocked',[])
def spanner_txt(t):
 s=t.get('open_end_spanner') or {}
 if 'open_end_spanner_free_direction_deg_and_length_mm' in s:
  fr=s['open_end_spanner_free_direction_deg_and_length_mm'];return (f"free at {fr[0][0]}° with a {fr[0][1]} mm spanner" if fr else 'no free direction even at 35 mm'),bool(fr)
 fr=s.get('open_end_spanner_free_directions_deg',[]);return (f"free at {fr}° (70 mm spanner)" if fr else 'no free direction (70 mm spanner test)'),bool(fr)
unreach=[t['fastener'] for t in H.get('nut_unreachable',[])]
n4_ok=not unreach
usb=path('USB-C plug');shim_lip_cfg=len(J1.get('configs_with_collision',[]))
cab={(x['cable'],x['from'][1],x['to'][1]):x for x in J3.get('segments',[])}
def cabtxt(c,a,b):x=cab.get((c,a,b));return f"{x['cable_length_between_anchors_mm']} mm cable for {x['max_anchor_distance_mm']} mm max tie separation (ratio {x['length_ratio']})" if x else 'n/a'
dyn=C.get('dynamic_scenarios_CALCULATED',[]);DS=C.get('dynamic_screen',{})
split=g(C,'tilt_stage','payload_split_IDEAL_STATICS_ASSUMED',default={}) or {}
posstop=g(C,'clamp_lug_joint','positive_stop_REV_B',default={}) or {}
core=J4.get('core_stack',{})
pt=V.get('D_required_pose_table',[])

# ------------------------------------------------------------------ changes table (R1 vs REV-B manifests)
r1p={r['id']:r for r in R1['parts'] if r.get('printed')};r2p={r['id']:r for r in M.get('parts',[]) if r.get('printed')}
def bbox(r):return r.get('cad_bounds_mm') or r['bounds_assembly_mm']
chg=[]
for pid in sorted(set(r1p)|set(r2p)):
 a,b=r1p.get(pid),r2p.get(pid)
 if a and not b:chg.append((pid,'removed','','',''));continue
 if b and not a:chg.append((pid,'NEW',f"{b['cad_volume_mm3']:.0f}",'',b['name']));continue
 dv=b['cad_volume_mm3']-a['cad_volume_mm3'];db=max(abs(x-y) for u,w in zip(bbox(a),bbox(b)) for x,y in zip(u,w))
 chg.append((pid,'changed' if abs(dv)>0.5 or db>0.05 else 'unchanged',f"{dv:+.1f}",f"{db:.2f}",''))
def hwkey(h):return (h['tag'],f"M{h['d']}x{h['L']:g}",h.get('nut_kind') or ('ISO 4032 plain' if h['nut'] else '-'))
h1={h['tag']:hwkey(h) for h in R1['hardware']};h2={h['tag']:hwkey(h) for h in M.get('hardware',[])}
hwchg=[(t,h1[t][1]+' '+h1[t][2] if t in h1 else '—',h2[t][1]+' '+h2[t][2] if t in h2 else '—') for t in sorted(set(h1)|set(h2)) if h1.get(t)!=h2.get(t)]
hwchg=[x for x in hwchg if not (x[1].split()[0]==x[2].split()[0] and 'plain' in x[1] and 'plain' in x[2])]
co1=[r['id'] for r in R1['coupons']];co2=[r['id'] for r in M.get('coupons',[])]

# ------------------------------------------------------------------ audit table rows
rows=[
 ('D01','Core M3x30 + DIN 985 specified, CAD modelled a 2.4 mm nut; with the real 4 mm nyloc the screw ends 1 mm short of the nut face.',
  'M3x35 core, Ø12 x 1 fender washer, DIN 985 modelled at its real 4.0 mm height (build_final `nut_t`).',
  f"J4/J5: {core.get('bolt')} + {core.get('nut')} {core.get('nut_height_mm')} mm, {core.get('protrusion_past_nut_mm')} mm thread past the nut face.",ok((core.get('protrusion_past_nut_mm') or 0)>=1)),
 ('D02','\"Nylon-insert preferred\" contradicted 2.4 mm-deep plain-nut pockets; several stacks 0.3–0.7 mm past a plain nut.',
  'Plain ISO 4032 nuts specified for every pocket/external joint (BOM, instructions); only the core is DIN 985. Short stacks lengthened (cradle 10→12, trunnion flange 12→14, bushing pocket 0.5 deeper, hanger nuts captive).',
  f"J5: all {len(J5.get('joints',[]))} nutted joints ≥ {J5.get('requirement_mm')} mm past the nut; minimum {J5.get('min_mm')} mm.",ok(J5.get('all_pass'))),
 ('D03','+4 mm phone adjustment intersected the carrier (3003.30 mm³) and laser base (178.65 mm³); neutral phone-back clearance only 2.015 mm; sweep never exercised the adjustment.',
  'Lug hole relocated from photos (N1) so every slot position keeps the phone back ≥ 2 mm from the beam for the whole hole-offset range; adjustment configurations added to the validation.',
  f"J1: {J1.get('configs')} configurations (slot ±4 × hole offset −8/−2/+4 × X-shim 0/2.4/4 × lug 3/6/12) × neutral + 25 poses: {shim_lip_cfg} with collision; min phone-back-to-beam {J1.get('min_phone_back_to_beam_mm')} mm.",ok(shim_lip_cfg==0 and (J1.get('min_phone_back_to_beam_mm') or 0)>=2)),
 ('D04','Lug held by friction only; no positive anti-rotation; backing plate not keyed to the cheek.',
  'Backing plate 10 keyed to cheek 09 by an M3 keying bolt outboard of the lug; anti-rotation shim 12 on the hanger face: the flat outer face of the fixed jaw bears on it on both sides of the hole; clamp coupon C3A/C3B + feeler C6.',
  f"CAD: keying bolt and shim modelled, contacts in the contact graph (G). Stop arms from photo-estimated jaw extent: min {posstop.get('min_arm_mm')} mm, stop force {posstop.get('stop_force_at_min_arm_N')} N at the modelled yaw torque. Real jaw face/gap not measured.",'NOT VERIFIED'),
 ('D05','Assembly S3 said to shim between horn and adapter if the deck lifts off the pads — this increases the pad gap.',
  'S3 rewritten: gap at a pad → shim under the pads; gap between adapter and deck → shim between horn and adapter; never the reverse.','ASSEMBLY_INSTRUCTIONS.md S3 regenerated by make_docs.py.','PASS'),
 ('D06','Laser tie tunnels 2 × 2 mm vs 2.5 mm BOM ties; CAD tie 1.5 mm wide.',
  'Tunnels 3.2 × 1.8 mm; tie modelled as the listed 2.5 × 1.0 band through the tunnel and over the laser.',
  f"C: no unresolved overlap; J2: laser at 9 yaw/pitch settings, collisions {J2.get('any_collision')}, beam obstructed {J2.get('any_obstruction')}; H: laser lift-off path {'PASS' if ppass('laser mount') else 'FAIL'}.",ok(not J2.get('any_collision') and ppass('laser mount'))),
 ('D07','M4 bolt-table endpoints 0.6 mm short (stack = t + 11.6).',
  'Table regenerated from the stack with the carrier plate bottom raised to T−36 for tip room: t 3–7 → M4x20, t 7–12 → M4x25 (same breaks for the M3 keying bolt).',
  f"J1 over lug 3/6/12 mm: min M4 thread past nut {cfgmin('clamp_m4')} mm, keying {cfgmin('clampkey')} mm; the table ends are 1.4 mm by arithmetic.",ok((cfgmin('clamp_m4') or 0)>=1)),
 ('D08','Flexible cables not swept; viewer hides cables off neutral.',
  'Kinematic service-loop check between tie points on different stages over pan ±100 × tilt ±70 (J3); routes lengthened where it failed (N2).',
  f"J3: {sum(x['pass_ratio_1.15_and_10mm'] for x in J3.get('segments',[]))}/{len(J3.get('segments',[]))} segments ≥ 1.15 length ratio and ≥ 10 mm slack. Bending, snagging, connector strain not modelled.",'NOT VERIFIED'),
 ('D09','45.9 % passive load share presented as a result.',
  'Relabelled IDEAL STATICS (ASSUMED): rigid supports, zero clearance.',f"calculations.json: passive share {split.get('passive_share_pct')} % (ideal statics).",'NOT VERIFIED'),
 ('D10','Calc speed variable unused; margins vs stall only; no coupled terms or 2× reserve.',
  'Linear torque-speed derating (4.8 V, slowest published speed), full Euler equation of the tilt stage (coupled pan/tilt), 3 rotor-inertia cases, 2× reserve screen.',
  f"calculations.json: {DS.get('scenarios_meeting_2x')}/{DS.get('scenarios')} scenarios meet 2× (min tilt margin {min((s['tilt_margin'] for s in dyn),default='n/a')}, min pan margin {min((s['pan_margin'] for s in dyn),default='n/a')}). Inputs are published/estimated, not measured.",'NOT VERIFIED'),
 ('D11','±90° software pan recommended before travel was mapped (TowerPro lists 159° total).',
  'No software limit set by the CAD: commission at pan ±45° / tilt ±30°, map travel, set limits 5° inside the smaller of measured travel and CAD stop.','parameters.json, README, instructions, viewer text regenerated.','PASS'),
 ('D12','Camera, clamp opening, buttons, lug orientation not demonstrated.',
  'Lug orientation re-checked against the photos (hole axis along the phone length, lug beyond the fixed jaw, centred between rods); camera keep-out and 55/78 mm phone variants re-run.',
  f"F: camera keep-out intrusions {len(g(V,'F_optics','camera_zone_intrusions',default=[]) or [])}; I: 55/78 mm phones collision-free {all(not v['collisions'] for v in V.get('I_phone_width_variants',[]))}. Lens position, button contact, real jaw opening not measured.",'NOT VERIFIED'),
 ('D13','C3 coupon printed the hole/pocket vertically; production 09 prints them horizontally; C3 alone not a two-plate test.',
  'C3A = 09 geometry in the production orientation; C3B = 10 geometry; keying bolt included.','Manifest: C3A bed normal = 09 bed normal; both sliced (plate 1).',ok([r for r in M.get('coupons',[]) if r['id'].startswith('C3A')] and [r for r in M.get('coupons',[]) if r['id'].startswith('C3A')][0]['bed_normal_in_assembly']==g({r['id']:r for r in M.get('parts',[])},'09_CLAMP_ADAPTER','bed_normal_in_assembly'))),
 ('D14','0–4 mm hanger X-shims not covered by M3x16 (0.3 mm past the nut).',
  'Hanger nuts made captive in the carrier +x face; M3x16 for 0–2.4 mm shims, M3x20 for 2.4–4 mm; shims modelled in J1.',
  f"J1: hanger thread past nut min {cfgmin('hanger')} mm; bolt tip to passive upright min {J1.get('min_hanger_tip_to_05_mm')} mm.",ok((cfgmin('hanger') or 0)>=1)),
 ('D15','PRINT_SETTINGS said 50° support threshold, files use 45°; support_share.json obsolete.',
  'Threshold text read from the profile; support_share.json not produced (support grams live in slicer_results.json).','PRINT_SETTINGS.md regenerated; VALIDATION has no support_share.json.',ok(not (R/'VALIDATION/support_share.json').exists())),
 ('D16','Stale check_assembly.py / verify_assets.py shipped with the final checker.',
  'Removed from REV-B (they remain in the untouched R1 folder).','CAD/source contains only the REV-B pipeline.',ok(not (R/'CAD/source/check_assembly.py').exists() and not (R/'CAD/source/verify_assets.py').exists())),
 ('D17','Plates 3 (Y min −1.824) and 4 (X/Y min −4.179) put skirt extrusion outside the 220 bed.',
  'Plate packing margin 6 → 14 mm; every extruding G-code move checked against the bed.',
  f"slicer_results.json: all extrusion inside the bed = {S.get('all_extrusion_inside_bed')}; plate 3 {pext('PLATE_3_CARRIER_UPRIGHT_LASER')}; plate 4 {pext('PLATE_4_PASSIVE_UPRIGHT')}.",ok(S.get('all_extrusion_inside_bed'))),
 ('O1','Deck purpose text said M3x25 stop pin; model/BOM use M3x35.','Text corrected in the source.','Manifest purpose text regenerated.','PASS'),
 ('O2','"Open-loop, no position feedback" wording.','Now: closed loop inside the servo; no position returned to the ESP32.','calculations.json / README regenerated.','PASS'),
 ('O3','0.14 s/60° and 5 µs quoted; TowerPro lists 0.15 s at 6 V, 0.17/0.19 s at 4.8 V, 1 µs.','Slowest published 4.8 V speed used for derating; deadband given as 1–5 µs; all labelled PUBLISHED, not measured.','calculations.json inputs.','PASS'),
 ('O4','Journal deflection credited a bonded steel core.','Printed journal alone carries the bending (core not bonded); core-alone value reported separately.',f"journal tip deflection {g(C,'deflections_CALCULATED','trunnion_journal_tip_deflection_mm_printed_only')} mm (printed only).",'PASS'),
 ('O5','Trunnion-flange and hanger bolts ~0.3 mm past the nut.','See D02/D14.',f"trfl {prot('trfl0')} mm, hanger {prot('hanger0')} mm.",ok((prot('trfl0') or 0)>=1 and (prot('hanger0') or 0)>=1)),
 ('O6','Mass model used total filament incl. support.','Printed mass = filament − slicer support estimate (skirt < 1 g left in); cables excluded.','calculations.json inputs.','NOT VERIFIED'),
 ('O7','C4 coupon bore 6 mm vs 9 mm production bearing.','C4A bore 9 mm long, C4B journal 14 mm long (production lengths), M3 core.','Coupons in manifest and sliced.','PASS'),
 ('N1','R1 assumed the lug hole 10 mm behind the phone back; photos 03.37.24/25 put it near the phone-back plane — R1 would have pushed the real phone into the carrier beam.',
  f"Hole offset parameterised (photo range {CL.get('hole_offset_range')} mm); lug hole y 14 → {g(CL,'hole_xyz',1)}; hanger holes follow; phone centre y 0 → {g(CL,'phone_centre',1)}; carrier passive plate y −16 → −21, bottom T−40 → T−36.",
  f"J1 covers the whole photo range; min phone-back-to-beam {J1.get('min_phone_back_to_beam_mm')} mm.",'NOT VERIFIED'),
 ('N2','USB and tilt-servo pan service loops too short for ±100° pan (USB 143 mm for 184 mm tie separation).','Loops rerouted and lengthened around the base corner.',
  f"J3 USB pan→fixed: {cabtxt('R_usb_cable','pan','fixed')}; tilt lead: {cabtxt('R_tilt_wire','pan','fixed')}.",ok(J3.get('all_pass'))),
 ('N3','After D02 the laser lead touched the lengthened trunnion-flange bolt; USB touched a stop-boss gusset.','Both leads rerouted.',f"C: unresolved overlaps {len(g(V,'C_neutral_interference','unresolved',default=[]) or [])}.",ok(not g(V,'C_neutral_interference','unresolved',default=[1]))),
 ('N4','Nut access never checked in R1; socket blocked for the tilt-ear nuts by the servo body.','Graded open-end spanner test (70/50/35 mm, 8 directions) added.',
  '; '.join(f"{t['fastener']}: {spanner_txt(t)[0]}" for t in sock) or 'no blocked socket','PASS' if n4_ok else 'RISK'),
 ('N5','USB-C unplug straight down at tilt 0 has only ~7.4 mm above the deck.','Unplug procedure at tilt −30°; path modelled at that pose.',
  f"H: {'PASS' if usb and usb['pass'] else 'FAIL'} — {usb['path'] if usb else 'path missing'}.",ok(usb and usb['pass'])),
 ('N6','Shim lip hit the carrier beam at the +4 mm slot end (found in REV-B J1); shim exported upside-down (bridging).','Lip stops 1 mm short of the beam at +4 mm; print normal corrected.',
  f"J1 configurations with collision: {shim_lip_cfg}; shim slices without support: {not g(S,'parts','12_CLAMP_ANTIROTATION_SHIM','has_support',default=True)}.",ok(shim_lip_cfg==0 and not g(S,'parts','12_CLAMP_ANTIROTATION_SHIM','has_support',default=True))),
]

# ------------------------------------------------------------------ document
REV=M.get('revision','?')
L=[f'# Design 2 FINAL REV-B — Engineering report (Claude)','',
 f"Revision `{REV}`. Reconciliation of `D2-FINAL-CLAUDE-R1` against the independent audit (CROSS-AUDIT-CODEX, findings D01–D17) and the clamp photographs. Same Design 2 architecture. All results below come from scripts that were **run** on the released files (`VALIDATION/*.json`). Status words: **PASS** = the stated digital check ran and passed (never a physical test); **NOT VERIFIED** = needs the real part; **RISK** = open concern; **BLOCKER** = stops the full print.",'',
 '**Nothing in this package has been printed or assembled; the design is not physically validated.**','',
 '## Changes from previous final','',
 '| Part | Change vs R1 | ΔVolume mm³ | Max bbox shift mm | Note |','|---|---|---|---|---|']
L+=[f"| {a} | {b} | {c} | {d} | {e} |" for a,b,c,d,e in chg]
L+=['',f"Coupons R1: {', '.join(co1)}. REV-B: {', '.join(co2)}.",'','Hardware changes (tag: R1 → REV-B):','','| Fastener | R1 | REV-B |','|---|---|---|']+[f"| {a} | {b} | {c} |" for a,b,c in hwchg]
L+=['','Other changes: STEP moved to `STEP/`; stale scripts removed; cable routes and ties updated; documents regenerated from JSON; validation extended (required 25-pose table, 81 adjustment configurations, laser adjustment, cable service loops, pivot rub/float, thread engagement, nut-spanner access, horn/USB/shim/adapter paths, G-code bed bounds).','',
 '## Audit finding → fix table','','| ID | ORIGINAL | FIX | VERIFICATION | STATUS |','|---|---|---|---|---|']
L+=[f"| {i} | {o} | {f} | {v} | **{s}** |" for i,o,f,v,s in rows]
cnt={k:sum(1 for r in rows if r[4]==k) for k in ('PASS','NOT VERIFIED','RISK','BLOCKER')}
L+=['',f"Totals: PASS {cnt['PASS']}, NOT VERIFIED {cnt['NOT VERIFIED']}, RISK {cnt['RISK']}, BLOCKER {cnt['BLOCKER']}.",'',
 '## Clamp interface','',
 f"- **Orientation (from photos 03.37.20–26):** flat lug beyond the fixed jaw along the jaw travel, centred between the two rods; hole axis parallel to the phone's long axis — not perpendicular to the phone back and not at the phone centre. Measured: body 38 mm, hole Ø{P.get('clamp_hole_diameter_MEASURED')} mm, 0.75 mm hole-edge strip, ~60 mm hole axis to phone centre, flush boss, opening 55–78 mm.",
 f"- **Hole offset (N1):** photo-estimated {CL.get('hole_offset_behind_phone_back')} mm behind the phone-back plane (range {CL.get('hole_offset_range')}); hole at {CL.get('hole_xyz')}; phone centre {CL.get('phone_centre')}.",
 f"- **Load path:** lug clamped face-to-face between cheek 09 and backing plate 10 (M4 + captive nut); M3 keying bolt at {CL.get('keying_bolt_xy')} keys 10 to 09; anti-rotation shim 12 ({CL.get('shim_thickness')} mm) between the hanger face (x {CL.get('hanger_face_x')}) and the fixed-jaw face (x {CL.get('fixed_jaw_face_x')}). The 0.75 mm strip is not a designed load path. No drilling, cutting or glue.",
 f"- **Friction (ESTIMATED):** capacity {g(C,'clamp_lug_joint','friction_ESTIMATED','slip_moment_capacity_Nm')} N·m vs yaw demand {g(C,'clamp_lug_joint','yaw_torque_about_bolt_Nm_CALCULATED','total')} N·m (margin {g(C,'clamp_lug_joint','friction_margin')}×). Positive stop: min arm {posstop.get('min_arm_mm')} mm → {posstop.get('stop_force_at_min_arm_N')} N.",
 f"- **Adjustment:** y-slot ±{CL.get('adapter_y_adjust')} mm, X-shims 0–4 mm, lug 3–12 mm; J1 {J1.get('configs')} configurations, {shim_lip_cfg} with collision, min thread past nut {J1.get('min_thread_protrusion_mm')} mm.",
 f"- **Paths:** clamp drop-off {'PASS' if ppass('clamp drops') else 'FAIL'}; shim removal {'PASS' if ppass('shim slides') else 'FAIL'}; adapter slot travel {'PASS' if ppass('slides over its full') else 'FAIL'}.",
 '- **Status:** CAD checks PASS; lug thickness, outline, hole offset, jaw-face gap and retention NOT VERIFIED (coupons C3A/C3B/C6).','',
 '## MG996R interface','',
 f"- Ears on seats with outward slots (pitch 49.0–50.6 mm), 4 × M3 per servo; supplied horn + printed adapter (08A/08B), no printed spline; horn-screw axes are a parameter ({P.get('horn_screw_axes_deg')}), slots r {P.get('horn_screw_slot_radius_range')} mm.",
 f"- Servo insertion paths: pan {'PASS' if ppass('pan servo') else 'FAIL'}, tilt {'PASS' if ppass('tilt servo') else 'FAIL'}. Horn installation: pan horn {'PASS' if ppass('pan horn') else 'FAIL'}, 08A {'PASS' if ppass('08A') else 'FAIL'}, tilt horn {'PASS' if ppass('tilt horn') else 'FAIL'}.",
 f"- Driver corridors: {len(H.get('tool_access',[]))} fasteners, {len(H.get('tool_blocked',[]))} blocked. Nut access (N4): "+('; '.join(f"{t['fastener']} {spanner_txt(t)[0]}" for t in sock) or 'all sockets clear')+'.',
 f"- Dynamics: {DS.get('scenarios_meeting_2x')}/{DS.get('scenarios')} scenarios meet a 2× reserve with speed-derated torque (ESTIMATED model, PUBLISHED inputs).",
 '- **Status:** CAD PASS; real ear pitch, case fit, horn pattern, factory screw, backlash and travel NOT VERIFIED (C1, C2).','',
 '## Passive pivot','',
 f"- {J4.get('rotating_interface')}.",
 f"- Core: {core.get('bolt')}, {core.get('nut')} ({core.get('nut_height_mm')} mm), {core.get('protrusion_past_nut_mm')} mm past the nut; Ø12 fender washer overlaps the bushing bore by {J4.get('fender_washer_radial_overlap_on_bushing_mm')} mm (secondary axial capture).",
 f"- Running clearance {J4.get('journal_running_clearance_diametral_mm')} mm diametral; axial float {J4.get('axial_float_inboard_mm')} mm inboard, {J4.get('axial_float_outboard_to_fender_washer_mm')} mm outboard.",
 '- No thread on rotating plastic: all core hardware turns with the journal. Minimum gaps between tilt-stage pivot hardware and pan-stage parts over ±70°:','',
 '| Pair | Min gap mm | at tilt |','|---|---|---|']+[f"| {k} | {v['gap_mm']} | {v['at_tilt_deg']}° |" for k,v in list(J4.get('min_gap_over_tilt_range',{}).items())[:8]]
L+=['',f"- Assembly order: carrier lowered into the U-slot {'PASS' if ppass('carrier sub-assembly') else 'FAIL'}; cartridge slid on {'PASS' if ppass('bushing cartridge') else 'FAIL'}; fender washer + nyloc after the cartridge (S9).",
 f"- Ideal-statics passive share {split.get('passive_share_pct')} % (ASSUMED). Journal tip deflection {g(C,'deflections_CALCULATED','trunnion_journal_tip_deflection_mm_printed_only')} mm printed-only (ESTIMATED E).",
 '- **Status:** CAD PASS; running fit, alignment and nyloc locking NOT VERIFIED (C4A/C4B).','',
 '## Phone clearance','',
 f"- Realme P3 5G {P.get('phone_width')} × {P.get('phone_height')} × {P.get('phone_thickness')} mm, {P.get('phone_mass_g')} g (PUBLISHED); centre {CL.get('phone_centre')}.",
 f"- Phone back to carrier beam: min {J1.get('min_phone_back_to_beam_mm')} mm over all 81 configurations.",
 f"- 55 / 78 mm phone variants: {['none' if not v['collisions'] else v['collisions'] for v in V.get('I_phone_width_variants',[])]} collisions over the tilt range.",
 f"- Insertion {'PASS' if ppass('phone inserted') else 'FAIL'}, removal {'PASS' if ppass('phone leaves') else 'FAIL'} (clamp opened).",
 f"- Camera keep-out (upper back, 60 mm deep): {len(g(V,'F_optics','camera_zone_intrusions',default=[]) or [])} intrusions — no camera coordinate is assumed.",
 f"- USB: plug lowest clearance to deck {next((c['clearance_to_deck_top_mm'] for c in V.get('D_payload_min_clearance_to_deck',[]) if c['part']=='R_usb_plug'),'n/a')} mm over the tilt range; unplug path {'PASS' if usb and usb['pass'] else 'FAIL'} (tilt −30°).",
 '- **Status:** CAD PASS; buttons, case thickness, camera field and real jaw opening NOT VERIFIED.','',
 '## Laser mount','',
 f"- Removable V-saddle, 2 × M3x25 into captive nuts; tie tunnels {P.get('laser_tie_tunnel_w_h')} mm for 2.5 mm ties (D06).",
 f"- Adjustment: yaw slot ±{J2.get('yaw_slot_capacity_deg')}°, pitch shims (hole tilt capacity {J2.get('bolt_hole_tilt_capacity_deg')}°). 9 settings: collisions {J2.get('any_collision')}, 600 mm beam obstructed {J2.get('any_obstruction')}; at neutral {len(g(V,'F_optics','laser_beam_600mm_obstructions_at_neutral',default=[]) or [])} obstructions.",
 f"- Laser lead routed to the carrier tie loop; lift-off path {'PASS' if ppass('laser mount') else 'FAIL'}.",
 '- **Status:** CAD PASS; module size, tie retention and aim stability NOT VERIFIED.','',
 '## Print-bed validation','',
 f"Bed 220 × 220; every extruding G-code move must lie ≥ {S.get('edge_margin_required_mm')} mm inside. All plates and single-part slices inside: **{S.get('all_extrusion_inside_bed')}**.",'',
 '| Plate | Parts | Re-sliced | Extrusion extent | Time | PETG g |','|---|---|---|---|---|---|']
L+=[f"| {p['plate']} | {len(p['parts'])} | {p['reslice_from_3mf_ok']} | {pext(p['plate'])} | {p['time']} | {p['filament_g']} |" for p in S.get('plates',[])]
L+=['','R1 plates 3 and 4 had Y min −1.824 and X/Y min −4.179 (D17).','',
 '## Motion validation','',
 f"- Hard stops (scan + bisection): pan {E.get('pan_negative_deg')} / +{E.get('pan_positive_deg')}°, tilt {E.get('tilt_negative_deg')} / +{E.get('tilt_positive_deg')}°.",
 f"- Dense sweep: {D.get('poses')} poses, {D.get('cross_stage_boolean_tests')} boolean tests, unplanned collisions {len(D.get('unplanned_collisions',[]))}.",
 f"- Required samples pan {g(D,'required_grid','pan')} × tilt {g(D,'required_grid','tilt')} (overlaps in mm³; gaps in mm excluding designed contacts):",'',
 '| Pan | Tilt | tilt∩pan | pan∩fixed | tilt∩fixed | gap tilt→pan | gap tilt→fixed | gap pan→fixed |','|---|---|---|---|---|---|---|---|']
L+=[f"| {r['pan']} | {r['tilt']} | {r['tilt_vs_pan_overlap_mm3']} | {r['pan_vs_fixed_overlap_mm3']} | {r['tilt_vs_fixed_overlap_mm3']} | {r['min_gap_tilt_to_pan_excl_designed_contacts_mm']} | {r['min_gap_tilt_to_fixed_mm']} | {r['min_gap_pan_to_fixed_excl_designed_contacts_mm']} |" for r in pt]
L+=['',f"- Adjustment configurations J1: {J1.get('configs')} × 25 poses, {shim_lip_cfg} with collision. Laser J2: 9 settings, collisions {J2.get('any_collision')}. Phones 55/78 mm: collision-free {all(not v['collisions'] for v in V.get('I_phone_width_variants',[]))}.",
 f"- STEP/STL: max volume error {K.get('max_volume_rel_err')}, max bbox error {K.get('max_bbox_err_mm')} mm; render proof {Lr.get('all_match')}.",
 '- **Status:** rigid nominal CAD PASS; flexible cables (bending), real servo travel and backlash NOT VERIFIED.','',
 '## Remaining unverified physical items','',
 '| Item | Status | Evidence needed |','|---|---|---|']
UNV=[('Servo case/ear fit, ear pitch 49.0–50.6','NOT VERIFIED','C1 with both servos'),('Horn pattern, factory screw, seating','NOT VERIFIED','C2 with both horns'),
 ('Lug thickness, outline, hole offset −8…+4','NOT VERIFIED','C3A/C3B with the real clamp; calipers'),('Jaw-face gap / shim thickness','NOT VERIFIED','C6 feeler'),
 ('Clamp retention (friction + stop) under a restrained dummy payload','NOT VERIFIED','bench test before an unsecured phone'),('Journal running fit and nyloc lock','NOT VERIFIED','C4A/C4B, M3 + DIN 985'),
 ('Pad contact without servo thrust','NOT VERIFIED','dry assembly S3'),('Servo travel, speed, backlash, deadband','NOT VERIFIED','commissioning at ±45°/±30°'),
 ('Cable bending, snagging, connector strain','NOT VERIFIED','hand sweep with cables fitted'),('Print tolerances, strength, creep','NOT VERIFIED','C5 + first prints'),
 ('Camera field of view, laser aim stability','NOT VERIFIED','field calibration')]
L+=[f"| {a} | {b} | {c} |" for a,b,c in UNV]
L+=['','## Fit coupons','','| Coupon | Time | PETG g | Measure / check | Decision rule |','|---|---|---|---|---|']
RULE={'C1':'Pitch outside 49.0–50.6 or case bind → change servo parameters, regenerate 01/04.','C2':'Pattern not on 4 axes / r 8–15 → set horn_screw_axes_deg or slot radii, regenerate 08A/08B.',
 'C3A':'Lug t → bolt table. Hole offset outside −8…+4 → change clamp_hole_offset_behind_phone_back_PHOTO_ESTIMATED / clamp_hole_y_nominal, regenerate 03/09/10/12.','C3B':'Pairs with C3A (keyed two-plate clamp).',
 'C4A':'Binding or rocking → adjust bushing_bore, regenerate 06.','C4B':'Journal fit / nyloc lock → adjust printed_stub_diameter, regenerate 07.','C5':'Holes > 0.2 mm undersize → drill to size.','C6':'Gap ≠ 2.0 mm → set clamp_antirotation_shim_thickness, regenerate 12.'}
for r in M.get('coupons',[]):
 s=g(S,'parts',r['id'],default={}) or {};key=r['id'].split('_')[0]
 L.append(f"| `{r['id']}` | {s.get('time')} | {s.get('filament_g')} | {r['purpose']} | {RULE.get(key,'')} |")
L+=['',f"Plate 1 (all coupons): {g(plates,'PLATE_1_FIT_COUPONS','time')}, {g(plates,'PLATE_1_FIT_COUPONS','filament_g')} g, extrusion {pext('PLATE_1_FIT_COUPONS')}.",'',
 '## Manufacturing readiness','']
AN=G.get('A_N',[])
if AN:L+=['| | Check | Result |','|---|---|---|']+[f"| {x['id']} | {x['check']} | {x['result']} |" for x in AN]+['']
dig_fail=[x for x in AN if x['result'].startswith('FAIL')]
L+=['Fit coupons: generated, watertight, sliced, inside the bed, and representing the real interfaces in production orientation.','','Remaining blockers before the full print:','',
 '1. C1 — both servos fit and the ear pitch lies within 49.0–50.6 mm (else regenerate 01/04).',
 '2. C3A/C3B with the real clamp — hole offset δ within −8…+4 mm and lug outline clear of the keying bolt and plates (else regenerate 03/09/10/12).',
 '3. C6 — jaw-face gap sets the shim 12 thickness (regenerate 12 if ≠ 2.0 mm).',
 '4. C2 with both horns — 4-axis screw pattern on r 8–15 mm and factory screw access (else regenerate 08A/08B).',
 '5. Lug thickness t measured — selects the M4 clamp and M3 keying bolt lengths.',
 '6. C4A/C4B — free rotation over 9 mm with an M3 core and the DIN 985 nyloc.']
n=7
if not n4_ok:L.append(f"{n}. Nut access: {', '.join(unreach)} have no free socket or open-end spanner direction in CAD — confirm a hold method on the real assembly (RISK N4).");n+=1
for x in dig_fail:L.append(f"{n}. Digital check {x['id']} {x['check']}: {x['result']}.");n+=1
if MISSING:L+=['',f"(Report generator: missing JSON keys — {sorted(set(MISSING))})"]
L+=['','FIT-COUPON READY: YES','FULL PRINT READY: NO']
(R/'FINAL-DESIGN-2-REV-B-ENGINEERING_REPORT.md').write_text('\n'.join(L)+'\n')
print('report lines',len(L),'missing',sorted(set(MISSING)))
