"""SIH 2026 idea deck for SIH26169 on the official template (6 slides). Diagrams are native shapes; charts come from
charts.py; every number is from a project evidence file (see NOTES.md).
  python3 build.py   ->  OptiTrack_SIH26169_Presentation.pptx"""
from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

OUT = 'OptiTrack_SIH26169_Presentation.pptx'
A = 'assets/'
BLUE, NAVY, ORANGE, GREEN, AMBER, RED = '0070C0', '0B2545', 'E87722', '2E9D44', 'D9A400', 'C0392B'
INK, MUTED, LINE, PALE, PALE2 = '1F2933', '52606D', 'D3DEE9', 'F3F7FB', 'EAF2FB'
BODY, HEAD = 'Calibri', 'Times New Roman'
I = Inches


def rgb(h):
    return RGBColor.from_string(h)


def box(s, x, y, w, h, fill=None, line=None, lw=0.75, shape=MSO_SHAPE.ROUNDED_RECTANGLE, r=0.10):
    sh = s.shapes.add_shape(shape, I(x), I(y), I(w), I(h))
    sh.shadow.inherit = False
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0] = r
    if fill:
        sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
    else:
        sh.fill.background()
    if line:
        sh.line.color.rgb = rgb(line); sh.line.width = Pt(lw)
    else:
        sh.line.fill.background()
    return sh


def write(tf, paras, size=11, color=INK, bold=False, font=BODY, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, m=0.05, space=0):
    """paras: list of paragraphs; a paragraph is a str or a list of (text, dict) runs. dict keys: b, i, c, s, f, u."""
    tf.word_wrap = True; tf.auto_size = MSO_AUTO_SIZE.NONE; tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = I(m); tf.margin_top = tf.margin_bottom = I(m * 0.6)
    for k, p in enumerate(paras):
        para = tf.paragraphs[0] if k == 0 else tf.add_paragraph()
        para.alignment = align
        if space:
            para.space_after = Pt(space)
        for text, o in ([(p, {})] if isinstance(p, str) else p):
            r = para.add_run(); r.text = text; f = r.font
            f.name = o.get('f', font); f.size = Pt(o.get('s', size)); f.bold = o.get('b', bold); f.italic = o.get('i', False)
            f.underline = o.get('u', False); f.color.rgb = rgb(o.get('c', color))
            rpr = r._r.get_or_add_rPr()                   # °, ×, ± otherwise fall to the theme's East-Asian font (full width)
            for tag in ('a:ea', 'a:cs'):
                el = rpr.find(qn(tag))
                (el if el is not None else etree.SubElement(rpr, qn(tag))).set('typeface', o.get('f', font))
    return tf


def text(s, x, y, w, h, paras, **kw):
    t = s.shapes.add_textbox(I(x), I(y), I(w), I(h))
    write(t.text_frame, paras, **kw)
    return t


def label(s, x, y, w, h, paras, fill, line=None, r=0.12, **kw):
    sh = box(s, x, y, w, h, fill, line, r=r)
    write(sh.text_frame, paras, **kw)
    return sh


def pill(s, x, y, w, txt, fill=BLUE, h=0.36, size=12):
    return label(s, x, y, w, h, [[(txt, {'b': True, 'c': 'FFFFFF'})]], fill, r=0.5, size=size, anchor=MSO_ANCHOR.MIDDLE, m=0.12)


def arrow(s, x1, y1, x2, y2, color=MUTED, w=1.5):
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, I(x1), I(y1), I(x2), I(y2))
    c.line.color.rgb = rgb(color); c.line.width = Pt(w)
    ln = c.line._get_or_add_ln()
    t = etree.SubElement(ln, qn('a:tailEnd')); t.set('type', 'triangle'); t.set('w', 'med'); t.set('len', 'med')
    return c


def pic(s, path, x, y, w=None, h=None, border=LINE):
    p = s.shapes.add_picture(path, I(x), I(y), I(w) if w else None, I(h) if h else None)
    if border:
        p.line.color.rgb = rgb(border); p.line.width = Pt(0.75)
    return p


def chips(s, x, y, w, items, fill=PALE2, color=NAVY, size=10, h=0.27, gap=0.07):
    """Flow-layout chips inside width w; returns the y below the last row."""
    cx, cy = x, y
    for it in items:
        cw = 0.22 + len(it) * size * 0.0083
        if cx + cw > x + w:
            cx, cy = x, cy + h + gap
        label(s, cx, cy, cw, h, [[(it, {'b': True})]], fill, r=0.5, size=size, color=color, align=PP_ALIGN.CENTER,
              anchor=MSO_ANCHOR.MIDDLE, m=0.04)
        cx += cw + gap
    return cy + h


def set_title(s, paras, size=30):
    t = next(sh for sh in s.shapes if sh.is_placeholder and sh.placeholder_format.type in (1, 3))   # TITLE / CENTER_TITLE
    t.text_frame.clear()
    write(t.text_frame, paras, size=size, bold=True, font=HEAD, color='000000', align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)


def team_oval(s):
    for sh in s.shapes:
        if sh.has_text_frame and sh.text_frame.text.strip() == 'Your Team Name':
            sh.text_frame.clear()
            write(sh.text_frame, [[('Binary', {'b': True})], [('Builders', {'b': True})]], size=12, color='4B2C83',
                  align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)


def drop_body(s):
    for sh in list(s.shapes):
        if sh.name.startswith('TextBox 8'):
            sh._element.getparent().remove(sh._element)


prs = Presentation('template_original.pptx')
# the template's 7th slide is its instructions page (to be deleted before upload)
sid = prs.slides._sldIdLst
last = list(sid)[6]; prs.part.drop_rel(last.get(qn('r:id'))); sid.remove(last)
S = list(prs.slides)

# ---------------------------------------------------------------- 1 TITLE
s = S[0]
tb = next(sh for sh in s.shapes if sh.name == 'TextBox 9')
tb.text_frame.clear()
L = lambda k, v, vs=16: [('•  ' + k + ' – ', {'b': True, 's': 17}), (v, {'s': vs})]
write(tb.text_frame, [
    L('Problem Statement ID', 'SIH26169'),
    L('Problem Statement Title', 'Development of an AI-Based Virtual Camera Tracking System for Coarse Alignment of '
                                 'Mobile Free Space Optical Communication (FSOC) Terminals', 14),
    L('Theme', 'Space Technology  (Smart Automation)'),
    L('PS Category', 'Software'),
    L('Team ID', 'N/A'),
    L('Team Name', 'Team'),
], font='Arial', color='000000', space=14)
tb.left, tb.top, tb.width, tb.height = I(0.36), I(2.05), I(6.1), I(4.4)
label(s, 0.36, 6.42, 6.0, 0.62, [[('OptiTrack', {'b': True, 'c': BLUE, 's': 16}), ('   AI-assisted virtual camera tracking for FSOC coarse alignment — '
      'proven in simulation and live on a phone-camera gimbal', {'s': 11, 'c': INK})]], PALE2, LINE, size=11, anchor=MSO_ANCHOR.MIDDLE, m=0.12)

# ---------------------------------------------------------------- 2 IDEA
s = S[1]; drop_body(s); team_oval(s)
set_title(s, [[('OptiTrack', {'s': 30})], [('AI-Assisted Virtual Camera Tracking for FSOC Coarse Alignment', {'s': 17})]])
text(s, 0.35, 1.22, 9.0, 0.4, [[('❖ ', {'c': BLUE, 'b': True}), ('Proposed Solution (Describe your Idea/Solution/Prototype)', {'c': BLUE, 'b': True, 'u': True})]], size=17)
text(s, 0.35, 1.60, 12.6, 0.42, [[('A virtual pan-tilt camera that ', {}), ('finds, locks and holds', {'b': True, 'c': NAVY}),
     (' a moving optical beacon through PS-grade noise, jitter and weather — and the ', {}),
     ('same software already drives a real phone-camera gimbal.', {'b': True, 'c': NAVY})]], size=12.5, color=MUTED)

# column A — detailed explanation: 5 steps
pill(s, 0.35, 2.10, 4.25, 'Detailed explanation of the proposed solution', BLUE, size=11.5)
steps = [('Virtual world', '2000×2000 scene, one or more beacons 5–20 px, straight / circular / figure-8 / random (+ spiral, sinusoidal)'),
         ('Virtual camera', '640×480 at 30 Hz, 4°×3° FOV, pan & tilt rate-limited to 5–10 °/s, starts at the centre'),
         ('Disturbances', 'salt-&-pepper, Gaussian, Poisson noise · ±20 px jitter · haze, fog, rain, low light · platform motion'),
         ('AI tracking loop', 'detect → Adaptive Kalman Tracker → search / lock / reacquire → steer; with several beacons it locks the designated one'),
         ('Evidence built in', 'live statistics, automatic performance log, MP4 benchmark input (PTZ bypass)')]
for k, (t, d) in enumerate(steps):
    y = 2.58 + k * 0.84
    c = box(s, 0.40, y + 0.04, 0.42, 0.42, BLUE, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=13, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, 0.92, y - 0.02, 3.70, 0.84, [[(t, {'b': True, 'c': NAVY, 's': 12})], [(d, {'s': 10.5, 'c': INK})]])
    if k < 4:
        arrow(s, 0.61, y + 0.48, 0.61, y + 0.86, BLUE, 1.25)

# column B — how it addresses the problem
pill(s, 4.80, 2.10, 4.05, 'How it addresses the problem', NAVY, size=11.5)
rows = [('Observe', 'virtual scene + camera view at 30 Hz'),
        ('Acquire & detect', 'lawnmower search + 9-frame confirmed detection'),
        ('Estimate', 'Adaptive Kalman estimate + 99 % uncertainty ellipse'),
        ('Keep in view', 'closed-loop pan / tilt; holds on loss, warm → cold reacquire')]
for k, (need, ans) in enumerate(rows):
    y = 2.58 + k * 0.60
    label(s, 4.80, y, 1.30, 0.50, [[(need, {'b': True})]], PALE2, LINE, size=10.5, color=NAVY, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    arrow(s, 6.12, y + 0.25, 6.36, y + 0.25, BLUE, 1.5)
    label(s, 6.38, y, 2.47, 0.50, [ans], 'FFFFFF', LINE, size=10, color=INK, anchor=MSO_ANCHOR.MIDDLE)
text(s, 4.80, 4.98, 4.05, 0.22, [[('PS stage   →   OptiTrack', {'b': True, 'c': MUTED})]], size=9)
pic(s, A + 'real_tracking_crop.png', 4.80, 5.22, h=1.58)
pic(s, A + 'gimbal_cad_iso.png', 6.72, 5.22, h=1.58)
for x, t in ((4.80, 'Real phone camera locking the laser'), (6.72, '3D-printed pan-tilt gimbal (CAD)')):
    label(s, x, 6.56, 1.86, 0.24, [[(t, {'b': True, 'c': 'FFFFFF'})]], NAVY, r=0.0, size=8.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)

# column C — innovation
pill(s, 9.05, 2.10, 3.93, 'Innovation and uniqueness of the solution', ORANGE, size=11.5)
usps = [('100 % vs 33 %', 'true detections kept under ±10 px camera jitter — consistency-gated Adaptive Tracker (physics + NIS gates)'),
        ('0.03 s', 'relock after the beacon returns from a 2 s outage (baseline 0.57 s) — the estimate is retained, not reset'),
        ('Sim → Real', 'the same tracker runs live on a 3D-printed phone-camera gimbal driven by an ESP32'),
        ('2,000 / 2,000', 'pre-registered test runs re-verified from raw logs — every result is replayable')]
for k, (big, d) in enumerate(usps):
    y = 2.58 + k * 1.06
    box(s, 9.05, y, 3.93, 0.98, 'FFFFFF', LINE)
    box(s, 9.05, y, 0.08, 0.98, ORANGE, shape=MSO_SHAPE.RECTANGLE)
    text(s, 9.20, y + 0.02, 3.75, 0.40, [[(big, {'b': True, 'c': BLUE})]], size=19)
    text(s, 9.20, y + 0.40, 3.75, 0.58, [d], size=10, color=INK)

# ---------------------------------------------------------------- 3 TECHNICAL APPROACH
s = S[2]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.25, 3.95, 'Technologies to be used', BLUE, size=12)
text(s, 0.35, 1.62, 3.95, 0.3, [[('(programming languages, frameworks, hardware)', {'i': True, 'c': MUTED})]], size=10)
groups = [('GUI & 3D', ['TypeScript', 'React 19', 'Next.js 16', 'Three.js', 'Tailwind CSS', 'Canvas charts'], BLUE),
          ('Engine & backend', ['Node.js', 'Fastify 5', 'Web Workers', 'ffmpeg (MP4 input)', 'JSON / CSV logs'], NAVY),
          ('Vision & AI', ['Python', 'OpenCV', 'NumPy', 'Adaptive Kalman filter', 'χ² / NIS gating', 'PSF test'], GREEN),
          ('Hardware validation', ['Android camera (scrcpy)', 'ESP32 · C++', '2× servo gimbal', '3D printing', 'Vercel hosting'], ORANGE)]
y = 1.98
for name, items, col in groups:
    y0 = y
    text(s, 0.48, y - 0.04, 3.8, 0.28, [[(name, {'b': True, 'c': col})]], size=11.5)
    y = chips(s, 0.48, y + 0.27, 3.82, items, size=9) + 0.20
    box(s, 0.35, y0, 0.06, y - y0 - 0.12, col, shape=MSO_SHAPE.RECTANGLE)
pill(s, 4.55, 1.25, 8.43, 'Methodology and process for implementation  (flow chart · working prototype)', NAVY, size=12)
# closed-loop flow chart
flow = [('INPUT', ['Virtual scene generator', 'MP4 benchmark (PTZ bypass)', 'Live phone camera'], BLUE),
        ('DETECT', ['Smear-aware beacon detection', 'ROI + full-frame fallback', 'confidence per frame'], BLUE),
        ('ESTIMATE', ['Physical-plausibility gate', 'NIS gate (χ², 0.999)', 'Kalman: adaptive R, bounded Q'], GREEN),
        ('DECIDE', ['Search planner (lawnmower)', '9-frame confirmation', 'designated-target lock (multi-beacon)'], AMBER),
        ('ACT', ['Rate-limited controller', 'virtual pan-tilt 5–10 °/s', 'or ESP32 servos'], ORANGE)]
bw, gap, x0, fy = 1.50, 0.23, 4.55, 1.78
for k, (head, lines, col) in enumerate(flow):
    x = x0 + k * (bw + gap)
    box(s, x, fy, bw, 1.48, 'FFFFFF', col, lw=1.5)
    label(s, x, fy, bw, 0.34, [[(head, {'b': True, 'c': 'FFFFFF'})]], col, r=0.25, size=11, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + 0.02, fy + 0.38, bw - 0.04, 1.08, [[('• ' + ln, {})] for ln in lines], size=9.3, color=INK)
    if k < 4:
        arrow(s, x + bw + 0.02, fy + 0.74, x + bw + gap - 0.02, fy + 0.74, NAVY, 1.75)
# feedback loop under the boxes
end = x0 + 4 * (bw + gap) + bw / 2
fb = fy + 1.62
for x1, y1, x2, y2, head in ((end, fy + 1.48, end, fb, False), (end, fb, x0 + bw / 2, fb, False), (x0 + bw / 2, fb, x0 + bw / 2, fy + 1.50, True)):
    c = arrow(s, x1, y1, x2, y2, ORANGE, 1.75) if head else s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, I(x1), I(y1), I(x2), I(y2))
    if not head:
        c.line.color.rgb = rgb(ORANGE); c.line.width = Pt(1.75)
label(s, 7.35, fb - 0.13, 2.85, 0.26, [[('camera moves → next frame · 30 Hz closed loop', {'b': True, 'c': ORANGE})]], 'FFFFFF',
      size=9.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)
# state machine
sy = 3.72
text(s, 4.55, sy, 8.4, 0.28, [[('Tracker state machine', {'b': True, 'c': NAVY}), ('  — every transition carries a reason code', {'c': MUTED})]], size=11)
states = [('SEARCH', BLUE), ('ACQUIRE', AMBER), ('TRACK', GREEN), ('DEGRADED', ORANGE), ('REACQUIRE', AMBER), ('LOST → SEARCH', RED)]
cw = 8.43 / len(states)
for k, (st, col) in enumerate(states):
    sh = box(s, 4.55 + k * cw, sy + 0.32, cw + 0.05, 0.42, col, shape=MSO_SHAPE.CHEVRON if k else MSO_SHAPE.PENTAGON)
    write(sh.text_frame, [[(st, {'b': True, 'c': 'FFFFFF'})]], size=10, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
# outputs + prototype
oy = 4.68
label(s, 4.55, oy, 2.75, 0.98, [[('Real-time dashboard', {'b': True, 'c': NAVY, 's': 11.5})],
                                 [('live graphs · 3D gimbal view · health strip · guided demo', {'s': 9.8})]], PALE, LINE, size=10)
label(s, 4.55, oy + 1.08, 2.75, 1.06, [[('Automatic performance log', {'b': True, 'c': NAVY, 's': 11.5})],
                                        [('duration · FPS · acquisition & reacquisition time · mean / max error · lock retention · processing time', {'s': 9.8})]],
      PALE, LINE, size=10)
pic(s, A + 'shot_ab_strip.png', 7.42, oy, w=5.56)
text(s, 7.42, oy + 1.46, 5.56, 0.70, [[('Working prototype — Mission Control, Adaptive A/B: ', {'b': True, 'c': NAVY}),
     ('same seed, same physics, ±10 px jitter. The baseline ', {}), ('rejects', {'b': True, 'c': RED}), (' the beacon; the Adaptive Tracker keeps it ', {}),
     ('TRACKING', {'b': True, 'c': GREEN}), ('.', {})]], size=10, color=INK)

# ---------------------------------------------------------------- 4 FEASIBILITY
s = S[3]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.25, 5.25, 'Analysis of the feasibility of the idea', BLUE, size=12)
for k, (t, c) in enumerate((('Technical ✓ built & tested', GREEN), ('Operational ✓ in a browser', BLUE), ('Economic ✓ phone + ESP32', ORANGE))):
    label(s, 0.35 + k * 1.77, 1.70, 1.70, 0.30, [[(t, {'b': True, 'c': 'FFFFFF'})]], c, r=0.5, size=9.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.02)
kpis = [('30 Hz', 'camera update: 1,800 / 1,800 frames on time  (PS ≥ 30 Hz)'),
        ('22–52 FPS', 'processing across 80 loaded runs  (PS ≥ 20 FPS)'),
        ('2,000 runs', 'pre-registered, re-verified from raw logs: 0 differences'),
        ('Live HIL', 'phone camera 30 fps → Mac → ESP32 gimbal, closed loop')]
for k, (big, d) in enumerate(kpis):
    x, y = 0.35 + (k % 2) * 2.66, 2.12 + (k // 2) * 1.02
    box(s, x, y, 2.59, 0.94, PALE, LINE)
    text(s, x + 0.08, y + 0.02, 2.45, 0.40, [[(big, {'b': True, 'c': BLUE})]], size=19)
    text(s, x + 0.08, y + 0.42, 2.45, 0.52, [d], size=9.6, color=INK)
text(s, 0.35, 4.22, 5.25, 0.28, [[('Accepted true detections under camera jitter', {'b': True, 'c': NAVY}), ('  (PS disturbance, virtual engine)', {'c': MUTED, 's': 9.5})]], size=11)
pic(s, A + 'chart_jitter.png', 0.45, 4.52, h=2.30, border=None)
pill(s, 5.85, 1.25, 3.0, 'Potential challenges and risks', ORANGE, size=12)
pill(s, 9.05, 1.25, 3.93, 'Strategies for overcoming these challenges', GREEN, size=12)
risks = [('Camera jitter & platform vibration', 'up to ±20 px / frame corrupts detections',
          [('Physical-plausibility + NIS gates, adaptive measurement noise → ', {}), ('100 % true detections kept at ±10 px (baseline 33 %)', {'b': True, 'c': BLUE})]),
         ('Beacon lost to occlusion, haze, fog', 'link breaks while the platform moves',
          [('Hold position, keep the estimate, warm → cold search → ', {}), ('relock 0.03 s after it returns (baseline 0.57 s)', {'b': True, 'c': BLUE})]),
         ('Slow acquisition from a random start', '4°×3° FOV vs a 5 °/s slew limit',
          [('Lawnmower search + 9-frame confirmation + time-optimal pull-in → ', {}), ('0.52 s faster, +4.6 pp within 2 s, 0 false locks', {'b': True, 'c': BLUE}), (' (held-out test)', {'c': MUTED})]),
         ('Glints, star field, reflections', 'look like a beacon for a frame',
          [('PSF-consistency test + both gates → ', {}), ('0 wrong-target locks', {'b': True, 'c': BLUE}), (' in the campaigns', {'c': MUTED})]),
         ('Real-hardware latency & gear play', '~150 ms camera stream, 1–2° backlash',
          [('Measured latency budget, background serial thread, rate-limited servo commands; ', {}), ('aim-ahead tested and rejected', {'b': True, 'c': BLUE})])]
for k, (t, sub, strat) in enumerate(risks):
    y = 1.75 + k * 1.00
    box(s, 5.85, y, 3.0, 0.90, 'FFF6EE', 'F3C9A5')
    text(s, 5.93, y + 0.04, 2.88, 0.84, [[(t, {'b': True, 'c': '8A3B00', 's': 11})], [(sub, {'s': 9.5, 'c': MUTED})]])
    arrow(s, 8.87, y + 0.45, 9.03, y + 0.45, NAVY, 1.75)
    box(s, 9.05, y, 3.93, 0.90, 'F1FAF3', 'B9DFC3')
    text(s, 9.13, y + 0.04, 3.80, 0.84, [strat], size=10.2, color=INK, anchor=MSO_ANCHOR.MIDDLE)

# ---------------------------------------------------------------- 5 IMPACT
s = S[4]; drop_body(s); team_oval(s)
stats = [('1 browser tab', 'complete PAT test bench: no camera, pan-tilt or optics to buy', BLUE),
         ('4+ motions × 5 disturbances', 'every PS scenario configurable and repeatable from a seed', NAVY),
         ('0.03 s', 'relock after the beacon returns — links come back almost at once', GREEN),
         ('Sim → Real', 'validated live on a smartphone-camera gimbal', ORANGE)]
for k, (big, d, col) in enumerate(stats):
    x = 0.35 + k * 3.17
    box(s, x, 1.25, 3.08, 1.05, 'FFFFFF', LINE)
    box(s, x, 1.25, 3.08, 0.07, col, shape=MSO_SHAPE.RECTANGLE)
    text(s, x + 0.08, 1.33, 2.95, 0.42, [[(big, {'b': True, 'c': col})]], size=17)
    text(s, x + 0.08, 1.74, 2.95, 0.54, [d], size=9.8, color=INK)
pill(s, 0.35, 2.48, 6.25, 'Potential impact on the target audience', BLUE, size=12)
aud = [('ISRO / DoS PAT teams', 'develop and validate coarse-pointing algorithms before costly hardware trials'),
       ('Students & researchers', 'a free, browser-based FSOC / PAT lab with live graphs and a guided demo'),
       ('Defence & disaster response', 'rapid-deploy optical links need fast acquisition and reacquisition'),
       ('UAV & satellite terminal makers', 'reusable tracker + test harness: MP4 benchmark, automatic performance logs')]
for k, (t, d) in enumerate(aud):
    x, y = 0.35 + (k % 2) * 3.17, 2.98 + (k // 2) * 1.42
    box(s, x, y, 3.08, 1.32, PALE, LINE)
    c = box(s, x + 0.10, y + 0.12, 0.40, 0.40, BLUE, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=12, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, x + 0.58, y + 0.08, 2.46, 0.50, [[(t, {'b': True, 'c': NAVY})]], size=11.5, anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + 0.10, y + 0.60, 2.92, 0.72, [d], size=10, color=INK)
pill(s, 6.80, 2.48, 6.18, 'Benefits of the solution (social, economic, environmental, etc.)', NAVY, size=12)
ben = [('ECONOMIC', 'replaces expensive cameras, pan-tilt units and optics in early R&D; the hardware prototype is a phone, an ESP32 and two hobby servos', ORANGE),
       ('SOCIAL', 'hands-on space-technology skills for students; FSOC can connect remote and disaster-hit regions', BLUE),
       ('ENVIRONMENTAL', 'licence-free optical spectrum and low-power links, without adding to RF congestion', GREEN),
       ('STRATEGIC', 'an indigenous, documented and replayable PAT stack for India’s optical-communication missions', NAVY)]
for k, (t, d, col) in enumerate(ben):
    y = 2.98 + k * 0.72
    box(s, 6.80, y, 6.18, 0.64, 'FFFFFF', LINE)
    label(s, 6.80, y, 1.55, 0.64, [[(t, {'b': True, 'c': 'FFFFFF'})]], col, r=0.12, size=10.5, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    text(s, 8.42, y, 4.52, 0.64, [d], size=10, color=INK, anchor=MSO_ANCHOR.MIDDLE)
# roadmap
text(s, 0.35, 5.88, 2.0, 0.3, [[('Next steps', {'b': True, 'c': NAVY})]], size=11.5)
road = [('Now', 'virtual tracker · multi-beacon · live gimbal'), ('Next', 'standalone desktop app'), ('Then', 'outdoor laser-link trial'), ('Future', 'UAV / satellite terminal integration')]
for k, (t, d) in enumerate(road):
    x = 0.35 + k * 3.17
    sh = box(s, x, 6.17, 3.12, 0.60, [GREEN, BLUE, NAVY, ORANGE][k], shape=MSO_SHAPE.CHEVRON if k else MSO_SHAPE.PENTAGON)
    write(sh.text_frame, [[(t + '  ', {'b': True, 'c': 'FFFFFF', 's': 11}), (d, {'c': 'FFFFFF', 's': 9.8})]], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0.25)

# ---------------------------------------------------------------- 6 REFERENCES
s = S[5]; drop_body(s); team_oval(s)
pill(s, 0.35, 1.25, 7.5, 'Details / Links of the reference and research work', BLUE, size=12)
refs = [('PAT survey (mobile FSO)', 'Kaymak et al., IEEE Commun. Surveys & Tutorials 20:1104 (2018), doi:10.1109/COMST.2018.2804323'),
        ('Search vs pointing error & jitter', 'Hechenblaikner, Applied Optics 60:3936 (2021), doi:10.1364/AO.419594'),
        ('Adaptive acquisition search', 'Bashir & Alouini, IEEE Trans. Communications 69:416 (2021), doi:10.1109/TCOMM.2020.3027886'),
        ('Acquisition time vs scan speed', 'Zhao et al., Remote Sensing 17:738 (2025), doi:10.3390/rs17050738'),
        ('Sub-second acquisition', 'Wang et al., Optics & Laser Technology 193:114313 (2026), doi:10.1016/j.optlastec.2025.114313'),
        ('Camera-servo laser tracking', 'S. Li, Scientific Reports 15:35417 (2025), doi:10.1038/s41598-025-17695-7'),
        ('Latency in visual servo loops', 'Corke & Good, IEEE Trans. Robotics & Automation 12:671 (1996), doi:10.1109/70.538973'),
        ('Optimum scan rate', 'Mallett & Brennan, Proceedings of the IEEE 51:596 (1963), doi:10.1109/PROC.1963.2207'),
        ('Multiple-model estimation', 'Blom & Bar-Shalom, IEEE Trans. Automatic Control 33:780 (1988)')]
for k, (topic, ref) in enumerate(refs):
    y = 1.72 + k * 0.50
    c = box(s, 0.35, y + 0.05, 0.32, 0.32, NAVY, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=10, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    text(s, 0.75, y - 0.02, 7.15, 0.52, [[(topic, {'b': True, 'c': BLUE, 's': 10.5})], [(ref, {'s': 9.6, 'c': INK})]])
# links box
box(s, 0.35, 6.25, 7.5, 0.58, PALE, LINE)
text(s, 0.45, 6.27, 7.35, 0.56, [[('Problem statement ', {'b': True, 'c': NAVY}), ('SIH26169 · ISRO / Department of Space · sih.gov.in', {})],
                                 [('Live demo ', {'b': True, 'c': NAVY}), ('optitrack-red-demo.vercel.app', {'c': BLUE, 'u': True}),
                                  ('   ·   Tools  ', {'b': True, 'c': NAVY}), ('opencv.org · nextjs.org · threejs.org · github.com/Genymobile/scrcpy', {})]], size=9.8, color=INK)
# research journey timeline
pill(s, 8.10, 1.25, 4.88, 'Our research & validation journey', NAVY, size=12)
journey = [('Baseline', 'virtual camera, PS scenarios, GUI and performance log', BLUE),
           ('Requirements audit', '77 PS rows traced; MP4 benchmark path (PTZ bypass)', BLUE),
           ('Adaptive Tracker', 'physics + NIS gates, adaptive noise, lock on the estimate', GREEN),
           ('Search & acquisition study', 'lawnmower planner; observability model; pre-registered campaigns', GREEN),
           ('Fast centring', 'confirmed detection + time-optimal pull-in, held-out tested', AMBER),
           ('Hardware in the loop', 'phone camera + ESP32 on a cardboard rig, then the 3D-printed gimbal', ORANGE)]
for k, (t, d, col) in enumerate(journey):
    y = 1.78 + k * 0.84
    c = box(s, 8.14, y + 0.06, 0.40, 0.40, col, shape=MSO_SHAPE.OVAL)
    write(c.text_frame, [[(str(k + 1), {'b': True, 'c': 'FFFFFF'})]], size=12, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, m=0)
    if k < len(journey) - 1:
        ln = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, I(8.34), I(y + 0.47), I(8.34), I(y + 0.90))
        ln.line.color.rgb = rgb(LINE); ln.line.width = Pt(2)
    text(s, 8.64, y, 4.34, 0.80, [[(t, {'b': True, 'c': NAVY, 's': 11.5})], [(d, {'s': 9.8, 'c': INK})]])

prs.save(OUT)
print('saved', OUT)
