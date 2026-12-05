"""Shared slide helpers for the SIH26169 decks (python-pptx on the official template)."""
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


try:                                                  # real glyph widths (PowerPoint's own Calibri Bold) for chip sizing
    from PIL import ImageFont
    _BOLD = ImageFont.truetype('/Applications/Microsoft PowerPoint.app/Contents/Resources/DFonts/Calibrib.ttf', 100)
    def tw(t, size):
        return _BOLD.getlength(t) / 100 * size / 72
except OSError:
    def tw(t, size):
        return len(t) * size * 0.0075


def chips(s, x, y, w, items, fill=PALE2, color=NAVY, size=10, h=0.27, gap=0.07):
    """Flow-layout chips inside width w; returns the y below the last row."""
    cx, cy = x, y
    for it in items:
        cw = tw(it, size) + 0.26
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


