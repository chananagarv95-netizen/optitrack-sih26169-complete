# Packaging (DEL-01)

| Artefact | What it is | Status |
|---|---|---|
| `optitrack-launch.mjs` | One command: checks Node ≥ 20, dependencies and FFmpeg, then builds and starts the backend and dashboard and opens it | TESTED on macOS 26 (Apple M2, Node 24.13.1) |
| `OptiTrack.command` | macOS double-click wrapper for the launcher | TESTED on macOS |
| Linux / Windows launch | Same Node launcher; the opener uses `xdg-open` / `start` | NOT TESTED |
| Self-contained binary (bundled Node, no install) | — | NOT BUILT |

DEL-01 asks for a standalone executable application. This is a launcher, not a bundled binary: Node.js must be installed and `npm ci` run once. So DEL-01 is **PARTIAL**, not PASS.

The upgrade path is an Electron or Tauri shell around the same backend and dashboard, or Node SEA for the backend. Neither is attempted here: that needs a large new dependency and platform testing this phase did not have.

The clean-install check (fresh copy of the release source + `npm ci` + test suite) is recorded in `DARKHORSE_IMPLEMENTATION_REPORT.md`.
