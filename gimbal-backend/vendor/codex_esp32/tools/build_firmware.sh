#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -x .tools/arduino-cli ]; then
  exec .tools/arduino-cli compile --config-file .tools/arduino-cli.yaml --fqbn esp32:esp32:esp32 --warnings all --build-path .build/esp32 --output-dir firmware/releases firmware/OpticalTracker "$@"
fi
exec arduino-cli compile --fqbn esp32:esp32:esp32 --warnings all --build-path .build/esp32 --output-dir firmware/releases firmware/OpticalTracker "$@"
