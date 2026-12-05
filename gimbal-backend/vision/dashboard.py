"""Operator dashboard: camera feed with marks + a fixed status panel. Pure OpenCV (no web stack), so it runs
wherever the tracker runs. compose() returns one BGR image; callers show it and/or write it to video."""
import math

import cv2
import numpy as np

from vision.overlay import STATE_COLOUR, brand

PANEL_W = 340
FEED_W = 900


def _ok(v):
    return v is not None and not (isinstance(v, float) and math.isnan(v))


def _fmt(v, f='{:+.1f}', none='--'):
    return f.format(v) if _ok(v) else none


# any of these keys (or passing a ConsoleState) switches compose() to the operator console layout (vision/console.py)
CONSOLE_KEYS = frozenset({'camera', 'run_mode', 'actuator', 'layers', 'darkhorse', 'search', 'feasibility', 'phase',
                          'buttons_enabled'})


def fit(t, max_w, sc=0.45, th=1):
    """Truncate t (with '..') so it renders no wider than max_w px."""
    t = brand(t)
    if cv2.getTextSize(t, cv2.FONT_HERSHEY_SIMPLEX, sc, th)[0][0] <= max_w:
        return t
    while t and cv2.getTextSize(t + '..', cv2.FONT_HERSHEY_SIMPLEX, sc, th)[0][0] > max_w:
        t = t[:-1]
    return t + '..'


def compose(frame, row, status, state=None):
    """frame: BGR camera image. row: pipeline.Row. status: dict(mode, protocol, port, link_ok, armed, estop,
    fw_limits, fps_avg, paused, keys) - that alone renders the original dashboard (FEED_W + PANEL_W wide).
    With any CONSOLE_KEYS in status, or a vision.console.ConsoleState passed as state, renders the operator
    console instead (vision/console.py: fixed CONSOLE_W x CONSOLE_H canvas, clickable buttons)."""
    if state is not None or not CONSOLE_KEYS.isdisjoint(status):
        from vision.console import render
        return render(frame, row, status, state)
    h, w = frame.shape[:2]
    s = FEED_W / w
    feed = cv2.resize(frame, (FEED_W, int(round(h * s))), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LINEAR)
    fh = feed.shape[0]
    draw_marks(feed, row, status, s, w, h)
    H = max(fh, 560)
    canvas = np.zeros((H, FEED_W + PANEL_W, 3), np.uint8)
    canvas[:fh, :FEED_W] = feed
    canvas[:, FEED_W:] = status_panel(row, status, H, PANEL_W)
    return canvas


def draw_marks(feed, row, status, s, w, h):
    """Aim cross, predicted pixel, detected laser centre on a feed resized by s from a w x h source image."""
    col = STATE_COLOUR.get(row.state, (255, 255, 255))
    # aim point / image centre cross
    ax, ay = status.get('aim_px', ((w - 1) / 2, (h - 1) / 2))
    A = (int((ax + .5) * s), int((ay + .5) * s))
    cv2.drawMarker(feed, A, (255, 255, 255), cv2.MARKER_CROSS, 26, 1)
    if _ok(row.pred_x) and _ok(row.pred_y):
        cv2.drawMarker(feed, (int((row.pred_x + .5) * s), int((row.pred_y + .5) * s)), (255, 200, 0), cv2.MARKER_TILTED_CROSS, 16, 2)
    if row.detected:
        P = (int((row.x + .5) * s), int((row.y + .5) * s))
        cv2.circle(feed, P, 16, col, 2)
        cv2.drawMarker(feed, P, (0, 0, 255), cv2.MARKER_CROSS, 22, 2)
        cv2.line(feed, A, P, (0, 255, 255), 1)


def status_panel(row, status, H, PANEL_W=PANEL_W, legend=True):
    """The loop status column (state badge, target, command, link, timing, event) as a H x PANEL_W image."""
    col = STATE_COLOUR.get(row.state, (255, 255, 255))
    panel = np.empty((H, PANEL_W, 3), np.uint8)
    cv2.rectangle(panel, (0, 0), (PANEL_W, H), (32, 28, 24), -1)     # = np.full(..., colour), 10x faster
    y = [12]

    def text(t, c=(230, 230, 230), sc=0.55, th=1, gap=24):
        y[0] += gap
        cv2.putText(panel, fit(t, PANEL_W - 20, sc, th), (14, y[0]), cv2.FONT_HERSHEY_SIMPLEX, sc, c, th, cv2.LINE_AA)

    def header(t):
        y[0] += 10
        text(t, (150, 150, 150), 0.45, 1, 18)

    estop = status.get('estop')
    # state badge
    cv2.rectangle(panel, (10, 14), (PANEL_W - 10, 62), (0, 0, 200) if estop else col, -1)
    cv2.putText(panel, 'E-STOP' if estop else row.state, (22, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255) if estop else (20, 20, 20), 2, cv2.LINE_AA)
    y[0] = 66
    header('TARGET')
    text(f'laser  {_fmt(row.x, "{:.1f}")}, {_fmt(row.y, "{:.1f}")} px' if row.detected else 'laser  not detected')
    conf = row.confidence if row.detected else 0.0
    y[0] += 10
    cv2.rectangle(panel, (14, y[0]), (PANEL_W - 14, y[0] + 12), (70, 70, 70), -1)
    cv2.rectangle(panel, (14, y[0]), (14 + int((PANEL_W - 28) * max(0.0, min(1.0, conf))), y[0] + 12), (0, 200, 0) if conf >= 0.5 else (0, 160, 230), -1)
    y[0] += 8
    text(f'confidence  {conf:.2f}', gap=22)
    text(f'image error  {_fmt(row.err_x_px, "{:+.0f}")}, {_fmt(row.err_y_px, "{:+.0f}")} px')
    text(f'             {_fmt(row.err_pan_deg, "{:+.2f}")}, {_fmt(row.err_tilt_deg, "{:+.2f}")} deg', gap=20)
    header('COMMAND (logical deg)')
    text(f'pan   {row.pan_cmd_deg:+7.2f}   fw {_fmt(row.fw_pan_deg, "{:+.2f}")}')
    text(f'tilt  {row.tilt_cmd_deg:+7.2f}   fw {_fmt(row.fw_tilt_deg, "{:+.2f}")}')
    lim = status.get('fw_limits')
    if lim:
        text(f'limits pan {lim[0][0]:+.0f}..{lim[0][1]:+.0f}  tilt {lim[1][0]:+.0f}..{lim[1][1]:+.0f}', (170, 170, 170), 0.45, gap=20)
    header('LINK')
    link = 'E-STOP (PWM off)' if estop else ('OK' if row.link_ok else 'FAULT - holding')
    lc = (0, 0, 255) if estop or not row.link_ok else (0, 220, 0)
    text(f'serial  {link}', lc)
    text(f'{status.get("mode", "?")} / {status.get("protocol", "?")} / {status.get("port", "-")}', (170, 170, 170), 0.45, gap=20)
    text(f'armed {"yes" if status.get("armed") else "no"}   rtt {_fmt(row.serial_rtt_ms, "{:.1f}")} ms')
    header('TIMING')
    if status.get('proc_ms') is not None:            # replayed video: pipeline clock = media time, show wall processing
        text(f'FPS  {_fmt(status.get("fps_avg"), "{:.1f}")}   processing {status["proc_ms"]:.1f} ms')
        text(f'frame {row.frame}   t {row.t_frame:.2f} s (media)', gap=22)
    else:
        text(f'FPS  {_fmt(status.get("fps_avg"), "{:.1f}")}   latency {_fmt(row.latency_ms, "{:.0f}")} ms')
        text(f'frame {row.frame}   detect {_fmt(row.detect_ms, "{:.1f}")} ms', gap=22)
    if row.event or row.note:
        header('EVENT')
        text((row.event + ' ' + row.note)[:40], (0, 220, 255), 0.45)
    if status.get('paused'):
        text('PAUSED - holding', (0, 200, 255), 0.6, 2)
    if legend:
        keys = status.get('keys', 'x e-stop  h home  space pause  r reset  q quit')
        cv2.putText(panel, brand(keys), (14, H - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (150, 150, 150), 1, cv2.LINE_AA)
    return panel
