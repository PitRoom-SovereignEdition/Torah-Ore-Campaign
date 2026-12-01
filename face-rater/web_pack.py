"""Pack the binary model files as base64 .txt parts (artifacts only serve standard web types) + manifest.json."""
import base64, json, os
W = "web"; CH = 12_000_000
srcs = {"landmarker": ["landmarker.bin"], "embedder": ["embedder.bin"], "fer": ["fer0.bin", "fer1.bin", "fer2.bin"]}
man = {}
for name, files in srcs.items():
    raw = b"".join(open(os.path.join(W, f), "rb").read() for f in files)
    b = base64.b64encode(raw).decode()
    parts = []
    for k in range(0, len(b), CH):
        fn = f"{name}.{k // CH}.txt"; open(os.path.join(W, fn), "w").write(b[k:k + CH]); parts.append([fn, len(b[k:k + CH])])
    man[name] = {"bytes": len(raw), "parts": parts}
json.dump(man, open(os.path.join(W, "manifest.json"), "w"))
for f in [f for fs in srcs.values() for f in fs]: os.remove(os.path.join(W, f))
print(json.dumps(man, indent=1))
