#!/usr/bin/env python3
"""
Train the OptiTrack candidate verifier and export a runtime artifact.

The verifier answers one question per candidate: how likely is this candidate to
be the actual optical target? It never detects, tracks or controls anything.

Design constraints that this script enforces rather than assumes:
  * splits are grouped by recording — never by frame (adjacent frames of a 30 fps
    clip are near-duplicates, and a random split silently leaks the test set)
  * the sealed test split is never read here
  * the operating threshold is chosen on validation folds, never on test data
  * every artifact records the dataset hash, feature order, seed and versions
    needed to reproduce it

Usage:
  python3 scripts/ml/train_verifier.py \
      --dataset datasets/candidates/train.ndjson \
      --out datasets/models [--seed 42] [--synthetic-ok]

Training on a synthetic-only dataset is refused unless --synthetic-ok is given,
and any artifact produced that way is stamped evidence_class="synthetic_only".
"""
from __future__ import annotations
import argparse, hashlib, json, os, platform, sys, time
from collections import Counter, defaultdict

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import GroupKFold

ARTIFACT_SCHEMA = "verifier_artifact_v1"


# --------------------------------------------------------------------------- io
def load(path):
    rows = []
    with open(path) as fh:
        for line in fh:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    if not rows:
        raise SystemExit(f"{path} contains no rows")
    return rows


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def matrix(rows, feature_order):
    """Feature matrix plus the validity flags, in the schema's declared order."""
    x = np.array([[r["features"][f] for f in feature_order] for r in rows], dtype=np.float64)
    valid_names = sorted(rows[0].get("valid", {}).keys())
    v = np.array([[r.get("valid", {}).get(k, 1) for k in valid_names] for r in rows], dtype=np.float64)
    return np.hstack([x, v]) if valid_names else x, valid_names


# ------------------------------------------------------------------- evaluation
def selection_metrics(rows, scores, threshold):
    """
    How the verifier is actually used: rank the candidates in a frame, take the
    argmax, accept only above the floor. Frame-level, not candidate-level.
    """
    frames = defaultdict(list)
    for row, score in zip(rows, scores):
        frames[(row["recording_id"], row["frame_id"])].append((score, row["label"]))
    present = hit = absent = false_alarm = miss = 0
    for cands in frames.values():
        has_target = any(lbl == 1 for _, lbl in cands)
        best_score, best_label = max(cands, key=lambda c: c[0])
        if has_target:
            present += 1
            if best_score >= threshold and best_label == 1:
                hit += 1
            if best_score < threshold:
                miss += 1
        else:
            absent += 1
            if best_score >= threshold:
                false_alarm += 1
    return {
        "frames_target_present": present,
        "frames_target_absent": absent,
        "top1_selection_accuracy": (hit / present) if present else None,
        "frame_miss_rate": (miss / present) if present else None,
        "frame_false_alarm_rate": (false_alarm / absent) if absent else None,
    }


def candidate_metrics(y, scores, threshold):
    pred = (scores >= threshold).astype(int)
    tp = int(((pred == 1) & (y == 1)).sum()); fp = int(((pred == 1) & (y == 0)).sum())
    fn = int(((pred == 0) & (y == 1)).sum()); tn = int(((pred == 0) & (y == 0)).sum())
    precision = tp / (tp + fp) if tp + fp else None
    recall = tp / (tp + fn) if tp + fn else None
    f1 = (2 * precision * recall / (precision + recall)) if precision and recall else None
    both = len(set(y.tolist())) > 1
    return {
        "tp": tp, "fp": fp, "fn": fn, "tn": tn,
        "precision": precision, "recall": recall, "f1": f1,
        "false_positive_rate": fp / (fp + tn) if fp + tn else None,
        "false_negative_rate": fn / (fn + tp) if fn + tp else None,
        "pr_auc": float(average_precision_score(y, scores)) if both else None,
        "roc_auc": float(roc_auc_score(y, scores)) if both else None,
    }


# ------------------------------------------------------------------- exporters
def export_logistic(model, scaler_mean, scaler_scale):
    return {"type": "logistic",
            "coef": model.coef_[0].tolist(),
            "intercept": float(model.intercept_[0]),
            "standardize": {"mean": scaler_mean.tolist(), "scale": scaler_scale.tolist()}}


def export_forest(model):
    trees = []
    for est in model.estimators_:
        t = est.tree_
        # value[:, 0, :] holds class counts; store P(class=1) at each node.
        totals = t.value[:, 0, :].sum(axis=1)
        with np.errstate(divide="ignore", invalid="ignore"):
            positive = np.where(totals > 0, t.value[:, 0, 1] / np.maximum(totals, 1e-12), 0.0)
        trees.append({"feature": t.feature.tolist(), "threshold": t.threshold.tolist(),
                      "left": t.children_left.tolist(), "right": t.children_right.tolist(),
                      "value": positive.tolist()})
    return {"type": "forest", "trees": trees}


def export_hgb(model):
    trees = []
    for stage in model._predictors:
        for predictor in stage:
            n = predictor.nodes
            trees.append({
                "feature": n["feature_idx"].tolist(),
                "threshold": n["num_threshold"].tolist(),
                "left": n["left"].tolist(),
                "right": n["right"].tolist(),
                "is_leaf": n["is_leaf"].astype(int).tolist(),
                "value": n["value"].tolist(),
                "missing_left": n["missing_go_to_left"].astype(int).tolist(),
            })
    return {"type": "hgb", "baseline": float(np.ravel(model._baseline_prediction)[0]), "trees": trees}


# ------------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset", default="datasets/candidates/train.ndjson")
    ap.add_argument("--out", default="datasets/models")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--folds", type=int, default=0, help="0 = one fold per recording")
    ap.add_argument("--hard-negative-weight", type=float, default=3.0)
    ap.add_argument("--synthetic-ok", action="store_true")
    args = ap.parse_args()
    np.random.seed(args.seed)

    rows_all = load(args.dataset)
    rows = [r for r in rows_all if r["label"] in (0, 1)]
    if not rows:
        raise SystemExit("no labelled candidates (label 0/1) in the dataset")
    if any(r.get("split") == "sealed_test" for r in rows):
        raise SystemExit("REFUSING: the dataset contains sealed_test rows. The sealed test is never read during training.")

    synthetic = all(r.get("is_synthetic") for r in rows)
    if synthetic and not args.synthetic_ok:
        raise SystemExit(
            "REFUSING: every labelled row is synthetic.\n"
            "Synthetic-only training cannot evidence real-world verifier quality.\n"
            "Re-run with --synthetic-ok to produce an artifact stamped evidence_class=synthetic_only."
        )

    record = json.load(open(os.path.join(os.path.dirname(args.dataset),
                                         os.path.basename(args.dataset).replace(".ndjson", ".dataset_record.json"))))
    feature_order = record["feature_order"]
    x, valid_names = matrix(rows, feature_order)
    y = np.array([r["label"] for r in rows], dtype=int)
    groups = np.array([r["recording_id"] for r in rows])
    hard = np.array([1.0 if (r.get("hard_negative") or {}).get("near_prediction")
                     or (r.get("hard_negative") or {}).get("brighter_than_target") else 0.0 for r in rows])

    counts = Counter(y.tolist())
    base_weight = np.where(y == 1, len(y) / (2 * max(counts[1], 1)), len(y) / (2 * max(counts[0], 1)))
    weight = base_weight * np.where((y == 0) & (hard > 0), args.hard_negative_weight, 1.0)

    recordings = sorted(set(groups.tolist()))
    n_splits = args.folds or min(len(recordings), 8)
    if n_splits < 2:
        raise SystemExit(f"need at least two recordings to split by group; found {len(recordings)}")
    gkf = GroupKFold(n_splits=n_splits)

    factories = {
        "logistic_regression": lambda: LogisticRegression(max_iter=4000, C=1.0, class_weight="balanced", random_state=args.seed),
        "random_forest": lambda: RandomForestClassifier(n_estimators=200, min_samples_leaf=20, max_depth=8,
                                                        class_weight="balanced", random_state=args.seed, n_jobs=1),
        "hist_gradient_boosting": lambda: HistGradientBoostingClassifier(max_iter=200, max_depth=6, learning_rate=0.1,
                                                                         random_state=args.seed),
    }

    results = {}
    for name, factory in factories.items():
        oof = np.full(len(y), np.nan)
        for train_idx, test_idx in gkf.split(x, y, groups):
            model = factory()
            xa, xb = x[train_idx], x[test_idx]
            mean = xa.mean(axis=0); scale = np.where(xa.std(axis=0) > 1e-12, xa.std(axis=0), 1.0)
            if name == "logistic_regression":
                model.fit((xa - mean) / scale, y[train_idx], sample_weight=weight[train_idx])
                oof[test_idx] = model.predict_proba((xb - mean) / scale)[:, 1]
            else:
                model.fit(xa, y[train_idx], sample_weight=weight[train_idx])
                oof[test_idx] = model.predict_proba(xb)[:, 1]
        # Threshold sweep on out-of-fold predictions only.
        sweep = []
        for tau in np.linspace(0.01, 0.99, 99):
            sel = selection_metrics(rows, oof, tau)
            sweep.append({"threshold": float(tau),
                          "frame_false_alarm_rate": sel["frame_false_alarm_rate"],
                          "frame_miss_rate": sel["frame_miss_rate"],
                          "top1_selection_accuracy": sel["top1_selection_accuracy"]})
        usable = [s for s in sweep if s["frame_miss_rate"] is not None]
        best_miss = min(s["frame_miss_rate"] for s in usable)
        # Lowest false-alarm rate among thresholds whose miss rate is within one
        # percentage point of the best achievable: precision must not be bought
        # by silently discarding real detections.
        eligible = [s for s in usable if s["frame_miss_rate"] <= best_miss + 0.01]
        chosen = min(eligible, key=lambda s: (s["frame_false_alarm_rate"] if s["frame_false_alarm_rate"] is not None else 0, -s["threshold"]))
        tau = chosen["threshold"]
        results[name] = {
            "out_of_fold": {"candidate": candidate_metrics(y, oof, tau), "selection": selection_metrics(rows, oof, tau)},
            "threshold": tau, "threshold_rule": "lowest out-of-fold frame false-alarm rate whose frame miss rate is within 1pp of the best achievable",
            "threshold_sweep": sweep,
        }
        print(f"  {name:24} PR-AUC {results[name]['out_of_fold']['candidate']['pr_auc']!s:>8.8}  "
              f"top1 {results[name]['out_of_fold']['selection']['top1_selection_accuracy']!s:>8.8}  tau {tau:.2f}")

    # Model choice is made on the selection metric the system actually needs.
    def key(n):
        s = results[n]["out_of_fold"]["selection"]
        return (s["top1_selection_accuracy"] or 0, -(s["frame_false_alarm_rate"] or 1))
    best_name = max(results, key=key)

    # Refit the winner on everything, calibrate on out-of-fold scores.
    mean = x.mean(axis=0); scale = np.where(x.std(axis=0) > 1e-12, x.std(axis=0), 1.0)
    final = factories[best_name]()
    if best_name == "logistic_regression":
        final.fit((x - mean) / scale, y, sample_weight=weight)
        raw = final.predict_proba((x - mean) / scale)[:, 1]
        exported = export_logistic(final, mean, scale)
    else:
        final.fit(x, y, sample_weight=weight)
        raw = final.predict_proba(x)[:, 1]
        exported = export_forest(final) if best_name == "random_forest" else export_hgb(final)

    iso = IsotonicRegression(out_of_bounds="clip").fit(raw, y)
    calibration = {"method": "isotonic", "x": iso.X_thresholds_.tolist(), "y": iso.y_thresholds_.tolist(),
                   "fitted_on": "refit-training scores; replace with a held-out validation fit once real recordings exist"}

    importance = None
    if best_name == "logistic_regression":
        importance = sorted(zip(feature_order + valid_names, np.abs(final.coef_[0]).tolist()), key=lambda kv: -kv[1])[:12]
    elif hasattr(final, "feature_importances_"):
        importance = sorted(zip(feature_order + valid_names, final.feature_importances_.tolist()), key=lambda kv: -kv[1])[:12]

    version = time.strftime("%Y%m%d-%H%M%S")
    artifact = {
        "artifact_schema": ARTIFACT_SCHEMA,
        "model_version": f"verifier-{version}",
        "feature_version": record["feature_version"],
        "dataset_version": record["dataset_version"],
        "engine_version": record["engine_version"],
        "annotation_version": record.get("annotation_version"),
        "evidence_class": "synthetic_only" if synthetic else "includes_real_recordings",
        "feature_order": feature_order,
        "validity_order": valid_names,
        "model_type": best_name,
        "model": exported,
        "threshold": results[best_name]["threshold"],
        "threshold_rule": results[best_name]["threshold_rule"],
        "calibration": calibration,
        "seed": args.seed,
        "dataset_sha256": sha256(args.dataset),
        "dataset_record_sha256": sha256(os.path.join(os.path.dirname(args.dataset),
                                                     os.path.basename(args.dataset).replace(".ndjson", ".dataset_record.json"))),
        "recordings": recordings,
        "counts": {"rows": len(rows), "positive": int(counts[1]), "negative": int(counts[0])},
        "hard_negative_weight": args.hard_negative_weight,
        "grouped_cv_folds": n_splits,
        "environment": {"python": sys.version.split()[0], "platform": platform.platform(),
                        "numpy": np.__version__, "sklearn": __import__("sklearn").__version__},
        "created_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }

    os.makedirs(args.out, exist_ok=True)
    artifact_path = os.path.join(args.out, f"verifier_{version}.json")
    with open(artifact_path, "w") as fh:
        json.dump(artifact, fh, indent=1, sort_keys=True)
    artifact_hash = sha256(artifact_path)

    report = {"selected_model": best_name, "selection_rule": "highest out-of-fold top-1 selection accuracy, ties broken by lower frame false-alarm rate",
              "evidence_class": artifact["evidence_class"], "artifact": artifact_path, "artifact_sha256": artifact_hash,
              "feature_importance_top12": importance, "models": results, "counts": artifact["counts"],
              "recordings": recordings, "seed": args.seed}
    report_path = os.path.join(args.out, f"training_record_{version}.json")
    with open(report_path, "w") as fh:
        json.dump(report, fh, indent=1)

    # Reference scores let the TypeScript runtime prove cross-language parity.
    n_ref = min(200, len(rows))
    reference = {"artifact": os.path.basename(artifact_path), "rows": [
        {"features": rows[i]["features"], "valid": rows[i].get("valid", {}), "raw_score": float(raw[i]),
         "calibrated_score": float(iso.predict([raw[i]])[0])}
        for i in range(0, len(rows), max(1, len(rows) // n_ref))][:n_ref]}
    with open(os.path.join(args.out, f"reference_scores_{version}.json"), "w") as fh:
        json.dump(reference, fh)

    print(f"\n  selected     : {best_name}")
    print(f"  evidence     : {artifact['evidence_class']}")
    print(f"  artifact     : {artifact_path}")
    print(f"  sha256       : {artifact_hash}")
    print(f"  training log : {report_path}")
    if synthetic:
        print("\n  WARNING: synthetic-only evidence. This artifact must NOT be presented as")
        print("           evidence of real-world verifier quality.")


if __name__ == "__main__":
    main()
