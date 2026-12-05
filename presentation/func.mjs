// Functional check of the Adaptive A/B page: 3 beacons, run, Switch target, Occlude, jitter; reports page errors.
import { spawn } from 'node:child_process';
const url = process.argv[2], port = 9336;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`,
  '--user-data-dir=/private/tmp/claude-501/-Users-garvchanana/2609a06a-4091-4111-9568-e2f6d5123eb5/scratchpad/cdp-func', '--window-size=1600,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(), errors = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200)); });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result?.result?.value;
const click = txt => ev(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === ${JSON.stringify(txt)}); if (b) { b.click(); return true; } return false; })()`);
const snap = () => ev(`(() => { const s = document.body.innerText; const lk = [...s.matchAll(/locked on ([^\\n]+)/g)].map(m => m[1].slice(0, 40)); const t = s.match(/\\bt\\s*=\\s*([0-9.]+)\\s*s/); return { t: t && t[1], lockedOn: lk, designated: (s.match(/Designated target · Beacon \\d/) || [])[0] }; })()`);
await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', { url });
for (let i = 0; i < 60 && !(await ev(`!![...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Run')`)); i++) await sleep(500);
console.log('3 beacons:', await click('3')); await sleep(800);
console.log('run:', await click('Run')); await sleep(12000); console.log('after 12 s', JSON.stringify(await snap()));
console.log('switch:', await click('Switch target')); await sleep(10000); console.log('after switch', JSON.stringify(await snap()));
console.log('occlude:', await click('Occlude 1 s')); await sleep(3000);
await ev(`(() => { const r = document.querySelector('input[type=range]'); if (!r) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(r, '5'); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
await sleep(3000); console.log('after occlude + jitter', JSON.stringify(await snap()));
console.log('pause:', await click('Pause')); const a = await snap(); await sleep(2000); const b = await snap(); await sleep(2000); const c = await snap(); console.log('clock at pause click', a.t, '| +2 s', b.t, '| +4 s', c.t);
console.log('page errors:', errors.length ? errors : 'none');
ws.close(); chrome.kill(); process.exit(0);
