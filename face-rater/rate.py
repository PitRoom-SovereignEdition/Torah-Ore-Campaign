"""Analyze a photo:  python rate.py photo.jpg
Every face found gets: rating (1-10 / 1-100, if a model is trained) + emotion percentages."""
import sys, os, numpy as np, joblib
from scipy.stats import percentileofscore
import features, emotions
MODEL = os.path.join(features.HERE, "model.joblib")
_bundle = None

def _get_bundle():
    global _bundle
    if _bundle is None and os.path.exists(MODEL):
        _bundle = joblib.load(MODEL)
    return _bundle

def analyze(img):
    """-> (list of per-face dicts, PIL image). Rating keys are None until train.py has been run."""
    faces, pil = features.detect_faces(img)
    b = _get_bundle()
    out = []
    for i, f in enumerate(faces, 1):
        d = {"face": i, "box": [round(v) for v in f["box"]], "emotions": emotions.emotions(f["bs"]), "rating": None,
             "low_res": (f["box"][2] - f["box"][0]) < 60}
        if b:
            raw = float(b["model"].predict(features.featurize(f["lm"])[None])[0])
            s100 = int(round(min(100, max(1, percentileofscore(b["ref"], raw)))))
            d["rating"] = {"score_100": s100, "score_10": min(10, max(1, int(np.ceil(s100 / 10)))),
                           "model_cv_r": round(b["cv_pearson"], 2), "trained_on": b["n"]}
        out.append(d)
    return out, pil

if __name__ == "__main__":
    res, _ = analyze(sys.argv[1])
    if not res: sys.exit("No faces detected.")
    for d in res:
        print(f"\nFace {d['face']}  box={d['box']}")
        r = d["rating"]
        if d["low_res"]: print("  (face under 60px wide - low confidence)")
        print("  rating:", f"{r['score_10']}/10  ({r['score_100']}/100)" if r else "not trained yet (run train.py)")
        print("  emotions:", ", ".join(f"{k} {v}%" for k, v in d["emotions"].items() if v >= 1))
