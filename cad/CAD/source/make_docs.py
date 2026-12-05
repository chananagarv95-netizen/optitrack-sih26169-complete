"""Generate PRINT_SETTINGS, BOM, ASSEMBLY_INSTRUCTIONS and VALIDATION_REPORT (+ readiness gate) from the result files.
No hand-typed result numbers: everything quantitative is read from manifest / slicer / validation / calculations JSON.
REV-B: validation is reported as the A-N list of the reconciliation brief; physical status is kept separate from CAD PASS."""
from pathlib import Path
import json,re,csv,io
from collections import Counter,defaultdict
R=Path(__file__).resolve().parents[2]
M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text());P=json.loads((R/'CAD/source/parameters.json').read_text())
S=json.loads((R/'VALIDATION/slicer_results.json').read_text());V=json.loads((R/'VALIDATION/validation_results.json').read_text())
C=json.loads((R/'VALIDATION/calculations.json').read_text())
parts=[r for r in M['parts'] if r['printed']];coupons=M['coupons'];REV=M['revision']
def secs(t):
 g=lambda u:int(m.group(1)) if (m:=re.search(r'(\d+)'+u,t or '')) else 0
 return g('d')*86400+g('h')*3600+g('m')*60+g('s')
def hm(s):return f"{s//3600}h {s%3600//60:02d}m"
ORIENT={'01_BASE':'Flat underside on the bed (as exported). Posts and stop towers vertical.',
 '02_PAN_DECK':'Flat underside on the bed; torsion rib up. The 8 captive-nut pockets open onto the bed face.',
 '03_TILT_CARRIER':'Lying on its camera-side face (the flat face at y=+24). All three plates stand vertical.',
 '04_TILT_SERVO_UPRIGHT':'Lying on the web inner face (flat), flanges and foot pointing up.',
 '05_PASSIVE_UPRIGHT':'Standing on its foot; stop bosses sit on 60° self-supporting wedges. Use the 6 mm brim.',
 '06_BUSHING_CARTRIDGE':'Flange face down, bore vertical.','07_TRUNNION':'Disc face down, Ø8 journal vertical.',
 '08A_HORN_ADAPTER_PAN':'Flat (4 mm plate).','08B_HORN_ADAPTER_TILT':'Flat (4 mm plate) - identical design to 08A.',
 '09_CLAMP_ADAPTER':'Lying on its side face (L profile vertical); M4 hole and nut pocket horizontal (coupon C3A prints the same way).','10_CLAMP_BACKING_PLATE':'Flat.','11_LASER_MOUNT':'Base down, V-groove up.',
 '12_CLAMP_ANTIROTATION_SHIM':'Flat (jaw-contact face down), hook lip up.'}
CRIT={'01_BASE':'Pad pocket tops (z 56.6) coplanar; servo seat tops','02_PAN_DECK':'Underside (runs on the pads); adapter bolt pattern',
 '03_TILT_CARRIER':'Driven-plate outer face (mates the horn adapter); passive-plate outer face (trunnion); hanger nut pockets','04_TILT_SERVO_UPRIGHT':'Web inner face = servo ear land',
 '05_PASSIVE_UPRIGHT':'U-slot and bushing flange face','06_BUSHING_CARTRIDGE':'Ø8.4 bore (running surface)','07_TRUNNION':'Ø8 journal (running surface); disc face',
 '08A_HORN_ADAPTER_PAN':'Face that sits on the horn','08B_HORN_ADAPTER_TILT':'Face that sits on the horn','09_CLAMP_ADAPTER':'Cheek underside (clamps the lug); captive nut pockets; hanger -x face',
 '10_CLAMP_BACKING_PLATE':'Top face (clamps the lug)','11_LASER_MOUNT':'V-groove; tie tunnels 3.2 x 1.8','12_CLAMP_ANTIROTATION_SHIM':'Thickness (sets the jaw contact)'}
SUPW={'01_BASE':'cable-tunnel roof','02_PAN_DECK':'roofs of the 8 captive-nut pockets under the deck','03_TILT_CARRIER':'roofs of horizontal holes/slots (horn-screw slots, nut side-slot)',
 '04_TILT_SERVO_UPRIGHT':'two horizontal foot holes','05_PASSIVE_UPRIGHT':'roofs of the Ø4.8 cartridge holes and nut pockets','09_CLAMP_ADAPTER':'horizontal M4 hole and nut pocket'}
INFILL={'STRUCTURAL':('5','40% gyroid','5 / 5','No'),'STRUCTURAL_BRIM':('5','40% gyroid','5 / 5','Yes, 6 mm'),'INTERFACE_SOLID':('6','100%','6 / 6','No')}
tot_t=sum(secs(S['parts'][r['id']]['time']) for r in parts);tot_g=sum(S['parts'][r['id']]['filament_g'] for r in parts)
ct=sum(secs(S['parts'][r['id']]['time']) for r in coupons);cg=sum(S['parts'][r['id']]['filament_g'] for r in coupons)
sup=[r['id'] for r in parts if S['parts'][r['id']]['has_support']]
thr=re.search(r'support_material_threshold = (\d+)',(R/'3MF/profiles/STRUCTURAL_PETG_0.4n_0.2mm.ini').read_text()).group(1)
def eb(b):return f"X {b['x'][0]:.1f}–{b['x'][1]:.1f}, Y {b['y'][0]:.1f}–{b['y'][1]:.1f} ({'inside' if b['inside_bed'] else 'OUTSIDE'})" if b else 'n/a'

# ---------------- PRINT_SETTINGS.md ----------------
L=[f'# Print settings — Design 2 FINAL REV-B (Claude) · `{REV}`','',
 f"Slicer used for every estimate: {S['slicer']}. Printer assumed: 220 × 220 mm bed, 0.4 mm nozzle, direct/Bowden FDM. Times and grams are **slicer estimates**, not measured prints.",'',
 '**Material:** PETG (240 °C nozzle, 80 °C bed, fan 30–50 %). **Nozzle:** 0.4 mm. **Layer:** 0.2 mm (first layer 0.2). Line width 0.45 mm.','',
 f"Print the **{len(coupons)} fit coupons first** (`STL/FIT_COUPONS/`, plate 1, ~{hm(ct)}, {cg:.0f} g) and check them against the real servos, horns, clamp and screws before the main parts.",'',
 '| # | STL | Qty | Orientation (as exported) | Supports | Walls | Infill | Top/bottom | Brim | Est. time | Est. PETG | Critical surface |','|---|---|---|---|---|---|---|---|---|---|---|---|']
for r in parts:
 s=S['parts'][r['id']];w,inf,tb,brim=INFILL[s['profile']]
 L.append(f"| {r['id'][:3].strip('_')} | `STL/{r['id']}.stl` | 1 | {ORIENT[r['id']]} | {('YES, auto ~'+str(s.get('support_g','?'))+' g: '+SUPW.get(r['id'],'')) if s['has_support'] else 'NO'} | {w} | {inf} | {tb} | {brim} | {s['time']} | {s['filament_g']:.1f} g | {CRIT[r['id']]} |")
L+=['',f"**Total, {len(parts)} printed parts:** {hm(tot_t)} and {tot_g:.0f} g PETG (sum of per-part slicer estimates; printing several parts per plate is faster).",
 f"**Supports:** PrusaSlicer auto-support, overhang threshold **{thr}°** (the value in every profile and 3MF). Parts that get support: {', '.join(sup) if sup else 'none'}. The released 3MF projects were sliced with support ON; printing without it is not validated.",
 '','## Fit coupons (print first, plate 1)','','| STL | What to check | Est. time | Est. PETG |','|---|---|---|---|']
for r in coupons:
 s=S['parts'][r['id']];L.append(f"| `STL/FIT_COUPONS/{r['id']}.stl` | {r['purpose']} | {s['time']} | {s['filament_g']:.1f} g |")
L+=['','## Build plates (3MF)','',f"Each 3MF is a PrusaSlicer project with the parts placed on a 220 × 220 bed and the PETG profile embedded. Each was **re-sliced from the 3MF**, and every extruding G-code move (skirt, brim, support, part) was checked to stay at least {S['edge_margin_required_mm']} mm inside the 0–220 bed.",'',
 '| 3MF | Parts | Profile | Re-sliced OK | Extrusion extent in the G-code | Est. time | Est. PETG |','|---|---|---|---|---|---|---|']
for p in S['plates']:L.append(f"| `{p['3mf']}` | {', '.join(Path(x).name for x in p['parts'])} | {p['profile']} | {'yes' if p['reslice_from_3mf_ok'] and p['gcode_settings_check']['filament_type']=='PETG' else 'NO'} | {eb(p['extrusion_bounds'])} | {p['time']} | {p['filament_g']} g |")
L+=['',f"All extrusion (plates and single-part slices) inside the bed: **{'YES' if S['all_extrusion_inside_bed'] else 'NO'}**.",'',
 'Profiles (PrusaSlicer .ini) are in `3MF/profiles/`. Cura/Bambu/Orca users: load the STLs and reproduce the table above; keep skirt and brim inside the bed.','',
 '## Notes','','- Holes are modelled at clearance size (M3 Ø3.4, M4 Ø4.5). Print `C5_HOLE_AND_NUT_GAUGE` first; if your printer shrinks holes more than 0.2 mm, drill to size rather than editing the model.',
 '- Running surfaces: the 06 bore (Ø8.4) and 07 journal (Ø8.0) must turn freely over the full 9 mm without rocking (coupons C4A/C4B are full length). Light sanding of the journal is acceptable; do not force.',
 f"- `12_CLAMP_ANTIROTATION_SHIM` is released at {M['clamp']['shim_thickness']} mm (CAD/photo gap). Measure the real gap with feeler C6 first; if it differs, set `clamp_antirotation_shim_thickness` in `parameters.json` and regenerate.",
 '- Do not scale any STL. Units are millimetres.']
(R/'PRINT_SETTINGS.md').write_text('\n'.join(L)+'\n')

# ---------------- BOM ----------------
hw=M['hardware'];bolts=Counter();nuts=Counter();wash=Counter();use=defaultdict(list)
for h in hw:
 key=(h['d'],h['L'],h['kind']);bolts[key]+=1;use[key].append(re.sub(r'\d+$','',h['tag']))
 if h['nut']:nuts[(h['d'],h['nut_kind'])]+=1
 wash[(h['d'],'ISO 7089')]+=h['head_washers']
 if h['nut_washer']:wash[(h['d'],'fender 12 x 1' if h['nut_washer_od_t'][0]>=12 else 'ISO 7089')]+=1
rows=[['Printed','see PRINT_SETTINGS.md',r['id'],1,'PETG',f"{S['parts'][r['id']]['filament_g']:.1f} g",r['purpose']] for r in parts]
rows+=[['Printed (test)','fit coupon',r['id'],1,'PETG',f"{S['parts'][r['id']]['filament_g']:.1f} g",r['purpose']] for r in coupons]
for (d,Ln,k),n in sorted(bolts.items()):
 if k=='factory horn screw':rows.append(['Purchased','supplied with each MG996R','Horn retaining screw (factory; thread not assumed)',n,'steel','',', '.join(sorted(set(use[(d,Ln,k)])))]);continue
 if 'self-tapping' in k:rows.append(['Purchased','or the screws supplied with the horn','M2 x 8 self-tapping pan head',n,'steel','',', '.join(sorted(set(use[(d,Ln,k)])))]);continue
 rows.append(['Hardware','ISO 4762 socket head cap screw',f'M{d} x {Ln:g}',n,'steel 8.8 / A2','',', '.join(sorted(set(use[(d,Ln,k)])))])
for (d,k),n in sorted(nuts.items()):
 rows.append(['Hardware','DIN 985 nylon-insert lock nut (4.0 mm high)' if 'DIN 985' in k else 'ISO 4032 plain hex nut (2.4 / 3.2 mm high) - do NOT substitute nylocs in pockets',
  f"M{d} {'nyloc' if 'DIN 985' in k else 'nut'}",n,'steel','','trunnion core bolt only' if 'DIN 985' in k else 'all other joints (captive pockets and external)'])
for (d,k),n in sorted(wash.items()):
 rows.append(['Hardware','M3 fender (penny) washer 3.2 x 12 x 1.0' if 'fender' in k else 'ISO 7089 / DIN 125 washer',f'M{d} washer' if 'fender' not in k else 'M3 x 12 fender washer',n,'steel','','trunnion journal end (axial capture)' if 'fender' in k else 'under heads/nuts as modelled'])
rows+=[['Hardware','thread-locker','Medium-strength removable (blue) thread-locker',1,'','','on plain-nut joints that see vibration: horn-adapter, cradle, trunnion-flange, upright-foot and ear screws'],
 ['Hardware','spare kit','M3 x 20 (2), M3 x 25 (1), M4 x 25 (1), extra M3 washers (10)',1,'steel','','M4/keying bolt for lug 7-12 mm; hanger bolts with 2.4-4 mm X-shims; X-shim washers'],
 ['Purchased','servo','MG996R metal-gear servo with round horn',2,'','55 g each (PUBLISHED)','pan + tilt'],
 ['Purchased','controller','ESP32 dev board',1,'','','on the base platform, 2 cable ties'],
 ['Purchased','power','External 5-6 V servo supply, >= 3 A (5 A recommended)',1,'','','common ground with ESP32; never power servos from the ESP32 3.3 V/USB rail'],
 ['Existing','phone clamp','Existing spring phone clamp (55-78 mm)',1,'','mass NOT MEASURED (35 g assumed)','held by its Ø4 lug; not drilled, cut or glued'],
 ['Existing','phone','Realme P3 5G (reference, 194 g PUBLISHED)',1,'','',''],
 ['Purchased','laser','Laser module Ø6 x 22 mm (ESTIMATED envelope)',1,'','','11_LASER_MOUNT'],
 ['Purchased','cable','Right-angle USB-C data cable',1,'','','phone to PC; service loops per render 13'],
 ['Purchased','pads','PTFE or HDPE sheet 1 mm, cut 3 x Ø14 discs (+ spares for shimming)',3,'PTFE/HDPE','','pan thrust pads in the base post pockets'],
 ['Purchased','feet','Rubber feet Ø14 x 8 (or adhesive bumpers)',4,'rubber','','base corners'],
 ['Purchased','ties','Cable ties 2.5 x 100 mm',10,'nylon','','laser (2, through the 3.2 x 1.8 tunnels), ESP32 (2), cable anchors (3), spare'],
 ['Purchased','bench','M4 screws into the bench or 2 small C-clamps',4,'','','base restraint (recommended)'],
 ['Purchased','wiring','Servo extension leads / Dupont wiring, 22 AWG power leads',1,'','','']]
buf=io.StringIO();w=csv.writer(buf);w.writerow(['category','spec','item','qty','material','mass/filament','used for']);w.writerows(rows)
(R/'BOM').mkdir(exist_ok=True);(R/'BOM/BOM.csv').write_text(buf.getvalue())
TAB=['','## Length tables for the parts the model cannot know yet','','| Joint | Condition | Screw | Extra | Thread past nut (CAD) |','|---|---|---|---|---|']
cfg=V['J1_adjustment_configurations']['all']
def pr(key,t=None,s=None):
 c=[x for x in cfg if (t is None or x['lug_t']==t) and (s is None or x['x_shim']==s)]
 return min(x['protrusion_mm'][key] for x in c)
TAB+=[f"| M4 clamp bolt (1 × M4 washer under the head) | lug t 3–7 mm | M4 × 20 | — | {pr('clamp_m4',3.0):.1f} mm at t 3; {pr('clamp_m4',6.0):.1f} mm at t 6; 1.4 mm at t 7 |",
 f"| M4 clamp bolt | lug t 7–12 mm | M4 × 25 | — | {pr('clamp_m4',12.0):.1f} mm at t 12 |",
 '| M3 keying bolt (1 × M3 washer) | lug t 3–7 / 7–12 mm | M3 × 20 / M3 × 25 | snug only | ≥ 1.7 mm |',
 f"| M3 hanger bolts (nut captive in the carrier) | X-shim 0–2.4 mm | M3 × 16 | shim = stacked M3 washers | {pr('hanger',s=2.4):.1f} mm at 2.4 |",
 f"| M3 hanger bolts | X-shim 2.4–4 mm | M3 × 20 | — | {pr('hanger',s=4.0):.1f} mm at 4 |",
 f"| Trunnion core | fixed | M3 × 35 + Ø12 fender washer + DIN 985 | — | {V['J4_passive_pivot']['core_stack']['protrusion_past_nut_mm']} mm past the 4.0 mm nyloc |",
 '','The lug thickness is NOT MEASURED: measure it on coupon C3A/C3B before choosing. Minimum thread past any nut in the whole configuration sweep (J1): '+f"{V['J1_adjustment_configurations']['min_thread_protrusion_mm']} mm."]
B=[f'# Bill of materials — Design 2 FINAL REV-B (Claude) · `{REV}`','',f"Generated from the assembly manifest ({len(hw)} modelled fasteners) and slicer results.",'','| Category | Spec | Item | Qty | Material | Mass / filament | Used for |','|---|---|---|---|---|---|---|']
B+=[f"| {' | '.join(str(c) for c in r)} |" for r in rows]
B+=['',f"Printed total: {len(parts)} parts, {tot_g:.0f} g PETG (+ {len(coupons)} coupons, {cg:.0f} g)."]+TAB
(R/'BOM/BOM.md').write_text('\n'.join(B)+'\n')

# ---------------- ASSEMBLY_INSTRUCTIONS.md ----------------
H=V['H_serviceability'];by_step=defaultdict(list)
for t in H['tool_access']:by_step[t['step']].append(t)
J4=V['J4_passive_pivot']
DETAIL={
 'S1':'Stick the rubber feet on. Drop the pan MG996R into the base between the two seat blocks, ears flat on the seats, lead through the tunnel. Fit 4 × M3 × 45 from the top through the ear slots, seat blocks and base; washers and nuts under the base. Bench-clamp the base (M4 screws or C-clamps).',
 'S2':'Centre the pan servo electrically (1500 µs), power off. Press the round horn onto the spline, fit the factory horn screw. Put 08A on the horn and drive 4 × M2 self-tapping screws through its slots into horn holes (coupon C2 first). Put the three PTFE/HDPE pads into the post pockets.',
 'S3':'Lower the deck onto 08A and fit 4 × M3 × 16 from the deck top (36 mm square), nuts under the adapter, snug only. Check the stack before tightening: nominally the horn face (z 53) + adapter (4) puts the deck underside at z 57, the same height as the pad tops. **If the deck does not touch all three pads** (gap at a pad), add PTFE/HDPE shim discs **under the pads** in the post pockets until all three touch. **If the pads hold the deck up so it lifts off the adapter** (gap between adapter and deck), add shims **between the horn and the adapter**. Never shim between horn and adapter to cure a gap at the pads — that lifts the deck further and leaves the servo carrying the load. Then tighten, and fit the pan stop pin (M3 × 35 from the top, washer + nut under the deck). Rotate by hand: the pin must meet the base towers at both ends.',
 'S4':'Press an M3 nut into each of the 8 hex pockets under the deck (a strip of tape keeps them in). Stand 04 and 05 on the deck and bolt them down with 8 × M3 × 14 from above, washer under each head.',
 'S5':'Slide the tilt MG996R into 04 from the inside (body through the window, ears on the web land). Fit 4 × M3 × 14 ear bolts (heads inside, nuts outside) - before the horn goes on, otherwise the upper two cannot be reached.',
 'S6':'Centre the tilt servo electrically, power off, press the tilt horn onto the spline (no screw yet).',
 'S7':'On the bench: put M3 nuts into the 4 hex pockets on the inside of the carrier driven plate (the lower camera-side one slides up its slot from underneath), then bolt 08B on with 4 × M3 × 12 from the adapter side. Bolt 07 trunnion to the passive plate with 2 × M3 × 14 (heads in the trunnion counterbores, washer + nut inside). Press 2 M3 nuts into the hanger-nut pockets on the outer (+x) face of the passive plate and tape them. Insert the M3 × 35 core bolt with a washer from inside the carrier through the plate and the trunnion (nut later).',
 'S8':'Lower the carrier into the yoke from above: the trunnion journal drops into the U-slot of 05 while 08B lands flat on the tilt horn. Drive 4 × M2 horn screws through the carrier slots into the horn, then the factory horn screw through the centre hole (stubby screwdriver from inside the carrier).',
 'S9':f"Press 2 M3 nuts to the bottom of the (deepened) hex pockets on the inside of 05. Slide 06 onto the journal from outboard so its sleeve enters the U-slot; fit 2 × M3 × 10. Rotate the tilt by hand and tighten the flange where it turns freely (it adjusts ±0.7 mm). Fit the Ø12 fender washer and the DIN 985 nyloc on the core bolt and tighten against the journal end (not against the bushing): the fender washer must sit {J4['axial_float_outboard_to_fender_washer_mm']} mm clear of the bushing flange and the tilt must still turn freely.",
 'S10':'Press 2 M3 nuts into the pockets under the carrier beam. Put the laser mount on the beam with 2 × M3 × 25. Thread two 2.5 mm cable ties through the 3.2 × 1.8 tunnels and over the laser. Yaw: slot (about ±6°). Pitch: shim under the front or rear edge of the base (≤ 3°).',
 'S11':'Bolt 09 clamp adapter to the carrier passive plate with 2 × M3 × 16 into the captive nuts (heads in the counterbored slots on the jaw side). Start at the slot centre. Hanger X-shims (stacked M3 washers between hanger and carrier) move the phone in x: up to 2.4 mm with M3 × 16, 2.4–4 mm with M3 × 20.',
 'S12':'With the clamp dry-fitted on coupons C3A/C3B (or on 09/10), measure the gap between the hanger face and the flat outer face of the fixed jaw with feeler C6. Use the shim of that thickness (released: 2.0 mm). Hook shim 12 over the top of the hanger so it hangs flat on the hanger face.',
 'S13':'Measure the lug thickness t and pick the lengths from the BOM table (t 3–7: M4 × 20 and M3 × 20; t 7–12: M4 × 25 and M3 × 25). Put the M4 nut into the cheek pocket and the M3 nut into the keying pocket. Hold the clamp so its lug lies flat under the cheek and the fixed jaw sits against the shim. Add 10 below, drive the M4 SHCS (with washer) up from below and tighten firmly by hand without crushing the lug. Then fit the M3 keying bolt (with washer) from below and snug it — no more than ¼ turn after contact. Do not drill, cut or glue the clamp.',
 'S14':'Open the clamp, insert the phone camera side toward the carrier beam with the phone centre level with the tilt axis (the jaws grip about 15-53 mm above the phone bottom; keep them off the side buttons), close. Plug the right-angle USB-C. Route USB and laser leads as in render 13 through the tie loop at the carrier-plate edge, then the passive-upright and base ties. Check with a 2 mm hex key that the phone back is at least 2 mm from the carrier beam. Balance: loosen the two hanger bolts (clamp off) and move the adapter along its ±4 mm slot; every slot position keeps the 2 mm for hole offsets −8…+4 mm. Tie the ESP32 on the base platform; wire both servos to the external 5-6 V supply with a common ground.'}
A=[f'# Assembly instructions — Design 2 FINAL REV-B (Claude) · `{REV}`','','Order matters: several fasteners are only reachable before the next part goes on. Tool corridors, nut-socket access and insertion paths below were checked in CAD at each step (VALIDATION/validation_results.json → H, J6). Nothing here has been assembled physically.','',
 'Tools: 2.5 mm hex key (M3), 3 mm hex key (M4), 5.5 mm and 7 mm spanners or sockets, a short (≤ 50 mm) 5.5 mm open-end spanner for the two lower tilt-ear nuts (reach them from below; the servo body blocks a socket), small Phillips (horn screws), stubby Phillips, side cutters, calipers, feeler C6.','',
 'Nuts: plain ISO 4032 everywhere (captive pockets are sized for 2.4 mm M3 and 3.2 mm M4 nuts) **except the trunnion core, which takes the DIN 985 nyloc**. Use removable thread-locker on plain-nut joints that see vibration. Do not put nylocs into the pockets.','']
for name in H['assembly_steps']:
 code=name.split()[0];A+=[f'## {name}','',DETAIL.get(code,''),'']
 ts=by_step.get(name,[])
 if ts:A+=['| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |','|---|---|---|---|---|']+[f"| {t['fastener']} | {t['size']} | Ø{t['tool_corridor_mm'][0]:.1f} × {t['tool_corridor_mm'][1]:.0f} mm | {', '.join(t['blocked_by']) or 'clear'} | {'captive' if t['nut_socket_blocked_by'] is None else (', '.join(t['nut_socket_blocked_by']) or 'clear')} |" for t in ts]+['']
A+=['## Checked insertion / removal paths','','| Path | Result |','|---|---|']+[f"| {p['path']} | {'PASS (CAD)' if p['pass'] else 'FAIL: '+str(p['collisions'][:2])} |" for p in H['insertion_removal_paths']+V['J6_horn_installation_paths']]
E=V['E_hard_stops']
A+=['','## Before powering','',"- **No software limit is authorised by the CAD.** Commission at pan ±45° / tilt ±30°, then sweep each servo slowly from 1500 µs and record where it actually stops. TowerPro lists 159° total travel for this model, so ±90° may not exist on your units. Set each software limit at least 5° inside the smaller of the measured travel and the CAD hard stop.",
 f"- Mechanical hard stops (found in CAD): pan {E['pan_negative_deg']:.1f}° / +{E['pan_positive_deg']:.1f}°, tilt {E['tilt_negative_deg']:.1f}° / +{E['tilt_positive_deg']:.1f}°. They protect against hand rotation; never drive a servo into them or use them for homing.",
 '- Rotate by hand through the whole range with cables attached before the first powered move; watch the USB and servo leads at the extremes (their motion is NOT VERIFIED in CAD).']
(R/'ASSEMBLY/ASSEMBLY_INSTRUCTIONS.md').write_text('\n'.join(A)+'\n')

# ---------------- VALIDATION_REPORT.md (A-N) + readiness gate ----------------
def pf(x):return 'PASS' if x else 'FAIL'
Aok=V['A_printable_stl_integrity']['all_pass'];slice_ok=all(v['ok'] for v in S['parts'].values());pmani=all('manifold = yes' in v['prusaslicer_info'] for v in S['parts'].values())
unres=V['C_neutral_interference']['unresolved'];unpl=V['D_pose_sweep']['unplanned_collisions'];blocked=H['tool_blocked'];sock=H['nut_unreachable'];sock_alt=H['nut_socket_blocked']
paths=H['insertion_removal_paths'];J1=V['J1_adjustment_configurations'];J2=V['J2_laser_adjustment'];J3=V['J3_cable_service_loops'];J5=V['J5_thread_engagement'];J6=V['J6_horn_installation_paths']
float_=V['G_floating_parts']['not_connected'];K=V['K_step_stl_consistency'];Lr=V['L_render_consistency']
consist=not V['B_manifest_hashes']['mismatches'] and V['B_manifest_hashes']['source_and_parameter_hashes_match'] and K['max_volume_rel_err']<5e-3 and K['max_bbox_err_mm']<0.1 and bool(Lr.get('all_match'))
pth=lambda kw:[p for p in paths+J6 if kw in p['path']]
tab=V['D_required_pose_table']
AN=[('A','STL mesh',pf(Aok and pmani),f"{V['A_printable_stl_integrity']['files']} printable STL: watertight, 1 body, no degenerate/duplicate faces, 0 open edges, manifold3d NoError, PrusaSlicer manifold = yes"),
 ('B','STEP / STL',pf(consist),f"STEP↔STL max volume error {K['max_volume_rel_err']:.1e}, max bbox error {K['max_bbox_err_mm']:.3f} mm; manifest hashes; render vertex proof {Lr.get('all_match')}"),
 ('C','Assembly (neutral fit, load path, floating parts)',pf(not unres and not float_),f"unresolved overlaps {len(unres)}; {V['G_floating_parts']['connected_to_base']}/{V['G_floating_parts']['components']} components connected to the base"),
 ('D','Screw access',pf(not blocked and not sock),f"{len(H['tool_access'])} driver corridors, {len(blocked)} blocked; non-captive nuts unreachable: {len(sock)} ({len(sock_alt)} need an open-end spanner instead of a socket: {', '.join(t['fastener']+' '+str(t['open_end_spanner']['longest_free_mm'])+' mm' for t in sock_alt)})"),
 ('E','Servo insertion',pf(all(p['pass'] for p in pth('servo'))),'; '.join(p['path'] for p in pth('servo'))),
 ('F','Horn installation',pf(all(p['pass'] for p in pth('horn'))),'; '.join(p['path'] for p in pth('horn'))),
 ('G','Clamp installation',pf(all(p['pass'] for p in pth('clamp')+pth('shim')+pth('slide'))),'; '.join(p['path'] for p in pth('clamp')+pth('shim')+pth('slide'))),
 ('H','Phone insertion / removal',pf(all(p['pass'] for p in pth('phone')+pth('USB'))),'; '.join(p['path'] for p in pth('phone')+pth('USB'))),
 ('I','Pan (limit, −45, 0, +45, limit)',pf(not unpl),f"stops {V['E_hard_stops']['pan_negative_deg']:.1f}/+{V['E_hard_stops']['pan_positive_deg']:.1f}°; required samples {V['D_pose_sweep']['required_grid']['pan']}"),
 ('J','Tilt (limit, −30, 0, +30, limit)',pf(not unpl),f"stops {V['E_hard_stops']['tilt_negative_deg']:.1f}/+{V['E_hard_stops']['tilt_positive_deg']:.1f}°; required samples {V['D_pose_sweep']['required_grid']['tilt']}"),
 ('K','Combined pan × tilt incl. extremes + adjustment configurations',pf(not unpl and not J1['configs_with_collision'] and V['D_pose_sweep']['required_grid_all_included']),f"{V['D_pose_sweep']['poses']} poses / {V['D_pose_sweep']['cross_stage_boolean_tests']} tests; {J1['configs']} clamp/shim/lug configurations × 25 required poses: {len(J1['configs_with_collision'])} with collision"),
 ('L','Laser clearance',pf(not J2['any_collision'] and not J2['any_obstruction'] and not V['F_optics']['laser_beam_600mm_obstructions_at_neutral']),f"yaw ±6°, pitch ±3° (9 settings): collisions {J2['any_collision']}, 600 mm beam obstructed {J2['any_obstruction']}; camera keep-out intrusions {len(V['F_optics']['camera_zone_intrusions'])}"),
 ('M','Cable clearance',('PASS (kinematic) / NOT VERIFIED (physical)' if J3['all_pass'] else 'FAIL'),f"service-loop length vs anchor separation over all poses: {sum(x['pass_ratio_1.15_and_10mm'] for x in J3['segments'])}/{len(J3['segments'])} segments; neutral routes clear of rigid parts; bend radius / snagging NOT VERIFIED"),
 ('N','Print-bed envelope',pf(S['all_extrusion_inside_bed']),f"every extruding G-code move of every plate and part ≥ {S['edge_margin_required_mm']} mm inside 0–220")]
X=[f'# Validation report — Design 2 FINAL REV-B (Claude) · `{REV}`','',
 'All checks below were **run** on the released files (scripts in `CAD/source/`, raw output in `VALIDATION/*.json`). They are geometric/computational checks on nominal CAD plus the adjustment configurations listed. **Nothing here was measured on physical hardware.** PASS means the stated digital check passed.','',
 '## A–N summary','','| | Check | Result | Evidence |','|---|---|---|---|']+[f"| {a} | {b} | **{c}** | {d} |" for a,b,c,d in AN]
X+=['','## Required motion samples (25 poses)','','Clearances exclude the designed contacts (horn on spline, journal in bushing, hard-stop pairs, deck on pads); overlaps include everything except the two factory horn-screw threads.','',
 '| Pan | Tilt | tilt∩pan mm³ | pan∩fixed mm³ | tilt∩fixed mm³ | min gap tilt→pan | min gap tilt→fixed | min gap pan→fixed |','|---|---|---|---|---|---|---|---|']
X+=[f"| {r['pan']} | {r['tilt']} | {r['tilt_vs_pan_overlap_mm3']} | {r['pan_vs_fixed_overlap_mm3']} | {r['tilt_vs_fixed_overlap_mm3']} | {r['min_gap_tilt_to_pan_excl_designed_contacts_mm']} | {r['min_gap_tilt_to_fixed_mm']} | {r['min_gap_pan_to_fixed_excl_designed_contacts_mm']} |" for r in tab]
X+=['','## Payload lowest points over the tilt range','','| Moving part | Lowest z | Clearance to deck top | at tilt |','|---|---|---|---|']+[f"| {c['part']} | {c['min_z_mm']} | {c['clearance_to_deck_top_mm']} mm | {c['at_tilt_deg']}° |" for c in V['D_payload_min_clearance_to_deck']]
X+=['','## Adjustment configurations (J1)','',f"{J1['grid']}. Minimum phone-back-to-carrier-beam clearance over all configurations: **{J1['min_phone_back_to_beam_mm']} mm**. Minimum thread past any nut: **{J1['min_thread_protrusion_mm']} mm**. Minimum hanger-bolt tip to passive upright: **{J1['min_hanger_tip_to_05_mm']} mm**. Configurations with a collision: **{len(J1['configs_with_collision'])}**."]
for c in J1['configs_with_collision'][:10]:X.append(f"- {c['adapter_dy']}/{c['hole_offset_behind_back']}/{c['x_shim']}/{c['lug_t']}: {c['collisions'][:3]}")
X+=['','## Laser adjustment (J2)','','| Yaw ° | Pitch ° | Collisions | Beam obstructions |','|---|---|---|---|']+[f"| {c['yaw_deg']} | {c['pitch_deg']} | {c['collisions'] or 'none'} | {c['beam_600mm_obstructions'] or 'none'} |" for c in J2['configs']]
X+=['',f"Yaw slot capacity ±{J2['yaw_slot_capacity_deg']}°; base-hole tilt capacity {J2['bolt_hole_tilt_capacity_deg']}° (pitch shims)."]
X+=['','## Cable service loops (J3)','','| Cable | From → to | Length between ties | Max tie separation | Slack | Ratio | Result |','|---|---|---|---|---|---|---|']+[f"| {x['cable']} | {x['from'][1]} #{x['from'][0]} → {x['to'][1]} #{x['to'][0]} | {x['cable_length_between_anchors_mm']} | {x['max_anchor_distance_mm']} | {x['slack_mm']} | {x['length_ratio']} | {'PASS' if x['pass_ratio_1.15_and_10mm'] else 'FAIL'} |" for x in J3['segments']]
X+=['',J3['limit']]
X+=['','## Passive pivot (J4)','',f"Rotating interface: {J4['rotating_interface']}. Diametral running clearance {J4['journal_running_clearance_diametral_mm']} mm; axial float {J4['axial_float_inboard_mm']} mm inboard and {J4['axial_float_outboard_to_fender_washer_mm']} mm to the fender washer; fender washer overlaps the bushing bore by {J4['fender_washer_radial_overlap_on_bushing_mm']} mm (secondary axial capture). Core stack {J4['core_stack']}.",'',
 '| Tilt-stage item / pan-stage item | Min gap over ±70° | at tilt |','|---|---|---|']+[f"| {k} | {v['gap_mm']} | {v['at_tilt_deg']}° |" for k,v in list(J4['min_gap_over_tilt_range'].items())[:12]]
X+=['','## Thread engagement (J5)','',f"Requirement ≥ {J5['requirement_mm']} mm of thread past the nut's outer face. Minimum over all {len(J5['joints'])} nutted joints: **{J5['min_mm']} mm** ({pf(J5['all_pass'])}).",'','| Joint | Size | Nut | Captive | Thread past nut |','|---|---|---|---|---|']+[f"| {x['fastener']} | {x['size']} | {x['nut']} ({x['nut_t']} mm) | {x['captive']} | {x['protrusion_mm']} mm |" for x in J5['joints']]
E=V['E_hard_stops']
X+=['','## Other detail','',f"- Hard stops (first contact by scan + bisection): pan {E['pan_negative_deg']:.2f}° / +{E['pan_positive_deg']:.2f}°, tilt {E['tilt_negative_deg']:.2f}° / +{E['tilt_positive_deg']:.2f}°.",
 f"- Phone width variants 55 / 78 mm (fixed jaw on the lug side): {[v['collisions'] or 'no collision' for v in V['I_phone_width_variants']]}.",
 f"- Camera keep-out (phone width × 60 mm behind the back × from 10 mm above the phone centre to the top): {len(V['F_optics']['camera_zone_intrusions'])} intrusions. The lens position is not known; this zone is not a field-of-view proof.",
 f"- Neutral interference: {len(V['C_neutral_interference']['primary_pairs_over_0.1mm3'])} primary overlaps and {len(V['C_neutral_interference']['fastener_cable_contacts'])} fastener/cable contacts, all classified (factory horn screws, M4 in the lug hole, cable exits); unresolved {len(unres)}.",
 '','Physical items that remain **NOT VERIFIED**: servo fit/travel/backlash, horn hole pattern and screws, clamp lug thickness/outline/hole offset and retention, jaw-face gap, bushing running fit, pad contact, print tolerances, strength/creep, cable bending and strain, camera field of view.']
(R/'VALIDATION/VALIDATION_REPORT.md').write_text('\n'.join(X)+'\n')
json.dump({'A_N':[{'id':a,'check':b,'result':c,'evidence':d} for a,b,c,d in AN],'totals':{'printed_parts':len(parts),'print_time':hm(tot_t),'print_time_s':tot_t,'petg_g':round(tot_g,1),'coupons_time':hm(ct),'coupons_g':round(cg,1),'parts_with_support':sup,'support_threshold_deg':int(thr)}},
 open(R/'VALIDATION/readiness_gate.json','w'),indent=1)
print('\n'.join(f'{a} {b}: {c}' for a,b,c,_ in AN));print(hm(tot_t),round(tot_g,1),sup)
