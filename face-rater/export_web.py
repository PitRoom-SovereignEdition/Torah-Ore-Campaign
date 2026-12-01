"""Export the trained sklearn models to web/models.json for the in-browser version."""
import json, numpy as np, joblib
b, a = joblib.load("model.joblib"), joblib.load("age_model.joblib")
bs, br = b["model"].named_steps["standardscaler"], b["model"].named_steps["ridgecv"]
as_, al = a["model"].named_steps["standardscaler"], a["model"].named_steps["logisticregression"]
r = lambda x: [float(f"{v:.6g}") for v in np.ravel(x)]
out = {"beauty": {"mean": r(bs.mean_), "scale": r(bs.scale_), "coef": r(br.coef_), "intercept": float(br.intercept_),
                  "ref": r(b["ref"]), "cv_r": round(float(b["cv_pearson"]), 2), "n": int(b["n"])},
       "age": {"mean": r(as_.mean_), "scale": r(as_.scale_), "coef": [r(c) for c in al.coef_], "intercept": r(al.intercept_),
               "bins": a["bins"], "mid": [int(m) for m in a["mid"]], "acc": round(a["acc"], 3), "acc1": round(a["acc1"], 3)}}
json.dump(out, open("web/models.json", "w"), separators=(",", ":"))
# verify plain formulas reproduce sklearn
X = np.load("data/scut.npz")["X"][:200]; m = out["beauty"]
p = ((X - m["mean"]) / m["scale"]) @ np.array(m["coef"]) + m["intercept"]
print("beauty max diff:", np.abs(p - b["model"].predict(X)).max())
m = out["age"]; z = ((X - m["mean"]) / m["scale"]) @ np.array(m["coef"]).T + m["intercept"]
P = np.exp(z - z.max(1, keepdims=True)); P /= P.sum(1, keepdims=True)
print("age max prob diff:", np.abs(P - a["model"].predict_proba(X)).max())
