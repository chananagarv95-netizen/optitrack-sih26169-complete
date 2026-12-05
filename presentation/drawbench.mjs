// Micro-benchmark in headless Chrome: the A/B camera draw (new ImageData + 4 writes/px) vs a reused ImageData + Uint32 view.
import { spawn } from 'node:child_process';
const port = 9335;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`,
  '--user-data-dir=/private/tmp/claude-501/-Users-garvchanana/2609a06a-4091-4111-9568-e2f6d5123eb5/scratchpad/cdp-bench', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id === 1) { console.log(JSON.stringify(m.result.result.value)); ws.close(); chrome.kill(); process.exit(0); } });
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { returnByValue: true, expression: `(() => {
  const w = 640, h = 480, gray = new Uint8ClampedArray(w * h).map(() => Math.random() * 255), c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), N = 120;
  let t0 = performance.now();
  for (let n = 0; n < N; n++) { const img = ctx.createImageData(w, h); for (let i = 0, j = 0; i < gray.length; i++, j += 4) { const v = gray[i]; img.data[j] = v; img.data[j+1] = v; img.data[j+2] = v; img.data[j+3] = 255; } ctx.putImageData(img, 0, 0); }
  const old = (performance.now() - t0) / N;
  const img = ctx.createImageData(w, h), u32 = new Uint32Array(img.data.buffer);
  t0 = performance.now();
  for (let n = 0; n < N; n++) { for (let i = 0; i < gray.length; i++) { const v = gray[i]; u32[i] = 0xff000000 | (v << 16) | (v << 8) | v; } ctx.putImageData(img, 0, 0); }
  const neu = (performance.now() - t0) / N;
  return { old_ms_per_canvas: +old.toFixed(2), new_ms_per_canvas: +neu.toFixed(2) };
})()` } }));
