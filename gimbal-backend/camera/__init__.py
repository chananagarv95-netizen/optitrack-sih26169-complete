"""Real camera subsystem: one FramePacket contract, discovery, sources, selection. See docs/CAMERA_ARCHITECTURE.md.

    from camera import select_source, open_source
    src = open_source(select_source('phone'))      # PHONE_UVC, else PHONE_SCRCPY, else SelectionError (never Mac)
    pkt = src.read(timeout=1.0)                    # FramePacket | None
"""
from .packet import FramePacket, label, apply_orientation, validate_orientation
from .sources import CameraError, AvfoundationSource, FileSource, SyntheticSource
from .select import SelectionError, select_source, open_source, load_config, save_config
from .discovery import discover
