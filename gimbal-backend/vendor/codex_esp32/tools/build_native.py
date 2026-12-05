#!/usr/bin/env python3
"""Compile exactly the firmware's controller into a desktop mock or unit tests."""
import argparse, pathlib, shutil, subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
def build(test=False, sanitize=False):
    target=ROOT/'.build'/('core_tests' if test else 'sih_mock')
    target.parent.mkdir(exist_ok=True)
    compiler=shutil.which('clang++') or shutil.which('g++')
    if not compiler: raise SystemExit('Install a C++17 compiler (clang++ or g++).')
    source=ROOT/('tests/core_tests.cpp' if test else 'native/main.cpp')
    args=[compiler,'-std=c++17','-Wall','-Wextra','-Wpedantic','-g','-O1','-I',str(ROOT/'firmware/OpticalTracker'),str(ROOT/'firmware/OpticalTracker/ControlCore.cpp'),str(source),'-o',str(target)]
    if sanitize: args[1:1]=['-fsanitize=address,undefined','-fno-omit-frame-pointer']
    subprocess.run(args,check=True)
    return target
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--test',action='store_true');p.add_argument('--sanitize',action='store_true');a=p.parse_args();print(build(a.test,a.sanitize))
