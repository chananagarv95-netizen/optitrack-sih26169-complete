# SIH26169 idea deck — sources for every number

Files: `OptiTrack_SIH26169_Presentation.pptx` (editable) and `.pdf` (the format SIH accepts). Rebuild: `python3 charts.py` (venv python), `python3 build.py`, `./render.sh OptiTrack_SIH26169_Presentation.pptx render_vN`.

| Claim on the slides | Source |
|---|---|
| PS ID, title, ISRO/DoS, Software, themes, parameters | `~/Downloads/OptiTrack_Mentor_Research_Evidence_2026-09-23/SIH26169-additional.pdf` |
| 100 % vs 33 % / 61 % true detections at ±10 / ±5 px jitter | `DARKHORSE-TIER1-IMPL/optitrack-web-PHASE6-20261004/docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md`, DIST table (virtual engine) |
| 0.03 s vs 0.57 s relock after a 2 s outage; reacquired ≤ 1 s at a 1 s occlusion: 100 % vs 0 % | same report, occlusion table |
| 30 Hz: 1,800 / 1,800 frames; 22.4–52.1 FPS in 80 runs | `docs/PHASE6_FINAL_STATUS.md` §A |
| 2,000 / 2,000 held-out runs re-verified, 0 differences; fast centring −0.52 s, +4.6 pp, 0 added false locks | `docs/PHASE6_FINAL_STATUS.md` §B |
| 0 wrong-target locks | `docs/PHASE4B_BASELINE_CAPABILITY_MAP.md` (CGT row) |
| 77 PS rows traced | `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` |
| Real gimbal: 30 fps camera, ~120 ms capture-to-Mac, 27 ms serial, still dot ~0.2° pan | `OPTITRACK-FINAL-GIMBAL/software/docs/FINAL_GIMBAL_TRACKING_TUNING.md` |
| Real tracking frame | `runs/phone-20261004-201629/annotated.mp4` at 160.2 s (TRACK) |
| References | `docs/FINAL_FSOC_RESEARCH_SYNTHESIS.md` §1 (verified DOIs) |
| Multi-beacon with target designation | `optitrack-web-PHASE4D-MB` (being merged into the deployed site) |

## v2 deck (`build_v2.py` → `OptiTrack_SIH26169_Presentation_v2.pptx/.pdf`) — added sources
| Claim / asset | Source |
|---|---|
| Real gimbal photos | `~/Downloads/WhatsApp Image 2026-10-04 at 03.29.07.jpeg` (front, ESP32 visible) → `assets/gimbal_front.jpg`; `… 03.29.31.jpeg` (rear, phone camera) → `assets/gimbal_rear.jpg` |
| Theme "Smart Automation, Space Technology" | PS document (`SIH26169-additional.pdf`) — confirm against the portal's registered theme |
| ≈ 120 ms capture → host, 27 ms serial p50, 30 fps, ≈ 0.2° pan hold (beacon at rest), pan ±20° / tilt ±12° | `OPTITRACK-FINAL-GIMBAL/software/docs/FINAL_GIMBAL_TRACKING_TUNING.md`, `evidence/final-gimbal/S4/save_centre.json` |
| Random-start acquisition ≤ 2 s coverage-limited | `docs/PHASE6_FINAL_STATUS.md` §A (R16) |
| Research frontier items | `docs/FINAL_FSOC_RESEARCH_SYNTHESIS.md` §12, `optitrack-web/docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` (Farid–Hranilovic γ) |
| Farid & Hranilovic DOI, Bar-Shalom book | `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md` (V-full), `PHYSICS_INFORMED_FSOC_RESEARCH.md` ref 23 |
