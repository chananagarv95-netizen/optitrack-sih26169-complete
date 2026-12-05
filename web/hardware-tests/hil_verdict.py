#!/usr/bin/env python3
"""
Pre-registered PASS / FAIL for the HIL tests whose T-scripts only REPORT numbers (docs/phase4c/hil/HIL_CHECKLISTS.md):
  H2-HIL  T2 + a wire cross-check (what really reached the ESP32) + operator notes
  H3-HIL  T4 runs (photon -> host latency): measurement validity and repeatability
  H4-HIL  T3 runs (closed loop) + step shape (overshoot / oscillation, not in T3) + T5 sweeps (open loop, cardboard)
  H5-HIL  T5 sweeps + direction_test.py + calibrate.py profile on the 3D-printed (Codex) gimbal
Thresholds are fixed below (2026-10-02, before any hardware run). The self-check output records this file's SHA-256,
so a later edit is visible. Nothing here opens a port or moves anything: it reads result files.

    python3 hardware-tests/hil_verdict.py sync SYNC.json before|after        # wall<->monotonic pairs around a rig run
    python3 hardware-tests/hil_verdict.py h2 T2_OUT_DIR RUN_DIR --notes NOTES.json     # H2a: scripted T2
    python3 hardware-tests/hil_verdict.py h2b RUN_DIR --notes NOTES.json                # H2b: real Gimbal tab in a browser
    python3 hardware-tests/hil_verdict.py h3 T4_RESULT.json [...]
    python3 hardware-tests/hil_verdict.py shape RUN_DIR PAGE_LOG.json [--px-per-deg 18.952]   > RUN_DIR/h4_shape.json
    python3 hardware-tests/hil_verdict.py h4 --t3 R.json... --shape S.json... --t5 A.json B.json --sync S.json... --truth T.json...
    python3 hardware-tests/hil_verdict.py h5 --t5 A.json B.json --direction direction_check.json --profile-json P.json \
        --characterization servo_characterization.json
    python3 hardware-tests/hil_verdict.py --selfcheck
"""
import json
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hwlib  # noqa: E402

# ------------------------------------------------------------------------------------- pre-registered thresholds
WEB_IDLE_HOLD_S = 3.0          # demo_phone.py: --web --no-display, no poll for 3 s while TRACKING -> HOLDING
H2 = {'move_tol_deg': 0.5, 'hold_margin_s': 0.5, 'estop_settle_s': 1.0}
H3 = {'runs_min': 3, 'decoded_min': 1500, 'median_spread_ms': 10.0}
H4 = {'truth_frac_min': 0.80, 'static_rmse_deg': 1.0, 'static_p95_deg': 1.5, 'linear_rmse_deg': 1.0, 'lock_pct_min': 95.0,
      'reacq_s': 1.0, 'settle_s': 2.0, 'overshoot_deg': 1.0, 'sign_changes_per_s': 2.0, 'deadband_deg': 0.5, 'reps_min': 3,
      'step_sizes_min': 2, 'steps_min': 20, 'latency_measured_frac': 0.75, 'sync_drift_ms': 2.0,
      't5_claim_deg': {'pan': 0.94, 'tilt': 0.78}, 't5_margin_deg': 0.1, 't5_agree_deg': 0.1}
H5 = {'backlash_deg': 1.0, 'gain_tol': 0.05, 'rms_deg': 0.6, 'max_deg': 1.5, 'agree_gain': 0.02, 'agree_rms_deg': 0.1, 'ppd_axes_rel': 0.05, 'ppd_spread_rel': 0.10}


def load(p):
    return json.load(open(p))


# ------------------------------------------------------------------------------------- sync (for T3 --sync)
def sync(path, phase):
    import t4_photon_host_latency as t4
    d = load(path) if os.path.exists(path) else {}
    d[phase] = t4.sync_pairs()
    if 'before' in d and 'after' in d:
        d['drift_ms'] = round(1000 * abs(t4.mono_minus_wall(d['after']) - t4.mono_minus_wall(d['before'])), 3)
    json.dump(d, open(path, 'w'), indent=1)
    return d.get('drift_ms')


# ------------------------------------------------------------------------------------- H2: wire cross-check
def wire_moves(path):
    """(t, pan, tilt) of every motion command written to the ESP32: cardboard 'BOTH p t' (servo deg), Codex
    '@1,sid,seq,MOVE,pan_cd,tilt_cd*CRC' (centidegrees -> deg)."""
    out = []
    for line in open(path, errors='replace'):
        p = line.rstrip('\n').split(' ', 2)
        if len(p) < 3 or p[1] != '>' or hwlib.fnum(p[0]) is None:
            continue
        w = p[2].split()
        if w and w[0] == 'BOTH' and len(w) == 3:
            out.append((float(p[0]), float(w[1]), float(w[2])))
        elif ',MOVE,' in p[2]:
            f = p[2].split('*')[0].split(',')
            i = f.index('MOVE')
            out.append((float(p[0]), int(f[i + 1]) / 100, int(f[i + 2]) / 100))
    return out


def moved_in(moves, t0, t1, tol, rest):
    """Motion commands inside [t0, t1] that differ by > tol deg (either axis) from the last one sent before t0
    (or from the boot rest position if none was sent)."""
    prev = [m for m in moves if m[0] < t0]
    ref = prev[-1][1:] if prev else rest
    return [m for m in moves if t0 <= m[0] <= t1 and max(abs(m[1] - ref[0]), abs(m[2] - ref[1])) > tol]


def h2(t2_dir, run_dir, notes):
    res, trace = load(os.path.join(t2_dir, 't2_result.json')), load(os.path.join(t2_dir, 't2_trace.json'))
    moves = wire_moves(os.path.join(run_dir, 'serial_wire.log'))
    codex = any(' > @' in l for l in open(os.path.join(run_dir, 'serial_wire.log'), errors='replace'))     # Codex frames start with '@'
    rest = (0.0, 0.0) if codex else (90.0, 90.0)
    polls = [r for r in trace if 'phase' in r]
    act = {r['action']: r['t'] for r in trace if 'action' in r and r['action'] != 'TRACK'}
    tracks = [r['t'] for r in trace if r.get('action') == 'TRACK']
    tag = lambda t: [r['t'] for r in polls if r['tag'] == t]
    tol = H2['move_tol_deg']
    w = {'W1w_no_motion_on_wire_in_preview': moved_in(moves, tag('preview')[0], tracks[0], tol, rest),
         'W3w_no_motion_on_wire_while_page_gone': moved_in(moves, tag('tracking')[-1] + WEB_IDLE_HOLD_S + H2['hold_margin_s'], tracks[1], tol, rest),
         'W4w_no_motion_on_wire_after_estop': moved_in(moves, act['ESTOP'] + H2['estop_settle_s'], polls[-1]['t'], tol, rest)}
    n = load(notes)
    c = {k: not v for k, v in w.items()}
    c['P1_operator_no_motion_before_track'] = n.get('moved_before_track') is False
    c['P2_operator_held_on_page_close'] = n.get('held_after_page_close') is True and n.get('droop_observed') is False
    c['P3_operator_stopped_on_estop'] = n.get('stopped_on_estop') is True
    if codex:
        c['P4_payload_supported_for_codex_estop'] = n.get('payload_supported_for_estop') is True
    real = res['criteria'].get('W0_real_esp32') is True
    verdict = ('PASS' if res['verdict'] == 'PASS' and all(c.values()) else 'FAIL') if real else 'MOCK (W0 not met: not hardware evidence)'
    return {'test': 'H2-HIL web -> ESP32', 't2_verdict': res['verdict'], 't2_criteria': res['criteria'], 'protocol': 'codex' if codex else 'cardboard',
            'wire_moves_total': len(moves), 'offending_wire_moves': {k: v[:5] for k, v in w.items() if v}, 'criteria': c, 'notes': n, 'verdict': verdict}


def h2_browser(run_dir, notes):
    """H2b: the real Gimbal tab in a browser (no T2 trace). Windows come from the run's own operator_log.json
    (monotonic, same clock as serial_wire.log): web-idle HOLD -> next TRACK, and E-STOP -> end."""
    log = load(os.path.join(run_dir, 'operator_log.json'))
    wl = os.path.join(run_dir, 'serial_wire.log')
    moves = wire_moves(wl)
    codex = any(' > @' in l for l in open(wl, errors='replace'))
    rest = (0.0, 0.0) if codex else (90.0, 90.0)
    tracks = [t for t, m in log if m.startswith('TRACK')]
    holds = [t for t, m in log if 'stopped polling' in m]
    estop = next((t for t, m in log if m.startswith('EMERGENCY STOP')), None)
    end = max([m[0] for m in moves] + [t for t, _ in log])
    tol, bad = H2['move_tol_deg'], {}
    for h in holds:
        nxt = min([t for t in tracks if t > h] + ([estop] if estop and estop > h else []) + [end])
        bad.update({f'hold@{h:.3f}': v for v in [moved_in(moves, h + H2['hold_margin_s'], nxt, tol, rest)] if v})
    after = moved_in(moves, estop + H2['estop_settle_s'], end, tol, rest) if estop else []
    n = load(notes)
    c = {'B0_run_is_REAL_HARDWARE': load(os.path.join(run_dir, 'run.json')).get('kind') == 'REAL_HARDWARE',
         'B1_page_close_hold_and_estop_happened': bool(tracks) and bool(holds) and estop is not None,
         'B2_no_motion_on_wire_while_page_gone': bool(holds) and not bad,
         'B3_no_motion_on_wire_after_estop': estop is not None and not after,
         'P1_operator_no_motion_before_track': n.get('moved_before_track') is False,
         'P2_operator_held_on_page_close': n.get('held_after_page_close') is True and n.get('droop_observed') is False,
         'P3_operator_stopped_on_estop': n.get('stopped_on_estop') is True}
    if codex:
        c['P4_payload_supported_for_codex_estop'] = n.get('payload_supported_for_estop') is True
    verdict = ('PASS' if all(c.values()) else 'FAIL') if c['B0_run_is_REAL_HARDWARE'] else 'MOCK (run.json kind is not REAL_HARDWARE: not hardware evidence)'
    return {'test': 'H2-HIL browser Gimbal tab -> ESP32', 'protocol': 'codex' if codex else 'cardboard', 'holds': holds, 'estop_t': estop,
            'offending_wire_moves': {**bad, **({'after_estop': after[:5]} if after else {})}, 'criteria': c, 'notes': n, 'verdict': verdict}


# ------------------------------------------------------------------------------------- H3: T4 runs
def h3(paths):
    runs = [load(p) for p in paths]
    med = [r['latency_host_arrival_ms']['p50'] for r in runs if r.get('latency_host_arrival_ms')]
    per = [{'file': p, 'valid': r.get('valid') is True and r.get('counter_monotonic') is True and r.get('decoded_counter_frames', 0) >= H3['decoded_min'],
            'decoded': r.get('decoded_counter_frames'), 'drift_ms': r.get('sync_drift_ms'), 'host_ms': r.get('latency_host_arrival_ms'),
            'capture_mapped_ms': r.get('latency_device_capture_mapped_ms')} for p, r in zip(paths, runs)]
    c = {'R1_every_run_valid': all(x['valid'] for x in per), 'R2_runs_ge_3': len(per) >= H3['runs_min'],
         'R3_median_spread_le_10ms': len(med) == len(per) and bool(med) and max(med) - min(med) <= H3['median_spread_ms']}
    return {'test': 'H3-HIL photon -> host latency', 'runs': per, 'criteria': c,
            'result_ms': {'median_of_run_medians': float(np.median(med)) if med else None, 'run_medians': med,
                          'p95_max_over_runs': max((x['host_ms']['p95'] for x in per if x['host_ms']), default=None)},
            'verdict': 'PASS' if all(c.values()) else 'FAIL',
            'meaning': 'PASS = the latency was measured validly and repeatably; it says nothing about the latency being low'}


# ------------------------------------------------------------------------------------- H4: step shape + verdict
def step_shape(ts, es, deadband):
    """ts, es: time after the step (s) and signed pan pointing error (deg) up to the next step.
    overshoot = largest excursion past zero against the initial error; sign changes counted where |e| > deadband."""
    if len(es) < 2:
        return None
    s0 = math.copysign(1, es[0]) if es[0] else 1
    overshoot = max(0.0, max(-s0 * e for e in es))
    signs = [math.copysign(1, e) for e in es if abs(e) > deadband]
    changes = sum(a != b for a, b in zip(signs, signs[1:]))
    dur = ts[-1] - ts[0]
    return {'overshoot_deg': overshoot, 'sign_changes': changes, 'window_s': dur, 'sign_changes_per_s': changes / dur if dur > 0 else None}


def shape(run_dir, page_log, ppd):
    import t3_closed_loop as t3
    meta, pages, ft = t3.frame_truth(os.path.join(run_dir, 'annotated.mp4'), page_log)
    rows = hwlib.load_telemetry(run_dir)
    n = min(len(rows), len(ft))
    t = [hwlib.fnum(r.get('timestamp')) for r in rows[:n]]
    cx = (ft[0]['size'][0] - 1) / 2 if ft else 0
    ks = [f['k'] for f in ft[:n]]
    jumps = [k for k in sorted(pages) if pages.get(k - 1) and pages[k]['beacon_px'] and pages[k - 1]['beacon_px']
             and abs(pages[k]['beacon_px'][0] - pages[k - 1]['beacon_px'][0]) > 50]
    starts = [next((i for i in range(n) if ks[i] is not None and ks[i] >= jk), None) for jk in jumps]
    out = []
    for j, i0 in enumerate(starts):
        if i0 is None:
            continue
        i1 = next((s for s in starts[j + 1:] if s is not None), n)
        pts = [(t[i] - t[i0], (ft[i]['truth'][0] - cx) / ppd) for i in range(i0, i1) if ft[i]['truth'] and t[i] is not None]
        s = step_shape([p[0] for p in pts], [p[1] for p in pts], H4['deadband_deg'])
        if s:
            out.append({'k': jumps[j], **s})
    return {'run_dir': run_dir, 'trajectory': meta.get('trajectory'), 'step_px': meta.get('step_px'), 'px_per_deg': ppd, 'steps': out}


def h4(t3s, shapes, t5, syncs, truths):
    R = [load(p) for p in t3s]
    S = [load(p) for p in shapes]
    by = lambda tr: [r for r in R if r.get('trajectory') == tr]
    lock = lambda r: (r.get('lock_retention_percent') or 0) >= H4['lock_pct_min']
    rmse = lambda r: (r.get('pointing_error_deg') or {}).get('rmse', 99)
    c = {'Q0_truth_frames_ge_80pct': bool(R) and all(r['truth_frames'] >= H4['truth_frac_min'] * r['frames'] for r in R),
         'Q2_h6_truth_valid_for_every_run': len(truths) >= len(R) > 0 and all(load(p).get('valid') is True for p in truths),
         'Q1_reps_ge_3_static_linear': len(by('static')) >= H4['reps_min'] and len(by('linear')) >= H4['reps_min'],
         'S1_static_rmse_le_1deg_p95_le_1.5deg': bool(by('static')) and all(rmse(r) <= H4['static_rmse_deg'] and r['pointing_error_deg']['p95'] <= H4['static_p95_deg'] for r in by('static')),
         'S2_static_lock_ge_95pct': bool(by('static')) and all(lock(r) for r in by('static')),
         'S3_static_reacq_le_1s_none_failed': bool(by('static')) and all(r['reacquisition_s'] and all(x is not None and x <= H4['reacq_s'] for x in r['reacquisition_s']) for r in by('static')),
         'L1_linear_rmse_le_1deg': bool(by('linear')) and all(rmse(r) <= H4['linear_rmse_deg'] for r in by('linear')),
         'L2_linear_lock_ge_95pct': bool(by('linear')) and all(lock(r) for r in by('linear'))}
    steps = [s for r in by('step') for s in r['steps']]
    sizes = {}
    for s in S:
        sizes.setdefault(s.get('step_px'), []).append(s)
    shp = [x for s in S for x in s['steps']]
    c['T0_step_sizes_ge_2_with_3_reps'] = sum(len(v) >= H4['reps_min'] for v in sizes.values()) >= H4['step_sizes_min']
    c['T1_every_step_settles_le_2s'] = bool(steps) and all(s['settle_s'] is not None and s['settle_s'] <= H4['settle_s'] for s in steps)
    c['T2_overshoot_le_1deg'] = bool(shp) and all(x['overshoot_deg'] <= H4['overshoot_deg'] for x in shp)
    c['T3_sign_changes_le_2_per_s'] = bool(shp) and all((x['sign_changes_per_s'] or 0) <= H4['sign_changes_per_s'] for x in shp)
    lat = [v for r in by('step') for v in (r.get('photon_to_motion_ms') or [])]
    drift = [load(p).get('drift_ms') for p in syncs]
    c['M1_steps_ge_20_latency_on_75pct'] = len(steps) >= H4['steps_min'] and len(lat) >= H4['latency_measured_frac'] * len(steps)
    c['M2_sync_drift_lt_2ms'] = bool(drift) and all(d is not None and d < H4['sync_drift_ms'] for d in drift)
    t5r = {}
    if t5:
        A, B = load(t5[0]), load(t5[1])
        for ax in ('pan', 'tilt'):
            lim = H4['t5_claim_deg'][ax] + H4['t5_margin_deg']
            ra, rb = A.get(ax, {}).get('residual_rms_deg'), B.get(ax, {}).get('residual_rms_deg')
            ok = None not in (ra, rb) and ra <= lim and rb <= lim and abs(ra - rb) <= H4['t5_agree_deg']
            c[f'O_{ax}_claim_confirmed'] = ok
            t5r[ax] = {'rms_a': ra, 'rms_b': rb, 'limit_deg': lim, 'status': 'CONFIRMED' if ok else 'NOT CONFIRMED (report as measured)'}
    else:
        c['O_t5_sweeps_given'] = False
    return {'test': 'H4-HIL closed-loop pointing', 'criteria': c, 'failed': [k for k, v in c.items() if not v],
            'photon_to_motion_ms': {'n': len(lat), 'steps': len(steps), **({k: round(v, 1) for k, v in hwlib.quantiles(lat).items()} if lat else {})},
            'sync_drift_ms': drift, 't5': t5r, 'step_sizes_px': {str(k): len(v) for k, v in sizes.items()},
            'verdict': 'PASS' if all(c.values()) else 'FAIL'}


# ------------------------------------------------------------------------------------- H5: Codex gimbal
def h5(t5, direction, profile, characterization):
    A, B = load(t5[0]), load(t5[1])
    c = {}
    for ax in ('pan', 'tilt'):
        a, b = A.get(ax) or {}, B.get(ax) or {}
        both = [a, b]
        c[f'G1_{ax}_gain_within_5pct'] = all(abs(x.get('gain_real_per_commanded', 9) - 1) <= H5['gain_tol'] for x in both)
        c[f'G2_{ax}_residual_rms_le_0.6_max_le_1.5'] = all(x.get('residual_rms_deg', 9) <= H5['rms_deg'] and x.get('residual_max_deg', 9) <= H5['max_deg'] for x in both)
        c[f'G3_{ax}_sweeps_agree'] = bool(a and b) and abs(a['gain_real_per_commanded'] - b['gain_real_per_commanded']) <= H5['agree_gain'] and abs(a['residual_rms_deg'] - b['residual_rms_deg']) <= H5['agree_rms_deg']
    d = load(direction)
    c['D1_directions_correct_human_observer'] = d.get('observer') == 'human' and all(
        (d.get('results') or {}).get(ax, {}).get('positive_correct') is True and d['results'][ax].get('negative_correct') is True for ax in ('PAN', 'TILT'))
    p = load(profile)
    cal, meta = p.get('calibration', {}), p.get('_calibration_meta', {})
    prov, res = meta.get('provenance', {}), meta.get('results', {})
    pp, pt = cal.get('px_per_deg_pan'), cal.get('px_per_deg_tilt')
    c['P1_px_per_deg_measured_by_step_test'] = all(prov.get(f'px_per_deg_{ax}') == 'MEASURED (step test)' for ax in ('pan', 'tilt'))
    c['P2_px_per_deg_pan_tilt_within_5pct'] = None not in (pp, pt) and abs(pp - pt) <= H5['ppd_axes_rel'] * (pp + pt) / 2
    spread = lambda ax: (res.get(f'step_{ax}') or {}).get('px_per_deg_spread')
    c['P3_step_spread_le_10pct'] = all(spread(ax) and (spread(ax)[1] - spread(ax)[0]) <= H5['ppd_spread_rel'] * res[f'step_{ax}']['px_per_deg'] for ax in ('pan', 'tilt'))
    k = (load(characterization).get('results') or {}) if characterization else {}
    c['K1_backlash_le_1deg_both_axes'] = all(isinstance(k.get(ax, {}).get('backlash_deg'), (int, float)) and k[ax]['backlash_deg'] <= H5['backlash_deg'] for ax in ('PAN', 'TILT'))
    return {'test': 'H5-HIL 3D gimbal calibration (Codex)', 'criteria': c, 'failed': [k for k, v in c.items() if not v],
            't5': {'a': A, 'b': B}, 'px_per_deg': [pp, pt], 'verdict': 'PASS' if all(c.values()) else 'FAIL'}


# ------------------------------------------------------------------------------------- self-check
def selfcheck():
    import hashlib
    import tempfile
    d = tempfile.mkdtemp()
    J = lambda name, obj: (json.dump(obj, open(os.path.join(d, name), 'w')), os.path.join(d, name))[1]

    # step_shape on a damped response e = 5 exp(-t/tau) cos(w t); exact overshoot at tan(w t) = -1/(w tau)
    tau, w = 0.3, 2 * math.pi / 1.2
    t_star = (math.pi - math.atan(1 / (w * tau))) / w
    true_os = -5 * math.exp(-t_star / tau) * math.cos(w * t_star)
    ts = [i / 30 for i in range(120)]
    es = [5 * math.exp(-t / tau) * math.cos(w * t) for t in ts]
    s = step_shape(ts, es, 0.5)
    assert abs(s['overshoot_deg'] - true_os) < 0.01 and s['sign_changes'] == 1, (s, true_os)
    osc = step_shape(ts, [3 * math.cos(2 * math.pi * 1.5 * t) for t in ts], 0.5)
    assert osc['sign_changes_per_s'] > 2, osc

    # shape() end to end on a synthetic fixed-camera step video (no loop: the error jumps and stays -> no overshoot)
    import csv
    import cv2
    sv = os.path.join(d, 'stepvid'); os.makedirs(sv)
    W, H, cw, ch = 1920, 1080, 1280, 720
    Hsc = cv2.getPerspectiveTransform(np.float32([[0, 0], [W, 0], [W, H], [0, H]]), np.float32([[100, 60], [1180, 50], [1200, 660], [80, 670]]))
    pg = [{'k': k, 'wall_ms': 1e12 + k * 33.3, 'beacon_px': [760 if k < 30 else 1160, 540], 'blink': False} for k in range(60)]
    json.dump({'screen_px': [W, H], 'trajectory': 'step', 'step_px': 200, 'frames': pg}, open(os.path.join(sv, 'page.json'), 'w'))
    vw = cv2.VideoWriter(os.path.join(sv, 'annotated.mp4'), cv2.VideoWriter_fourcc(*'mp4v'), 30, (cw, ch))
    for q in pg:
        vw.write(cv2.cvtColor(cv2.warpPerspective(hwlib.render_screen(W, H, q['k'], q['beacon_px']), Hsc, (cw, ch)), cv2.COLOR_GRAY2BGR))
    vw.release()
    with open(os.path.join(sv, 'telemetry.csv'), 'w', newline='') as f:
        cw_ = csv.writer(f); cw_.writerow(['timestamp', 'state']); cw_.writerows([[100 + k / 30, 'TRACK'] for k in range(60)])
    sh = shape(sv, os.path.join(sv, 'page.json'), 18.952)
    e_after = (cv2.perspectiveTransform(np.float64([[[1160, 540]]]), Hsc.astype(np.float64))[0, 0, 0] - (cw - 1) / 2) / 18.952
    assert sh['step_px'] == 200 and len(sh['steps']) == 1 and sh['steps'][0]['k'] == 30 and sh['steps'][0]['overshoot_deg'] == 0 \
        and sh['steps'][0]['sign_changes'] == 0 and e_after > 0, (sh, e_after)
    sj = os.path.join(d, 'x.sync.json')
    sync(sj, 'before')
    assert sync(sj, 'after') < 2.0 and set(load(sj)) == {'before', 'after', 'drift_ms'}

    # H2 wire cross-check on a synthetic cardboard wire log + T2 trace
    run = os.path.join(d, 'run'); os.makedirs(run)
    tr = [{'t': 10 + i * 0.2, 'tag': 'preview', 'phase': 'PREVIEW'} for i in range(25)] + [{'t': 15.0, 'action': 'TRACK'}] + \
         [{'t': 15.2 + i * 0.2, 'tag': 'tracking', 'phase': 'TRACKING'} for i in range(50)] + \
         [{'t': 30.2 + i * 0.2, 'tag': 'after_gap', 'phase': 'HOLDING'} for i in range(15)] + [{'t': 33.3, 'action': 'TRACK'}] + \
         [{'t': 33.4 + i * 0.2, 'tag': 'tracking2', 'phase': 'TRACKING'} for i in range(25)] + [{'t': 38.5, 'action': 'ESTOP'}] + \
         [{'t': 38.6 + i * 0.2, 'tag': 'estop', 'phase': 'ESTOP'} for i in range(20)]
    t2d = os.path.join(d, 't2'); os.makedirs(t2d)
    json.dump(tr, open(os.path.join(t2d, 't2_trace.json'), 'w'))
    json.dump({'verdict': 'PASS', 'criteria': {'W0_real_esp32': True}}, open(os.path.join(t2d, 't2_result.json'), 'w'))
    good_wire = [(9.0, 'BOTH 90 90'), (15.5, 'BOTH 92 90'), (20.0, 'BOTH 95 91'), (24.9, 'BOTH 96 91'), (28.0, 'BOTH 96 91'), (34.0, 'BOTH 97 92'), (38.4, 'BOTH 98 92'), (40.0, 'BOTH 98 92')]
    notes = J('notes.json', {'moved_before_track': False, 'held_after_page_close': True, 'droop_observed': False, 'stopped_on_estop': True})

    def wire(lines):
        open(os.path.join(run, 'serial_wire.log'), 'w').write(''.join(f'{t:.6f} > {x}\n{t + 0.02:.6f} < PAN=1 TILT=1\n' for t, x in lines))
        return h2(t2d, run, notes)
    assert wire(good_wire)['verdict'] == 'PASS'
    bad = wire(good_wire[:4] + [(29.0, 'BOTH 99 91')] + good_wire[4:])
    assert bad['verdict'] == 'FAIL' and not bad['criteria']['W3w_no_motion_on_wire_while_page_gone'], bad
    assert not wire(good_wire[:1] + [(12.0, 'BOTH 93 90')] + good_wire[1:])['criteria']['W1w_no_motion_on_wire_in_preview']
    assert not wire(good_wire + [(41.0, 'BOTH 92 92')])['criteria']['W4w_no_motion_on_wire_after_estop']
    codex = wire([(9.0, '@1,5,1,HELLO*0000'), (15.5, '@1,5,6,MOVE,59,3*87B6'), (39.9, '@1,5,9,MOVE,300,3*0000')])
    assert codex['protocol'] == 'codex' and not codex['criteria']['W4w_no_motion_on_wire_after_estop'] and not codex['criteria']['P4_payload_supported_for_codex_estop'], codex

    # H2b (browser): windows from operator_log.json
    json.dump([[15.0, 'TRACK: closed loop on (REAL ESP32)'], [28.4, 'HOLD: the web console stopped polling for 3.0 s (servos hold, PWM on); press TRACK to resume'],
               [33.3, 'TRACK: closed loop on (REAL ESP32)'], [38.5, 'EMERGENCY STOP latched. Clear it after inspection.']], open(os.path.join(run, 'operator_log.json'), 'w'))
    json.dump({'kind': 'REAL_HARDWARE'}, open(os.path.join(run, 'run.json'), 'w'))
    wire(good_wire)
    assert h2_browser(run, notes)['verdict'] == 'PASS'
    wire(good_wire + [(41.0, 'BOTH 92 92')])
    hb = h2_browser(run, notes)
    assert hb['verdict'] == 'FAIL' and not hb['criteria']['B3_no_motion_on_wire_after_estop'], hb
    json.dump({'kind': 'SIMULATION'}, open(os.path.join(run, 'run.json'), 'w'))
    assert h2_browser(run, notes)['verdict'].startswith('MOCK')

    # H3
    t4 = lambda m, ok=True: {'valid': ok, 'counter_monotonic': True, 'decoded_counter_frames': 1700, 'sync_drift_ms': 0.4,
                             'latency_host_arrival_ms': {'p50': m, 'p95': m + 9, 'max': m + 20, 'n': 1700}}
    assert h3([J('a.json', t4(118)), J('b.json', t4(121)), J('c.json', t4(124))])['verdict'] == 'PASS'
    assert h3([J('a.json', t4(118)), J('b.json', t4(121)), J('c.json', t4(131))])['criteria']['R3_median_spread_le_10ms'] is False
    assert h3([J('a.json', t4(118)), J('b.json', t4(121))])['verdict'] == 'FAIL'

    # H4
    st = lambda rm, lk, rq: {'trajectory': 'static', 'frames': 1200, 'truth_frames': 1060, 'pointing_error_deg': {'rmse': rm, 'p95': rm * 1.4},
                             'lock_retention_percent': lk, 'reacquisition_s': rq, 'steps': [], 'photon_to_motion_ms': None}
    li = {'trajectory': 'linear', 'frames': 1200, 'truth_frames': 1150, 'pointing_error_deg': {'rmse': 0.8, 'p95': 1.2}, 'lock_retention_percent': 97.0, 'reacquisition_s': [], 'steps': []}
    sp = {'trajectory': 'step', 'frames': 1200, 'truth_frames': 1150, 'pointing_error_deg': {'rmse': 3, 'p95': 6}, 'lock_retention_percent': 90.0,
          'reacquisition_s': [], 'steps': [{'k': i, 'settle_s': 1.1} for i in range(4)], 'photon_to_motion_ms': [180.0, 190.0, 200.0, 210.0]}
    t3s = [J(f's{i}.json', st(0.7, 97.0, [0.0, 0.2, 0.5])) for i in range(3)] + [J(f'l{i}.json', li) for i in range(3)] + [J(f'p{i}.json', sp) for i in range(6)]
    shapes = [J(f'sh{i}.json', {'step_px': 112 if i < 3 else 224, 'steps': [{'overshoot_deg': 0.4, 'sign_changes_per_s': 0.5}] * 4}) for i in range(6)]
    t5a = J('t5a.json', {'pan': {'residual_rms_deg': 0.90}, 'tilt': {'residual_rms_deg': 0.80}})
    t5b = J('t5b.json', {'pan': {'residual_rms_deg': 0.95}, 'tilt': {'residual_rms_deg': 0.84}})
    syncs = [J('sync.json', {'drift_ms': 0.3})]
    truths = [J(f'tr{i}.json', {'valid': True}) for i in range(len(t3s))]
    ok4 = h4(t3s, shapes, [t5a, t5b], syncs, truths)
    assert ok4['verdict'] == 'PASS' and ok4['photon_to_motion_ms']['n'] == 24, ok4
    bad4 = h4([J('s0b.json', st(1.2, 97.0, [0.0, None]))] + t3s[1:], shapes, [t5a, J('t5c.json', {'pan': {'residual_rms_deg': 1.2}, 'tilt': {'residual_rms_deg': 0.8}})], syncs, truths)
    assert set(bad4['failed']) == {'S1_static_rmse_le_1deg_p95_le_1.5deg', 'S3_static_reacq_le_1s_none_failed', 'O_pan_claim_confirmed'}, bad4['failed']
    assert 'M2_sync_drift_lt_2ms' in h4(t3s, shapes, [t5a, t5b], [], truths)['failed']
    assert h4(t3s, shapes, [t5a, t5b], syncs, truths[:-1] + [J('trbad.json', {'valid': False})])['failed'] == ['Q2_h6_truth_valid_for_every_run']

    # H5
    fit = lambda g, r, m: {'gain_real_per_commanded': g, 'residual_rms_deg': r, 'residual_max_deg': m}
    A = J('h5a.json', {'pan': fit(1.01, 0.35, 0.8), 'tilt': fit(0.98, 0.40, 0.9)})
    B = J('h5b.json', {'pan': fit(1.02, 0.38, 0.9), 'tilt': fit(0.99, 0.45, 1.0)})
    dr = J('dir.json', {'observer': 'human', 'results': {ax: {'positive_correct': True, 'negative_correct': True} for ax in ('PAN', 'TILT')}})
    pr = J('prof.json', {'calibration': {'px_per_deg_pan': 18.9, 'px_per_deg_tilt': 19.3}, '_calibration_meta': {
        'provenance': {'px_per_deg_pan': 'MEASURED (step test)', 'px_per_deg_tilt': 'MEASURED (step test)'},
        'results': {'step_pan': {'px_per_deg': 18.9, 'px_per_deg_spread': [18.5, 19.4]}, 'step_tilt': {'px_per_deg': 19.3, 'px_per_deg_spread': [19.0, 19.6]}}}})
    ch = J('char.json', {'results': {'PAN': {'backlash_deg': 0.4}, 'TILT': {'backlash_deg': 0.7}}})
    assert h5([A, B], dr, pr, ch)['verdict'] == 'PASS'
    assert h5([A, B], dr, pr, J('char2.json', {'results': {'PAN': {'backlash_deg': 0.4}, 'TILT': {}}}))['failed'] == ['K1_backlash_le_1deg_both_axes']
    mock = J('dirm.json', {'observer': 'assumed (mock)', 'results': {ax: {'positive_correct': True, 'negative_correct': True} for ax in ('PAN', 'TILT')}})
    r5 = h5([A, J('h5c.json', {'pan': fit(1.08, 0.7, 1.6), 'tilt': fit(0.99, 0.45, 1.0)})], mock, pr, ch)
    assert set(r5['failed']) == {'G1_pan_gain_within_5pct', 'G2_pan_residual_rms_le_0.6_max_le_1.5', 'G3_pan_sweeps_agree', 'D1_directions_correct_human_observer'}, r5['failed']

    sha = hashlib.sha256(open(os.path.abspath(__file__), 'rb').read()).hexdigest()
    print('hil_verdict self-check (SYNTHETIC result files, not hardware evidence): 22/22 -',
          f"step shape: overshoot {s['overshoot_deg']:.3f} deg (exact {true_os:.3f}), 1 sign change; 1.5 Hz oscillation flagged; shape() on a synthetic step video finds the step (k 30, no overshoot); sync round trip drift < 2 ms;",
          'H2 wire: clean -> PASS, motion in preview / page-gone / after E-STOP each caught, Codex MOVE parsed and P4 required; H2b browser run: clean -> PASS, motion after E-STOP -> FAIL, non-REAL run -> MOCK;',
          'H3: 3 runs within 10 ms -> PASS, 13 ms spread -> R3 fail, 2 runs -> FAIL;',
          'H4: all blocks -> PASS (24 latencies pooled), RMSE 1.2 deg + failed reacquisition + pan T5 1.2 deg -> exactly S1, S3, O_pan fail, no sync -> M2 fail, one invalid H6 truth -> exactly Q2 fail;',
          'H5: good -> PASS, missing tilt backlash -> exactly K1 fail, pan gain 1.08 / RMS 0.7 / mock observer -> exactly G1, G2, G3 pan + D1 fail.',
          f'sha256(hil_verdict.py) = {sha}')


if __name__ == '__main__':
    a = sys.argv[1:] or ['--selfcheck']
    opt = lambda k: a[a.index(k) + 1] if k in a else None

    def many(k):
        if k not in a:
            return []
        i = a.index(k) + 1
        out = []
        while i < len(a) and not a[i].startswith('--'):
            out.append(a[i]); i += 1
        return out
    cmd = a[0]
    if cmd == 'sync':
        print('sync drift ms:', sync(a[1], a[2]))
    elif cmd == 'h2':
        print(json.dumps(h2(a[1], a[2], opt('--notes')), indent=1))
    elif cmd == 'h2b':
        print(json.dumps(h2_browser(a[1], opt('--notes')), indent=1))
    elif cmd == 'h3':
        print(json.dumps(h3(a[1:]), indent=1))
    elif cmd == 'shape':
        print(json.dumps(shape(a[1], a[2], float(opt('--px-per-deg') or 18.952)), indent=1))
    elif cmd == 'h4':
        print(json.dumps(h4(many('--t3'), many('--shape'), many('--t5') or None, many('--sync'), many('--truth')), indent=1))
    elif cmd == 'h5':
        print(json.dumps(h5(many('--t5'), opt('--direction'), opt('--profile-json'), opt('--characterization')), indent=1))
    else:
        selfcheck()
