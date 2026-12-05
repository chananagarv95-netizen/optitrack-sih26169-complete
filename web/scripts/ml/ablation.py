#!/usr/bin/env python3
"""
A0/A1/A2 system ablation and F1-F4 feature ablation, grouped by recording.

A0  CV-only            deterministic association score selects the winner
A1  CV + ML selection  ML score ranks and gates the candidates
A2  CV + ML filter     ML drops sub-threshold candidates, CV score still selects

The question is never "is candidate F1 higher" — it is whether the frame-level
selection the tracker depends on actually improves. A model that classifies well
but does not improve selection is not worth shipping.

Usage: python3 scripts/ml/ablation.py [--dataset datasets/candidates/train.ndjson]
"""
from __future__ import annotations
import argparse, json, os
from collections import defaultdict
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import GroupKFold

TIER_A = ['core_area_log','total_area_log','core_to_bloom_ratio','peak_intensity','saturation_fraction',
          'mean_intensity','intensity_std','green_dominance','hue_mean','hue_circular_std','local_contrast',
          'background_mean','background_std','snr_db','gradient_mean','radial_falloff']
F4_DROP = ['core_area_log','core_to_bloom_ratio']


def load(path):
    rows = [json.loads(l) for l in open(path) if l.strip()]
    return [r for r in rows if r['label'] in (0, 1)]


def frames_of(rows, scores):
    by = defaultdict(list)
    for r, s in zip(rows, scores):
        by[(r['recording_id'], r['frame_id'])].append((r, s))
    return by


def selection(rows, ml_scores, tau, arm):
    """Frame-level selection outcome for one arm."""
    present = hit = absent = false_alarm = miss = switches = 0
    last = None
    for key, cands in sorted(frames_of(rows, ml_scores).items()):
        has_target = any(r['label'] == 1 for r, _ in cands)
        cv = lambda r: (r['cv'].get('association_score') or r['cv'].get('quality') or 0) if r['cv']['eligible'] else -1
        if arm == 'A0':
            best = max(cands, key=lambda c: cv(c[0]))
            accepted = cv(best[0]) >= 0
        elif arm == 'A1':
            best = max(cands, key=lambda c: c[1])
            accepted = best[1] >= tau
        else:  # A2 — ML filters, the deterministic score still chooses
            survivors = [c for c in cands if c[1] >= tau] or []
            if not survivors:
                best, accepted = max(cands, key=lambda c: c[1]), False
            else:
                best, accepted = max(survivors, key=lambda c: cv(c[0])), True
        if has_target:
            present += 1
            if accepted and best[0]['label'] == 1: hit += 1
            if not accepted: miss += 1
        else:
            absent += 1
            if accepted: false_alarm += 1
        if accepted:
            pos = (best[0]['features']['rank_by_area'], key[1])
            if last is not None and last[1] == key[1] - 1 and best[0]['label'] != 1: switches += 1
            last = (pos, key[1])
    return {'top1': hit / present if present else None,
            'miss': miss / present if present else None,
            'false_alarm': false_alarm / absent if absent else None,
            'identity_switches': switches,
            'frames_present': present, 'frames_absent': absent}


def run(rows, feature_names, seed=42):
    """Out-of-fold ML scores under leave-one-recording-out grouping."""
    x = np.array([[r['features'][f] for f in feature_names] for r in rows], dtype=float)
    y = np.array([r['label'] for r in rows], dtype=int)
    g = np.array([r['recording_id'] for r in rows])
    oof = np.full(len(y), np.nan)
    n = min(len(set(g.tolist())), 8)
    for tr, te in GroupKFold(n_splits=n).split(x, y, g):
        m = HistGradientBoostingClassifier(max_iter=200, max_depth=6, random_state=seed)
        w = np.where(y[tr] == 1, len(y[tr]) / (2 * max((y[tr] == 1).sum(), 1)),
                     len(y[tr]) / (2 * max((y[tr] == 0).sum(), 1)))
        m.fit(x[tr], y[tr], sample_weight=w)
        oof[te] = m.predict_proba(x[te])[:, 1]
    return oof


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dataset', default='datasets/candidates/train.ndjson')
    ap.add_argument('--tau', type=float, default=0.5)
    ap.add_argument('--out', default='datasets/models/ablation.json')
    args = ap.parse_args()
    rows = load(args.dataset)
    if not rows: raise SystemExit('no labelled rows')
    synthetic = all(r.get('is_synthetic') for r in rows)
    record = json.load(open(args.dataset.replace('.ndjson', '.dataset_record.json')))
    order = record['feature_order']
    sets = {'F1 appearance': TIER_A,
            'F2 appearance+geometry': order,
            'F3 +temporal': None,
            'F4 F2 minus core/bloom': [f for f in order if f not in F4_DROP]}

    print(f"dataset: {len(rows)} labelled candidates, {len(set(r['recording_id'] for r in rows))} recordings")
    print(f"evidence class: {'SYNTHETIC ONLY — not evidence of real-world quality' if synthetic else 'includes real recordings'}\n")
    out = {'dataset': args.dataset, 'synthetic_only': synthetic, 'tau': args.tau, 'arms': {}}

    a0 = selection(rows, np.zeros(len(rows)), args.tau, 'A0')
    print(f"{'feature set':<26}{'arm':<5}{'top-1':>9}{'miss':>9}{'false alarm':>13}{'id switches':>13}")
    print(f"{'(deterministic)':<26}{'A0':<5}{a0['top1']:>9.4f}{a0['miss']:>9.4f}{(a0['false_alarm'] if a0['false_alarm'] is not None else float('nan')):>13.4f}{a0['identity_switches']:>13}")
    out['arms']['A0'] = a0

    for name, feats in sets.items():
        if feats is None:
            print(f"{name:<26}{'—':<5}{'skipped: Tier-C tracker features are excluded until a leakage-safe closed-loop experiment exists':>0}")
            out['arms'][name] = {'skipped': 'Tier-C excluded (closed-loop leakage unresolved)'}
            continue
        oof = run(rows, feats)
        for arm in ('A1', 'A2'):
            s = selection(rows, oof, args.tau, arm)
            fa = s['false_alarm'] if s['false_alarm'] is not None else float('nan')
            print(f"{name:<26}{arm:<5}{s['top1']:>9.4f}{s['miss']:>9.4f}{fa:>13.4f}{s['identity_switches']:>13}")
            out['arms'][f'{name} / {arm}'] = s

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    json.dump(out, open(args.out, 'w'), indent=1)
    print(f"\nwritten: {args.out}")
    if synthetic:
        print("\nNOTE: every row is synthetic. A0 already saturates this corpus, so there is no")
        print("      headroom for ML to demonstrate improvement. This run validates the harness,")
        print("      not the model.")


if __name__ == '__main__':
    main()
