"""SIH 2026 idea deck v2 for SIH26169 on the official template (6 slides). One dominant visual per slide; every number
carries an evidence tag (MEASURED·HW / MEASURED·SIM / CALCULATED / SOURCE-REPORTED / PROPOSED). Sources: NOTES.md.
  python3 build_v2.py  ->  OptiTrack_SIH26169_Presentation_v2.pptx"""
from deckkit import *   # noqa: F401,F403  (helpers + palette shared with build.py)

OUT = 'OptiTrack_SIH26169_Presentation_v2.pptx'
TINT, PURPLE = 'EEF6FF', '5B3FA6'
TAGS = {'HW': ('MEASURED · HW', 'E3F4E8', '1E7B34'), 'SIM': ('MEASURED · SIM', 'E6F0FA', '0B5394'),
        'CALC': ('CALCULATED', 'EFEAFB', PURPLE), 'SRC': ('SOURCE-REPORTED', 'EEF0F2', MUTED),
        'PROP': ('PROPOSED', 'FFF1E5', 'B85A00'), 'IMPL': ('IMPLEMENTED', 'E6F0FA', NAVY), 'LIMIT': ('FIRMWARE LIMIT', 'EEF0F2', MUTED)}


def tag(s, x, y, kind, size=7.5):
    t, fill, col = TAGS[kind]
    w = tw(t, size) + 0.18
    label(s, x, y, w, 0.2, [[(t, {'b': True, 'c': col})]], fill, r=0.5, size=size, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.01)
    return x + w


def line(s, x1, y1, x2, y2, col=MUTED, w=1.25, dash=False, head=False):
    c = arrow(s, x1, y1, x2, y2, col, w) if head else s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, I(x1), I(y1), I(x2), I(y2))
    if not head:
        c.line.color.rgb = rgb(col); c.line.width = Pt(w)
    if dash:
        c.line.dash_style = 4          # dash
    return c


def fbox(s, x, y, w, h, title, sub='', col=BLUE, fill='FFFFFF', tsize=10, ssize=8.6, tcol=None):
    """Flow-chart block: bold title + small mechanism line."""
    box(s, x, y, w, h, fill, col, lw=1.25, r=0.12)
    paras = [[(title, {'b': True, 'c': tcol or col, 's': tsize})]] + ([[(sub, {'s': ssize, 'c': INK})]] if sub else [])
    text(s, x + 0.03, y, w - 0.06, h, paras, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.03)


def callout(s, x, y, w, txt, px=None, py=None, fill=NAVY):
    """Dark label chip on a photo, optional leader line to the feature (px, py) ending in a dot."""
    if px is not None:
        line(s, x + w / 2, y + 0.13, px, py, 'FFFFFF', 1.5)
        line(s, x + w / 2, y + 0.13, px, py, ORANGE, 0.9)
        d = box(s, px - 0.045, py - 0.045, 0.09, 0.09, ORANGE, 'FFFFFF', lw=0.75, shape=MSO_SHAPE.OVAL)
    label(s, x, y, w, 0.26, [[(txt, {'b': True, 'c': 'FFFFFF'})]], fill, 'FFFFFF', r=0.3, size=8.3, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)


prs = Presentation('template_original.pptx')
sid = prs.slides._sldIdLst                      # drop the template's "Important Instructions" slide (7th)
last = list(sid)[6]; prs.part.drop_rel(last.get(qn('r:id'))); sid.remove(last)
S = list(prs.slides)

# ================================================================ 1 TITLE PAGE
s = S[0]
for sh in list(s.shapes):
    if sh.name == 'Picture 4':                   # template's decorative bulb -> our real prototype photo
        sh._element.getparent().remove(sh._element)
tb = next(sh for sh in s.shapes if sh.name == 'TextBox 9')
tb.text_frame.clear()
F = lambda k, v, vs=15: [('•\t' + k + ' – ', {'b': True, 's': 15.5}), (v, {'s': vs})]
write(tb.text_frame, [
    F('Problem Statement ID', 'SIH26169'),
    F('Problem Statement Title', 'Development of an AI-Based Virtual Camera Tracking System for Coarse Alignment of Mobile '
                                 'Free Space Optical Communication (FSOC) Terminals', 13),
    F('Theme', 'Smart Automation, Space Technology'),
    F('PS Category', 'Software'),
    F('Team ID', 'N/A'),
    F('Team Name', 'Team'),
], font='Arial', color='000000', space=9)
tb.left, tb.top, tb.width, tb.height = I(0.36), I(1.95), I(6.9), I(3.55)
for para in tb.text_frame.paragraphs:            # hanging indent: wrapped lines align under the text, not the bullet
    para._pPr.set('marL', str(I(0.30))); para._pPr.set('indent', str(-I(0.30)))
box(s, 0.36, 5.42, 7.05, 1.55, PALE2, LINE)
box(s, 0.36, 5.42, 0.09, 1.55, BLUE, shape=MSO_SHAPE.RECTANGLE)
text(s, 0.55, 5.45, 7.0, 1.5, [[('IDEA TITLE', {'b': True, 'c': MUTED, 's': 9.5})],
                               [('OPTITRACK', {'b': True, 'c': BLUE, 's': 30, 'f': HEAD})],
                               [('Closed-loop coarse alignment for mobile free-space optical communication terminals', {'b': True, 'c': NAVY, 's': 13.5})],
                               [('Phone vision  +  uncertainty-aware tracking  +  real pan / tilt control', {'c': MUTED, 's': 11.5})]], m=0.04)
pic(s, A + 'gimbal_title.jpg', 7.72, 2.05, h=3.75, border='FFFFFF')   # sits where the template's bulb graphic was
label(s, 7.72, 5.80, 3.43, 0.30, [[('REAL PROTOTYPE · phone camera on a 3D-printed pan / tilt gimbal', {'b': True, 'c': 'FFFFFF'})]],
      NAVY, r=0.0, size=8, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)

# ================================================================ 2 IDEA / PROPOSED SOLUTION
s = S[1]; drop_body(s); team_oval(s)
set_title(s, [[('OPTITRACK', {'s': 30})], [('Closed-loop coarse alignment for mobile FSOC terminals', {'s': 16})]])
text(s, 0.35, 1.20, 8.9, 0.36, [[('❖ ', {'c': BLUE, 'b': True}), ('Proposed Solution (Describe your Idea/Solution/Prototype)', {'c': BLUE, 'b': True, 'u': True})]], size=16)
text(s, 0.35, 1.53, 8.75, 0.74, [[('Problem  ', {'b': True, 'c': '8A3B00'}), ('An FSOC beam is very narrow: a small pointing error breaks the link, so a coarse stage must first find the remote '
     'terminal and keep it inside the camera field of view.', {})],
     [('OptiTrack  ', {'b': True, 'c': BLUE}), ('A phone camera observes the remote beacon; OptiTrack decides whether each detection can be trusted, estimates the beacon '
     'direction ', {}), ('and its uncertainty', {'b': True, 'c': NAVY}), (', and drives a pan / tilt gimbal so the ', {}),
     ('camera boresight stays on the beacon', {'b': True, 'c': NAVY}), (' until fine pointing takes over.', {})]], size=10.4, color=INK)
# A — the system chain + closed loop
chain = [('REMOTE BEACON', 'optical beacon on the far terminal', NAVY, 'FFFFFF', None),
         ('PHONE CAMERA', 'image plane · 30 fps', BLUE, 'FFFFFF', None),
         ('OPTITRACK', 'detect · validate · predict · decide', BLUE, BLUE, 'FFFFFF'),
         ('PAN / TILT GIMBAL', 'ESP32 + two servos', ORANGE, 'FFFFFF', None)]
cw, cg, cy = 1.86, 0.43, 2.36
for k, (t, sub, col, fill, tc) in enumerate(chain):
    x = 0.35 + k * (cw + cg)
    box(s, x, cy, cw, 0.74, fill, col, lw=1.5, r=0.14)
    text(s, x, cy, cw, 0.74, [[(t, {'b': True, 'c': tc or col, 's': 11.5})], [(sub, {'s': 9, 'c': tc or INK})]], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    if k < 3:
        arrow(s, x + cw + 0.03, cy + 0.37, x + cw + cg - 0.03, cy + 0.37, NAVY, 2)
gx, camx, fy = 0.35 + 3 * (cw + cg) + cw / 2, 0.35 + cw + cg + cw / 2, cy + 0.94
line(s, gx, cy + 0.74, gx, fy, ORANGE, 1.75); line(s, gx, fy, camx, fy, ORANGE, 1.75); line(s, camx, fy, camx, cy + 0.76, ORANGE, 1.75, head=True)
label(s, 3.55, fy - 0.12, 3.4, 0.24, [[('gimbal motion moves the camera boresight → closed loop', {'b': True, 'c': ORANGE})]], 'FFFFFF', size=9,
      align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.01)
# B — four stages
stages = [('DETECT', 'Optical beacon localisation', ['beacon core + halo test, smear-aware geometry', 'image-plane centroid + confidence'], BLUE),
          ('VALIDATE', 'Could it be the beacon?', ['physical plausibility: max angular rate', 'joint NIS consistency gate (χ²)'], GREEN),
          ('PREDICT', 'Kalman state + uncertainty', ['adaptive measurement noise, bounded process noise', '99 % uncertainty ellipse'], PURPLE),
          ('POINT', 'Fast centring + correction', ['confirmed detection → time-optimal pull-in', 'rate-limited pan / tilt to the ESP32'], ORANGE)]
sw, sg, sy = 2.05, 0.18, 3.56
for k, (t, sub, pts, col) in enumerate(stages):
    x = 0.35 + k * (sw + sg)
    box(s, x, sy, sw, 1.55, 'FFFFFF', LINE, r=0.08)
    box(s, x, sy, sw, 0.07, col, shape=MSO_SHAPE.RECTANGLE)
    c = box(s, x + 0.08, sy + 0.16, 0.34, 0.34, col, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=11, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, x + 0.47, sy + 0.12, sw - 0.5, 0.42, [[(t, {'b': True, 'c': col, 's': 12.5})]], anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + 0.06, sy + 0.55, sw - 0.1, 1.0, [[(sub, {'b': True, 'c': NAVY, 's': 10})]] + [[('• ' + p, {'s': 9, 'c': INK})] for p in pts])
    if k < 3:
        arrow(s, x + sw + 0.01, sy + 0.78, x + sw + sg - 0.01, sy + 0.78, NAVY, 1.5)
# C — state strip
states = [('SEARCH', 'FOV-aware lawnmower scan', BLUE), ('ACQUIRE', '9-frame confirmation', AMBER), ('TRACK', 'lock on the estimate', GREEN),
          ('HOLD', 'keep the estimate on short loss', ORANGE), ('REACQUIRE', 'warm → cold search', PURPLE)]
stw = 8.70 / 5
for k, (t, sub, col) in enumerate(states):
    sh = box(s, 0.35 + k * stw, 5.22, stw + 0.04, 0.36, col, shape=MSO_SHAPE.CHEVRON if k else MSO_SHAPE.PENTAGON)
    write(sh.text_frame, [[(t, {'b': True, 'c': 'FFFFFF'})]], size=10, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, 0.35 + k * stw, 5.58, stw, 0.26, [[(sub, {'c': MUTED})]], size=8.6, align=PP_ALIGN.CENTER)
# D — conventional vs OptiTrack
box(s, 0.35, 5.93, 8.70, 0.92, PALE, LINE, r=0.06)
text(s, 0.45, 5.94, 8.55, 0.30, [[('Conventional centroid tracker   ', {'b': True, 'c': MUTED}), ('DETECT → FILTER → LOCK → CONTROL', {'c': MUTED})]], size=10)
text(s, 0.45, 6.20, 8.55, 0.32, [[('OptiTrack   ', {'b': True, 'c': BLUE}),
     ('DETECT → PLAUSIBILITY → CONSISTENCY → UNCERTAINTY → DECIDE → PREDICT / HOLD / REACQUIRE → CONTROL', {'b': True, 'c': NAVY})]], size=10)
text(s, 0.45, 6.48, 8.55, 0.32, [[('A bright spot is not trusted until it is physically plausible and statistically consistent with the estimate.', {'i': True, 'c': INK})]], size=10)
# right — annotated real photo (crop of WhatsApp 2026-10-04 03.29.07: 859 × 1539 px)
X0, Y0, H = 9.30, 1.25, 5.50
W = H * 859 / 1539
P = lambda px, py: (X0 + px / 859 * W, Y0 + py / 1539 * H)
pic(s, A + 'gimbal_front.jpg', X0, Y0, h=H)
tl, tr = P(150, 410), P(800, 410)
line(s, tl[0], tl[1], tr[0], tr[1], ORANGE, 1.5, dash=True)
pt, pb = P(425, 640), P(425, 960)
line(s, pt[0], pt[1], pb[0], pb[1], ORANGE, 1.5, dash=True)
lens = P(500, 105)
bs = box(s, lens[0] - 0.11, lens[1] - 0.11, 0.22, 0.22, 'FFFFFF', ORANGE, lw=1.5, shape=MSO_SHAPE.OVAL)
write(bs.text_frame, [[('×', {'b': True, 'c': ORANGE})]], size=10, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
callout(s, 9.40, 1.36, 1.40, 'PHONE CAMERA (rear)', *lens)
callout(s, 10.95, 1.98, 1.40, 'OPTICAL BORESIGHT', *P(500, 120))
callout(s, 10.95, 3.20, 1.10, 'TILT AXIS', *P(780, 410))
callout(s, 9.40, 3.55, 1.05, 'PAN AXIS', *P(425, 760))
callout(s, 9.40, 5.25, 0.85, 'ESP32', *P(560, 1380))
label(s, 10.70, 6.47, 1.95, 0.26, [[('REAL PROTOTYPE · BUILT', {'b': True, 'c': 'FFFFFF'})]], GREEN, 'FFFFFF', r=0.3, size=8.3,
      align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)

# ================================================================ 3 TECHNICAL APPROACH
s = S[2]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.22, 8.70, 'Methodology and process for implementation  (Flow Charts / Images / working prototype)', NAVY, size=11.5)
pill(s, 9.25, 1.22, 3.73, 'Technologies to be used', BLUE, size=11.5)
cols = [(0.35, '①  SENSE', BLUE), (3.33, '②  VALIDATE + ESTIMATE', GREEN), (6.31, '③  DECIDE + ACT', ORANGE)]
CW = 2.74
box(s, 3.25, 1.66, 2.90, 4.44, TINT, 'B9D6F2', lw=1, r=0.04)          # the consistency-governed core
for x, t, col in cols:
    text(s, x, 1.66, CW, 0.28, [[(t, {'b': True, 'c': col})]], size=10.5, align=PP_ALIGN.CENTER)
text(s, 3.25, 5.80, 2.90, 0.28, [[('Consistency-Governed Tracking (CGT)', {'b': True, 'c': BLUE})]], size=9.5, align=PP_ALIGN.CENTER)
BH, PITCH, Y1 = 0.48, 0.66, 1.98


def column(x, rows, col):
    """rows: (title, sub) or ('SPLIT', (t1, s1), (t2, s2)); returns the y of the last box bottom."""
    y = Y1
    for k, r in enumerate(rows):
        if r[0] == 'SPLIT':
            hw = (CW - 0.12) / 2
            fbox(s, x, y, hw, BH + 0.06, r[1][0], r[1][1], col, tsize=8.8, ssize=7.8)
            fbox(s, x + hw + 0.12, y, hw, BH + 0.06, r[2][0], r[2][1], col, tsize=8.8, ssize=7.8)
        else:
            tall = r[0] == 'STATE MACHINE'
            fbox(s, x, y, CW, BH + (0.22 if tall else 0), r[0], r[1], col, fill='FFFFFF' if r[0] != 'MOBILE FSOC TERMINAL' else 'F6F8FA')
            y += 0.22 if tall else 0
        if k < len(rows) - 1:
            arrow(s, x + CW / 2, y + BH + 0.01 + (0.06 if r[0] == 'SPLIT' else 0), x + CW / 2, y + PITCH - 0.01, col, 1.5)
        y += PITCH
    return y - PITCH + BH


column(0.35, [('MOBILE FSOC TERMINAL', 'remote optical beacon'), ('PHONE CAMERA', '30 fps class · or virtual camera / MP4'),
              ('FRAME INGESTION', 'timestamped · newest frame only'), ('OPTICAL BEACON DETECTOR', 'core + halo test per candidate'),
              ('SPLIT', ('GEOMETRIC TEST', 'smear-aware'), ('CENTROID', 'sub-pixel estimate'))], BLUE)
column(3.33, [('PHYSICAL PLAUSIBILITY', 'reject impossible angular rates'), ('JOINT NIS CONSISTENCY', 'χ² test against the prediction'),
              ('KALMAN ESTIMATION', 'adaptive R · bounded Q'),
              ('SPLIT', ('UNCERTAINTY', '99 % ellipse'), ('PREDICTION', 'state at command time')),
              ('DECISION INPUT', 'trust · coast · reject + reason code')], GREEN)
yb = column(6.31, [('STATE MACHINE', 'SEARCH · ACQUIRE · TRACK\nHOLD · LOST · REACQUIRE'), ('FAST CENTRING', 'confirm → time-optimal pull-in'),
                   ('PAN / TILT CONTROL', 'rate + travel limits'), ('ESP32 / SERIAL', 'CRC-framed · watchdog · E-STOP'),
                   ('REAL GIMBAL → BORESIGHT', '3D-printed 2-axis, two servos')], ORANGE)
# column hand-offs (elbows) and the physical feedback loop
for (x1, y1), (x2, y2), col in (((0.35 + CW, Y1 + 4 * PITCH + 0.27), (3.33, Y1 + 0.24), BLUE), ((3.33 + CW, Y1 + 4 * PITCH + 0.30), (6.31, Y1 + 0.35), GREEN)):
    c = s.shapes.add_connector(MSO_CONNECTOR.ELBOW, I(x1), I(y1), I(x2), I(y2))
    c.line.color.rgb = rgb(col); c.line.width = Pt(1.75)
    t = etree.SubElement(c.line._get_or_add_ln(), qn('a:tailEnd')); t.set('type', 'triangle')
ly = 6.32
line(s, 6.31 + CW / 2, yb, 6.31 + CW / 2, ly, ORANGE, 1.75)
line(s, 6.31 + CW / 2, ly, 0.22, ly, ORANGE, 1.75)
line(s, 0.22, ly, 0.22, Y1 + PITCH + 0.24, ORANGE, 1.75)
arrow(s, 0.22, Y1 + PITCH + 0.24, 0.34, Y1 + PITCH + 0.24, ORANGE, 1.75)
label(s, 1.55, ly - 0.13, 5.7, 0.26, [[('closed loop: the gimbal moves the phone, so the next frame sees the corrected boresight', {'b': True, 'c': ORANGE})]],
      'FFFFFF', size=9, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.01)
text(s, 0.35, 6.48, 8.7, 0.4, [[('Same tracker runtime in the hosted engine (TypeScript) and the rig backend (Python sidecar) · every decision logged and replayable', {'c': MUTED, 'i': True})]], size=9.2)
# technology stack (what is implemented, not a logo wall)
stack = [('VISION', BLUE, 'beacon detection · smear-aware geometric test · sub-pixel centroid', 'Python · OpenCV · NumPy'),
         ('ESTIMATION', GREEN, 'Kalman filter · covariance → 99 % ellipse · joint NIS gate · adaptive R, bounded Q', 'TypeScript runtime'),
         ('CONTROL', ORANGE, 'rate-limited pan / tilt law · firmware slew + travel limits · fast centring · lawnmower search', 'Python backend · Web Workers'),
         ('HARDWARE', NAVY, 'phone camera over USB (scrcpy) · ESP32: CRC-16 frames, watchdog, E-STOP · 3D-printed 2-axis gimbal', 'ESP32 C++ · MG995-class servos'),
         ('EVIDENCE', PURPLE, 'seeded deterministic replay · pre-registered campaigns · MP4 benchmark (PTZ bypass) · per-frame telemetry', 'automatic performance log')]
for k, (t, col, what, tools) in enumerate(stack):
    y = 1.68 + k * 0.92
    box(s, 9.25, y, 3.73, 0.84, 'FFFFFF', LINE, r=0.08)
    box(s, 9.25, y, 0.07, 0.84, col, shape=MSO_SHAPE.RECTANGLE)
    text(s, 9.38, y + 0.02, 3.55, 0.82, [[(t, {'b': True, 'c': col, 's': 10.5})], [(what, {'s': 8.8, 'c': INK})], [(tools, {'s': 8.3, 'c': MUTED, 'i': True})]])
text(s, 9.25, 6.30, 3.73, 0.55, [[('GUI: Next.js 16 · React 19 · Three.js 3D view · live graphs · Node / Fastify backend · hosted on Vercel', {'c': MUTED})]], size=8.6)

# ================================================================ 4 FEASIBILITY AND VIABILITY
s = S[3]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.22, 4.25, 'Analysis of the feasibility of the idea', BLUE, size=11)
label(s, 4.78, 1.22, 4.45, 0.46, [[('Potential challenges and risks  →', {'b': True, 'c': 'FFFFFF'})], [('Strategies for overcoming these challenges', {'b': True, 'c': 'FFFFFF'})]],
      ORANGE, r=0.3, size=9.8, anchor=MSO_ANCHOR.MIDDLE, m=0.12)
pill(s, 9.40, 1.22, 3.58, 'Engineering readiness (evidence state)', NAVY, size=11)
# block 1 — current prototype
text(s, 0.35, 1.62, 4.25, 0.26, [[('CURRENT PROTOTYPE — real phone, ESP32, 3D gimbal, serial control', {'b': True, 'c': NAVY})]], size=9.6)
pic(s, A + 'gimbal_rear.jpg', 0.35, 1.92, h=2.02)
pic(s, A + 'real_tracking_crop.png', 2.18, 1.92, h=2.02)
for x, w, t in ((0.35, 1.78, 'rear: phone camera + tilt servo'), (2.18, 2.38, 'live camera view: beacon locked + error graph')):
    label(s, x, 3.70, w, 0.24, [[(t, {'b': True, 'c': 'FFFFFF'})]], NAVY, r=0.0, size=7.8, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.01)
meas = [('30 fps', 'phone camera stream into the backend', 'HW'),
        ('≈ 120 ms', 'capture → host latency (median)', 'HW'),
        ('27 ms', 'serial command round trip (p50)', 'HW'),
        ('≈ 0.2°', 'pan holding error, beacon at rest', 'HW'),
        ('±20° / ±12°', 'pan / tilt travel, camera-verified; 30 °/s slew', 'HW+LIMIT')]
for k, (v, d, kind) in enumerate(meas):
    y = 4.05 + k * 0.56
    box(s, 0.35, y, 4.25, 0.50, PALE, LINE, r=0.1)
    text(s, 0.42, y, 1.25, 0.50, [[(v, {'b': True, 'c': BLUE})]], size=13.5, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 1.68, y + 0.01, 2.9, 0.28, [d], size=9.2, color=INK)
    tx = 1.73
    for kd in kind.split('+'):
        tx = tag(s, tx, y + 0.27, kd) + 0.06
# block 2 — risk → engineering response
risks = [('LATENCY', '≈ 120 ms camera stream', 'Measured latency budget; serial on a background thread; fast-centring pull-in. A fixed aim-ahead lead was tested and rejected.', 'SIM'),
         ('MECHANICAL BACKLASH', '≈ 1–2° on reversal', 'Camera-verified centre + limits saved in the ESP32; bounded, rate-limited commands; loop closes through the image.', 'HW'),
         ('BEACON LOSS', 'occlusion · haze · FOV exit', 'Hold, keep the estimate, warm → cold reacquisition: relock 0.03 s after a 2 s outage (baseline 0.57 s).', 'SIM'),
         ('JITTER / NOISE', 'up to ±20 px / frame', 'Plausibility + NIS gates, adaptive R: 100 % of true detections kept at ±10 px (baseline 33 %).', 'SIM'),
         ('LIMITED SEARCH RATE', '4°×3° FOV, 5 °/s slew', 'FOV-aware lawnmower search + feasibility envelope; random-start acquisition ≤ 2 s is coverage-limited and reported per condition.', 'CALC'),
         ('REAL-WORLD VARIABILITY', 'lighting · optics · rigs', 'MP4 benchmark (PTZ bypass), deterministic replay, operator-run HIL sessions with full logs.', 'IMPL')]
for k, (r_, sub, resp, kind) in enumerate(risks):
    y = 1.76 + k * 0.84
    box(s, 4.78, y, 1.45, 0.78, 'FFF6EE', 'F3C9A5', r=0.1)
    text(s, 4.82, y, 1.38, 0.78, [[(r_, {'b': True, 'c': '8A3B00', 's': 9.5})], [(sub, {'s': 8.3, 'c': MUTED})]], anchor=MSO_ANCHOR.MIDDLE)
    arrow(s, 6.25, y + 0.39, 6.40, y + 0.39, NAVY, 1.5)
    box(s, 6.42, y, 2.81, 0.78, 'F1FAF3', 'B9DFC3', r=0.1)
    text(s, 6.47, y + 0.01, 2.72, 0.56, [resp], size=8.5, color=INK)
    tag(s, 6.50, y + 0.55, kind, 7)
# block 3 — readiness ladder
ladder = [('CONCEPT', 'traced to 77 PS requirement rows', 'DONE', GREEN),
          ('SOFTWARE', 'hosted engine + rig backend', 'IMPLEMENTED', GREEN),
          ('SIMULATION', '2,000 held-out runs re-verified from raw logs', 'MEASURED', GREEN),
          ('PHONE CAMERA', '30 fps over USB into the tracker', 'INTEGRATED', GREEN),
          ('ESP32', 'saved calibration · watchdog · E-STOP', 'INTEGRATED', GREEN),
          ('3D GIMBAL', 'printed, assembled, travel verified', 'BUILT', GREEN),
          ('HARDWARE-IN-THE-LOOP', 'closed loop runs live; truth-referenced error pending', 'PARTIALLY VERIFIED', AMBER)]
for k, (t, d, st, col) in enumerate(ladder):
    y = 1.66 + k * 0.67
    box(s, 9.40, y, 3.58, 0.58, 'FFFFFF', LINE, r=0.1)
    text(s, 9.47, y + 0.01, 2.0, 0.56, [[(t, {'b': True, 'c': NAVY, 's': 9.5})], [(d, {'s': 8.2, 'c': MUTED})]], anchor=MSO_ANCHOR.MIDDLE)
    label(s, 11.52, y + 0.15, 1.40, 0.28, [[(st, {'b': True, 'c': 'FFFFFF'})]], col, r=0.5, size=7.8, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.01)
    if k < len(ladder) - 1:
        arrow(s, 10.40, y + 0.585, 10.40, y + 0.665, MUTED, 1.0)
text(s, 9.40, 6.38, 3.58, 0.5, [[('Open: ', {'b': True, 'c': '8A3B00'}), ('truth-referenced hardware pointing error · 30 °/s firmware slew limit', {'c': INK})]], size=8.6)

# ================================================================ 5 IMPACT AND BENEFITS
s = S[4]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.22, 6.35, 'Potential impact on the target audience', BLUE, size=11.5)
pill(s, 6.90, 1.22, 6.08, 'Benefits of the solution (social, economic, environmental, etc.)', NAVY, size=11.5)
label(s, 1.45, 1.70, 4.15, 0.56, [[('COARSE ALIGNMENT LAYER', {'b': True, 'c': 'FFFFFF', 's': 13})], [('OptiTrack: observe → validate → estimate → point', {'c': 'DCE8F5', 's': 9})]],
      NAVY, r=0.15, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
terms = [('MOBILE', 'FSOC terminals', 'vehicles · ships'), ('AIRBORNE', 'FSOC terminals', 'UAVs · aircraft'), ('GROUND', 'FSOC terminals', 'stations · rapid-deploy')]
for k, (t, sub, ex) in enumerate(terms):
    x = 0.45 + k * 2.10
    line(s, 3.52, 2.26, x + 0.95, 2.60, NAVY, 1.25, head=True)
    box(s, x, 2.62, 1.90, 0.80, 'FFFFFF', BLUE, lw=1.25, r=0.12)
    text(s, x, 2.62, 1.90, 0.80, [[(t, {'b': True, 'c': BLUE, 's': 12})], [(sub, {'s': 9.5, 'c': NAVY})], [(ex, {'s': 8.5, 'c': MUTED})]], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    line(s, x + 0.95, 3.42, 3.52, 3.76, NAVY, 1.25, head=True)
box(s, 0.45, 3.78, 6.10, 0.98, 'F1FAF3', GREEN, lw=1.25, r=0.1)
for k, t in enumerate(('FAST INITIAL\nPOINTING', 'ROBUST TRACK\nCUSTODY', 'LOWER ALIGNMENT\nOVERHEAD')):
    x = 0.55 + k * 2.02
    text(s, x, 3.80, 1.90, 0.94, [[(ln, {'b': True, 'c': '1E7B34'})] for ln in t.split('\n')], size=11.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    if k < 2:
        text(s, x + 1.86, 3.80, 0.2, 0.94, [[('+', {'b': True, 'c': GREEN})]], size=16, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
arrow(s, 3.50, 4.77, 3.50, 4.98, GREEN, 1.75)
text(s, 0.45, 4.98, 6.1, 0.3, [[('→ fine pointing and the optical link can take over', {'b': True, 'c': NAVY})]], size=10.5, align=PP_ALIGN.CENTER)
text(s, 0.35, 5.36, 6.35, 0.28, [[('Who benefits', {'b': True, 'c': BLUE})]], size=10.5)
chips(s, 0.35, 5.66, 6.35, ['ISRO / DoS PAT teams', 'optical-terminal developers', 'universities & research labs', 'students'], size=9.2)
bens = [('LOW-COST SENSING', 'A commodity smartphone camera instead of specialised tracking optics for the coarse stage.', ORANGE, 'ECONOMIC'),
        ('SOFTWARE-DEFINED ALIGNMENT', 'Detection, estimation, search and recovery evolve in software without redesigning the optical terminal.', BLUE, 'ECONOMIC'),
        ('HARDWARE-IN-THE-LOOP', 'One architecture runs from simulation, recorded video and the physical pan / tilt gimbal.', GREEN, 'TECHNICAL'),
        ('RESEARCH EXTENSIBILITY', 'A platform for predictive alignment, uncertainty-aware acquisition and link / control co-design.', PURPLE, 'SOCIAL · EDUCATION')]
for k, (t, d, col, cat) in enumerate(bens):
    y = 1.70 + k * 0.90
    box(s, 6.90, y, 6.08, 0.82, 'FFFFFF', LINE, r=0.08)
    box(s, 6.90, y, 0.08, 0.82, col, shape=MSO_SHAPE.RECTANGLE)
    c = box(s, 7.08, y + 0.2, 0.42, 0.42, col, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=12, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, 7.62, y + 0.03, 3.9, 0.3, [[(t, {'b': True, 'c': col})]], size=11.5)
    label(s, 11.55, y + 0.07, 1.35, 0.22, [[(cat, {'b': True, 'c': col})]], 'F6F8FA', LINE, r=0.5, size=7.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.01)
    text(s, 7.62, y + 0.33, 5.3, 0.48, [d], size=9.8, color=INK)
box(s, 6.90, 5.36, 6.08, 0.62, PALE, LINE, r=0.08)
text(s, 7.00, 5.37, 5.9, 0.6, [[('Social ', {'b': True, 'c': NAVY}), ('open, browser-based PAT learning platform  ·  ', {}),
                               ('Environmental ', {'b': True, 'c': NAVY}), ('FSOC: licence-free optical spectrum, immune to electromagnetic interference', {})]], size=9.4, color=INK, anchor=MSO_ANCHOR.MIDDLE)
tag(s, 11.60, 5.82, 'SRC', 7)
box(s, 0.35, 6.25, 12.63, 0.60, 'F6F8FA', LINE, r=0.1)
text(s, 0.45, 6.25, 2.3, 0.6, [[('WHERE IT CAN MATTER', {'b': True, 'c': NAVY, 's': 10})], [('potential application domains', {'c': MUTED, 's': 8.5})]], anchor=MSO_ANCHOR.MIDDLE)
chips(s, 2.75, 6.40, 10.2, ['Mobile FSOC terminals', 'Satellite / ground optical links', 'UAV / airborne optical terminals', 'Rapid-deployment optical links', 'PAT algorithm test benches'], size=9)

# ================================================================ 6 RESEARCH AND REFERENCES
s = S[5]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.22, 6.25, 'Details / Links of the reference and research work', BLUE, size=11.5)
label(s, 6.78, 1.22, 6.20, 0.36, [[('RESEARCH FRONTIER — proposed directions, not yet validated', {'b': True, 'c': 'FFFFFF'})]], ORANGE, r=0.5, size=11,
      anchor=MSO_ANCHOR.MIDDLE, m=0.12)
text(s, 0.35, 1.62, 6.25, 0.28, [[('RESEARCH FOUNDATION — what the design is built on', {'b': True, 'c': NAVY})]], size=10)
found = [('OPTICAL POINTING', 'Gaussian-beam pointing loss and outage under jitter: why coarse error must be bounded before fine pointing', '[1, 2]'),
         ('ESTIMATION + LATENCY', 'Kalman state estimation; latency dominates visual closed loops, so state is evaluated at command time', '[3, 4]'),
         ('STATISTICAL CONSISTENCY', 'innovation residuals, NIS / χ² gating and consistency tests decide when a measurement is trusted', '[3]'),
         ('SEARCH + ACQUISITION', 'FOV-aware scan overlap vs pointing error and jitter; adaptive search; reacquisition', '[5, 6]'),
         ('HARDWARE', 'measured phone-camera latency, servo slew and backlash, camera-verified boresight calibration', 'project evidence')]
for k, (t, d, ref) in enumerate(found):
    y = 1.93 + k * 0.70
    box(s, 0.35, y, 6.25, 0.62, 'FFFFFF', LINE, r=0.08)
    box(s, 0.35, y, 0.07, 0.62, BLUE, shape=MSO_SHAPE.RECTANGLE)
    text(s, 0.48, y + 0.01, 1.95, 0.6, [[(t, {'b': True, 'c': BLUE})]], size=9.8, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 2.40, y + 0.01, 3.55, 0.6, [d], size=8.8, color=INK, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 5.92, y + 0.01, 0.66, 0.6, [[(ref, {'b': True, 'c': MUTED})]], size=8, align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE)
front = [('LATENCY-AWARE POINTING', 'predict line-of-sight at actuation time, not the stale frame — needs a measured servo-response model (a fixed lead was rejected in simulation)'),
         ('PHYSICS-INFORMED ACQUISITION BUDGET', 'one model linking disturbance, slew rate, FOV and capture tolerance — the current model holds only in its stated domain'),
         ('UNCERTAINTY-DRIVEN REACQUISITION', 'choose the next search region from covariance / probability mass and cue regions (non-uniform priors)'),
         ('LINK / CONTROL CO-DESIGN', 'map pointing-error variance and beam radius to received power and link margin (Farid–Hranilovic γ)'),
         ('DISTURBANCE-AWARE CONTROL', 'adapt prediction and controller gain to measured jitter, latency and actuator behaviour')]
for k, (t, d) in enumerate(front):
    y = 1.66 + k * 0.76
    box(s, 6.78, y, 6.20, 0.68, 'FFF8F1', 'F3C9A5', r=0.08)
    c = box(s, 6.86, y + 0.15, 0.36, 0.36, ORANGE, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=10.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, 7.30, y + 0.02, 4.4, 0.3, [[(t, {'b': True, 'c': '8A3B00'})]], size=10)
    tag(s, 11.88, y + 0.07, 'PROP', 7)
    text(s, 7.30, y + 0.29, 5.62, 0.4, [d], size=8.7, color=INK)
text(s, 0.35, 5.47, 12.6, 0.3, [[('We studied acquisition, estimation, uncertainty, control and hardware constraints together — not as separate modules.', {'b': True, 'i': True, 'c': NAVY})]],
     size=10.5, align=PP_ALIGN.CENTER)
box(s, 0.35, 5.80, 12.63, 1.07, PALE, LINE, r=0.05)
refs = ['[1] A. A. Farid, S. Hranilovic, J. Lightwave Technol. 25(7):1702 (2007), doi:10.1109/JLT.2007.899174',
        '[2] Kaymak et al., IEEE Commun. Surveys & Tutorials 20:1104 (2018), doi:10.1109/COMST.2018.2804323',
        '[3] Y. Bar-Shalom, X. R. Li, T. Kirubarajan, Estimation with Applications to Tracking and Navigation, Wiley (2001)',
        '[4] Corke & Good, IEEE Trans. Robotics & Automation 12:671 (1996), doi:10.1109/70.538973',
        '[5] Hechenblaikner, Applied Optics 60:3936 (2021), doi:10.1364/AO.419594',
        '[6] Bashir & Alouini, IEEE Trans. Communications 69:416 (2021), doi:10.1109/TCOMM.2020.3027886',
        '[7] S. Li, Scientific Reports 15:35417 (2025), doi:10.1038/s41598-025-17695-7 — camera-servo laser tracking',
        '[8] SIH26169 problem statement, ISRO / Dept. of Space · OptiTrack technical report, campaign + HIL logs']
for k, r_ in enumerate(refs):
    text(s, 0.42 + (k // 4) * 6.30, 5.82 + (k % 4) * 0.255, 6.25, 0.27, [r_], size=8.3, color=INK, m=0.02)

prs.save(OUT)
print('saved', OUT)
