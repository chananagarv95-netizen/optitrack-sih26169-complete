// Self-check for the Gimbal tab's startup assistant / SYSTEM HEALTH derivation. Run: node src/lib/guide/hardwareStatus.check.mjs
import assert from 'node:assert/strict';
import { brand, healthStrip, startupSteps } from './hardwareStatus.ts';

const by = (cells) => Object.fromEntries(cells.map(c => [c.name, c.state]));
const step = (st, title) => startupSteps(st).find(s => s.title.startsWith(title));

assert.ok(healthStrip(null).every(c => c.state === 'UNAVAILABLE'), 'no live status -> all UNAVAILABLE');

const preview = {
  link_ok: true, armed: false, estop: false, phase: 'PREVIEW', actuator: 'MOCK_ESP32', fw_limits: null,
  camera: { label: 'PHONE CAMERA', source: 'PHONE_SCRCPY', connected: true, stalled: false, fps_measured: 30 },
  layers: [['DETECTOR', 'OK', ''], ['SEARCH', 'OFF', 'hold']], darkhorse: { state: 'SEARCH' }, row: { detected: 0 },
  buttons_enabled: { TRACK: true }, run: { id: 'r1', dir: 'runs/phone-1', profile: null },
};
let h = by(healthStrip(preview));
assert.equal(h.CAMERA, 'CONNECTED'); assert.equal(h.ESP32, 'READY'); assert.equal(h.PAN, 'READY');
assert.equal(h.SEARCH, 'OFF'); assert.equal(h.CALIBRATION, 'DEGRADED'); assert.equal(h.EVIDENCE, 'RUNNING');
assert.equal(step(preview, 'Phone camera').tone, 'ok');
assert.equal(step(preview, 'ESP32').tone, 'info', 'mock ESP32 is flagged, not OK');
assert.equal(step(preview, 'Pan & tilt').tone, 'wait');
assert.equal(step(preview, 'ARM').tone, 'wait');

const lostCam = { ...preview, camera: { ...preview.camera, connected: false } };
assert.equal(by(healthStrip(lostCam)).CAMERA, 'LOST');
assert.equal(step(lostCam, 'Phone camera').tone, 'fail');

const estop = { ...preview, estop: true, phase: 'ESTOP', buttons_enabled: { TRACK: false } };
h = by(healthStrip(estop));
assert.equal(h.ESP32, 'SAFE STOP'); assert.equal(h.PAN, 'SAFE STOP');
assert.equal(step(estop, 'ARM').tone, 'fail');

const endStop = { ...preview, phase: 'TRACKING', armed: true, actuator: 'REAL_ESP32', fw_limits: [[-20, 20], [-20, 20]],
  row: { detected: 1, fw_pan_deg: 19.8, fw_tilt_deg: 3 }, darkhorse: { state: 'TRACK' } };
h = by(healthStrip(endStop));
assert.equal(h.PAN, 'DEGRADED'); assert.equal(h.TILT, 'RUNNING'); assert.equal(h.TRACKER, 'RUNNING');
assert.equal(step(endStop, 'ARM').tone, 'ok'); assert.equal(step(endStop, 'If lost').tone, 'ok');

const lost = { ...endStop, darkhorse: { state: 'LOST' } };
assert.equal(by(healthStrip(lost)).TRACKER, 'LOST');
assert.equal(step(lost, 'If lost').tone, 'wait');
assert.equal(brand('DARKHORSE TRACK'), 'ADAPTIVE TRACK'); assert.equal(brand('darkhorse / spiral'), 'adaptive / spiral');
assert.equal(brand('Darkhorse runtime error'), 'Adaptive runtime error'); assert.equal(brand('CGT (Dark-Horse)'), 'ADAPTIVE');
assert.equal(brand('Codex firmware, profile codex3d'), 'ESP32 firmware, profile codex3d'); assert.equal(brand('cgt_state'), 'cgt_state');
console.log('hardwareStatus: all checks passed');
