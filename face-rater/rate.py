"""Rate a face photo:  python rate.py photo.jpg   ->  1-10 and 1-100 'mock' score."""
import sys, os, numpy as np, joblib
from scipy.stats import percentileofscore
import features
MODEL = os.path.join(features.HERE, "model.joblib")

def rate(img):
    if not os.path.exists(MODEL):
        raise RuntimeError("No trained model yet - run train.py on a rated dataset first (see README).")
    bundle = joblib.load(MODEL)
    lm = features.landmarks(img)
    if lm is None: return None
    raw = float(bundle["model"].predict(features.featurize(lm)[None])[0])
    # Score = where this face lands within the training population (percentile), 1-100.
    s100 = int(round(min(100, max(1, percentileofscore(bundle["ref"], raw)))))
    return {"score_100": s100, "score_10": min(10, max(1, int(np.ceil(s100 / 10)))), "raw": round(raw, 1),
            "model_cv_r": round(bundle["cv_pearson"], 2), "trained_on": bundle["n"]}

if __name__ == "__main__":
    r = rate(sys.argv[1]); print(r or "No face detected.")
