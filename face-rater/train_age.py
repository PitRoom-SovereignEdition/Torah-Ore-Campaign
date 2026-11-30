"""Train the age model on FairFace (perceived-age groups, CC BY 4.0).
Outputs a probability per age group; the app shows the likeliest group + an estimated age."""
import numpy as np, joblib
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import build_all

BINS = ["0-2", "3-9", "10-19", "20-29", "30-39", "40-49", "50-59", "60-69", "more than 70"]
MID = np.array([1, 6, 15, 25, 35, 45, 55, 65, 75])
Xtr, ytr = build_all.fairface("train", 30000); Xte, yte = build_all.fairface("val")
ytr = np.array([BINS.index(a) for a in ytr]); yte = np.array([BINS.index(a) for a in yte])
best = None
for C in (0.003, 0.01, 0.03):
    m = make_pipeline(StandardScaler(), LogisticRegression(C=C, max_iter=400)).fit(Xtr, ytr)
    P = m.predict_proba(Xte); hard = P.argmax(1); est = P @ MID
    acc, acc1 = (hard == yte).mean(), (abs(hard - yte) <= 1).mean()
    mae = np.abs(est - MID[yte]).mean()
    print(f"C={C}: exact group {acc:.1%}, within one group {acc1:.1%}, avg error ~{mae:.1f} yrs  (held-out n={len(yte)})")
    if best is None or acc > best[0]: best = (acc, acc1, mae, m)
acc, acc1, mae, m = best
joblib.dump({"model": m, "bins": BINS, "mid": MID, "acc": float(acc), "acc1": float(acc1), "mae": float(mae), "n": len(ytr)}, "age_model.joblib")
print("saved age_model.joblib")
