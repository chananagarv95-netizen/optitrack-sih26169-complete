#!/bin/bash
# macOS double-click launcher for OptiTrack. Opens a Terminal, starts the backend
# and dashboard, and opens http://127.0.0.1:3017/dashboard. Close the window or
# press Ctrl-C to stop.
cd "$(dirname "$0")/.." || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js >= 20 is required: https://nodejs.org (tested with 24.13.1)"; read -r -p "Press Enter to close"; exit 1
fi
node packaging/optitrack-launch.mjs "$@"
