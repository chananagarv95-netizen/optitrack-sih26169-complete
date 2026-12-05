# Assembly instructions — Design 2 FINAL REV-B (Claude) · `D2-FINAL-CLAUDE-REV-B`

Order matters: several fasteners are only reachable before the next part goes on. Tool corridors, nut-socket access and insertion paths below were checked in CAD at each step (VALIDATION/validation_results.json → H, J6). Nothing here has been assembled physically.

Tools: 2.5 mm hex key (M3), 3 mm hex key (M4), 5.5 mm and 7 mm spanners or sockets, a short (≤ 50 mm) 5.5 mm open-end spanner for the two lower tilt-ear nuts (reach them from below; the servo body blocks a socket), small Phillips (horn screws), stubby Phillips, side cutters, calipers, feeler C6.

Nuts: plain ISO 4032 everywhere (captive pockets are sized for 2.4 mm M3 and 3.2 mm M4 nuts) **except the trunnion core, which takes the DIN 985 nyloc**. Use removable thread-locker on plain-nut joints that see vibration. Do not put nylocs into the pockets.

## S1 base, pan servo, ear bolts

Stick the rubber feet on. Drop the pan MG996R into the base between the two seat blocks, ears flat on the seats, lead through the tunnel. Fit 4 × M3 × 45 from the top through the ear slots, seat blocks and base; washers and nuts under the base. Bench-clamp the base (M4 screws or C-clamps).

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| panear00 | M3x45 | Ø6.0 × 30 mm | clear | clear |
| panear01 | M3x45 | Ø6.0 × 30 mm | clear | clear |
| panear10 | M3x45 | Ø6.0 × 30 mm | clear | clear |
| panear11 | M3x45 | Ø6.0 × 30 mm | clear | clear |

## S2 pan horn, horn screw, pan horn adapter

Centre the pan servo electrically (1500 µs), power off. Press the round horn onto the spline, fit the factory horn screw. Put 08A on the horn and drive 4 × M2 self-tapping screws through its slots into horn holes (coupon C2 first). Put the three PTFE/HDPE pads into the post pockets.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| pan_horn_center | M3x8 | Ø6.0 × 30 mm | clear | captive |
| panhorn0 | M2x8 | Ø4.4 × 30 mm | clear | captive |
| panhorn1 | M2x8 | Ø4.4 × 30 mm | clear | captive |
| panhorn2 | M2x8 | Ø4.4 × 30 mm | clear | captive |
| panhorn3 | M2x8 | Ø4.4 × 30 mm | clear | captive |

## S3 deck onto the pan adapter; stop pin

Lower the deck onto 08A and fit 4 × M3 × 16 from the deck top (36 mm square), nuts under the adapter, snug only. Check the stack before tightening: nominally the horn face (z 53) + adapter (4) puts the deck underside at z 57, the same height as the pad tops. **If the deck does not touch all three pads** (gap at a pad), add PTFE/HDPE shim discs **under the pads** in the post pockets until all three touch. **If the pads hold the deck up so it lifts off the adapter** (gap between adapter and deck), add shims **between the horn and the adapter**. Never shim between horn and adapter to cure a gap at the pads — that lifts the deck further and leaves the servo carrying the load. Then tighten, and fit the pan stop pin (M3 × 35 from the top, washer + nut under the deck). Rotate by hand: the pin must meet the base towers at both ends.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| panadapt00 | M3x16 | Ø6.0 × 30 mm | clear | clear |
| panadapt01 | M3x16 | Ø6.0 × 30 mm | clear | clear |
| panadapt10 | M3x16 | Ø6.0 × 30 mm | clear | clear |
| panadapt11 | M3x16 | Ø6.0 × 30 mm | clear | clear |
| panstop | M3x35 | Ø6.0 × 30 mm | clear | clear |

## S4 uprights onto the deck (bolts from above, nuts captive in the deck)

Press an M3 nut into each of the 8 hex pockets under the deck (a strip of tape keeps them in). Stand 04 and 05 on the deck and bolt them down with 8 × M3 × 14 from above, washer under each head.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| leftfoot00 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| leftfoot01 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| leftfoot10 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| leftfoot11 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| rightfoot00 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| rightfoot01 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| rightfoot10 | M3x14 | Ø6.0 × 30 mm | clear | captive |
| rightfoot11 | M3x14 | Ø6.0 × 30 mm | clear | captive |

## S5 tilt servo into its upright, ear bolts

Slide the tilt MG996R into 04 from the inside (body through the window, ears on the web land). Fit 4 × M3 × 14 ear bolts (heads inside, nuts outside) - before the horn goes on, otherwise the upper two cannot be reached.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| tiltear00 | M3x14 | Ø6.0 × 30 mm | clear | R_tilt_servo |
| tiltear01 | M3x14 | Ø6.0 × 30 mm | clear | R_tilt_servo |
| tiltear10 | M3x14 | Ø6.0 × 30 mm | clear | R_tilt_servo |
| tiltear11 | M3x14 | Ø6.0 × 30 mm | clear | R_tilt_servo |

## S6 tilt horn pressed onto the spline (no screw yet)

Centre the tilt servo electrically, power off, press the tilt horn onto the spline (no screw yet).

## S7 bench: carrier + tilt adapter + trunnion

On the bench: put M3 nuts into the 4 hex pockets on the inside of the carrier driven plate (the lower camera-side one slides up its slot from underneath), then bolt 08B on with 4 × M3 × 12 from the adapter side. Bolt 07 trunnion to the passive plate with 2 × M3 × 14 (heads in the trunnion counterbores, washer + nut inside). Press 2 M3 nuts into the hanger-nut pockets on the outer (+x) face of the passive plate and tape them. Insert the M3 × 35 core bolt with a washer from inside the carrier through the plate and the trunnion (nut later).

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| cradle0 | M3x12 | Ø6.0 × 30 mm | clear | captive |
| cradle1 | M3x12 | Ø6.0 × 30 mm | clear | captive |
| cradle2 | M3x12 | Ø6.0 × 30 mm | clear | captive |
| cradle3 | M3x12 | Ø6.0 × 30 mm | clear | captive |
| trfl0 | M3x14 | Ø6.0 × 30 mm | clear | clear |
| trfl1 | M3x14 | Ø6.0 × 30 mm | clear | clear |
| stub_core | M3x35 | Ø6.0 × 30 mm | clear | clear |

## S8 carrier lowered in; horn screws; horn centre screw

Lower the carrier into the yoke from above: the trunnion journal drops into the U-slot of 05 while 08B lands flat on the tilt horn. Drive 4 × M2 horn screws through the carrier slots into the horn, then the factory horn screw through the centre hole (stubby screwdriver from inside the carrier).

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| tilt_horn_center | M3x8 | Ø6.0 × 30 mm | clear | captive |
| tilthorn0 | M2x8 | Ø4.4 × 30 mm | clear | captive |
| tilthorn1 | M2x8 | Ø4.4 × 30 mm | clear | captive |
| tilthorn2 | M2x8 | Ø4.4 × 30 mm | clear | captive |
| tilthorn3 | M2x8 | Ø4.4 × 30 mm | clear | captive |

## S9 bushing cartridge onto the journal; fender washer + DIN 985 nyloc

Press 2 M3 nuts to the bottom of the (deepened) hex pockets on the inside of 05. Slide 06 onto the journal from outboard so its sleeve enters the U-slot; fit 2 × M3 × 10. Rotate the tilt by hand and tighten the flange where it turns freely (it adjusts ±0.7 mm). Fit the Ø12 fender washer and the DIN 985 nyloc on the core bolt and tighten against the journal end (not against the bushing): the fender washer must sit 3.0 mm clear of the bushing flange and the tilt must still turn freely.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| bush0 | M3x10 | Ø6.0 × 30 mm | clear | captive |
| bush1 | M3x10 | Ø6.0 × 30 mm | clear | captive |

## S10 laser mount

Press 2 M3 nuts into the pockets under the carrier beam. Put the laser mount on the beam with 2 × M3 × 25. Thread two 2.5 mm cable ties through the 3.2 × 1.8 tunnels and over the laser. Yaw: slot (about ±6°). Pitch: shim under the front or rear edge of the base (≤ 3°).

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| laser0 | M3x25 | Ø6.0 × 30 mm | clear | captive |
| laser1 | M3x25 | Ø6.0 × 30 mm | clear | captive |

## S11 clamp adapter onto the carrier (captive nuts in the carrier)

Bolt 09 clamp adapter to the carrier passive plate with 2 × M3 × 16 into the captive nuts (heads in the counterbored slots on the jaw side). Start at the slot centre. Hanger X-shims (stacked M3 washers between hanger and carrier) move the phone in x: up to 2.4 mm with M3 × 16, 2.4–4 mm with M3 × 20.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| hanger0 | M3x16 | Ø6.0 × 30 mm | clear | captive |
| hanger1 | M3x16 | Ø6.0 × 30 mm | clear | captive |

## S12 anti-rotation shim hooked on the hanger

With the clamp dry-fitted on coupons C3A/C3B (or on 09/10), measure the gap between the hanger face and the flat outer face of the fixed jaw with feeler C6. Use the shim of that thickness (released: 2.0 mm). Hook shim 12 over the top of the hanger so it hangs flat on the hanger face.

## S13 existing clamp + backing plate + M4 + keying bolt

Measure the lug thickness t and pick the lengths from the BOM table (t 3–7: M4 × 20 and M3 × 20; t 7–12: M4 × 25 and M3 × 25). Put the M4 nut into the cheek pocket and the M3 nut into the keying pocket. Hold the clamp so its lug lies flat under the cheek and the fixed jaw sits against the shim. Add 10 below, drive the M4 SHCS (with washer) up from below and tighten firmly by hand without crushing the lug. Then fit the M3 keying bolt (with washer) from below and snug it — no more than ¼ turn after contact. Do not drill, cut or glue the clamp.

| Fastener | Size | Driver corridor | Blocked by | Nut socket (non-captive nuts) |
|---|---|---|---|---|
| clamp_m4 | M4x20 | Ø7.2 × 30 mm | clear | captive |
| clampkey | M3x20 | Ø6.0 × 30 mm | clear | captive |

## S14 phone, USB, cables, ESP32

Open the clamp, insert the phone camera side toward the carrier beam with the phone centre level with the tilt axis (the jaws grip about 15-53 mm above the phone bottom; keep them off the side buttons), close. Plug the right-angle USB-C. Route USB and laser leads as in render 13 through the tie loop at the carrier-plate edge, then the passive-upright and base ties. Check with a 2 mm hex key that the phone back is at least 2 mm from the carrier beam. Balance: loosen the two hanger bolts (clamp off) and move the adapter along its ±4 mm slot; every slot position keeps the 2 mm for hole offsets −8…+4 mm. Tie the ESP32 on the base platform; wire both servos to the external 5-6 V supply with a common ground.

## Checked insertion / removal paths

| Path | Result |
|---|---|
| pan servo lifts out of its seat (+z) | PASS (CAD) |
| tilt servo withdraws inboard through the upright window (+x) | PASS (CAD) |
| carrier sub-assembly lowers into the yoke from above (-z), stub into the U-slot | PASS (CAD) |
| bushing cartridge slides onto the journal from outboard (-x); captive nuts already in 05 | PASS (CAD) |
| laser mount lifts off (+z) after its 2 bolts (captive nuts stay in the beam) | PASS (CAD) |
| phone leaves toward the screen side (-y) once the clamp jaw is opened | PASS (CAD) |
| phone inserted from the screen side (+y) into the opened clamp | PASS (CAD) |
| clamp drops off the adapter (-z) then out (-y) after the M4, keying bolt and backing plate are removed | PASS (CAD) |
| USB-C plug unplugs (9 mm along the phone, > 6.65 mm USB-C mating depth) then leaves toward the screen side (30 mm), with the tilt at -30 deg | PASS (CAD) |
| anti-rotation shim slides off the hanger top toward the jaw side (-x) with the clamp removed | PASS (CAD) |
| clamp adapter slides over its full +/-4 mm y-slot on the two hanger bolts | PASS (CAD) |
| pan horn pressed onto the spline from above (-z) | PASS (CAD) |
| 08A lowered onto the pan horn (-z) | PASS (CAD) |
| tilt horn pressed onto the spline from inboard (-x) | PASS (CAD) |

## Before powering

- **No software limit is authorised by the CAD.** Commission at pan ±45° / tilt ±30°, then sweep each servo slowly from 1500 µs and record where it actually stops. TowerPro lists 159° total travel for this model, so ±90° may not exist on your units. Set each software limit at least 5° inside the smaller of the measured travel and the CAD hard stop.
- Mechanical hard stops (found in CAD): pan -100.0° / +100.0°, tilt -70.4° / +70.4°. They protect against hand rotation; never drive a servo into them or use them for homing.
- Rotate by hand through the whole range with cables attached before the first powered move; watch the USB and servo leads at the extremes (their motion is NOT VERIFIED in CAD).
