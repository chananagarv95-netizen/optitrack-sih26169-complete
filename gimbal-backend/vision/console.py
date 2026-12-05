"""Operator console: the camera feed that the detector used (drawn on a resized copy) plus the run/camera/layer/
Darkhorse/search/feasibility panels and clickable operator buttons. Pure OpenCV, one BGR image per frame.

    state = ConsoleState()                                   # one per window, kept across frames
    cv2.namedWindow(WIN); cv2.setMouseCallback(WIN, state.controls.on_mouse)
    vis = compose(frame, row, status, state)                 # vision.dashboard.compose -> render() below
    cv2.imshow(WIN, vis)
    for action in state.controls.poll(cv2.waitKey(1)): ...   # 'CALIBRATE','TEST','TRACK','HOLD','ESTOP', ...

The console never executes an action and never invents data: every label, state, path and number drawn comes from
`status` (see render()); the only things it accumulates itself are the search pose history (trajectory + searched
region) and the LIVE GRAPH history (last GRAPH_S s of rows: pan/tilt error and command), in ConsoleState. Canvas: CONSOLE_W x CONSOLE_H, constant for any status (a video writer can be opened on
the first frame).
"""
import math
import time
from collections import deque

import cv2
import numpy as np

from vision.dashboard import FEED_W, _fmt, _ok, draw_marks, fit, status_panel
from vision.overlay import STATE_COLOUR, brand

F, AA = cv2.FONT_HERSHEY_SIMPLEX, cv2.LINE_AA
CONSOLE_W, CONSOLE_H = 1440, 820
TOP_H, FEED_H = 44, 506                       # feed box FEED_W x FEED_H (16:9); other aspects are letterboxed
COL_W = 270                                   # two side columns right of the feed, y 0..SIDE_H
COL_A, COL_B, SIDE_H = FEED_W, FEED_W + COL_W, TOP_H + FEED_H
LAYER_Y, LAYER_H = SIDE_H + 2, 44             # full-width layer strip
BTN_Y, BTN_H = LAYER_Y + LAYER_H + 6, 46      # buttons under the feed
FEAS_Y = BTN_Y + BTN_H + 6                    # feasibility under the buttons
SEARCH_Y = LAYER_Y + LAYER_H + 6              # search panel right of buttons/feasibility
MAP_W, MAP_H = 296, 172                       # pan/tilt mini-map
K99 = 3.0349                                  # sqrt(chi2_2(0.99)): 99 % ellipse semi-axis per 1-sigma
# LIVE GRAPH box, bottom-right of the feed box: in the letterbox beside a portrait feed (720x1280 -> 285 px wide,
# right edge x 592), translucent over the bottom-right corner of a landscape one; never over the image centre
GRAPH_W, GRAPH_H = 296, 256
GRAPH_X, GRAPH_Y = FEED_W - GRAPH_W - 6, TOP_H + FEED_H - GRAPH_H - 6
GRAPH_S, GRAPH_N = 10.0, 2048                 # window shown (s); history capacity (samples, keeps >= 10 s up to ~100 fps)
GRAPH_PX0, GRAPH_PH = GRAPH_X + 38, 94        # plot area left edge (gutter for the axis labels), plot height
ERR_LIMITS = (0.5, 1, 2, 5, 10, 20, 50, 100, 200)   # error plot +/- range: smallest that holds the window

BG, PANEL2, BLACK = (32, 28, 24), (46, 42, 38), (0, 0, 0)
WHITE, GREY, DIM = (235, 235, 235), (150, 150, 150), (95, 95, 95)
GREEN, AMBER, RED, CYAN, MAGENTA, YELLOW, ORANGE = ((0, 190, 0), (0, 170, 255), (0, 0, 225), (255, 220, 0),
                                                    (255, 80, 255), (0, 255, 255), (0, 140, 255))
SOURCE_COLOUR = {'PHONE CAMERA': (40, 150, 20), 'MAC WEBCAM': (200, 110, 20), 'RECORDED VIDEO': (150, 50, 150),
                 'SIMULATION': (105, 105, 105)}
RUN_MODE_COLOUR = {'SIMULATION': (105, 105, 105), 'RECORDED': (150, 50, 150), 'PHONE_USB': (40, 150, 20),
                   'MAC_WEBCAM': (200, 110, 20), 'REAL_HARDWARE': (0, 0, 210)}
ACTUATOR_COLOUR = {'MOCK_ESP32': (0, 150, 210), 'REAL_ESP32': (0, 0, 210), 'NONE': (80, 80, 80)}
PHASE_COLOUR = {'PREVIEW': (120, 120, 120), 'CALIBRATING': (200, 160, 0), 'TESTING': (0, 170, 230),
                'TRACKING': (0, 180, 0), 'HOLDING': (210, 120, 40), 'ESTOP': (0, 0, 220)}
LAYER_COLOUR = {'OK': (0, 170, 0), 'WAIT': (0, 160, 230), 'FAIL': (0, 0, 215), 'OFF': (80, 80, 80)}
FEAS_COLOUR = {'FEASIBLE': (0, 170, 0), 'UNKNOWN': (0, 160, 230), 'INFEASIBLE_UNDER_ASSUMPTIONS': (0, 0, 215)}
CONSISTENCY_COLOUR = {'CONSISTENT': GREEN, 'OVERCONFIDENT': RED, 'UNDERCONFIDENT': AMBER, 'INSUFFICIENT': GREY}
PHASE_BUTTON = {'CALIBRATING': 'CALIBRATE', 'TESTING': 'TEST', 'TRACKING': 'TRACK', 'HOLDING': 'HOLD', 'ESTOP': 'ESTOP'}
SEARCH_MODES = ('hold', 'spiral', 'hybrid', 'lawnmower', 'auto')

ACTIONS = ('CALIBRATE', 'TEST', 'TRACK', 'HOLD', 'ESTOP', 'TOGGLE_TRACKER', 'CYCLE_SEARCH', 'HOME', 'RESET', 'QUIT')
# (action, key shown, key code)   space = pause/resume = HOLD/TRACK toggle (resolved in poll)
BUTTONS = (('CALIBRATE', 'c', ord('c')), ('TEST', 't', ord('t')), ('TRACK', 'g', ord('g')), ('HOLD', 'spc', None),
           ('ESTOP', 'x', ord('x')), ('TOGGLE_TRACKER', 'b', ord('b')), ('CYCLE_SEARCH', 's', ord('s')),
           ('HOME', 'h', ord('h')), ('RESET', 'r', ord('r')))
KEYS = {k: a for a, _, k in BUTTONS if k is not None} | {ord('q'): 'QUIT', 27: 'QUIT'}
ALWAYS_ENABLED = ('ESTOP', 'QUIT')            # never greyed out, never filtered
# numpy tuple fills cost ~4 ms per canvas here; copying a prebuilt background costs ~0.05 ms
_CANVAS = np.full((CONSOLE_H, CONSOLE_W, 3), BG, np.uint8)
_CANVAS[TOP_H:TOP_H + FEED_H, :FEED_W] = BLACK
_MAP = np.full((MAP_H, MAP_W, 3), (22, 20, 18), np.uint8)
_SEARCHED = np.full((MAP_H, MAP_W, 3), (40, 85, 40), np.uint8)
_GRAPH_BG = np.full((GRAPH_H, GRAPH_W, 3), (22, 20, 18), np.uint8)
DEFAULT_KEYS = 'keys: c calibrate  t test  g track  space hold/track  x E-STOP  b tracker  s search  h home  r reset  q quit'


def next_search_mode(mode):
    """hold -> spiral -> hybrid -> lawnmower -> auto -> hold (unknown/None -> hold)."""
    m = str(mode).lower() if mode else None
    return SEARCH_MODES[(SEARCH_MODES.index(m) + 1) % len(SEARCH_MODES)] if m in SEARCH_MODES else SEARCH_MODES[0]


class ConsoleControls:
    """Operator input. compose() records the button rectangles it drew (output-image px), the enabled map and the
    hold state; on_mouse() queues clicks, poll(key) returns the queued clicks + the key press as action names.
    E-STOP by mouse needs a second click within confirm_s; key 'x' is immediate (as in demo.py)."""

    def __init__(self, clock=time.monotonic, confirm_s=2.0):
        self.clock, self.confirm_s = clock, confirm_s
        self.rects = {}                       # action -> (x0, y0, x1, y1), x1/y1 exclusive
        self.enabled = {}                     # action -> bool (missing = enabled)
        self.holding = False                  # space resumes (TRACK) when holding, else pauses (HOLD)
        self._queue = []
        self._estop_t = None

    def is_enabled(self, action):
        return action in ALWAYS_ENABLED or bool(self.enabled.get(action, True))

    @property
    def estop_pending(self):
        return self._estop_t is not None and self.clock() - self._estop_t <= self.confirm_s

    def on_mouse(self, event, x, y, flags=0, param=None):
        if event != cv2.EVENT_LBUTTONDOWN:
            return
        for action, (x0, y0, x1, y1) in self.rects.items():
            if x0 <= x < x1 and y0 <= y < y1:
                if action == 'ESTOP':
                    if self.estop_pending:
                        self._estop_t = None
                        self._queue.append('ESTOP')
                    else:
                        self._estop_t = self.clock()      # armed: confirm within confirm_s
                elif self.is_enabled(action):
                    self._queue.append(action)
                return

    def poll(self, key=-1):
        """key: the raw cv2.waitKey() value (-1 = none). Returns the action names since the last poll, clicks first."""
        out, self._queue = self._queue, []
        k = key & 0xFF if key is not None and key >= 0 else None
        a = ('TRACK' if self.holding else 'HOLD') if k == ord(' ') else KEYS.get(k)
        if a and self.is_enabled(a):
            out.append(a)
        return out


class ConsoleState:
    """Console memory across frames: the pose history of the current search (actual scan trajectory and the
    searched region = union of FOV footprints), the LIVE GRAPH row history and the operator controls. One per
    window (= per run); pass it to compose()."""

    def __init__(self, controls=None, max_poses=5000):
        self.controls = controls if controls is not None else ConsoleControls()
        self.poses = deque(maxlen=max_poses)  # (pan, tilt, fov_x, fov_y) deg, while search is active
        self._n = 0                           # poses ever appended (for incremental rasterising)
        self._active, self._elapsed = False, None
        self._mask = self._mask_key = None
        self._mask_n = 0
        self._g = np.full((GRAPH_N, 5), np.nan)   # t, err pan, err tilt, cmd pan, cmd tilt (deg); NaN = no detection
        self._gn = 0

    def record(self, row):
        """Append a row to the graph history; the clock going backwards (new run, replay restart) clears it."""
        t = _num(row.t_frame)
        if t is None:
            return
        if self._gn and t < self._g[self._gn - 1, 0]:
            self._gn = 0
        if self._gn == GRAPH_N:                   # full: keep the newer half (preallocated, no per-frame allocation)
            self._g[:GRAPH_N // 2] = self._g[GRAPH_N // 2:]
            self._gn = GRAPH_N // 2
        det = bool(row.detected)
        self._g[self._gn] = [t] + [_num(v) if det else None for v in (row.err_pan_deg, row.err_tilt_deg)] + \
                            [_num(row.pan_cmd_deg), _num(row.tilt_cmd_deg)]   # None -> NaN
        self._gn += 1

    def graph_window(self):
        """The history rows of the last GRAPH_S s (a view, oldest first)."""
        h = self._g[:self._gn]
        return h[np.searchsorted(h[:, 0], h[-1, 0] - GRAPH_S):] if self._gn else h

    def reset_search(self):
        self.poses.clear()
        self._mask = None

    def observe(self, se):
        active = bool(se and se.get('active'))
        el = se.get('elapsed_s') if se else None
        if active and (not self._active or (_ok(el) and _ok(self._elapsed) and el < self._elapsed)):
            self.reset_search()               # a new search episode starts a new trajectory
        self._active, self._elapsed = active, (el if _ok(el) else None)
        p, fov = _pair(se.get('pose_deg')) if active else None, _pair(se.get('fov_deg')) if active else None
        if p and (not self.poses or abs(self.poses[-1][0] - p[0]) + abs(self.poses[-1][1] - p[1]) > 1e-3):
            self.poses.append((p[0], p[1], *(fov or (0.0, 0.0))))
            self._n += 1

    def searched_mask(self, key, footprint):
        """MAP_H x MAP_W uint8 mask of the FOV footprints of the pose history in mini-map px; rebuilt when the map
        geometry (key) changes, otherwise only the new poses are rasterised."""
        if self._mask is None or key != self._mask_key:
            self._mask, self._mask_key, self._mask_n = np.zeros((MAP_H, MAP_W), np.uint8), key, self._n - len(self.poses)
        for i in range(min(self._n - self._mask_n, len(self.poses)), 0, -1):
            x0, y0, x1, y1 = footprint(self.poses[-i])
            cv2.rectangle(self._mask, (x0, y0), (x1, y1), 255, -1)
        self._mask_n = self._n
        return self._mask


# ------------------------------------------------------------------ small drawing helpers
def _pair(v):
    try:
        a, b = float(v[0]), float(v[1])
        return (a, b) if math.isfinite(a) and math.isfinite(b) else None
    except (TypeError, ValueError, IndexError, KeyError):
        return None


def _num(v):
    try:
        v = float(v)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def _s(v, none='--'):
    return none if v is None or (isinstance(v, float) and math.isnan(v)) or v == '' else str(v)


def _put(img, t, x, y, c=WHITE, sc=0.45, th=1):
    cv2.putText(img, brand(t), (int(x), int(y)), F, sc, c, th, AA)


def _tw(t, sc=0.45, th=1):
    return cv2.getTextSize(brand(t), F, sc, th)[0][0]


def _chip(img, x, y, t, bg, sc=0.5, th=1, h=26, w=None, pad=8, fg=None):
    """Filled chip with centred text; returns its right edge."""
    w = w or _tw(t, sc, th) + 2 * pad
    t = fit(t, w - 6, sc, th)
    cv2.rectangle(img, (x, y), (x + w - 1, y + h - 1), bg, -1)
    fg = fg or ((20, 20, 20) if 0.114 * bg[0] + 0.587 * bg[1] + 0.299 * bg[2] > 140 else (255, 255, 255))
    _put(img, t, x + (w - _tw(t, sc, th)) // 2, y + (h + cv2.getTextSize(t, F, sc, th)[0][1]) // 2, fg, sc, th)
    return x + w


def _wrap(t, max_w, n, sc=0.45):
    """Greedy word wrap into at most n lines; the last line carries the rest, truncated with '..'."""
    words, lines, cur = str(t).split(), [], ''
    for i, word in enumerate(words):
        nxt = f'{cur} {word}' if cur else word
        if cur and _tw(nxt, sc) > max_w:
            if len(lines) == n - 1:
                return lines + [fit(' '.join([cur] + words[i:]), max_w, sc)]
            lines.append(cur)
            cur = word
        else:
            cur = nxt
    return [fit(x, max_w, sc) for x in lines + ([cur] if cur else [])]


class _Col:
    """Writes lines top-down into a column of img."""

    def __init__(self, img, x, y, w):
        self.img, self.x, self.y, self.w = img, x, y, w

    def line(self, *parts, gap=18, sc=0.45):
        """parts: str or (str, colour) drawn left to right; the last is truncated to the column."""
        self.y += gap
        x = self.x + 8
        for i, p in enumerate(parts):
            t, c = (p, WHITE) if isinstance(p, str) else p
            room = self.x + self.w - 8 - x
            if room <= 10:
                break
            t = fit(t, room, sc)
            _put(self.img, t, x, self.y, c, sc)
            x += _tw(t, sc)

    def header(self, t, gap=24):
        self.line((t, GREY), gap=gap)
        cv2.line(self.img, (self.x + 8, self.y + 4), (self.x + self.w - 8, self.y + 4), (70, 70, 70), 1)


def _dashed_circle(img, c, r, colour, seg=12):
    for a in range(0, 360, 2 * seg):
        cv2.ellipse(img, c, (r, r), 0, a, a + seg, colour, 1, AA)


def _clampi(v, lo=-30000, hi=30000):
    return int(max(lo, min(hi, v)))


# ------------------------------------------------------------------ feed overlays (on the resized feed)
def _feed_darkhorse(feed, dh, s):
    p = _pair(dh.get('predicted_px'))
    if p:
        c = (_clampi((p[0] + .5) * s), _clampi((p[1] + .5) * s))
        ax = _pair(dh.get('ellipse99_px'))
        if ax and ax[0] >= 0 and ax[1] >= 0:
            cv2.ellipse(feed, c, (_clampi(ax[0] * s, 0, 5000), _clampi(ax[1] * s, 0, 5000)), 0, 0, 360, MAGENTA, 1, AA)
        g = _num(dh.get('phys_gate_px'))
        if g and g > 0:
            _dashed_circle(feed, c, _clampi(g * s, 1, 5000), (0, 200, 255))
        cv2.drawMarker(feed, c, MAGENTA, cv2.MARKER_DIAMOND, 14, 2)
    for cand in dh.get('candidates_px') or ():
        q = _pair(cand)
        if not q:
            continue
        c = (_clampi((q[0] + .5) * s), _clampi((q[1] + .5) * s))
        if len(cand) > 2 and cand[2]:
            cv2.circle(feed, c, 11, (0, 255, 0), 2, AA)
        else:
            cv2.drawMarker(feed, c, (0, 0, 255), cv2.MARKER_TILTED_CROSS, 18, 2)


def _feed_search(feed, se, aim, s):
    """Planned path + setpoint projected into the image: px = aim + (angle - pose) * px_per_deg (tilt up = y up)."""
    pose, k = _pair(se.get('pose_deg')), _pair(se.get('px_per_deg'))
    if not (pose and k):
        return False
    try:
        path = np.asarray(se.get('path_deg') or [], float).reshape(-1, 2)
    except (TypeError, ValueError):
        path = np.zeros((0, 2))
    path = path[np.isfinite(path).all(axis=1)]
    drawn = False
    if len(path) >= 2:
        xy = np.stack([(aim[0] + (path[:, 0] - pose[0]) * k[0] + .5) * s, (aim[1] - (path[:, 1] - pose[1]) * k[1] + .5) * s], 1)
        cv2.polylines(feed, [np.clip(xy, -30000, 30000).astype(np.int32)], False, CYAN, 1, AA)
        drawn = True
    sp = _pair(se.get('setpoint_deg'))
    if sp:
        cv2.circle(feed, (_clampi((aim[0] + (sp[0] - pose[0]) * k[0] + .5) * s), _clampi((aim[1] - (sp[1] - pose[1]) * k[1] + .5) * s)),
                   7, YELLOW, 2, AA)
        drawn = True
    return drawn


# ------------------------------------------------------------------ panels
def _top_bar(img, status, cam):
    label = cam.get('label') if cam else None
    src = fit(_s(label, 'NO SOURCE LABEL'), 250, 0.6, 2)
    chips = [(status.get(k), cap, table) for cap, k, table in (('mode', 'run_mode', RUN_MODE_COLOUR),
             ('actuator', 'actuator', ACTUATOR_COLOUR), ('phase', 'phase', PHASE_COLOUR))]
    live = status.get('run_mode') == 'REAL_HARDWARE'
    width = _tw(src, 0.6, 2) + 30 + sum(_tw(_s(v), 0.5) + 28 + _tw(cap) + 6 for v, cap, _ in chips) + (_tw('SERVOS LIVE', 0.6, 2) + 16 if live else 0)
    captions = width <= FEED_W - 8                   # long values: drop the captions rather than overflow
    x = _chip(img, 8, 6, src, SOURCE_COLOUR.get(label, (70, 70, 70)), 0.6, 2, 32) + 14
    for v, cap, table in chips:
        if captions:
            _put(img, cap, x, 27, GREY)
            x += _tw(cap) + 6
        x = _chip(img, x, 9, fit(_s(v), 200, 0.5), table.get(v, (70, 70, 70)), 0.5, 1, 26) + 12
    if live:
        _chip(img, x, 6, 'SERVOS LIVE', (0, 0, 230), 0.6, 2, 32)


def _camera_panel(img, cam):
    c = _Col(img, COL_B, 0, COL_W)
    c.header('CAMERA', gap=20)
    label = cam.get('label') if cam else None
    _chip(img, COL_B + 8, c.y + 10, _s(label, 'NO SOURCE LABEL' if cam else 'NO CAMERA STATUS'),
          SOURCE_COLOUR.get(label, (70, 70, 70)), 0.7, 2, 36, COL_W - 16)
    c.y += 46
    if not cam:
        return c.y
    fps = _num(cam.get('fps_measured'))
    c.line(('source ', GREY), _s(cam.get('source')), ('   id ', GREY), _s(cam.get('camera_id')))
    c.line(('device ', GREY), _s(cam.get('device')))
    wh = f'{cam.get("width")}x{cam.get("height")}' if cam.get('width') and cam.get('height') else '--'
    c.line(('res ', GREY), wh, ('   fps ', GREY), f'{fps:.1f} measured' if fps is not None else '--')
    ts, cts = _num(cam.get('timestamp')), _num(cam.get('capture_timestamp'))
    c.line(('frame ', GREY), _s(cam.get('frame_id')), ('   t ', GREY), f'{ts:.3f} s' if ts is not None else '--')
    age = _num(cam.get('frame_age_ms'))
    c.line(('capture ', GREY), f'{cts:.3f} s' if cts is not None else '--', ('   age ', GREY), f'{age:.0f} ms' if age is not None else '--')
    c.line(('dropped ', GREY), _s(cam.get('dropped')))
    conn = ('DISCONNECTED', RED) if cam.get('connected') is False else ('STALLED', AMBER) if cam.get('stalled') else \
        ('CONNECTED', GREEN) if cam.get('connected') else ('LINK ?', (70, 70, 70))
    _chip(img, COL_B + COL_W - 8 - 124, c.y - 15, conn[0], conn[1], 0.45, 1, 20, 124)
    return c.y


def _darkhorse_panel(img, dh, y0):
    c = _Col(img, COL_B, y0, COL_W)
    c.header('DARKHORSE')
    if not dh:
        c.line(('no Darkhorse status', DIM))
        return
    mode = dh.get('tracker_mode')
    _chip(img, COL_B + COL_W - 8 - 110, c.y - 15, f'{_s(mode)}', (150, 60, 150) if mode == 'DARKHORSE' else (90, 90, 90), 0.45, 1, 20, 110)
    st = dh.get('state')
    _chip(img, COL_B + 8, c.y + 8, _s(st), STATE_COLOUR.get(st, (70, 70, 70)), 0.65, 2, 30, COL_W - 16 - 80)
    _put(img, fit(f'cgt {_s(dh.get("cgt_state"))}', 74), COL_B + COL_W - 84, c.y + 28, GREY)
    c.y += 40
    c.line(('reason ', GREY), _s(dh.get('reason')))
    dec = dh.get('decision')
    dc = GREEN if str(dec).startswith('ACCEPT') else RED if str(dec).startswith('REJECT') else GREY if dec in (None, 'NO_DETECTION') else AMBER
    c.line(('decision ', GREY), (_s(dec), dc))
    acc, conf = dh.get('accepted'), _num(dh.get('confidence'))
    c.line(('candidate ', GREY), ('--', GREY) if acc is None else ('ACCEPTED', GREEN) if acc else ('REJECTED', RED),
           ('   conf ', GREY), f'{conf:.2f}' if conf is not None else '--')
    c.line(('NIS ', GREY), _fmt(_num(dh.get('nis')), '{:.2f}'), ('   window mean ', GREY), _fmt(_num(dh.get('nis_window')), '{:.2f}'))
    cons = dh.get('consistency')
    c.line(('consistency ', GREY), (_s(cons), CONSISTENCY_COLOUR.get(cons, GREY)))
    cov = dh.get('covariance_deg2') if isinstance(dh.get('covariance_deg2'), dict) else {}
    c.line(('var deg2 ', GREY), f'pan {_fmt(_num(cov.get("pan")), "{:.4f}")}  tilt {_fmt(_num(cov.get("tilt")), "{:.4f}")}')
    sg = _pair(dh.get('sigma_deg'))
    c.line(('sigma deg ', GREY), f'{sg[0]:.3f}, {sg[1]:.3f}' if sg else '--')
    c.line(('R-hat sigma ', GREY), _fmt(_num(dh.get('r_hat_sigma_deg')), '{:.3f} deg'), ('   Q x', GREY), _fmt(_num(dh.get('q_scale')), '{:.2f}'))
    c.line(('whiteness ', GREY), _fmt(_num(dh.get('whiteness')), '{:.2f}'), ('   P(in FOV) ', GREY), _fmt(_num(dh.get('p_in_fov')), '{:.2f}'))
    e99, gate = _pair(dh.get('ellipse99_px')), _num(dh.get('phys_gate_px'))
    c.line(('gate ', GREY), f'{gate:.0f} px' if gate is not None else '--', ('   99% ', GREY), f'{e99[0]:.0f} x {e99[1]:.0f} px' if e99 else '--')
    est = _pair(dh.get('estimate_deg'))
    c.line(('estimate deg ', GREY), f'{est[0]:+.2f}, {est[1]:+.2f}' if est else '--')
    c.y += 6
    c.line(('feed: ', GREY), ('<> predicted ', MAGENTA), ('O 99% ', MAGENTA), ('-- gate ', (0, 200, 255)), ('o acc ', (0, 255, 0)), ('x rej', (0, 0, 255)))


def _layers(img, layers):
    y = LAYER_Y
    if not layers:
        _put(img, 'LAYERS: not reported', 10, y + 28, DIM)
        return
    n = len(layers)
    w = (CONSOLE_W - 8) // n
    for i, item in enumerate(layers):
        name, state, detail = (list(item) + ['', '', ''])[:3]
        x = 4 + i * w
        colour = LAYER_COLOUR.get(state, (70, 70, 70))
        cv2.rectangle(img, (x, y), (x + w - 5, y + LAYER_H - 1), PANEL2, -1)
        cv2.rectangle(img, (x, y), (x + 5, y + LAYER_H - 1), colour, -1)
        right = _chip(img, x + w - 5 - 52, y + 4, _s(state), colour, 0.45, 1, 18, 52)
        _put(img, fit(_s(name), right - x - 70, 0.45), x + 12, y + 17, WHITE)
        _put(img, fit(_s(detail, ''), w - 24), x + 12, y + 37, GREY)


def _buttons(img, status, controls, dh, se):
    enabled = status.get('buttons_enabled') or {}
    active = PHASE_BUTTON.get(status.get('phase'))
    controls.enabled = dict(enabled)
    controls.holding = status.get('phase') == 'HOLDING' if 'phase' in status else bool(status.get('paused'))
    w = FEED_W // len(BUTTONS)
    sub = {'TRACK': 'start loop', 'HOLD': 'servos hold', 'HOME': 'neutral', 'RESET': 'to SEARCH',
           'TOGGLE_TRACKER': _s(dh.get('tracker_mode')), 'CYCLE_SEARCH': _s((se or {}).get('mode')),
           'ESTOP': 'CLICK AGAIN' if controls.estop_pending else 'click twice'}
    names = {'ESTOP': 'E-STOP', 'TOGGLE_TRACKER': 'TRACKER', 'CYCLE_SEARCH': 'SEARCH'}
    rects = {}
    for i, (action, key, _) in enumerate(BUTTONS):
        x0, y0, x1, y1 = 4 + i * w, BTN_Y, 4 + (i + 1) * w - 4, BTN_Y + BTN_H
        on = controls.is_enabled(action)
        if action == 'ESTOP':
            bg, fg, border = (0, 0, 190), WHITE, (0, 255, 255) if controls.estop_pending else WHITE if active == 'ESTOP' else (0, 0, 255)
        elif action == active:
            bg, fg, border = PHASE_COLOUR[status['phase']], (20, 20, 20), WHITE
        else:
            bg, fg, border = ((70, 66, 62), WHITE, (120, 120, 120)) if on else ((42, 40, 38), DIM, (60, 60, 60))
        cv2.rectangle(img, (x0, y0), (x1 - 1, y1 - 1), bg, -1)
        cv2.rectangle(img, (x0, y0), (x1 - 1, y1 - 1), border, 3 if action == 'ESTOP' and (controls.estop_pending or action == active) else 1)
        fg2 = fg if action in ('ESTOP', active) else (GREY if on else DIM)
        for t, ty, c in ((f'{names.get(action, action)} [{key}]', y0 + 19, fg), (sub.get(action, ''), y0 + 38, fg2)):
            t = fit(t, x1 - x0 - 8)
            _put(img, t, x0 + (x1 - x0 - _tw(t)) // 2, ty, c)
        rects[action] = (x0, y0, x1, y1)
    controls.rects = rects


def _feasibility(img, rows):
    y, bottom = FEAS_Y, CONSOLE_H - 24
    _put(img, 'FEASIBILITY (as reported)', 10, y + 14, GREY)
    cv2.line(img, (10, y + 19), (FEED_W - 10, y + 19), (70, 70, 70), 1)
    y += 24
    if not rows:
        _put(img, 'not reported', 10, y + 14, DIM)
        return
    lh = 18
    avail = (bottom - y) // lh                       # text lines available
    shown = rows if len(rows) <= avail else rows[:avail - 1]
    per = max(1, min(3, avail // max(1, len(shown))))
    lx, nx, rx = 10, 232, 420
    for r in shown:
        r = r if isinstance(r, dict) else {}
        lab = r.get('label')
        _chip(img, lx, y + 1, _s(lab), FEAS_COLOUR.get(lab, (70, 70, 70)), 0.45, 1, 17, 214)
        _put(img, fit(_s(r.get('row')), rx - nx - 10), nx, y + 14, WHITE)
        for j, t in enumerate(_wrap(_s(r.get('reason'), ''), FEED_W - 10 - rx, per)):
            _put(img, t, rx, y + 14 + j * lh, GREY)
        y += lh * per
    if len(shown) < len(rows):
        _put(img, f'+ {len(rows) - len(shown)} more rows not shown', lx, y + 14, AMBER)


def _map_geometry(se):
    ext = None
    for key in ('limits_deg', 'region_deg'):
        b = se.get(key)
        try:
            b = [float(v) for v in b]
        except (TypeError, ValueError):
            continue
        if len(b) == 4 and all(map(math.isfinite, b)):
            p0, p1, t0, t1 = min(b[:2]), max(b[:2]), min(b[2:]), max(b[2:])
            ext = (p0, p1, t0, t1) if ext is None else (min(ext[0], p0), max(ext[1], p1), min(ext[2], t0), max(ext[3], t1))
    if ext is None:
        pose, fov = _pair(se.get('pose_deg')), _pair(se.get('fov_deg')) or (10.0, 10.0)
        if not pose:
            return None
        ext = (pose[0] - fov[0], pose[0] + fov[0], pose[1] - fov[1], pose[1] + fov[1])
    p0, p1, t0, t1 = ext
    sp, st = max(p1 - p0, 1.0), max(t1 - t0, 1.0)
    p0, p1, t0, t1 = p0 - sp * .04, p0 + sp * 1.04, t0 - st * .04, t0 + st * 1.04
    k = min((MAP_W - 4) / (p1 - p0), (MAP_H - 4) / (t1 - t0))     # equal px/deg on both axes
    ox, oy = (MAP_W - k * (p1 - p0)) / 2, (MAP_H - k * (t1 - t0)) / 2
    return (p0, t0, k, ox, oy)


def _search_panel(img, se, dh, state):
    x0, y0 = COL_A, SEARCH_Y
    _put(img, 'SEARCH', x0 + 8, y0 + 14, GREY)
    if not se:
        _put(img, 'no search data', x0 + 80, y0 + 14, DIM)
        return
    active = bool(se.get('active'))
    xe = _chip(img, x0 + 70, y0 + 1, _s(se.get('mode')), (150, 90, 20) if active else (70, 70, 70), 0.45, 1, 18)
    _put(img, f'{"ACTIVE" if active else "idle"}   kind {_s(se.get("kind"))}', xe + 10, y0 + 14, YELLOW if active else GREY)
    my = y0 + 22
    m = _MAP.copy()
    g = _map_geometry(se)
    if g:
        p0, t0, k, ox, oy = g

        def px(pan, tilt):
            return _clampi(ox + (pan - p0) * k), _clampi(MAP_H - oy - (tilt - t0) * k)

        def rect(b):                                   # (pan0, pan1, tilt0, tilt1) -> corners
            return px(b[0], b[3]), px(b[1], b[2])

        def footprint(p):
            return (*px(p[0] - p[2] / 2, p[1] + p[3] / 2), *px(p[0] + p[2] / 2, p[1] - p[3] / 2))

        mask = state.searched_mask(g, footprint)
        cv2.copyTo(_SEARCHED, mask, m)
        a, b = px(0, 0)
        cv2.line(m, (a, 0), (a, MAP_H), (55, 55, 55), 1)
        cv2.line(m, (0, b), (MAP_W, b), (55, 55, 55), 1)
        for key, colour in (('limits_deg', (70, 70, 230)), ('region_deg', (160, 160, 160))):
            bb = se.get(key)
            if bb is not None and len(bb) == 4 and all(_num(v) is not None for v in bb):
                c0, c1 = rect([float(v) for v in bb])
                cv2.rectangle(m, c0, c1, colour, 1)
        try:
            path = np.asarray(se.get('path_deg') or [], float).reshape(-1, 2)
        except (TypeError, ValueError):
            path = np.zeros((0, 2))
        path = path[np.isfinite(path).all(axis=1)]
        if len(path) >= 2:
            xy = np.stack([ox + (path[:, 0] - p0) * k, MAP_H - oy - (path[:, 1] - t0) * k], 1)
            cv2.polylines(m, [np.clip(xy, -30000, 30000).astype(np.int32)], False, CYAN, 1, AA)
        if len(state.poses) >= 2:
            tr = np.asarray(state.poses, float)[:, :2]
            xy = np.stack([ox + (tr[:, 0] - p0) * k, MAP_H - oy - (tr[:, 1] - t0) * k], 1)
            cv2.polylines(m, [np.clip(xy, -30000, 30000).astype(np.int32)], False, ORANGE, 1, AA)
        est, sg = _pair(dh.get('estimate_deg')), _pair(dh.get('sigma_deg'))
        if est:
            c = px(*est)
            if sg:
                cv2.ellipse(m, c, (_clampi(K99 * sg[0] * k, 1, 3000), _clampi(K99 * sg[1] * k, 1, 3000)), 0, 0, 360, MAGENTA, 1, AA)
            cv2.drawMarker(m, c, MAGENTA, cv2.MARKER_DIAMOND, 10, 2)
        sp = _pair(se.get('setpoint_deg'))
        if sp:
            cv2.circle(m, px(*sp), 5, YELLOW, 2, AA)
        pose, fov = _pair(se.get('pose_deg')), _pair(se.get('fov_deg'))
        if pose:
            if fov:
                cv2.rectangle(m, *rect((pose[0] - fov[0] / 2, pose[0] + fov[0] / 2, pose[1] - fov[1] / 2, pose[1] + fov[1] / 2)), WHITE, 1)
            cv2.drawMarker(m, px(*pose), WHITE, cv2.MARKER_CROSS, 12, 1)
    else:
        _put(m, 'no angular geometry', 8, 20, DIM)
    img[my:my + MAP_H, x0 + 6:x0 + 6 + MAP_W] = m
    cv2.rectangle(img, (x0 + 5, my - 1), (x0 + 6 + MAP_W, my + MAP_H), (90, 90, 90), 1)
    # text column
    c = _Col(img, x0 + 6 + MAP_W + 2, my - 18, CONSOLE_W - (x0 + 8 + MAP_W))
    c.line(('planner ', GREY), _s(se.get('planner_mode')))
    for i, t in enumerate(_wrap(_s(se.get('reason')), c.w - 16 - _tw('reason '), 2)):
        c.line(('reason ' if i == 0 else '       ', GREY), t)
    f1 = lambda k, u: (f'{_num(se.get(k)):.1f}{u}' if _num(se.get(k)) is not None else '--')
    c.line(('elapsed ', GREY), f1('elapsed_s', ' s'), ('   acq ', GREY), f1('acquisition_timer_s', ' s'))
    c.line(('time to cover ', GREY), f1('time_to_cover_s', ' s') if _num(se.get('time_to_cover_s')) is not None else ('never', AMBER))
    c.line(('coverage ', GREY), f1('coverage_percent', ' %'))
    c.line(('pass ', GREY), f'{_s(se.get("pass"))} / {_s(se.get("max_passes"))}')
    sp, pose, fov = _pair(se.get('setpoint_deg')), _pair(se.get('pose_deg')), _pair(se.get('fov_deg'))
    c.line(('setpoint ', GREY), f'{sp[0]:+.1f}, {sp[1]:+.1f}' if sp else '--')
    c.line(('pose ', GREY), f'{pose[0]:+.1f}, {pose[1]:+.1f}' if pose else '--')
    c.line(('FOV ', GREY), f'{fov[0]:.1f} x {fov[1]:.1f} deg' if fov else '--')
    c.line(('path ', GREY), f'{len(se.get("path_deg") or [])} pts', ('  traj ', GREY), f'{len(state.poses)}')
    # legend under the map
    x = x0 + 8
    for t, col in (('limits', (70, 70, 230)), ('region', (160, 160, 160)), ('path', CYAN), ('scan', ORANGE),
                   ('searched', (60, 150, 60)), ('FOV', WHITE), ('target', MAGENTA)):
        _put(img, t, x, my + MAP_H + 16, col)
        x += _tw(t) + 9


def _plot(img, x, series, y0, lo, hi, fmt):
    """One strip chart at y0 (GRAPH_PH tall, value range lo..hi): frame, zero line when in range, hi/lo labels in the
    gutter, one antialiased trace per (values, colour) at px x; a NaN value breaks the trace."""
    x1, y1, k = GRAPH_X + GRAPH_W - 6, y0 + GRAPH_PH - 1, (GRAPH_PH - 1) / (hi - lo)
    cv2.rectangle(img, (GRAPH_PX0, y0), (x1, y1), (70, 70, 70), 1)
    labels = [(fmt.format(hi), y0 + 9), (fmt.format(lo), y1)]
    if lo < 0 < hi:
        yz = int(round(y0 + hi * k))
        cv2.line(img, (GRAPH_PX0, yz), (x1, yz), (110, 110, 110), 1)
        if y0 + 14 < yz < y1 - 12:
            labels.append(('0', yz + 4))
    for t, ty in labels:
        t = fit(t, GRAPH_PX0 - GRAPH_X - 8, 0.4)
        _put(img, t, GRAPH_PX0 - 4 - _tw(t, 0.4), ty, GREY, 0.4)
    for v, colour in series:
        i = np.flatnonzero(np.isfinite(v))
        if len(i):
            pts = np.stack([x[i], np.clip(y0 + (hi - v[i]) * k, y0, y1)], 1).astype(np.int32)
            cv2.polylines(img, np.split(pts, np.flatnonzero(np.diff(i) > 1) + 1), False, colour, 1, AA)


def _live_graph(img, st):
    """LIVE GRAPH of the last GRAPH_S s (ConsoleState history): (a) pan/tilt tracking error, symmetric about zero,
    with the current total error; (b) pan/tilt command. ~0.3 ms (tests/test_dashboard_console.py)."""
    roi = img[GRAPH_Y:GRAPH_Y + GRAPH_H, GRAPH_X:GRAPH_X + GRAPH_W]
    cv2.addWeighted(roi, 0.3, _GRAPH_BG, 0.7, 0, dst=roi)          # translucent: a landscape feed shows through
    cv2.rectangle(img, (GRAPH_X, GRAPH_Y), (GRAPH_X + GRAPH_W - 1, GRAPH_Y + GRAPH_H - 1), (90, 90, 90), 1)
    h = st.graph_window()
    now = h[-1] if len(h) else np.full(5, np.nan)
    x = GRAPH_PX0 + (h[:, 0] - (now[0] - GRAPH_S)) * (GRAPH_X + GRAPH_W - 6 - GRAPH_PX0) / GRAPH_S
    xr = GRAPH_X + GRAPH_W - 8
    # (a) tracking error
    y = GRAPH_Y + 17
    xl = GRAPH_X + 8
    for t, col in (('ERROR deg  ', GREY), ('pan ', CYAN), ('tilt', ORANGE)):   # title + legend (both plots)
        _put(img, t, xl, y, col)
        xl += _tw(t)
    tot = math.hypot(now[1], now[2])
    t = f'{tot:.2f} deg' if math.isfinite(tot) else '--'
    _put(img, t, xr - _tw(t, 0.5), y, WHITE, 0.5)
    _put(img, 'total', xr - _tw(t, 0.5) - _tw('total '), y, GREY)
    a = np.abs(h[:, 1:3])
    a = a[np.isfinite(a)]
    lim = ERR_LIMITS[min(int(np.searchsorted(ERR_LIMITS, a.max() if a.size else 0.0)), len(ERR_LIMITS) - 1)]
    _plot(img, x, ((h[:, 1], CYAN), (h[:, 2], ORANGE)), GRAPH_Y + 24, -lim, lim, '{:+g}')
    # (b) command
    y = GRAPH_Y + 24 + GRAPH_PH + 18
    _put(img, 'COMMAND deg', GRAPH_X + 8, y, GREY)
    t = _fmt(_num(now[4]), '{:+.1f}')
    _put(img, t, xr - _tw(t), y, ORANGE)
    t2 = _fmt(_num(now[3]), '{:+.1f}') + '  '
    _put(img, t2, xr - _tw(t) - _tw(t2), y, CYAN)
    c = h[:, 3:5]
    c = c[np.isfinite(c)]
    lo, hi = (math.floor(c.min() - .5), math.ceil(c.max() + .5)) if c.size else (-1, 1)
    _plot(img, x, ((h[:, 3], CYAN), (h[:, 4], ORANGE)), y + 6, lo, hi, '{:+d}')
    y += 6 + GRAPH_PH + 14
    _put(img, f'-{GRAPH_S:g} s', GRAPH_PX0, y, DIM, 0.4)
    _put(img, 'now', GRAPH_X + GRAPH_W - 6 - _tw('now', 0.4), y, DIM, 0.4)


# ------------------------------------------------------------------ the console
def tracked_view(frame, row, status, width=960):
    """The console's TRACKED feed alone (for the web Gimbal tab): the processed frame resized to `width` with the SAME
    overlays render() draws - planned search path, Darkhorse ellipse / gate / candidates, aim cross, detected laser -
    plus the E-STOP / SAFE STOP border. No side panels (the web page draws those from the status JSON)."""
    h, w = frame.shape[:2]
    s = width / w
    feed = cv2.resize(frame, (width, int(round(h * s))), interpolation=cv2.INTER_AREA if s < 0.5 else cv2.INTER_LINEAR)
    dh = status.get('darkhorse') if isinstance(status.get('darkhorse'), dict) else {}
    se = status.get('search') if isinstance(status.get('search'), dict) else None
    aim = _pair(status.get('aim_px')) or ((w - 1) / 2, (h - 1) / 2)
    if se:
        _feed_search(feed, se, aim, s)
    _feed_darkhorse(feed, dh, s)
    draw_marks(feed, row, status, s, w, h)
    estop = bool(status.get('estop')) or status.get('phase') == 'ESTOP'
    if estop or row.state == 'SAFE_STOP' or dh.get('state') == 'SAFE_STOP':
        cv2.rectangle(feed, (2, 2), (feed.shape[1] - 3, feed.shape[0] - 3), (0, 0, 255), 4)
    return feed


def render(frame, row, status, state=None):
    """status keys (all optional): camera -> CAMERA panel + source chip; run_mode, actuator, phase -> top bar
    (REAL_HARDWARE: red border + SERVOS LIVE); layers -> layer strip; darkhorse -> DARKHORSE panel + feed ellipse/
    gate/candidates; search -> SEARCH mini-map/text + projected path; feasibility -> FEASIBILITY rows;
    buttons_enabled + phase -> button look; estop/paused/aim_px/mode/protocol/port/fw_limits/fps_avg/proc_ms ->
    the loop column (vision.dashboard.status_panel), as in the original dashboard. row (every frame) -> LIVE GRAPH."""
    st = state if state is not None else ConsoleState()
    cam = status.get('camera') if isinstance(status.get('camera'), dict) else None
    dh = status.get('darkhorse') if isinstance(status.get('darkhorse'), dict) else {}
    se = status.get('search') if isinstance(status.get('search'), dict) else None
    st.observe(se)
    st.record(row)
    canvas = _CANVAS.copy()
    # feed: resized copy of the processed frame, letterboxed into FEED_W x FEED_H
    h, w = frame.shape[:2]
    s = min(FEED_W / w, FEED_H / h)
    fw, fh = int(round(w * s)), int(round(h * s))
    # bilinear down to 0.5x (0.25 ms vs 2.4 ms INTER_AREA at 1280x720); area averaging only below that (aliasing)
    feed = cv2.resize(frame, (fw, fh), interpolation=cv2.INTER_AREA if s < 0.5 else cv2.INTER_LINEAR)
    aim = _pair(status.get('aim_px')) or ((w - 1) / 2, (h - 1) / 2)
    projected = _feed_search(feed, se, aim, s) if se else False
    _feed_darkhorse(feed, dh, s)
    draw_marks(feed, row, status, s, w, h)
    ox, oy = (FEED_W - fw) // 2, TOP_H + (FEED_H - fh) // 2
    canvas[oy:oy + fh, ox:ox + fw] = feed
    _live_graph(canvas, st)                  # before the E-STOP border/chip, which stay on top
    if projected:
        _put(canvas, 'cyan: planned search path (projected)', 10, TOP_H + 18, CYAN)
    estop = bool(status.get('estop')) or status.get('phase') == 'ESTOP'
    if estop or row.state == 'SAFE_STOP' or dh.get('state') == 'SAFE_STOP':
        cv2.rectangle(canvas, (2, TOP_H + 2), (FEED_W - 3, TOP_H + FEED_H - 3), (0, 0, 255), 4)
        msg = 'E-STOP LATCHED - PWM OFF' if estop else fit(f'SAFE STOP (servos hold): {row.note}', FEED_W - 40, 0.7, 2)
        _chip(canvas, 12, TOP_H + FEED_H - 46, msg, (0, 0, 200), 0.7, 2, 34)
    _top_bar(canvas, status, cam)
    # loop column (original dashboard panel) + phase tag on its badge
    canvas[:SIDE_H, COL_A:COL_A + COL_W] = status_panel(row, status, SIDE_H, COL_W, legend=False)
    if status.get('phase'):                  # the badge is the tracker state; the phase says whether the loop runs
        t = f'phase {status["phase"]}'
        _put(canvas, t, COL_A + COL_W - 14 - _tw(t), 79, PHASE_COLOUR.get(status['phase'], GREY))
    cv2.line(canvas, (COL_B, 0), (COL_B, SIDE_H), (70, 70, 70), 1)
    y = _camera_panel(canvas, cam)
    _darkhorse_panel(canvas, dh, y + 6)
    layers = status.get('layers')
    _layers(canvas, list(layers) if isinstance(layers, (list, tuple)) else None)
    _buttons(canvas, status, st.controls, dh, se)
    fz = status.get('feasibility')
    _feasibility(canvas, list(fz) if isinstance(fz, (list, tuple)) else None)
    cv2.line(canvas, (COL_A, SEARCH_Y - 3), (COL_A, CONSOLE_H), (70, 70, 70), 1)
    _search_panel(canvas, se, dh, st)
    _put(canvas, fit(status.get('keys') or DEFAULT_KEYS, FEED_W - 20), 10, CONSOLE_H - 8, (130, 130, 130))
    if status.get('run_mode') == 'REAL_HARDWARE':
        cv2.rectangle(canvas, (0, 0), (CONSOLE_W - 1, CONSOLE_H - 1), (0, 0, 255), 8)
    return canvas
