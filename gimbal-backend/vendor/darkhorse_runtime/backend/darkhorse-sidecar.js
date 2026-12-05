"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Darkhorse runtime sidecar: one JSON request per stdin line, one JSON response per stdout
 * line (same order). Used by the Python hardware loop (tracker/darkhorse.py).
 *   {"op":"init","config":{...RuntimeConfig},"envelope":{...}}  -> describe + envelope
 *   {"op":"step","t":..,"pose":[p,t],"meas":[p,t]|null,"sigma_deg":..} -> per-frame output
 *   {"op":"reset","t":..} | {"op":"ping"}
 * Every error is answered ({"ok":false,"error":...}); the caller treats it as a runtime fault.
 */
const node_readline_1 = require("node:readline");
const darkhorse_runtime_1 = require("./darkhorse-runtime");
let rt = null;
const send = (o) => process.stdout.write(JSON.stringify(o) + '\n');
(0, node_readline_1.createInterface)({ input: process.stdin }).on('line', line => {
    let req;
    try {
        req = JSON.parse(line);
    }
    catch {
        send({ ok: false, error: 'bad json' });
        return;
    }
    try {
        if (req.op === 'init') {
            rt = new darkhorse_runtime_1.DarkhorseRuntime(req.config);
            send({ ok: true, id: req.id, describe: rt.describe(), envelope: rt.envelope((req.envelope ?? {})) });
        }
        else if (req.op === 'ping')
            send({ ok: true, id: req.id, pong: true });
        else if (!rt)
            send({ ok: false, id: req.id, error: 'not initialised' });
        else if (req.op === 'step')
            send({ ok: true, id: req.id, out: rt.step(req) });
        else if (req.op === 'reset') {
            rt.reset(Number(req.t ?? 0));
            send({ ok: true, id: req.id });
        }
        else
            send({ ok: false, id: req.id, error: `unknown op ${req.op}` });
    }
    catch (e) {
        send({ ok: false, id: req.id, error: e instanceof Error ? e.message : String(e) });
    }
}).on('close', () => process.exit(0));
