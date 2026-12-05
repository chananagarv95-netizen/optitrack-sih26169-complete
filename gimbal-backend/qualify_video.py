#!/usr/bin/env python3
"""Backward-compatible alias: `python qualify_video.py VIDEO [--out DIR]` == `python demo_video.py --video VIDEO`.
The recorded-video engine is video_runner.py (see demo_video.py for all options)."""
import sys

import demo_video

if __name__ == '__main__':
    args = sys.argv[1:]
    if args and not args[0].startswith('-'):
        args = ['--video', args[0]] + args[1:]
    sys.argv = [sys.argv[0]] + args
    demo_video.main()
