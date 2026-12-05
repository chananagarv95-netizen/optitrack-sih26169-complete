#!/usr/bin/env python3
"""Run deterministic sanitized controller tests and protocol/transport integration tests."""
from pathlib import Path
import os
import subprocess
import sys
from build_native import build
ROOT = Path(__file__).resolve().parents[1]
log = ROOT / 'validation' / 'tests.log'

def run(args, env=None):
    result = subprocess.run(args, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    print(result.stdout, end='')
    with log.open('a') as f:
        f.write('$ '+' '.join(map(str,args))+'\n'+result.stdout)
    if result.returncode:
        raise SystemExit(result.returncode)

log.write_text('Software validation only. No physical servo feedback or hardware tests.\n')
build()
binary=build(test=True,sanitize=True)
run([str(binary)])
env=dict(os.environ);env['PYTHONDONTWRITEBYTECODE']='1';env['PYTHONPATH']=str(ROOT/'python')
run([sys.executable,'-m','unittest','discover','-s','tests','-v'],env)
# Verify that configuration rejects user-prohibited pins at compile time.
import shutil
compiler=shutil.which('clang++') or shutil.which('g++')
for pin in (0,2,12,15):
    result=subprocess.run([compiler,'-std=c++17',f'-DSIH_PAN_PIN={pin}','-x','c++','-fsyntax-only','-'],input='#include "'+str(ROOT/'firmware/OpticalTracker/BoardConfig.h')+'"\n',text=True,capture_output=True)
    if result.returncode==0 or 'static assertion failed' not in result.stderr:
        raise SystemExit(f'FAIL: prohibited GPIO{pin} guard')
    with log.open('a') as f:f.write(f'PASS: build rejects prohibited GPIO{pin}\n')
print('PASS: four prohibited GPIO build guards')
