import { createSimulationRun } from '../../backend/sim-run';
import type { SimulationConfig } from '../../backend/schema';

/** Adaptive A/B engines off the main thread: both arms step here at 30 Hz from the same configs the page built, so the
 * results are the ones the page used to compute itself; the page only accounts and draws. Each tick posts both steps
 * plus a copy of each camera frame (transferred). Live controls mutate the configs the engines read every frame. */
type Arm = 'baseline' | 'cgt';
const ARMS: Arm[] = ['baseline', 'cgt'];
let cfg: Record<Arm, SimulationConfig> | null = null;
let sims: Record<Arm, ReturnType<typeof createSimulationRun>> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let gen = 0;                                   // echoed with every step, so the page can drop steps from a reset run

function tick() {
  if (!sims) return;
  const steps = { baseline: sims.baseline.step(), cgt: sims.cgt.step() };
  const gray = { baseline: sims.baseline.engine.synth.gray.slice().buffer, cgt: sims.cgt.engine.synth.gray.slice().buffer };
  const est = (a: Arm) => { const e = sims![a].engine.estimator; return { initialized: e.initialized, az: e.az.angle, el: e.el.angle }; };
  self.postMessage({ type: 'step', gen, steps, gray, est: { baseline: est('baseline'), cgt: est('cgt') } }, { transfer: [gray.baseline, gray.cgt] });
}

self.onmessage = (event: MessageEvent) => {
  const m = event.data;
  try {
    if (m.type === 'init') { if (timer) clearInterval(timer); timer = null; gen = m.gen; cfg = m.configs; sims = { baseline: createSimulationRun(cfg!.baseline), cgt: createSimulationRun(cfg!.cgt) }; }
    else if (m.type === 'run') { if (!timer) timer = setInterval(tick, 1000 / 30); }
    else if (m.type === 'pause') { if (timer) clearInterval(timer); timer = null; }
    else if (m.type === 'jitter' && cfg) for (const a of ARMS) cfg[a].jitter_px_per_frame = m.value;
    else if (m.type === 'occlude' && cfg) for (const a of ARMS) cfg[a].occlusion = { start_s: m.start_s, duration_s: m.duration_s };
    else if (m.type === 'redesignate' && sims) for (const a of ARMS) sims[a].engine.redesignate(m.x, m.y, m.r);
  } catch (error) {
    if (timer) clearInterval(timer); timer = null;
    self.postMessage({ type: 'error', error: error instanceof Error ? error.message : String(error) });
  }
};
