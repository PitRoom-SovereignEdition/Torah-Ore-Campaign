# Mock Check - face rater (1-10 / 1-100)

Entertainment toy. Detects a face, turns its landmark geometry into features, and regresses a
rating learned from a **rated-face dataset you provide**. No model is trained yet (see below).

## Status: emotions + multi-face work now; attractiveness rating needs training
The build environment could not reach any rated-face dataset (Google Drive / Baidu / Kaggle / HF
are blocked), and I did not scrape or invent ratings. Training needs real human ratings.

## Get data (research dataset, 5,500 faces rated by 60 raters)
SCUT-FBP5500: https://github.com/HCIILAB/SCUT-FBP5500-Database-Release  (links to Google Drive / Baidu; research use).
Unzip so you have `Images/` and `train_test_files/All_labels.txt`.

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
- Emotion % (happiness, sadness, anger, surprise, fear, disgust, confusion, neutral) come from MediaPipe's facial-muscle blendshapes through a **rule-based mapping, not a trained model** - approximate, weakest for confusion/fear, unreliable for faces under ~60px.
- To train a real emotion classifier you'd need a labeled set such as FER-2013 / AffectNet (account required); not done.

## Choosing which faces to read
- `python app.py`: after upload you see every detected face as a numbered box + thumbnail (all ticked). Click a box or thumbnail to include/exclude, then "Analyze selected". Only ticked faces are read.
- CLI: `python rate.py photo.jpg --faces 1,3` (numbers are left-to-right, same as the page).
