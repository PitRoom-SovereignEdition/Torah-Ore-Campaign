"""Analyze a photo:  python rate.py photo.jpg
Every face found gets: rating (1-10 / 1-100, if a model is trained) + emotion percentages."""
import sys, os, numpy as np, joblib
from scipy.stats import percentileofscore
import features, emotions
_models = {}
def _load(name):
    if name not in _models:
        p = os.path.join(features.HERE, name)
        _models[name] = joblib.load(p) if os.path.exists(p) else None
    return _models[name]

def analyze_faces(faces, pil, only=None):
    """Score already-detected faces. `only` = optional set of 1-based face numbers to read."""
    b, ag = _load("model.joblib"), _load("age_model.joblib")
    out = []
    for i, f in enumerate(faces, 1):
        if only is not None and i not in only: continue
        d = {"face": i, "box": [round(v) for v in f["box"]], "emotions": emotions.emotions(pil, f["box"]), "confusion": emotions.confusion(f["bs"]),
             "rating": None, "age": None, "low_res": (f["box"][2] - f["box"][0]) < 60}
        d["mood"] = next(iter(d["emotions"])) if d["emotions"] else None
        if b or ag:
            v = features.face_vector(f, pil)[None]
        if b:
            raw = float(b["model"].predict(v)[0])
            s100 = int(round(min(100, max(1, percentileofscore(b["ref"], raw)))))
            d["rating"] = {"score_100": s100, "score_10": min(10, max(1, int(np.ceil(s100 / 10)))),
                           "model_cv_r": round(b["cv_pearson"], 2), "trained_on": b["n"]}
        if ag:
            p = ag["model"].predict_proba(v)[0]
            d["age"] = {"estimate": int(round(float(p @ ag["mid"]))), "group": ag["bins"][int(p.argmax())],
                        "group_conf": int(round(100 * p.max())), "model_acc": round(100 * ag["acc"]),
                        "model_acc1": round(100 * ag["acc1"])}
        out.append(d)
    return out

def analyze(img, only=None):
    """-> (list of per-face dicts, PIL image). Rating keys are None until train.py has been run."""
    faces, pil = features.detect_faces(img)
    return analyze_faces(faces, pil, only), pil

if __name__ == "__main__":
    # python rate.py photo.jpg [--faces 1,3,5]   (numbers = left-to-right order, as in app.py)
    only = None
    if "--faces" in sys.argv:
        only = {int(x) for x in sys.argv[sys.argv.index("--faces") + 1].split(",")}
    res, _ = analyze(sys.argv[1], only)
    if not res: sys.exit("No faces detected (or none matched --faces).")
    for d in res:
        print(f"\nFace {d['face']}  box={d['box']}")
        r = d["rating"]
        if d["low_res"]: print("  (face under 60px wide - low confidence)")
        print("  rating:", f"{r['score_10']}/10  ({r['score_100']}/100)" if r else "not trained yet (run train.py)")
        a = d["age"]
        print("  age:", f"~{a['estimate']} (group {a['group']}, {a['group_conf']}% sure)" if a else "not trained yet (run train_age.py)")
        print("  mood:", d["mood"])
        print("  confusion (rough estimate):", f"{d['confusion']}/100")
        print("  emotions:", ", ".join(f"{k} {v}%" for k, v in d["emotions"].items() if v >= 1))
