# Bill of materials — Design 2 FINAL REV-B (Claude) · `D2-FINAL-CLAUDE-REV-B`

Generated from the assembly manifest (46 modelled fasteners) and slicer results.

| Category | Spec | Item | Qty | Material | Mass / filament | Used for |
|---|---|---|---|---|---|---|
| Printed | see PRINT_SETTINGS.md | 01_BASE | 1 | PETG | 119.8 g | Bench base; carries the pan servo on its ears and the pan deck on three low-friction pads |
| Printed | see PRINT_SETTINGS.md | 08A_HORN_ADAPTER_PAN | 1 | PETG | 8.9 g | Bolts the deck to the purchased horn; never a printed spline |
| Printed | see PRINT_SETTINGS.md | 02_PAN_DECK | 1 | PETG | 66.7 g | Pan-moving structure; pad track r 41-55 kept continuous |
| Printed | see PRINT_SETTINGS.md | 04_TILT_SERVO_UPRIGHT | 1 | PETG | 43.6 g | Holds the tilt MG996R by its ears; short load path to the deck |
| Printed | see PRINT_SETTINGS.md | 08B_HORN_ADAPTER_TILT | 1 | PETG | 8.9 g | Bolts the tilt carrier to the purchased horn |
| Printed | see PRINT_SETTINGS.md | 03_TILT_CARRIER | 1 | PETG | 58.6 g | Carries the tilt torque from the horn to the clamp adapter and the payload weight to both tilt supports |
| Printed | see PRINT_SETTINGS.md | 07_TRUNNION | 1 | PETG | 6.3 g | Passive-side tilt journal: the carrier is a beam on two supports, so the servo output shaft is not the only bearing |
| Printed | see PRINT_SETTINGS.md | 05_PASSIVE_UPRIGHT | 1 | PETG | 52.4 g | Carries the passive tilt bushing load into the deck; hard stops for tilt |
| Printed | see PRINT_SETTINGS.md | 06_BUSHING_CARTRIDGE | 1 | PETG | 4.1 g | Passive tilt bearing; replace when worn |
| Printed | see PRINT_SETTINGS.md | 09_CLAMP_ADAPTER | 1 | PETG | 12.9 g | Holds the existing phone clamp by its Ø4 lug hole, clamping the lug faces between two broad plates; no load on the 0.75 mm edge strip |
| Printed | see PRINT_SETTINGS.md | 10_CLAMP_BACKING_PLATE | 1 | PETG | 4.7 g | Spreads the M4 clamping load over the lug face; the keying bolt stops it turning about the M4 |
| Printed | see PRINT_SETTINGS.md | 12_CLAMP_ANTIROTATION_SHIM | 1 | PETG | 1.9 g | REV-B (D04): positive stop against the clamp turning about the M4 - the flat outer face of the fixed jaw bears on it on both sides of the hole |
| Printed | see PRINT_SETTINGS.md | 11_LASER_MOUNT | 1 | PETG | 4.7 g | Holds the laser parallel to the camera axis; removable with 2 bolts |
| Printed (test) | fit coupon | C1_MG996R_EAR_AND_CASE_COUPON | 1 | PETG | 5.4 g | Both servos: case drops into the window with the ears flat; M3 bolts pass all four ear slots |
| Printed (test) | fit coupon | C2_HORN_ADAPTER_COUPON | 1 | PETG | 7.5 g | Both supplied horns: 4 horn screws through the slots into horn holes, centre screw reachable through Ø8, no bottoming; if the horn pattern differs, set horn_screw_axes_deg / slot radii and regenerate |
| Printed (test) | fit coupon | C3A_CLAMP_ADAPTER_COUPON | 1 | PETG | 11.1 g | REAL clamp: M4 through the measured Ø4 hole, captive nut, lug clamped face-to-face; measure lug thickness t, hole-to-phone-back offset and the jaw-face gap (C6) |
| Printed (test) | fit coupon | C3B_CLAMP_BACKING_COUPON | 1 | PETG | 3.8 g | Pairs with C3A: two-plate lug clamp with the keying bolt; check no rotation / slip by hand with the phone installed and restrained |
| Printed (test) | fit coupon | C4A_PIVOT_BORE_COUPON | 1 | PETG | 2.0 g | Pair with C4B on an M3 core: journal turns freely over the full 9 mm without rocking |
| Printed (test) | fit coupon | C4B_PIVOT_JOURNAL_COUPON | 1 | PETG | 1.8 g | Pair with C4A; with M3 + washers + DIN 985 nyloc confirm the nut locks without clamping the bore |
| Printed (test) | fit coupon | C5_HOLE_AND_NUT_GAUGE | 1 | PETG | 4.1 g | Calibrate hole shrinkage before printing the main parts |
| Printed (test) | fit coupon | C6_CLAMP_GAP_FEELER | 1 | PETG | 1.7 g | With the real clamp on C3A/C3B (or 09/10): thickest step that slides between the hanger face and the fixed-jaw face = shim 12 thickness |
| Purchased | or the screws supplied with the horn | M2 x 8 self-tapping pan head | 8 | steel |  | panhorn, tilthorn |
| Purchased | supplied with each MG996R | Horn retaining screw (factory; thread not assumed) | 2 | steel |  | pan_horn_center, tilt_horn_center |
| Hardware | ISO 4762 socket head cap screw | M3 x 10 | 2 | steel 8.8 / A2 |  | bush |
| Hardware | ISO 4762 socket head cap screw | M3 x 12 | 4 | steel 8.8 / A2 |  | cradle |
| Hardware | ISO 4762 socket head cap screw | M3 x 14 | 14 | steel 8.8 / A2 |  | leftfoot, rightfoot, tiltear, trfl |
| Hardware | ISO 4762 socket head cap screw | M3 x 16 | 6 | steel 8.8 / A2 |  | hanger, panadapt |
| Hardware | ISO 4762 socket head cap screw | M3 x 20 | 1 | steel 8.8 / A2 |  | clampkey |
| Hardware | ISO 4762 socket head cap screw | M3 x 25 | 2 | steel 8.8 / A2 |  | laser |
| Hardware | ISO 4762 socket head cap screw | M3 x 35 | 1 | steel 8.8 / A2 |  | panstop |
| Hardware | ISO 4762 socket head cap screw | M3 x 35 | 1 | steel 8.8 / A2 |  | stub_core |
| Hardware | ISO 4762 socket head cap screw | M3 x 45 | 4 | steel 8.8 / A2 |  | panear |
| Hardware | ISO 4762 socket head cap screw | M4 x 20 | 1 | steel 8.8 / A2 |  | clamp_m |
| Hardware | DIN 985 nylon-insert lock nut (4.0 mm high) | M3 nyloc | 1 | steel |  | trunnion core bolt only |
| Hardware | ISO 4032 plain hex nut (2.4 / 3.2 mm high) - do NOT substitute nylocs in pockets | M3 nut | 34 | steel |  | all other joints (captive pockets and external) |
| Hardware | ISO 4032 plain hex nut (2.4 / 3.2 mm high) - do NOT substitute nylocs in pockets | M4 nut | 1 | steel |  | all other joints (captive pockets and external) |
| Hardware | ISO 7089 / DIN 125 washer | M2 washer | 0 | steel |  | under heads/nuts as modelled |
| Hardware | ISO 7089 / DIN 125 washer | M3 washer | 46 | steel |  | under heads/nuts as modelled |
| Hardware | M3 fender (penny) washer 3.2 x 12 x 1.0 | M3 x 12 fender washer | 1 | steel |  | trunnion journal end (axial capture) |
| Hardware | ISO 7089 / DIN 125 washer | M4 washer | 1 | steel |  | under heads/nuts as modelled |
| Hardware | thread-locker | Medium-strength removable (blue) thread-locker | 1 |  |  | on plain-nut joints that see vibration: horn-adapter, cradle, trunnion-flange, upright-foot and ear screws |
| Hardware | spare kit | M3 x 20 (2), M3 x 25 (1), M4 x 25 (1), extra M3 washers (10) | 1 | steel |  | M4/keying bolt for lug 7-12 mm; hanger bolts with 2.4-4 mm X-shims; X-shim washers |
| Purchased | servo | MG996R metal-gear servo with round horn | 2 |  | 55 g each (PUBLISHED) | pan + tilt |
| Purchased | controller | ESP32 dev board | 1 |  |  | on the base platform, 2 cable ties |
| Purchased | power | External 5-6 V servo supply, >= 3 A (5 A recommended) | 1 |  |  | common ground with ESP32; never power servos from the ESP32 3.3 V/USB rail |
| Existing | phone clamp | Existing spring phone clamp (55-78 mm) | 1 |  | mass NOT MEASURED (35 g assumed) | held by its Ø4 lug; not drilled, cut or glued |
| Existing | phone | Realme P3 5G (reference, 194 g PUBLISHED) | 1 |  |  |  |
| Purchased | laser | Laser module Ø6 x 22 mm (ESTIMATED envelope) | 1 |  |  | 11_LASER_MOUNT |
| Purchased | cable | Right-angle USB-C data cable | 1 |  |  | phone to PC; service loops per render 13 |
| Purchased | pads | PTFE or HDPE sheet 1 mm, cut 3 x Ø14 discs (+ spares for shimming) | 3 | PTFE/HDPE |  | pan thrust pads in the base post pockets |
| Purchased | feet | Rubber feet Ø14 x 8 (or adhesive bumpers) | 4 | rubber |  | base corners |
| Purchased | ties | Cable ties 2.5 x 100 mm | 10 | nylon |  | laser (2, through the 3.2 x 1.8 tunnels), ESP32 (2), cable anchors (3), spare |
| Purchased | bench | M4 screws into the bench or 2 small C-clamps | 4 |  |  | base restraint (recommended) |
| Purchased | wiring | Servo extension leads / Dupont wiring, 22 AWG power leads | 1 |  |  |  |

Printed total: 13 parts, 394 g PETG (+ 8 coupons, 37 g).

## Length tables for the parts the model cannot know yet

| Joint | Condition | Screw | Extra | Thread past nut (CAD) |
|---|---|---|---|---|
| M4 clamp bolt (1 × M4 washer under the head) | lug t 3–7 mm | M4 × 20 | — | 5.4 mm at t 3; 2.4 mm at t 6; 1.4 mm at t 7 |
| M4 clamp bolt | lug t 7–12 mm | M4 × 25 | — | 1.4 mm at t 12 |
| M3 keying bolt (1 × M3 washer) | lug t 3–7 / 7–12 mm | M3 × 20 / M3 × 25 | snug only | ≥ 1.7 mm |
| M3 hanger bolts (nut captive in the carrier) | X-shim 0–2.4 mm | M3 × 16 | shim = stacked M3 washers | 1.0 mm at 2.4 |
| M3 hanger bolts | X-shim 2.4–4 mm | M3 × 20 | — | 3.4 mm at 4 |
| Trunnion core | fixed | M3 × 35 + Ø12 fender washer + DIN 985 | — | 3.5 mm past the 4.0 mm nyloc |

The lug thickness is NOT MEASURED: measure it on coupon C3A/C3B before choosing. Minimum thread past any nut in the whole configuration sweep (J1): 1.0 mm.
