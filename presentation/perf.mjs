// Measure the Adaptive A/B page's main-thread cost in headless Chrome: duration of each setInterval tick (engine steps +
// canvas draws), long tasks (React renders etc.) and frames rendered. node perf.mjs URL [clickText] [seconds]
import { spawn } from 'node:child_process';

const [url, clickText = 'Run', secs = '10', throttle = '1'] = process.argv.slice(2);
const port = 9334;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=/private/tmp/claude-501/-Users-garvchanana/2609a06a-4091-4111-9568-e2f6d5123eb5/scratchpad/cdp-perf',
  '--hide-scrollbars', '--window-size=1600,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 945, deviceScaleFactor: 2, mobile: false });   // MacBook Air retina
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__ticks = []; window.__long = []; window.__raf = 0;
  const si = window.setInterval;
  window.setInterval = (fn, ms, ...a) => si(() => { const t = performance.now(); fn(); if (ms < 50) window.__ticks.push(performance.now() - t); }, ms, ...a);
  new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(e.duration))).observe({ type: 'longtask', buffered: true });
  const loop = () => { window.__raf++; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  window.__lag = []; const probe = () => { const t = performance.now(); setTimeout(() => { window.__lag.push(performance.now() - t); setTimeout(probe, 100); }, 0); }; probe();` });
await send('Emulation.setCPUThrottlingRate', { rate: Number(throttle) });   // 4 = a busy / slower machine
await send('Page.navigate', { url });
await sleep(6000);
const evalv = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result?.result?.value;
for (let i = 0; i < 60 && !(await evalv(`!![...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Run')`)); i++) await sleep(500);
for (const ct of clickText.split('|')) {                      // e.g. "3|Run": choose 3 beacons, then run
  const r = await send('Runtime.evaluate', { expression: `(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(ct)}); if (b) { b.click(); return 'clicked'; } return 'not found'; })()`, returnByValue: true });
  console.log(ct, r.result?.result?.value); await sleep(1500);
}
for (let i = 0; i < 40 && !(await evalv(`!![...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Pause')`)); i++) await sleep(500);
const simT = `(() => { const m = document.body.innerText.match(/\\bt\\s*=\\s*([0-9]+\\.[0-9]+)\\s*s/); return m ? +m[1] : null; })()`;
const t0sim = await evalv(simT); console.log('running:', await evalv(`!![...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Pause')`), 'sim t0', t0sim);
await send('Runtime.evaluate', { expression: 'window.__ticks.length = 0; window.__long.length = 0; window.__raf = 0; window.__lag.length = 0; window.__t0 = performance.now()' });
for (let k = 0; k < Number(secs) / 10; k++) {                // per-10 s slices: does the tick get slower as the run goes on?
  await sleep(10000);
  const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const a = window.__ticks.splice(0), s = [...a].sort((x, y) => x - y);
    return { n: a.length, p50: +(s[s.length >> 1] || 0).toFixed(1), p95: +(s[Math.floor(.95 * s.length)] || 0).toFixed(1), heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 2 ** 20).toFixed(0) : null }; })()` });
  console.log(`t=${(k + 1) * 10}s`, JSON.stringify(r.result.result.value));
}
const out = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1) : null; };
  const dt = (performance.now() - window.__t0) / 1000;
  return { seconds: +dt.toFixed(1), ticks: window.__ticks.length, ticks_per_s: +(window.__ticks.length / dt).toFixed(1), tick_ms_p50: q(window.__ticks, .5), tick_ms_p95: q(window.__ticks, .95),
           long_tasks: window.__long.length, long_ms_total: +window.__long.reduce((a, b) => a + b, 0).toFixed(0), long_ms_p95: q(window.__long, .95), raf_fps: +(window.__raf / dt).toFixed(1), input_delay_ms_p50: q(window.__lag, .5), input_delay_ms_p95: q(window.__lag, .95) };
})()` });
console.log(JSON.stringify(out.result.result.value));
const t1sim = await evalv(simT); console.log('sim seconds per wall second:', t0sim != null && t1sim != null ? +((t1sim - t0sim) / Number(secs)).toFixed(2) : null, '(1.00 = full 30 Hz)');
ws.close(); chrome.kill(); process.exit(0);
