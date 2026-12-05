// Screenshot the local OptiTrack dashboard through Chrome DevTools: open a page, optionally click a button by its text,
// wait, capture. node shoot.mjs URL OUT.png [clickText] [waitMs]
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [url, out, clickText = '', waitMs = '6000'] = process.argv.slice(2);
const port = 9333;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=/private/tmp/claude-501/-Users-garvchanana/2609a06a-4091-4111-9568-e2f6d5123eb5/scratchpad/cdp-prof',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1600,1000', 'about:blank'], { stdio: 'ignore' });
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
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1.5, mobile: false });
await send('Page.navigate', { url });
await sleep(5000);
for (const ct of clickText.split('|').filter(Boolean)) {      // several clicks: "Just look around|Run"
  const r = await send('Runtime.evaluate', { expression: `(() => { const b = [...document.querySelectorAll('button,a,[role=button]')].find(x => x.textContent.trim().toUpperCase().includes(${JSON.stringify(ct.toUpperCase())})); if (b) { b.click(); return 'clicked'; } return 'not found'; })()`, returnByValue: true });
  console.log(ct, r.result?.result?.value);
  await sleep(1500);
}
await sleep(Number(waitMs));
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log('wrote', out);
ws.close(); chrome.kill();
process.exit(0);
