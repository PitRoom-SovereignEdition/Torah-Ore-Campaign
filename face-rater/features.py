"""Face -> feature vector (landmark geometry). Same code is used for training and rating."""
import os, urllib.request
import numpy as np
from PIL import Image, ImageOps
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(HERE, "face_landmarker.task")
MODEL_URL = ("https://storage.googleapis.com/mediapipe-models/face_landmarker/"
             "face_landmarker/float16/1/face_landmarker.task")

# A compact set of key points (MediaPipe FaceMesh indices): eyes, brows, nose, lips, jaw, forehead.
KEY = sorted(set([
    10, 152, 234, 454, 127, 356, 93, 323, 58, 288, 172, 397, 136, 365, 150, 379,   # outline
    33, 133, 159, 145, 263, 362, 386, 374, 468, 473,                                # eyes / irises
    70, 63, 105, 66, 107, 336, 296, 334, 293, 300,                                  # brows
    1, 2, 4, 5, 6, 98, 327, 168, 195, 197,                                          # nose
    61, 291, 0, 17, 13, 14, 37, 267, 84, 314, 78, 308, 40, 270,                     # mouth
]))
# left/right mirror pairs for symmetry (subject's right, left)
PAIRS = [(33, 263), (133, 362), (159, 386), (145, 374), (70, 300), (105, 334), (107, 336),
         (61, 291), (234, 454), (127, 356), (93, 323), (58, 288), (172, 397), (136, 365),
         (98, 327), (37, 267), (84, 314), (468, 473)]


def ensure_model():
    if not os.path.exists(MODEL_PATH):
        print("Downloading face landmark model (3.7 MB)...")
        urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)


_det = None
def _detector():
    global _det
    if _det is None:
        ensure_model()
        opts = vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=MODEL_PATH),
            num_faces=1, min_face_detection_confidence=0.3)
        _det = vision.FaceLandmarker.create_from_options(opts)
    return _det


def landmarks(path_or_img):
    """Return (478,3) array of normalized landmarks, or None if no face found."""
    img = path_or_img if isinstance(path_or_img, Image.Image) else Image.open(path_or_img)
    img = ImageOps.exif_transpose(img).convert("RGB")
    if max(img.size) > 1024:
        img.thumbnail((1024, 1024))
    arr = np.asarray(img)
    res = _detector().detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=arr))
    if not res.face_landmarks:
        return None
    lm = res.face_landmarks[0]
    w, h = img.size
    return np.array([[p.x * w, p.y * h, p.z * w] for p in lm])


def featurize(lm):
    """Scale/rotation-normalized geometry: pairwise distances of key points + symmetry errors."""
    p = lm[:, :2].copy()
    # rotate so the eye line is horizontal
    re, le = p[[33, 133]].mean(0), p[[263, 362]].mean(0)
    ang = np.arctan2(le[1] - re[1], le[0] - re[0])
    c, s = np.cos(-ang), np.sin(-ang)
    p = (p - p.mean(0)) @ np.array([[c, -s], [s, c]]).T
    # scale by inter-ocular + face-height
    face_h = np.linalg.norm(p[10] - p[152]); face_w = np.linalg.norm(p[234] - p[454])
    scale = (face_h + face_w) / 2 + 1e-9
    p /= scale
    k = p[KEY]
    d = np.linalg.norm(k[:, None] - k[None], axis=-1)[np.triu_indices(len(KEY), 1)]
    mid_x = (p[10, 0] + p[152, 0] + p[1, 0]) / 3
    sym = np.array([abs((p[a, 0] - mid_x) + (p[b, 0] - mid_x)) + abs(p[a, 1] - p[b, 1]) for a, b in PAIRS])
    ratios = np.array([
        face_h / face_w,
        np.linalg.norm(p[33] - p[263]) / face_w,
        np.linalg.norm(p[61] - p[291]) / face_w,
        np.linalg.norm(p[1] - p[152]) / face_h,
        np.linalg.norm(p[10] - p[168]) / face_h,
        np.linalg.norm(p[168] - p[1]) / face_h,
        np.linalg.norm(p[0] - p[17]) / face_h,
        sym.mean(), sym.max(),
    ])
    return np.concatenate([d, sym, ratios]).astype(np.float32)
