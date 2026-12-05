"""Laser-spot detector.

Definition of the laser centre (same as docs/PHASE2_GROUND_TRUTH_PROTOCOL.md in the OptiTrack repo, and
what the OptiTrack production detector measures): the **saturated-core centroid** -- the unweighted
centroid of the connected region of clipped pixels that forms the spot's core, in native pixel
coordinates with integer = pixel centre. For a spot too faint to clip, the fallback centre is the
intensity-weighted centroid of the laser-colour-dominant blob above local background (flagged
`saturated=False`, lower confidence).

The brightest *green* region is NOT the centre: on a clipped spot the colour dominance is ~0 at the core
and peaks on the halo ring ~2 core radii out (Phase 2.5 audit). Colour is used only as evidence that a
bright core is a laser (halo support), never to place the centre.
"""
from dataclasses import dataclass, field

import cv2
import numpy as np

CHANNEL = {'green': 1, 'red': 2, 'blue': 0}   # OpenCV BGR order


@dataclass
class Candidate:
    x: float
    y: float
    area: int
    saturated: bool
    halo_support: float
    contrast: float
    peak_excess: float
    aspect: float
    fill: float
    score: float = 0.0
    rejected: str = ''


@dataclass
class Detection:
    x: float
    y: float
    confidence: float
    area: int
    saturated: bool
    n_candidates: int
    candidates: list = field(default_factory=list, repr=False)


class LaserDetector:
    def __init__(self, cfg):
        self.c = cfg
        self.t = CHANNEL[cfg['colour']]
        self.o = [k for k in (0, 1, 2) if k != self.t]

    # ------------------------------------------------------------------ public
    def detect(self, bgr, prior=None, roi_radius=None):
        """bgr: HxWx3 uint8. prior: (x, y) predicted pixel or None. roi_radius: search only a square
        ROI around the prior (caller falls back to the full frame on a miss). Returns (Detection|None, candidates)."""
        h, w = bgr.shape[:2]
        x0 = y0 = 0
        if prior is not None and roi_radius:
            px, py = int(round(prior[0])), int(round(prior[1]))
            x0, y0 = max(0, px - roi_radius), max(0, py - roi_radius)
            x1, y1 = min(w, px + roi_radius + 1), min(h, py + roi_radius + 1)
            if x1 - x0 < 8 or y1 - y0 < 8:
                return None, []
            bgr = bgr[y0:y1, x0:x1]
        cands = self._candidates(bgr, w * h)
        for c in cands:
            c.x += x0
            c.y += y0
            if not c.rejected:
                c.score = self._score(c, prior)
        # satellites: small cores inside the halo of a larger accepted spot are speckle/bloom of that spot, not
        # separate lasers. Suppress anything within 3 equivalent radii of a candidate >= 4x its area.
        live = sorted((c for c in cands if not c.rejected), key=lambda c: -c.area)
        for i, big in enumerate(live):
            if big.rejected:
                continue
            r = 3.0 * np.sqrt(big.area / np.pi)
            for small in live[i + 1:]:
                if not small.rejected and small.area * 4 <= big.area and np.hypot(small.x - big.x, small.y - big.y) <= r:
                    small.rejected = 'satellite'
        ok = [c for c in cands if not c.rejected and c.score >= self.c['min_confidence']]
        if not ok:
            return None, cands
        best = max(ok, key=lambda c: c.score)
        return Detection(best.x, best.y, round(best.score, 4), best.area, best.saturated, len(cands), cands), cands

    # ------------------------------------------------------------------ internals
    def _planes(self, bgr):
        t = bgr[..., self.t].astype(np.int16)
        o1, o2 = bgr[..., self.o[0]].astype(np.int16), bgr[..., self.o[1]].astype(np.int16)
        dom = t - np.maximum(o1, o2)
        return t, np.minimum(o1, o2), dom

    def _candidates(self, bgr, full_area):
        c = self.c
        t, omin, dom = self._planes(bgr)
        clipped = np.minimum(t, omin) >= c['saturation_level']
        # clipped in every channel, or the target channel clipped with the others near white (cyan/yellow-white core).
        # Pixels clipped ONLY in the laser colour are halo bloom, not core (Phase 2.5 definition B).
        core = clipped | ((t >= c['core_min_target']) & (omin >= c['core_min_other']))
        cands = self._components(core.astype(np.uint8), bgr, dom, full_area, saturated=True)
        if not [k for k in cands if not k.rejected] and c['unsaturated_fallback']:
            faint = (t >= c['faint_min_target']) & (dom >= c['faint_min_dominance'])
            cands += self._components(faint.astype(np.uint8), bgr, dom, full_area, saturated=False)
        return cands

    def _components(self, mask, bgr, dom, full_area, saturated):
        c = self.c
        n, lab, stats, cents = cv2.connectedComponentsWithStats(mask, connectivity=8)
        if n <= 1:
            return []
        order = sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])[:c['max_candidates']]
        luma = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        h, w = mask.shape
        out = []
        for i in order:
            x, y, bw, bh, area = stats[i]
            if area < c['min_core_area_px']:
                continue
            cand = Candidate(float(cents[i][0]), float(cents[i][1]), int(area), saturated, 0.0, 0.0, 0.0,
                             max(bw, bh) / max(1, min(bw, bh)), area / float(bw * bh))
            if area > c['max_core_area_fraction'] * full_area:
                cand.rejected = 'too_large'
                out.append(cand)
                continue
            r = int(max(3, 0.5 * np.sqrt(area)))            # ring width scales with spot size
            X0, Y0 = max(0, x - 2 * r - 2), max(0, y - 2 * r - 2)
            X1, Y1 = min(w, x + bw + 2 * r + 2), min(h, y + bh + 2 * r + 2)
            m = (lab[Y0:Y1, X0:X1] == i).astype(np.uint8)
            k1 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
            inner = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
            ring = cv2.dilate(m, k1).astype(bool) & ~inner.astype(bool)
            outer = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * r + 1, 4 * r + 1))).astype(bool) & ~cv2.dilate(m, k1).astype(bool)
            d = dom[Y0:Y1, X0:X1]
            L = luma[Y0:Y1, X0:X1].astype(np.float32)
            cand.halo_support = float((d[ring] >= c['halo_min_dominance']).mean()) if ring.any() else 0.0
            bg = float(np.median(L[outer])) if outer.any() else float(L.min())
            core_l = L[m.astype(bool)]
            cand.contrast = float(core_l.mean() - bg)
            if not saturated:                                # faint spot: intensity-weighted centroid above background
                tv = bgr[Y0:Y1, X0:X1, self.t][m.astype(bool)].astype(np.float32)
                cand.peak_excess = float(tv.max() - tv.mean())   # a spot peaks in the middle; a painted object is flat
                wgt = np.clip(L - bg, 0, None) * m
                if wgt.sum() > 0:
                    yy, xx = np.mgrid[Y0:Y1, X0:X1]
                    cand.x, cand.y = float((xx * wgt).sum() / wgt.sum()), float((yy * wgt).sum() / wgt.sum())
            if saturated and cand.halo_support < c['min_halo_support']:
                cand.rejected = 'no_colour_halo'             # white lamp, window, specular glint
            elif not saturated and cand.peak_excess < c['faint_min_peak_excess']:
                cand.rejected = 'flat'                       # uniformly coloured object, not a spot
            elif cand.contrast < c['min_contrast']:
                cand.rejected = 'low_contrast'
            elif cand.aspect > c['max_aspect']:
                cand.rejected = 'aspect'
            elif cand.fill < c['min_fill']:
                cand.rejected = 'fill'
            out.append(cand)
        return out

    def _score(self, cand, prior):
        evidence = cand.halo_support / 0.7 if cand.saturated else cand.peak_excess / 40.0
        s = (0.45 * min(1.0, evidence)
             + 0.25 * min(1.0, cand.contrast / 120.0)
             + 0.15 * min(1.0, cand.fill / 0.5)
             + 0.15 * (1.0 if cand.saturated else 0.3))
        if prior is not None:                              # soft preference for the predicted location
            d = np.hypot(cand.x - prior[0], cand.y - prior[1])
            s = 0.8 * s + 0.2 * float(np.exp(-d / self.c['prior_sigma_px']))
        return float(s)
