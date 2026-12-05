# Preservation snapshot — before the final productization pass (2026-09-30)

Everything below existed **before** the productization changes and can be restored exactly.

| Item | Value |
|---|---|
| Web app git commit | `b3b371ebe1ae6c6948f6ce49c4cb6dc3a7b4be17` (branch `darkhorse/runtime-bridge`), tag **`pre-productization-20260930`** |
| Hardware backend git commit | `6ccf652f3d07c2379e7ea6edfa05b500b610d413` (`OPTITRACK-REAL-CAMERA-IMPL/software`), tag **`pre-productization-20260930`** |
| Production deployment before the pass | `optitrack-red-demo-iekldumym-garv-saarthi.vercel.app` (project `optitrack-red-demo`, team `garv-saarthi`) |
| Vendored Darkhorse runtime | `runtime_sha256 d337b9a98e510b2b669469f0c49cd5aa9ed64b94890c71c3b7ef2f163cac14d0` |
| Framework | next 16.2.9, react 19.2.4, three ^0.184.0, node v24.13.1 |

**Build configuration** (`vercel.json`): `buildCommand: npm run build -- --webpack`.

**Feature flags:** `NEXT_PUBLIC_FSOC_HOSTED=1` must be set at build time for the hosted site. Deploy with `vercel deploy --prod --build-env NEXT_PUBLIC_FSOC_HOSTED=1 --env NEXT_PUBLIC_FSOC_HOSTED=1`. A plain *promote* rebuilt without it once, and the site came out in local-backend mode.

**Preserved, not modified by this pass:**
- the baseline tracker (bit-identical 12/12);
- Darkhorse Tier-1 (`OPTITRACK_DARKHORSE_TIER1_RELEASE.zip`) and the search-planner release (`OPTITRACK_DARKHORSE_SEARCH_PLANNER_RELEASE.zip`, not promoted);
- the real-camera implementation (tag above);
- the ESP32 firmware (`SOFTWARE-CODEX/`; the cardboard board runs its own test firmware);
- the CAD releases (`FINAL-DESIGN-2*`);
- the sealed held-out recordings (`datasets/sealed-heldout/`, never opened by this pass).

**Restoring:**
- the site: `vercel promote optitrack-red-demo-iekldumym-garv-saarthi.vercel.app`, or redeploy tag `pre-productization-20260930` with the hosted flag;
- the code: `git checkout pre-productization-20260930`.
