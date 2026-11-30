"""Train a face-rating regressor on a labeled dataset YOU supply.

Labels file: text/CSV with one row per image:  <filename> <score>   (space, comma or tab separated).
Works directly with SCUT-FBP5500's  train_test_files/All_labels.txt  (scores 1-5).
Scores on any scale are fine; they're mapped to 0-100 internally.

  python train.py --images path/to/Images --labels path/to/labels.txt
"""
import argparse, os, re, sys
import numpy as np, joblib
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import cross_val_predict, KFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from scipy.stats import pearsonr, spearmanr
import features

def read_labels(path):
    rows = []
    for line in open(path, encoding="utf-8-sig"):
        parts = [x for x in re.split(r"[,\s;]+", line.strip()) if x]
        if len(parts) < 2: continue
        try: rows.append((parts[0], float(parts[1])))
        except ValueError: continue  # header
    return rows

def build(images, rows, cache):
    if os.path.exists(cache):
        z = np.load(cache, allow_pickle=True); return z["X"], z["y"]
    X, y, skipped = [], [], 0
    for i, (fn, sc) in enumerate(rows):
        p = os.path.join(images, fn)
        try: lm = features.landmarks(p)
        except Exception: lm = None
        if lm is None: skipped += 1; continue
        X.append(features.featurize(lm)); y.append(sc)
        if i % 250 == 0: print(f"  {i}/{len(rows)} (skipped {skipped})", flush=True)
    print(f"features: {len(X)} ok, {skipped} no-face")
    X, y = np.array(X), np.array(y)
    np.savez(cache, X=X, y=y); return X, y

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True); ap.add_argument("--labels", required=True)
    ap.add_argument("--out", default="model.joblib"); ap.add_argument("--cache", default="features_cache.npz")
    a = ap.parse_args()
    rows = read_labels(a.labels)
    if len(rows) < 200: sys.exit(f"Only {len(rows)} labeled rows found - need hundreds+ to learn anything.")
    X, y = build(a.images, rows, a.cache)
    lo, hi = y.min(), y.max(); y100 = (y - lo) / (hi - lo) * 100
    models = {"ridge": make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(-1, 4, 20))),
              "gboost": make_pipeline(StandardScaler(), GradientBoostingRegressor(n_estimators=300, max_depth=3, learning_rate=0.05, subsample=0.8))}
    best, best_r, best_pred = None, -1, None
    for name, m in models.items():
        pred = cross_val_predict(m, X, y100, cv=KFold(5, shuffle=True, random_state=0))
        r = pearsonr(pred, y100)[0]; print(f"{name}: 5-fold  Pearson r={r:.3f}  Spearman={spearmanr(pred, y100)[0]:.3f}  MAE={np.abs(pred-y100).mean():.1f}/100")
        if r > best_r: best, best_r, best_pred = name, r, pred
    m = models[best].fit(X, y100)
    joblib.dump({"model": m, "ref": np.sort(m.predict(X)), "cv_pearson": best_r, "n": len(y), "scale": (lo, hi)}, a.out)
    print(f"saved {a.out} ({best}, n={len(y)}, CV r={best_r:.3f})")
main()
