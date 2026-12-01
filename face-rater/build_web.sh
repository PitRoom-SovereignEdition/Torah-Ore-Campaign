#!/bin/sh
# Assemble the binary files the in-browser version (web/index.html) loads. Needs: npm, the 3 model files
# (auto-downloaded by features.ensure_model) and models.json (python export_web.py).
set -e; cd "$(dirname "$0")"
T=$(mktemp -d); (cd $T && npm pack @mediapipe/tasks-vision@0.10.14 onnxruntime-web@1.19.2 --silent >/dev/null && for f in *.tgz; do mkdir ${f%.tgz}; tar xzf $f -C ${f%.tgz}; done)
cp $T/mediapipe-tasks-vision-0.10.14/package/wasm/vision_wasm_internal.wasm web/mp.wasm
cp $T/onnxruntime-web-1.19.2/package/dist/ort-wasm-simd-threaded.wasm web/ort.wasm
cp face_landmarker.task web/landmarker.bin; cp mobilenet_v3_large.tflite web/embedder.bin
split -b 12000000 -d -a 1 emotion-ferplus-8.onnx web/fer; for f in web/fer?; do mv $f $f.bin; done
rm -rf $T; ls -la web
python3 web_pack.py
