"""Train the 1-100 attractiveness model on every crowd-rated set we have.

  SCUT-FBP5500 : 5,500 faces, 60 raters each (1-5)
  MEBeauty     : ~2,050 faces, multi-ethnic, many raters each (1-10)

Each set's scores are converted to percentile ranks (0-100) *within that set*, so the two rating
scales line up. Features = face geometry + appearance embedding. Run build_all.py first (or this
runs it for you; extraction is cached)."""
import numpy as np, joblib
from scipy.stats import pearsonr, rankdata
from sklearn.linear_model import RidgeCV
from sklearn.model_selection import KFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import build_all

def model(): return make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(1, 5, 17)))
def pct(y): return (rankdata(y) - 0.5) / len(y) * 100

sets = {"SCUT-FBP5500": build_all.scut(), "MEBeauty": build_all.mebeauty()}
X = np.vstack([v[0] for v in sets.values()]); y = np.concatenate([pct(v[1]) for v in sets.values()])
src = np.concatenate([[k] * len(v[1]) for k, v in sets.items()]); raw = np.concatenate([v[1] for v in sets.values()])
GEO = 1797  # first columns = geometry, rest = appearance

print("5-fold cross-validation (Pearson r vs. the crowd's average rating, on held-out faces):")
for label, cols in [("geometry only", slice(0, GEO)), ("appearance only", slice(GEO, None)), ("both", slice(None))]:
    pred = np.zeros(len(y))
    for tr, te in KFold(5, shuffle=True, random_state=0).split(X):
        pred[te] = model().fit(X[tr][:, cols], y[tr]).predict(X[te][:, cols])
    print(f"  {label:16s}" + "  ".join(f"{k}: r={pearsonr(pred[src == k], raw[src == k])[0]:.3f}" for k in sets))
    if label == "both": cv = {k: float(pearsonr(pred[src == k], raw[src == k])[0]) for k in sets}

print("Cross-dataset (train on one, test on the other - checks it generalises beyond one set's raters):")
for a, b in [("SCUT-FBP5500", "MEBeauty"), ("MEBeauty", "SCUT-FBP5500")]:
    m = model().fit(sets[a][0], pct(sets[a][1]))
    print(f"  {a} -> {b}: r={pearsonr(m.predict(sets[b][0]), sets[b][1])[0]:.3f}")

m = model().fit(X, y)
joblib.dump({"model": m, "ref": np.sort(m.predict(X)), "cv_pearson": min(cv.values()), "cv": cv, "n": len(y)}, "model.joblib")
print(f"saved model.joblib  (n={len(y)} faces)")
