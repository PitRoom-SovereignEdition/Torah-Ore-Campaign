"""Parallel feature extraction: list of image paths -> features (geometry + appearance) for the largest face."""
import os, numpy as np
from multiprocessing import Pool
os.environ.setdefault("GLOG_minloglevel", "3")

def _one(path):
    import features
    try:
        faces, pil = features.detect_faces(path)
        if not faces: return None
        f = max(faces, key=lambda f: (f["box"][2] - f["box"][0]) * (f["box"][3] - f["box"][1]))
        return features.face_vector(f, pil)
    except Exception:
        return None

def extract(paths, cache, procs=4):
    if os.path.exists(cache):
        z = np.load(cache); return z["X"], z["ok"]
    out = []
    with Pool(procs) as p:
        for i, v in enumerate(p.imap(_one, paths, chunksize=16)):
            out.append(v)
            if i % 2000 == 0: print(f"  {cache}: {i}/{len(paths)}", flush=True)
    ok = np.array([v is not None for v in out])
    dim = next(v for v in out if v is not None).shape[0]
    X = np.stack([v if v is not None else np.zeros(dim, np.float32) for v in out])[ok]
    np.savez(cache, X=X, ok=ok); print(f"  {cache}: {ok.sum()}/{len(paths)} faces found")
    return X, ok
