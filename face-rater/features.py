"""Face -> feature vector (landmark geometry). Same code is used for training and rating."""
import os, urllib.request
import numpy as np
from PIL import Image, ImageOps
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(HERE, "face_landmarker.task")
EMB_PATH = os.path.join(HERE, "mobilenet_v3_large.tflite")
EMB_URL = ("https://storage.googleapis.com/mediapipe-models/image_embedder/"
           "mobilenet_v3_large/float32/latest/mobilenet_v3_large.tflite")
FER_PATH = os.path.join(HERE, "emotion-ferplus-8.onnx")
FER_URL = ("https://media.githubusercontent.com/media/onnx/models/main/validated/vision/"
           "body_analysis/emotion_ferplus/model/emotion-ferplus-8.onnx")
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
    for path, url in ((MODEL_PATH, MODEL_URL), (EMB_PATH, EMB_URL), (FER_PATH, FER_URL)):
        if not os.path.exists(path):
            print("Downloading", os.path.basename(path), "...")
            urllib.request.urlretrieve(url, path)


_emb = None
def embed(pil, box):
    """1280-d appearance embedding (texture, skin, hair...) of a square crop around the face."""
    global _emb
    if _emb is None:
        ensure_model()
        _emb = vision.ImageEmbedder.create_from_options(vision.ImageEmbedderOptions(
            base_options=mp_python.BaseOptions(model_asset_path=EMB_PATH), l2_normalize=True))
    x0, y0, x1, y1 = box
    cx, cy, side = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) * 1.4
    crop = pil.crop((int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))).resize((224, 224))
    r = _emb.embed(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(crop)))
    return np.asarray(r.embeddings[0].embedding, dtype=np.float32)


def face_vector(face, pil):
    """Full feature vector for one detected face = geometry + appearance."""
    return np.concatenate([featurize(face["lm"]), embed(pil, face["box"])])


_det = None
def _detector():
    global _det
    if _det is None:
        ensure_model()
        opts = vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=MODEL_PATH),
            num_faces=10, min_face_detection_confidence=0.3, output_face_blendshapes=True)
        _det = vision.FaceLandmarker.create_from_options(opts)
    return _det


def _load(path_or_img):
    img = path_or_img if isinstance(path_or_img, Image.Image) else Image.open(path_or_img)
    img = ImageOps.exif_transpose(img).convert("RGB")
    if max(img.size) > 1600:
        img.thumbnail((1600, 1600))
    return img


def _run(img, ox=0, oy=0, scale=1.0):
    arr = np.asarray(img)
    res = _detector().detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=arr))
    w, h = img.size
    out = []
    for i, lm in enumerate(res.face_landmarks):
        a = np.array([[p.x * w, p.y * h, p.z * w] for p in lm]) / scale
        a[:, 0] += ox; a[:, 1] += oy
        bs = {c.category_name: c.score for c in res.face_blendshapes[i]} if res.face_blendshapes else {}
        out.append({"lm": a, "bs": bs})
    return out


def detect_faces(path_or_img):
    """All faces in the photo (left-to-right). Falls back to overlapping zoomed tiles for small faces
    in group shots. Each item: {'lm': (478,3), 'bs': blendshape dict, 'box': (x0,y0,x1,y1)}."""
    img = _load(path_or_img)
    faces = _run(img)
    W, H = img.size
    if max(W, H) > 700:                            # zoomed, overlapping tiles catch small faces in group shots
        T, STEP = 256, 128
        xs = list(range(0, max(W - T, 0) + 1, STEP)); ys = list(range(0, max(H - T, 0) + 1, STEP))
        if xs[-1] + T < W: xs.append(max(W - T, 0))
        if ys[-1] + T < H: ys.append(max(H - T, 0))
        for y0 in ys:
            for x0 in xs:
                tile = img.crop((x0, y0, min(x0 + T, W), min(y0 + T, H)))
                sc = 640 / max(tile.size)
                tile = tile.resize((int(tile.width * sc), int(tile.height * sc)), Image.LANCZOS)
                faces += _run(tile, x0, y0, sc)
    # de-duplicate (same face found by several passes): keep the larger box when centers coincide
    for f in faces:
        x, y = f["lm"][:, 0], f["lm"][:, 1]
        f["box"] = (float(x.min()), float(y.min()), float(x.max()), float(y.max()))
    faces.sort(key=lambda f: -(f["box"][2] - f["box"][0]) * (f["box"][3] - f["box"][1]))
    kept = []
    for f in faces:
        cx, cy = (f["box"][0] + f["box"][2]) / 2, (f["box"][1] + f["box"][3]) / 2
        if not any(k["box"][0] < cx < k["box"][2] and k["box"][1] < cy < k["box"][3] for k in kept):
            kept.append(f)
    kept = [f for f in kept if _verify(img, f["box"])]
    kept.sort(key=lambda f: f["box"][0])
    return kept, img


def _verify(img, box, pad=0.6):
    """Re-detect on a crop around the face; drops balloons/knees that tiled detection mistakes for faces
    (and faces turned fully away). Kept if either crop size confirms a face."""
    x0, y0, x1, y1 = box
    cx, cy, s = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) * (1 + 2 * pad)
    c = img.crop((int(cx - s / 2), int(cy - s / 2), int(cx + s / 2), int(cy + s / 2)))
    return any(_run(c.resize((n, n), Image.LANCZOS)) for n in (192, 320))


def landmarks(path_or_img):
    """Training helper: landmarks of the largest face, or None."""
    faces, _ = detect_faces(path_or_img)
    if not faces: return None
    return max(faces, key=lambda f: (f["box"][2]-f["box"][0]) * (f["box"][3]-f["box"][1]))["lm"]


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
