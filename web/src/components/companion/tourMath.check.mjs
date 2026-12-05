// Self-check for the Scout tour engine's pure logic. Run: node src/components/companion/tourMath.check.mjs
import assert from 'node:assert/strict';
import { clampRect, nextAvailable, placeBubble, pointAngle } from './tourMath.ts';
import { TOURS, tourFor } from '../../lib/guide/tours.ts';

// step skipping: missing anchors are skipped both ways; -1 when nothing is left
const ok = (avail) => (i) => avail[i];
assert.equal(nextAvailable(4, 0, 1, ok([false, true, false, true])), 1);
assert.equal(nextAvailable(4, 2, 1, ok([false, true, false, true])), 3);
assert.equal(nextAvailable(4, 2, -1, ok([false, true, false, true])), 1);
assert.equal(nextAvailable(4, 0, -1, ok([false, true, false, true])), -1);
assert.equal(nextAvailable(3, 0, 1, ok([false, false, false])), -1, 'no anchors on the page -> nothing to show');

// spotlight clipping
assert.deepEqual(clampRect({ top: 100, left: 100, width: 200, height: 50 }, 8, 1280, 800), { top: 92, left: 92, width: 216, height: 66 });
assert.equal(clampRect({ top: -500, left: 0, width: 100, height: 100 }, 8, 1280, 800), null, 'off-screen target -> no spotlight');
const hero = clampRect({ top: 0, left: 0, width: 1280, height: 900 }, 8, 1280, 800);
assert.equal(hero.height, 788, 'taller than the viewport -> clipped to it');

// bubble placement stays inside the viewport
const inside = (p, vw, vh, bw, bh) => p.left >= 0 && p.top >= 0 && p.left + bw <= vw && p.top + bh <= vh;
const s = { top: 300, left: 500, width: 200, height: 100 };
assert.equal(placeBubble(s, 'bottom', 1280, 800, 360, 200).side, 'bottom');
assert.equal(placeBubble({ ...s, top: 650 }, 'bottom', 1280, 800, 360, 200).side, 'top', 'no room below -> flips above');
assert.equal(placeBubble(hero, 'right', 1280, 800, 360, 200).side, 'corner', 'target fills the screen -> inside corner');
for (const vw of [375, 768, 1280]) for (const pref of ['top', 'bottom', 'left', 'right', 'center', 'corner']) {
  const bw = Math.min(380, vw - 24), p = placeBubble(s, pref, vw, 740, bw, 220);
  assert.ok(inside(p, vw, 740, bw, 220), `inside viewport vw=${vw} pref=${pref}`);
}
assert.equal(placeBubble({ top: 600, left: 10, width: 300, height: 60 }, 'top', 375, 740, 351, 220).side, 'top', 'phone: target low -> bubble docks at top');
assert.equal(placeBubble({ top: 80, left: 10, width: 300, height: 60 }, 'top', 375, 740, 351, 220).side, 'bottom', 'phone: target high -> bubble docks at bottom');

assert.equal(Math.round(pointAngle(0, 0, 10, 0)), 0);
assert.equal(Math.round(pointAngle(0, 0, 0, 10)), 90);

// tours: every page tour exists, has unique ids and non-empty copy
for (const path of ['/', '/dashboard', '/benchmark', '/research', '/guide']) {
  const t = tourFor(path);
  assert.ok(t && t.length >= 3, `tour for ${path}`);
  assert.equal(new Set(t.map(x => x.id)).size, t.length, `unique step ids ${path}`);
  for (const st of t) assert.ok(st.title && st.body.length > 20, `copy ${path}/${st.id}`);
}
assert.equal(tourFor('/fsoc-lab'), null);
assert.ok(Object.keys(TOURS).length >= 5);
console.log('tourMath.check: OK');
