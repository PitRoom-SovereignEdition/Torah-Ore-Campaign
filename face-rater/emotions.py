"""Mood / emotion percentages.

Main source: Microsoft's FER+ CNN (ONNX Model Zoo, MIT). It was trained on 35,887 FER2013 faces,
each labelled by 10 annotators, so its percentages approximate how a group of people would read the
face: neutral, happiness, surprise, sadness, anger, disgust, fear, contempt.

FER+ has no 'confusion' class, so confusion is a separate 0-100 rule-based estimate from facial-muscle
signals (brow asymmetry, knit brows, pursed lips). Treat it as rough.
"""
import numpy as np
from PIL import Image
import features

LABELS = ["neutral", "happiness", "surprise", "sadness", "anger", "disgust", "fear", "contempt"]
_sess = None

def _session():
    global _sess
    if _sess is None:
        import onnxruntime as ort
        features.ensure_model()
        _sess = ort.InferenceSession(features.FER_PATH, providers=["CPUExecutionProvider"])
    return _sess

def fer_crop(pil, box):
    """FER2013-style crop: tight square around the face, grayscale 64x64, raw 0-255 pixel values."""
    x0, y0, x1, y1 = box
    cx, cy, side = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) * 1.05
    g = pil.crop((int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))) \
           .convert("L").resize((64, 64), Image.BILINEAR)
    return np.asarray(g, dtype=np.float32)[None, None]

def emotions(pil, box):
    s = _session()
    z = s.run(None, {s.get_inputs()[0].name: fer_crop(pil, box)})[0][0]
    p = np.exp(z - z.max()); p = p / p.sum() * 100
    return {k: round(float(v), 1) for k, v in sorted(zip(LABELS, p), key=lambda t: -t[1])}

def confusion(bs):
    """0-100 rule-based confusion estimate from MediaPipe blendshapes (not trained)."""
    if not bs: return None
    g = lambda *n: float(np.mean([bs.get(x, 0.0) for x in n]))
    lopside = abs(bs.get("mouthLeft", 0) - bs.get("mouthRight", 0)) + abs(
        bs.get("browDownLeft", 0) - bs.get("browDownRight", 0)) + abs(
        bs.get("browOuterUpLeft", 0) - bs.get("browOuterUpRight", 0))
    browdn, browin = g("browDownLeft", "browDownRight"), bs.get("browInnerUp", 0.0)
    raw = (1.1 * lopside + 0.9 * browin * (browdn + 0.1) ** 0.5 + 0.7 * bs.get("mouthPucker", 0.0)
           + 0.5 * bs.get("mouthShrugLower", 0.0) + 0.5 * min(browdn, browin + g("browOuterUpLeft", "browOuterUpRight"))
           - 0.6 * g("mouthSmileLeft", "mouthSmileRight"))
    return int(round(100 / (1 + np.exp(-(raw - 0.35) * 8))))
