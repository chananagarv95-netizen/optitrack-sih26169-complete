/**
 * Exact 3x3 median (edge-clamped) of src into dst over [x0..x1] x [y0..y1].
 *
 * Same values as sorting the nine neighbours, computed from sorted columns:
 * each column triple is sorted once, and the median of the nine is
 * med3(max of the three column minima, med3 of the column medians, min of the
 * column maxima). Phase 3 profiling (scripts/phase3/profile-sim-fps.mjs) found the
 * per-pixel insertion sort was 72 % of frame time in the combined/max PS cell.
 * scripts/phase3/median-check.mjs asserts bit-identity with the sort.
 */
export function median3x3(src: ArrayLike<number>, dst: Uint8ClampedArray, W: number, H: number, x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1) {
  const c0 = Math.max(0, x0 - 1), c1 = Math.min(W - 1, x1 + 1), n = c1 - c0 + 1;
  const lo = new Uint8Array(n), mi = new Uint8Array(n), hi = new Uint8Array(n);
  for (let y = y0; y <= y1; y++) {
    const ra = Math.max(0, y - 1) * W, rb = y * W, rc = Math.min(H - 1, y + 1) * W;
    for (let k = 0, x = c0; k < n; k++, x++) {
      let a = src[ra + x], b = src[rb + x], c = src[rc + x], t;
      if (a > b) { t = a; a = b; b = t; }
      if (b > c) { t = b; b = c; c = t; }
      if (a > b) { t = a; a = b; b = t; }
      lo[k] = a; mi[k] = b; hi[k] = c;
    }
    const row = y * W;
    for (let x = x0; x <= x1; x++) {
      const p = Math.max(0, x - 1) - c0, q = x - c0, r = Math.min(W - 1, x + 1) - c0;
      const mx = Math.max(lo[p], lo[q], lo[r]), mn = Math.min(hi[p], hi[q], hi[r]);
      const c = mi[r];
      let a = mi[p], b = mi[q], t;
      if (a > b) { t = a; a = b; b = t; }
      if (b > c) { b = c; }
      const md = a > b ? a : b;                     // med3 of the column medians
      // med3(mx, md, mn)
      dst[row + x] = mx > md ? (md > mn ? md : (mx > mn ? mn : mx)) : (mx > mn ? mx : (md > mn ? mn : md));
    }
  }
  return dst;
}
