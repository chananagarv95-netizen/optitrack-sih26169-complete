#!/bin/bash
# Private GitHub backup of OptiTrack (SIH26169): copy the CURRENT version of every component from the project folder
# into the repo, leave out what GitHub cannot or must not hold, commit, push. Run it again any time to refresh:
#   bash ~/SIH-Optical-Tracking-Phase1/GITHUB-BACKUP/backup.sh "what changed"
# Left out on purpose:
#   installed / regenerable: node_modules, .next, dist, .venv, __pycache__, build caches, render folders, zips
#   too big for GitHub:      raw campaign logs (docs/**/*.json*, csv), benchmarks/, gimbal run videos (runs/*/annotated.mp4)
#   must stay on this Mac:   .env*, *.pem/*.key, .vercel, datasets/sealed-heldout (sealed test truth), links to the USB drive,
#                            ESP32 flash dumps (flash_backup_*.bin: the board's saved Wi-Fi settings area)
set -euo pipefail
ROOT=/Users/garvchanana/SIH-Optical-Tracking-Phase1
REPO=$ROOT/GITHUB-BACKUP/OptiTrack-SIH26169
MSG=${1:-"Backup $(date '+%Y-%m-%d %H:%M')"}
mkdir -p "$REPO"
X=(--exclude=node_modules --exclude=.next --exclude=dist --exclude=.venv --exclude=venv --exclude=__pycache__ --exclude=.git
   --exclude=.vercel --exclude='.env' --exclude='.env.*' --exclude='*.pem' --exclude='*.key' --exclude='*.pyc' --exclude=.DS_Store
   --exclude='*.tsbuildinfo' --exclude=.backend --exclude=.build --exclude=.pytest_cache --exclude=.mypy_cache --exclude='*.zip' --exclude='*.bak*' --exclude='*.before*' --exclude='flash_backup_*.bin')
sync() { rsync -a --no-links --delete --delete-excluded "${X[@]}" "$@"; }

WEB=$ROOT/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE5-GIMBAL-LAUNCH
sync --exclude=/docs --exclude=/benchmarks --exclude=/datasets/sealed-heldout "$WEB/" "$REPO/web/"
rsync -a --no-links --delete --delete-excluded --prune-empty-dirs --include='*/' --include='*.md' --include='*.png' --include='*.svg' \
      --include='*.pdf' --exclude='*' "$WEB/docs/" "$REPO/web/docs/"                         # reports + figures, not raw logs
P6=$ROOT/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE6-20261004                                   # Phase 6 = the same app + its final reports
rsync -a --no-links --ignore-existing --prune-empty-dirs --include='*/' --include='*.md' --include='*.png' --include='*.svg' \
      --include='*.pdf' --exclude='*' "$P6/docs/" "$REPO/web/docs/"
rsync -a --no-links --ignore-existing "$P6/scripts/phase6/" "$REPO/web/scripts/phase6/"

GB=$ROOT/OPTITRACK-FINAL-GIMBAL/software
sync --exclude=/runs "$GB/" "$REPO/gimbal-backend/"
rsync -a --delete --delete-excluded --prune-empty-dirs --include='*/' --include='run.json' --include='summary.json' \
      --include='operator_log.json' --exclude='*' "$GB/runs/" "$REPO/gimbal-backend/runs/"     # run records, not videos

sync "$ROOT/GIMBAL-LAUNCHER/" "$REPO/launcher/"
sync "$ROOT/FINAL-DESIGN-2-PRODUCTION-CLAUDE/" "$REPO/cad/"
sync --exclude='render_*' --exclude='photos_sheet.png' "$ROOT/SIH-PPT-2026/" "$REPO/presentation/"
sync "$ROOT/DARKHORSE-RESEARCH-2026-09-29/" "$REPO/research/fsoc-research/"
sync "$ROOT/Phase2-Architecture/" "$REPO/research/architecture-study/"
sync "$ROOT/Phase3-PreCAD-Feasibility-Claude/" "$REPO/research/precad-feasibility/"

mkdir -p "$REPO/tools" && cp "$0" "$REPO/tools/backup.sh"                                     # the script travels with the backup
cd "$REPO"
# safety checks before anything leaves the Mac
big=$(find . -path ./.git -prune -o -type f -size +95M -print)
[ -z "$big" ] || { echo "STOP: files over 95 MB (GitHub limit 100 MB):"; echo "$big"; exit 1; }
leak=$(rg -l --hidden -g '!.git' -e 'gh[opsu]_[A-Za-z0-9]{30,}' -e 'sk-[A-Za-z0-9]{32,}' -e 'AKIA[0-9A-Z]{16}' \
       -e '-----BEGIN [A-Z ]*PRIVATE KEY-----' -e 'xox[bp]-[0-9A-Za-z-]{20,}' . 2>/dev/null || true)
[ -z "$leak" ] || { echo "STOP: possible secrets in:"; echo "$leak"; exit 1; }
[ ! -e web/datasets/sealed-heldout ] || { echo "STOP: sealed test data present"; exit 1; }

[ -z "${STAGE_ONLY:-}" ] || { echo "Staged only (STAGE_ONLY set): $(du -sh . | cut -f1)"; exit 0; }
[ -d .git ] || { git init -q -b main; }
git add -A && git add -f gimbal-backend/runs           # the run records; the folder's own .gitignore skips runs/
git diff --cached --quiet && { echo "Nothing changed since the last backup."; exit 0; }
git commit -q -m "$MSG"
if git remote get-url origin >/dev/null 2>&1; then git push -q origin main; else echo "Committed locally; no remote yet."; fi
echo "Backup done: $(git log -1 --format='%h %s')  ($(du -sh .git | cut -f1) in .git)"
