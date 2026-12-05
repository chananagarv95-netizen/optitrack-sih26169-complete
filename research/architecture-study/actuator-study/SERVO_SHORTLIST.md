# Servo shortlist and evidence

**Engineering screening, 27 September 2026. No purchase or hardware selection.** Manufacturer specifications are distinguished below from estimated capability and missing information. “Not published” means not found in the cited material, not that the actuator has zero capacity.

The useful classes are a budget high-speed serial servo, a programmable RC servo for tilt, and a robot servo with more complete feedback/support data. None is qualified yet for continuous 300°/s tracking. The identical-envelope A/C1 recalculations are in [ACTUATOR_REQUIREMENTS.md](ACTUATOR_REQUIREMENTS.md).

## Motion and electrical shortlist

Torque conversion: 1 kgf·cm = 0.0980665 N·m. No-load speed is an upper limit, not loaded tracking speed. The pan travel assumption is 240° total; tilt is 120° total.

| Model / class | Voltage used for screen; operating range | Published torque at screen voltage | No-load speed | Travel / axis eligibility | Published size; mass |
| --- | --- | --- | --- | --- | --- |
| Waveshare ST3215-HS, budget serial | 12 V; 6–12.6 V | Advertised 20 kg·cm ≈1.961 N·m; page does not establish a continuous rating | 106 rpm ≈636°/s; 0.094 s/60° | 360° position mode; pan and tilt candidates | 45.22 ×24.72 ×35 mm body envelope; 68 g listing weight, bare mass uncertain |
| Hitec D954SW, programmable RC/coreless | 7.4 V; 3.5–8.4 V | Stall 29 kgf·cm =2.844 N·m | 500°/s; 0.12 s/60° | Default ±60°, programmable maximum 175° total; tilt candidate, insufficient direct pan travel | 40 ×20 ×37 mm; 66 g excluding horn, v2.2 |
| ROBOTIS XC430-T150BB-T, ball-bearing serial | 12 V; 6.5–14.8 V | Stall 1.6 N·m | 106 rpm =636°/s | 360° position / extended position; pan and tilt candidates | 28.5 ×46.5 ×34 mm; 65 g |
| ROBOTIS XC430-W150-T, bushing comparison | 12 V; 6.5–14.8 V | Stall 1.6 N·m | 106 rpm =636°/s | Same travel class; structural uncertainty greater than BB version | Same published envelope and 65 g |
| ROBOTIS XM430-W210-T/R, premium engineering benchmark | 12 V; 10–14.8 V | Stall 3.0 N·m | 77 rpm =462°/s | 360° / extended position; pan and tilt candidates | 28.5 ×46.5 ×34 mm; 82 g |

Sources: [Waveshare HS product](https://www.waveshare.com/st3215-hs-servo-motor.htm) and [HS wiki](https://www.waveshare.com/wiki/ST3215-HS_Servo_Motor); [Hitec v2.2 datasheet](https://www.hiteccs.com/public/uploads/data_sheet/HRC_D954SW_Specsheetv2.2_102-1729877827.pdf); ROBOTIS manuals for [XC430-T150BB](https://emanual.robotis.com/docs/en/dxl/x/xc430-t150bb/), [XC430-W150](https://emanual.robotis.com/docs/en/dxl/x/xc430-w150/) and [XM430-W210](https://emanual.robotis.com/docs/en/dxl/x/xm430-w210/).

Hitec’s older sheet/product listings can show 65 g; this study uses the explicitly versioned v2.2 figure, 66 g. Waveshare’s 68 g listing could include supplied accessories or packing. The calculation conservatively allocates all 68 g to the case and retains the common horn allocation separately. It is not a measured bare mass. Do not silently substitute an ordinary STS3215 or a different gearing/voltage variant for ST3215-HS.

## Output support and precision evidence

| Model | Spline / output interface | Shaft root / bearing journal diameter | Output support information | Allowable radial / axial load | Mechanical backlash |
| --- | --- | --- | --- | --- | --- |
| ST3215-HS | Supplied circular bolt-on horn; exact underlying spline not verified for HS | Not published in reviewed HS sources | Exact internal bearing count, arrangement and span not established | Not published / not published | Not published for HS; encoder resolution is not backlash |
| D954SW | 25 teeth, nominal Ø6 mm spline | Root and journals not specified; Ø6 is spline outside diameter | Two ball bearings; their spacing/load allocation not specified | Not published / not published | Maximum 0.5° gear backlash |
| XC430-T150BB | Manufacturer HN11-N101 horn; keep actuator-specific | Not established from reviewed material | Metal ball bearings replace plastic bushings; count/span not quantified | Manufacturer shop explicitly lists NA / NA | NA in manufacturer shop |
| XC430-W150 | HN11-N101 family | Not established | Plastic-bushing version; do not assign BB stiffness to it | Not published / not published | Not published in reviewed manual |
| XM430-W210 | HN12-N101 manufacturer horn; not an assumed RC 25T interchange | Root/journals not established | Output supported internally; exact bearing arrangement/span not established here | 40 N at 10 mm from horn / 20 N | 15 arcmin =0.25° |

The BB-versus-bushing distinction and NA entries are explicit in [ROBOTIS XC430-T150BB product information](https://robotis.us/products/dynamixel-xc430-t150bb-t). XM limits use **N**, as shown in its [technical manual](https://emanual.robotis.com/docs/en/dxl/x/xm430-w210/); the current US storefront incorrectly labels load fields “Nm”. Horn families are supported by [ROBOTIS HN12 documentation](https://en.robotis.com/shop_en/item.php?it_id=903-0238-000) and the [compatibility table](https://robotis.com/shop/compatibility_table_export_only.php).

The named HN12 rear idler accessory uses a plastic bearing and sits behind the actuator. It is not the C1 bearing across the phone and is not evidence for the actuator’s internal output-bearing construction. See [manufacturer idler description](https://en.robotis.com/shop_en/item.php?it_id=903-0240-000).

Darkhorse needs a **combined-load acceptance envelope**, not just a radial number. The modeled A tilt design load is about 6.76 N radial, 1.41 N axial and 0.459 N·m bending at the baseline first-support plane; realistic D954SW stack raises bending to about 0.492 N·m. C1 reduces the corresponding modeled moments to about 0.117–0.133 N·m. Those are requirements, not ratings. Compare moments at matching reference planes: the 40 N ×10 mm XM figure corresponds to a 0.400 N·m horn-plane reference moment, not directly to a first-bearing-plane rating. See [load analysis](DARKHORSE_LOAD_ANALYSIS.md) for the actual horn-plane demand and uncertainty. XM’s published loads improve the evidence, but do not by themselves qualify A’s overhang, fatigue or simultaneous axial/radial duty.

## Thermal and loaded-speed evidence

| Model | Continuous-duty information actually available | What remains to establish |
| --- | --- | --- |
| ST3215-HS | 2.4 A locked-rotor and 240 mA no-load current listed; no validated continuous torque-speed/temperature map found | Temperature limit/protection for this exact revision, sustained loaded speed, hot torque, shaft stiffness, life and actual bare mass |
| D954SW | Peak-efficiency torque at 7.4 V is 5.8 kgf·cm ≈0.569 N·m; **not a continuous rating**. −20…60°C operating environment; maximum supply voltage recommended only briefly | Thermal duty at 7.4 V, loaded speed/acceleration, acceptable output moment and actual powered stiffness |
| XC430-T150BB / W150 | Temperature feedback and shutdown settings. Store’s 0.32 N·m “estimated rated torque” is explicitly **20% of stall**, not a thermal test result | Continuous capability at 300°/s and repeated reversals, calibrated load/current relationship, support limits and backlash |
| XM430-W210 | Current/temperature feedback, current control and current-based position mode. Store estimates 0.6 N·m continuous from **20% of stall** | Thermal equilibrium under our cycle, compliance/combined-load duty and actuator-internal inertia |

Thermal sources: [Waveshare product](https://www.waveshare.com/st3215-hs-servo-motor.htm), [Hitec datasheet](https://www.hiteccs.com/public/uploads/data_sheet/HRC_D954SW_Specsheetv2.2_102-1729877827.pdf), [XC430 BB store disclosure](https://robotis.us/products/dynamixel-xc430-t150bb-t), [XM store disclosure](https://robotis.us/products/dynamixel-xm430-w210-t). Ambient operating limits and shutdown temperatures are not continuous torque ratings. Do not operate at a shutdown threshold as a normal thermal target.

The [XM manufacturer performance graph](https://emanual.robotis.com/assets/images/dxl/x/xm430_w210_performance_graph.jpg) gives roughly **0.8 N·m at 50 rpm =300°/s** by visual reading (about ±0.1 N·m reading uncertainty). The image does not itself label test voltage or thermal duty. This is better screening evidence than a stall/no-load straight line, but is not a guaranteed hot continuous point. Confirm conditions before using it as a specification.

For the other shortlisted models, no adequate measured loaded curve was found in the reviewed sources. Their no-load/target speed ratios are 2.12 for HS/XC and 1.67 for D954SW. Those show room to investigate, not achieved tracking speed. A hypothetical linear motor curve is not used to declare any candidate qualified.

## Models examined but not advanced for this direct-drive target

| Model | Evidence | Reason |
| --- | --- | --- |
| FEETECH STS3215, original 7.4 V, 1:345 A/0 revision | 19.5 kgf·cm stall, 5 kgf·cm rated load, 52 rpm/312°/s no load; 55±1 g; 45.2 ×24.7 ×35 mm; 25T/Ø5.9; ball bearings, unspecified span; ≤0.5° backlash; no radial/axial rating | Only 4% no-load speed headroom at 300°/s. Published rated load is not a 300°/s continuous rating. It cannot be accepted without a curve demonstrating the operating point |
| ROBOTIS XH430-W350 | 30 rpm/180°/s at 12 V; 37 rpm/222°/s at 14.8 V | Fails the required speed even without load. Retained solely as reference actuator / structural engineering benchmark |
| Savox SB-2290SG | At 7.4 V: 55 kg·cm, 0.13 s/60°; 81 g, 40.3 ×20.2 ×38.7 mm; 25T/Ø6, three ball bearings; ~130° maximum travel | Direct pan travel insufficient; only about 5° tilt end margin per side. Radial/axial limits, backlash and continuous thermal rating not established. Extra advertised torque does not resolve those gaps |

Sources: [FEETECH original A/0 datasheet](https://www.feetechrc.com/Data/feetechrc/upload/file/20200611/6372749961523760249976542.pdf), [ROBOTIS official model comparison](https://emanual.robotis.com/docs/en/dxl/x/xm430-w210/#xh430), [Savox official full specification](https://www.teamsavox.com/product/sb-2290sg/). The FEETECH life statement concerns >100,000 cycles of 60° in 0.25 s each way, with 0.5 s dwell each way at one-fifth stall load. That differs from the requested continuous high-speed cycle. Its 70°C overtemperature shutdown is protection, not a normal duty guarantee. None of these old-revision details is transferred to the Waveshare HS model.

## Cost, interface and next evidence

Observed manufacturer listing prices provide scale only: Waveshare HS **US$21.99**, Hitec D954SW **US$114.99**, ROBOTIS XC430-T150BB **US$137.89**, XM430-W210 **US$310.39** per actuator. These exclude Indian shipping/tax, power hardware and local availability. Prices checked 27 September 2026 from the linked [Waveshare](https://www.waveshare.com/st3215-hs-servo-motor.htm), [Hitec catalog](https://www.hiteccs.com/actuators/products?servo_ids=1&sort=0&spec_filters=6-31), [XC](https://robotis.us/products/dynamixel-xc430-t150bb-t) and [XM](https://robotis.us/products/dynamixel-xm430-w210-t) listings. Premium models remain engineering benchmarks; nothing commits the project to them.

All candidates are integrated servos. No external BLDC controller, harmonic drive, belt reduction or added encoder is proposed. Pan and tilt may eventually use different models after separate qualification, but every architecture comparison here uses matched actuator assumptions. An RC tilt plus serial pan is possible; dual supply rails and different control interfaces add integration cost. Using one serial model on both axes may simplify the ESP32 interface, subject to mechanical/thermal evidence.

Before selection, obtain the exact model/revision, supply and travel specification; shaft/horn drawing; permissible combined loads versus overhang; internal support arrangement; torque-speed curve with test conditions; thermal duty; reflected inertia; and measured backlash/stiffness. No supplier messages were sent. Where manufacturers cannot supply the data, use the staged bench test in [C1_LOAD_ANALYSIS.md](C1_LOAD_ANALYSIS.md) and explicitly retain the uncertainty.
