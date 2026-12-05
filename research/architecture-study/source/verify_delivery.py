"""Read-only preservation checks; writes its result only to this local iteration.

This verifies delivery integrity, not mechanical performance or CAD clearance.
"""
from pathlib import Path
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from PIL import Image

PHASE = Path(__file__).resolve().parents[1]
ROOT = PHASE.parent
assert ROOT == Path('/Users/garvchanana/SIH-Optical-Tracking-Phase1')
manifest = json.loads((ROOT / 'WORKSPACE_MANIFEST.json').read_text())
SOURCE = Path(manifest['source'])
errors = []

def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()

def check_snapshot(base, exact=False):
    checked = 0
    expected = manifest['source_inventory']
    for rel, entry in expected.items():
        p = base / rel
        if entry['type'] == 'directory':
            if not p.is_dir() or p.is_symlink():
                errors.append(f'Directory mismatch: {p}')
        elif entry['type'] == 'file':
            if not p.is_file() or p.is_symlink():
                errors.append(f'Missing or wrong type: {p}')
            elif p.stat().st_size != entry['size'] or sha(p) != entry['sha256']:
                errors.append(f'Content mismatch: {p}')
            else:
                checked += 1
        else:
            errors.append(f'Unexpected baseline entry type: {rel}')
    if exact:
        actual = {str(p.relative_to(base)) for p in base.rglob('*')}
        if actual != set(expected):
            errors.append(f'Source inventory changed: added={sorted(actual-set(expected))}; removed={sorted(set(expected)-actual)}')
    return checked

source_count = check_snapshot(SOURCE, exact=True)
local_count = check_snapshot(ROOT)
refs = json.loads((PHASE / 'reference-analysis/inventory.json').read_text())
for ref in refs:
    if sha(ROOT / ref['path']) != ref['sha256']:
        errors.append(f'Reference changed: {ref["id"]}')

views = ['front', 'right-side', 'rear', 'top', 'exploded', 'axes-load-path']
estimates = json.loads((PHASE / 'calculations/estimates.json').read_text())
image_count = svg_count = sheets = 0
for concept in estimates['concepts']:
    directory = PHASE / 'concepts' / concept['folder']
    budget = json.loads((directory / 'component-budget.json').read_text())
    if budget != concept:
        errors.append(f'Stale component budget: {concept["key"]}')
    if concept['bearings_total'] != concept['rotary_bearings'] + concept['spherical_bearings']:
        errors.append(f'Bearing total: {concept["key"]}')
    if concept['fastener_pieces'] != sum(concept[x] for x in ['bolts', 'nuts', 'washers']):
        errors.append(f'Fastener total: {concept["key"]}')
    if concept['servos'] != 2 or concept['gears_external'] != 0:
        errors.append(f'Unexpected architecture budget: {concept["key"]}')
    if abs(concept['mechanical_with_phone'] - concept['mechanical_without_phone'] - estimates['assumptions']['phone_kg']) > 1e-9:
        errors.append(f'Payload mass accounting: {concept["key"]}')
    for view in views:
        with Image.open(directory / (view + '.png')) as im:
            im.verify()
        image_count += 1
        ET.parse(directory / (view + '.svg'))
        svg_count += 1
    with Image.open(directory / 'six-view-sheet.png') as im:
        im.verify()
    sheets += 1
    if not (directory / 'README.md').is_file():
        errors.append(f'Missing concept report: {concept["key"]}')

class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.ids = set()
    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ('src', 'href'):
                self.links.append(value)
            if name == 'id':
                self.ids.add(value)

checked_links = 0
def check_link(base, raw, ids=None):
    global checked_links
    raw = raw.strip('<>')
    url = urlsplit(raw)
    if url.scheme or url.netloc:
        return
    target = (base.parent / unquote(url.path)).resolve() if url.path else base
    if not target.is_relative_to(ROOT):
        errors.append(f'Local link escapes workspace: {base}: {raw}')
    elif not target.exists():
        errors.append(f'Broken local link: {base}: {raw}')
    elif not url.path and ids is not None and url.fragment and url.fragment not in ids:
        errors.append(f'Broken page anchor: {base}: {raw}')
    checked_links += 1

for page in PHASE.rglob('*.html'):
    parser = Assets()
    parser.feed(page.read_text())
    for link in parser.links:
        check_link(page, link, parser.ids)
for page in [*PHASE.rglob('*.md'), ROOT / 'REFERENCE_ANALYSIS.md', ROOT / 'PHASE1A_ARCHIVE.md']:
    for link in re.findall(r'\]\((<[^>]+>|[^\s)]+)\)', page.read_text()):
        check_link(page, link)

for p in PHASE.rglob('*'):
    if p.suffix.lower() in {'.stl', '.step', '.stp', '.3mf', '.gcode', '.fcstd'}:
        errors.append(f'Manufacturing/CAD artifact found: {p}')
    if p.is_symlink():
        errors.append(f'Symlink in Phase 2: {p}')

result = {
    'checked_at_utc': datetime.now(timezone.utc).isoformat(),
    'status': 'PASS' if not errors else 'FAIL',
    'local_workspace': str(ROOT),
    'original_source_files_unchanged': source_count,
    'copied_original_files_unchanged': local_count,
    'baseline_files': manifest['copied_regular_files'],
    'baseline_directories_excluding_root': manifest['copied_directories_excluding_root'],
    'baseline_bytes': manifest['total_regular_file_bytes'],
    'supplied_references_unchanged': len(refs),
    'concept_count': len(estimates['concepts']),
    'individual_png_views_verified': image_count,
    'individual_svg_views_parsed': svg_count,
    'combined_sheets_verified': sheets,
    'local_links_checked': checked_links,
    'manufacturing_CAD_generated': False,
    'physical_testing_performed': False,
    'scope': 'File integrity, readable image/XML artifacts, budget consistency and local link resolution. Does not validate mechanical performance, clearance or browser rendering.',
    'errors': errors,
}
(PHASE / 'qa').mkdir(exist_ok=True)
(PHASE / 'qa/DELIVERY_CHECK.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result, indent=2))
raise SystemExit(bool(errors))
