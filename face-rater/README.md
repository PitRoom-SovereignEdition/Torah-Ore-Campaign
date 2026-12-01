# Mock Check - face rater (1-10 / 1-100)

Entertainment toy. Detects a face, turns its landmark geometry into features, and regresses a
rating learned from a **rated-face dataset you provide**. No model is trained yet (see below).

## Status: trained - rating, age, mood, multi-face all working

| What | Trained on | Held-out accuracy |
|---|---|---|
| Rating 1-100 (and 1-10) | SCUT-FBP5500 (5,500 faces x 60 raters) + MEBeauty (2,053 multi-ethnic faces, many raters) | r = 0.84 vs. crowd average on SCUT, r = 0.63 on MEBeauty. Cross-dataset only r = 0.41-0.51, so "attractive" depends on who rates. |
| Age | FairFace (26k training faces, 9 age groups, CC BY 4.0) | right group 45%, within one group 84%, ~7.5 yrs average error |
| Mood / emotion % (neutral, happiness, surprise, sadness, anger, disgust, fear, contempt) | Microsoft FER+ CNN (ONNX Model Zoo, MIT): 35,887 faces x 10 annotators | reproduces official test output; happiness vs. measured smile Spearman 0.92 on 600 faces |
| Confusion | rule-based (FER+ has no confusion class) | not measured - rough |

Retrain: `python build_all.py && python train.py && python train_age.py` (datasets go in `data/`, see below).

## Get data (all research / non-commercial terms)
SCUT-FBP5500: https://github.com/HCIILAB/SCUT-FBP5500-Database-Release  (links to Google Drive / Baidu; research use).
Unzip so you have `data/SCUT-FBP5500_v2/`.
MEBeauty: images + `scores/*_crop.csv` from https://github.com/fbplab/MEBeauty-database into `data/mebeauty/` (`img/`, `labels.txt`).
FairFace: https://github.com/joojs/fairface (padding 0.25 images + train/val label CSVs) into `data/fairface/`.

## Run
    pip install -r requirements.txt
    python train.py --images path/to/Images --labels path/to/train_test_files/All_labels.txt
    python rate.py my_photo.jpg      # CLI
    python app.py                    # upload page at http://localhost:5000

## What to expect
- Geometry-only features on this kind of data typically reach correlation ~0.6-0.7 with average human ratings. `train.py` prints the real held-out number; `app.py` shows it.
- The 1-100 score is the percentile among the training faces; 1-10 is that / 10.
- Ratings reflect the dataset's raters (mostly young Asian faces in SCUT-FBP5500) and ignore lighting, expression, style, personality. Treat as a toy.

## Emotions and multiple people
- Every face in the photo is found (zoomed tiling catches small faces in group shots; ~60 of ~80 in a test group photo; occasional false positives on balloons/knees and misses on tiny or turned-away faces).
- Emotion % come from the FER+ model (auto-downloaded, 35 MB). Confusion is a separate rough rule-based score. All unreliable for faces under ~60px.

## Choosing which faces to read
- `python app.py`: after upload you see every detected face as a numbered box + thumbnail (all ticked). Click a box or thumbnail to include/exclude, then "Analyze selected". Only ticked faces are read.
- CLI: `python rate.py photo.jpg --faces 1,3` (numbers are left-to-right, same as the page).

## Phone / browser version
`web/index.html` runs everything in the browser (MediaPipe + ONNX Runtime Web, models exported by `export_web.py`); photos never leave the device. Rebuild its files with `sh build_web.sh` (needs npm). Published as a private claude.ai artifact.
Known weakness: the age model can read very smooth / retouched studio photos as children (about 1 in 5 SCUT-FBP5500 adults); everyday photos are closer to what it was trained on.
