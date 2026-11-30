"""Emotion percentages from MediaPipe's 52 facial-muscle blendshape scores.

This is a rule-based mapping (facial-action-coding style), NOT a trained classifier: it needs no
data and works immediately, but it's approximate. Percentages sum to 100. 'Confusion' and 'fear'
are the least reliable - they're subtle and look different person to person.
"""
import numpy as np

def _m(bs, *names):
    return float(np.mean([bs.get(n, 0.0) for n in names]))

def emotions(bs):
    if not bs: return None
    smile   = _m(bs, "mouthSmileLeft", "mouthSmileRight")
    cheek   = _m(bs, "cheekSquintLeft", "cheekSquintRight")
    frown   = _m(bs, "mouthFrownLeft", "mouthFrownRight")
    browdn  = _m(bs, "browDownLeft", "browDownRight")
    browin  = bs.get("browInnerUp", 0.0)
    browout = _m(bs, "browOuterUpLeft", "browOuterUpRight")
    wide    = _m(bs, "eyeWideLeft", "eyeWideRight")
    squint  = _m(bs, "eyeSquintLeft", "eyeSquintRight")
    jaw     = bs.get("jawOpen", 0.0)
    sneer   = _m(bs, "noseSneerLeft", "noseSneerRight")
    uplip   = _m(bs, "mouthUpperUpLeft", "mouthUpperUpRight")
    press   = _m(bs, "mouthPressLeft", "mouthPressRight")
    stretch = _m(bs, "mouthStretchLeft", "mouthStretchRight")
    pucker  = max(bs.get("mouthPucker", 0.0), 0)
    lopside = abs(bs.get("mouthLeft", 0) - bs.get("mouthRight", 0)) + abs(
        bs.get("browDownLeft", 0) - bs.get("browDownRight", 0)) + abs(
        bs.get("browOuterUpLeft", 0) - bs.get("browOuterUpRight", 0))
    shrug   = bs.get("mouthShrugLower", 0.0)
    lowdown = _m(bs, "mouthLowerDownLeft", "mouthLowerDownRight")
    rollL   = bs.get("mouthRollLower", 0.0)

    raw = {
        "happiness": 2.2 * smile + 0.8 * cheek,
        "sadness":   1.6 * frown + 1.2 * browin * (1 - jaw) + 0.6 * rollL + 0.4 * shrug - 0.8 * smile,
        "anger":     1.6 * browdn + 0.9 * press + 0.7 * squint + 0.5 * sneer - 0.8 * smile,
        "surprise":  1.4 * jaw + 1.4 * wide + 1.0 * browout + 0.8 * browin - 0.6 * browdn,
        "fear":      1.0 * wide + 1.0 * browin + 1.0 * stretch + 0.4 * jaw - 0.5 * smile - 0.6 * browdn,
        "disgust":   1.6 * sneer + 1.0 * uplip + 0.5 * browdn - 0.6 * smile,
        "confusion": 1.1 * lopside + 0.9 * browin * (browdn + 0.1) ** 0.5 + 0.7 * pucker + 0.5 * shrug
                     + 0.5 * min(browdn, browin + browout) - 0.6 * smile,
    }
    raw = {k: max(v, 0.0) for k, v in raw.items()}
    # 'neutral' is whatever expression strength is left over: strong activations push it down
    peak = max(raw.values())
    raw["neutral"] = max(0.0, 0.55 - peak) * 2.0 + 0.05
    v = np.array(list(raw.values()))
    e = np.exp(v * 2.5); p = e / e.sum() * 100
    return {k: round(float(x), 1) for k, x in sorted(zip(raw, p), key=lambda t: -t[1])}
