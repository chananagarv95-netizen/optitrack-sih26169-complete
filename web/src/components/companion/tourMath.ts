/**
 * Pure geometry + step logic for the Scout spotlight tour (no DOM, no React), so it can be checked headless:
 *   node src/components/companion/tourMath.check.mjs
 */
export type Placement = 'top' | 'bottom' | 'left' | 'right' | 'center' | 'corner';
export type Rect = { top: number; left: number; width: number; height: number };
export type BubblePos = { top: number; left: number; side: Placement };

/** First index from `from` (inclusive) in direction `dir` whose step is available; -1 when there is none. */
export function nextAvailable(n: number, from: number, dir: 1 | -1, ok: (i: number) => boolean): number {
  for (let i = from; i >= 0 && i < n; i += dir) if (ok(i)) return i;
  return -1;
}

/** Target rect grown by `pad` and clipped to the viewport (minus `margin`); null when nothing of it is on screen. */
export function clampRect(r: Rect, pad: number, vw: number, vh: number, margin = 6): Rect | null {
  const top = Math.max(r.top - pad, margin), left = Math.max(r.left - pad, margin);
  const bottom = Math.min(r.top + r.height + pad, vh - margin), right = Math.min(r.left + r.width + pad, vw - margin);
  if (bottom - top < 8 || right - left < 8) return null;
  return { top, left, width: right - left, height: bottom - top };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/**
 * Where the bubble (bw x bh) goes for a spotlight `spot`. Phones (vw < 640) dock it full-width at the top or bottom,
 * whichever half the target is not in. Otherwise the preferred side is tried, then the opposite side, then the other
 * two; a target too big for any side (the 3-D hero) gets the bubble inside its lower-right corner.
 */
export function placeBubble(spot: Rect | null, pref: Placement, vw: number, vh: number, bw: number, bh: number, gap = 14, m = 12): BubblePos {
  const corner: BubblePos = { top: vh - bh - m - 8, left: vw - bw - m - 8, side: 'corner' };
  if (vw < 640) {
    if (!spot) return { top: clamp((vh - bh) / 2, m, vh - bh - m), left: m, side: 'center' };
    const inLowerHalf = spot.top + spot.height / 2 > vh / 2 && spot.height < vh * 0.7;
    return inLowerHalf ? { top: m + 56, left: m, side: 'top' } : { top: vh - bh - m, left: m, side: 'bottom' };
  }
  if (!spot || pref === 'center') return { top: (vh - bh) / 2, left: (vw - bw) / 2, side: 'center' };
  if (pref === 'corner') return corner;
  const cx = spot.left + spot.width / 2 - bw / 2, cy = spot.top + spot.height / 2 - bh / 2;
  const cand: Record<'top' | 'bottom' | 'left' | 'right', BubblePos> = {
    top: { top: spot.top - bh - gap, left: cx, side: 'top' },
    bottom: { top: spot.top + spot.height + gap, left: cx, side: 'bottom' },
    left: { top: cy, left: spot.left - bw - gap, side: 'left' },
    right: { top: cy, left: spot.left + spot.width + gap, side: 'right' },
  };
  const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
  const order = [pref, opposite[pref], ...(['bottom', 'top', 'right', 'left'] as const).filter(s => s !== pref && s !== opposite[pref])];
  for (const s of order) {
    const p = cand[s];
    const fitsMain = s === 'top' || s === 'bottom' ? p.top >= m && p.top + bh <= vh - m : p.left >= m && p.left + bw <= vw - m;
    if (fitsMain) return { top: clamp(p.top, m, vh - bh - m), left: clamp(p.left, m, vw - bw - m), side: s };
  }
  return corner;
}

/** Angle in degrees (0 = right, 90 = down) from point a to point b, for Scout's antenna/gaze. */
export function pointAngle(ax: number, ay: number, bx: number, by: number): number {
  return (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
}
