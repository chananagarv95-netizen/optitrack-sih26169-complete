#!/bin/bash
# render.sh IN.pptx OUTDIR : PowerPoint -> PDF -> PNG per slide (PyMuPDF)
set -e
IN="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; OUT="$2"; mkdir -p "$OUT"
PDF="${IN%.pptx}.pdf"
osascript <<OSA
tell application "Microsoft PowerPoint"
  set p to open POSIX file "$IN"
  delay 2
  save active presentation in (POSIX file "$PDF") as save as PDF
  close active presentation saving no
end tell
OSA
python3 - "$PDF" "$OUT" <<'PY'
import sys, fitz
d = fitz.open(sys.argv[1])
for i, pg in enumerate(d, 1):
    pg.get_pixmap(dpi=80).save(f"{sys.argv[2]}/slide{i}.png")
print(len(d), 'slides')
PY
