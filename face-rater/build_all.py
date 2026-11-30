"""Extract features for every training set (cached in data/*.npz). Re-run safe."""
import csv, os, random, numpy as np
from extract import extract
D = "data"
def scut():
    rows = [l.split() for l in open(f"{D}/SCUT-FBP5500_v2/train_test_files/All_labels.txt") if l.strip()]
    X, ok = extract([f"{D}/SCUT-FBP5500_v2/Images/{r[0]}" for r in rows], f"{D}/scut.npz")
    return X, np.array([float(r[1]) for r in rows])[ok]
def mebeauty():
    rows = [l.split() for l in open(f"{D}/mebeauty/labels.txt") if l.strip()]
    X, ok = extract([f"{D}/mebeauty/img/{r[0]}" for r in rows], f"{D}/mebeauty.npz")
    return X, np.array([float(r[1]) for r in rows])[ok]
def fairface(split, n=None):
    rows = list(csv.DictReader(open(f"{D}/fairface/{split}_labels.csv")))
    if n: random.Random(0).shuffle(rows); rows = rows[:n]
    X, ok = extract([f"{D}/fairface/{r['file']}" for r in rows], f"{D}/fairface_{split}.npz")
    return X, np.array([r["age"] for r in rows])[ok]
if __name__ == "__main__":
    for name, fn in [("scut", scut), ("mebeauty", mebeauty), ("ff-val", lambda: fairface("val")), ("ff-train", lambda: fairface("train", 30000))]:
        X, y = fn(); print(name, X.shape, flush=True)
