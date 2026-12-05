"""Software identity for every run record: version string + content hash of the source that actually ran
(this project has no git; the hash is what makes two runs comparable)."""
import hashlib
import json
import platform
from pathlib import Path

VERSION = '1.0.0-softwareonly'
ROOT = Path(__file__).resolve().parent
_PATTERNS = ('*.py', 'simulation/*.cpp', 'firmware/**/*.h', 'firmware/**/*.ino', 'config/default.json')


def source_digest():
    files = sorted({p for pat in _PATTERNS for p in ROOT.glob(pat) if '.venv' not in p.parts and 'tests' not in p.parts} |
                   {p for p in ROOT.glob('*/*.py') if '.venv' not in p.parts and 'tests' not in p.parts and 'vendor' not in p.parts})
    h = hashlib.sha256()
    for p in files:
        h.update(str(p.relative_to(ROOT)).encode())
        h.update(p.read_bytes())
    return h.hexdigest(), len(files)


def version_info():
    import cv2
    import numpy
    digest, n = source_digest()
    info = {'version': VERSION, 'source_sha256': digest, 'source_files': n, 'python': platform.python_version(),
            'opencv': cv2.__version__, 'numpy': numpy.__version__, 'platform': platform.platform()}
    core = ROOT / 'vendor' / 'codex_esp32' / 'firmware' / 'OpticalTracker' / 'ControlCore.cpp'
    if core.exists():
        info['codex_firmware_core_sha256'] = hashlib.sha256(core.read_bytes()).hexdigest()
    dh = ROOT / 'vendor' / 'darkhorse_runtime' / 'MANIFEST.json'
    if dh.exists():
        m = json.loads(dh.read_text())
        info['darkhorse_runtime'] = {'runtime_sha256': m['runtime_sha256'], 'source_commit': m['source_commit'],
                                     'source_branch': m['source_branch'], 'source_dirty': m['source_dirty']}
    info['git'] = _git()
    return info


def _git():
    """Commit of this working copy (None when not a git checkout, e.g. an unpacked release)."""
    import subprocess
    try:
        run = lambda *a: subprocess.run(['git', '-C', str(ROOT), *a], capture_output=True, text=True, timeout=5)
        head = run('rev-parse', 'HEAD')
        if head.returncode:
            return None
        return {'commit': head.stdout.strip(), 'dirty': bool(run('status', '--porcelain', '--untracked-files=no').stdout.strip())}
    except Exception:
        return None


if __name__ == '__main__':
    import json
    print(json.dumps(version_info(), indent=1))
