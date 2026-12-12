"""
ScamKavach baseline: TF-IDF (word 1-2 grams) + multinomial logistic regression.

Run from the repo root or from ml/:
    python ml/train_baseline.py

Reads   ml/data/seed_synthetic.csv and ml/data/collected.csv  (columns: text,label,source)
Writes  ml/data/split/train.csv, ml/data/split/test.csv        (same split for the BERT notebook)
        server/model/model.json     weights the Node server runs inference with
        server/model/metrics.json   evaluation numbers shown in the app footer and report
        server/model/parity.json    Python probabilities the JS parity test must reproduce
        ml/confusion_matrix.png     for the report
"""
import csv
import json
import random
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_recall_fscore_support
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline

ML_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(ML_DIR))
from hinglish_tokenizer import TOKENIZER_VERSION, tokenize  # noqa: E402

ROOT = ML_DIR.parent
DATA_DIR = ML_DIR / "data"
SPLIT_DIR = DATA_DIR / "split"
MODEL_DIR = ROOT / "server" / "model"

LABELS = ["safe", "kyc_bank", "lottery_prize", "job_offer", "loan_offer", "threat_impersonation"]
SEED = 42
TEST_FRACTION = 0.2
MIN_COLLECTED_FOR_REAL_TEST = 100

# Every setting the JavaScript side needs to reproduce the vectoriser exactly.
TFIDF_SETTINGS = dict(
    ngram_range=(1, 2),
    sublinear_tf=True,   # tf -> 1 + ln(tf)
    smooth_idf=True,     # idf = ln((1 + n) / (1 + df)) + 1
    norm="l2",
    min_df=2,
    max_features=8000,
)


def read_rows():
    rows = []
    for name in ["seed_synthetic.csv", "collected.csv"]:
        path = DATA_DIR / name
        if not path.exists():
            print(f"  (missing {path.name}, skipping)")
            continue
        with open(path, newline="", encoding="utf-8") as f:
            for i, r in enumerate(csv.DictReader(f), start=2):
                text = (r.get("text") or "").strip()
                label = (r.get("label") or "").strip()
                source = (r.get("source") or "").strip() or ("collected" if name == "collected.csv" else "synthetic")
                if not text:
                    continue
                if label not in LABELS:
                    raise SystemExit(f"{path.name} line {i}: unknown label '{label}'. Use one of {LABELS}")
                if source not in ("synthetic", "collected"):
                    raise SystemExit(f"{path.name} line {i}: source must be synthetic or collected, got '{source}'")
                rows.append({"text": text, "label": label, "source": source})
    # Exact duplicates (ignoring case and spacing) would leak between train and test.
    seen, unique = set(), []
    for r in rows:
        key = " ".join(r["text"].lower().split())
        if key not in seen:
            seen.add(key)
            unique.append(r)
    dropped = len(rows) - len(unique)
    if dropped:
        print(f"  dropped {dropped} duplicate messages")
    return unique


def can_stratify(labels, n_test):
    counts = Counter(labels)
    return min(counts.values()) >= 2 and n_test >= len(counts)


def make_split(rows):
    collected = [r for r in rows if r["source"] == "collected"]
    if len(collected) >= MIN_COLLECTED_FOR_REAL_TEST:
        # Test only on real messages: a score on synthetic test messages says little about real ones.
        n_test = min(round(TEST_FRACTION * len(rows)), len(collected) // 2)
        labels = [r["label"] for r in collected]
        strat = labels if can_stratify(labels, n_test) else None
        test, rest_collected = train_test_split(collected, test_size=n_test, random_state=SEED, stratify=strat)
        train = [r for r in rows if r["source"] == "synthetic"] + rest_collected
        test_source = "collected"
    else:
        labels = [r["label"] for r in rows]
        train, test = train_test_split(rows, test_size=TEST_FRACTION, random_state=SEED, stratify=labels)
        test_source = "mixed" if collected else "synthetic"
    return train, test, test_source


def write_csv(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["text", "label", "source"])
        w.writeheader()
        w.writerows(rows)


# scikit-learn 1.10 renamed the regularisation knob from C to alpha = 1 / C.
# Support both so the script runs locally and on Colab's (possibly older) scikit-learn.
USES_ALPHA = "alpha" in LogisticRegression().get_params()


def logreg(C):
    reg = {"alpha": 1.0 / C} if USES_ALPHA else {"C": C}
    return LogisticRegression(class_weight="balanced", max_iter=5000, **reg)


def build_pipeline(C=1.0):
    return Pipeline([
        ("tfidf", TfidfVectorizer(tokenizer=tokenize, lowercase=False, token_pattern=None, **TFIDF_SETTINGS)),
        ("clf", logreg(C)),
    ])


PARITY_STRINGS = [
    "Dear customer your SBI account will be blocked today, update KYC now: sbi-kyc.example/verify",
    "आपका बैंक खाता आज बंद हो जाएगा। तुरंत KYC अपडेट करें 98XXXXXX10",
    "प्रिय ग्राहक, आपको 25 लाख की लॉटरी लगी है 🎉🎉",
    "Congratulations 🎉🎁💰 you won!!! claim now 👉 http://win-prize.example/claim?id=77.",
    "bit.ly/abc pe click karo jaldi",
    "Call +91 98765 43210 or 98-7654-3210 for instant loan",
    "Processing fee Rs 5,000 only, EMI 49.99/day, total 1,00,000",
    "pleeeeease bhaiyaaaa paiseee bhej do yaaaar",
    "ok",
    "!!!",
    "Your OTP is 482913. Do not share it with anyone. - HDFC Bank",
    "Work from home part time job, daily 3000 kamao, WhatsApp karo",
    "www.Free-Recharge.example/offer, visit now",
    "Aapki bijli aaj raat kaat di jayegi. Officer se baat karo.",
    "Mumbai Police: you are under DIGITAL ARREST, stay on video call",
    "बहुुुत बढ़िया 👍 कल मिलते हैं",
    "café naïve résumé İstanbul ΣΑΣ",
    "ok.thanks Mr.Sharma Rs.500/- milega kal 10:30 baje",
    "email me at claims.desk@winner.example or visit sbi.co.in.kyc-update.example",
    "Loan approved\nPay file charge ₹1,850\nCall 1800XXXXXX",
    "👨‍👩‍👧 family photo bhejo na",
    "Your parcel is held at customs, pay ₹99 at t.me/parcel-help",
    "मुझे ५०० रुपये चाहिए कल तक",
    "Hi beta, khana kha liya?",
    "KBC lottery winner 25 lakh, contact manager on WhatsApp +44 7XXXXXXXX1",
    "Your interview is scheduled for Monday 11 AM at our office, please bring your resume",
]


def main():
    print("Reading data ...")
    rows = read_rows()
    by_source = Counter(r["source"] for r in rows)
    by_label = Counter(r["label"] for r in rows)
    print(f"  {len(rows)} rows  by source {dict(by_source)}")
    print(f"  by label {dict(by_label)}")

    train, test, test_source = make_split(rows)
    write_csv(SPLIT_DIR / "train.csv", train)
    write_csv(SPLIT_DIR / "test.csv", test)
    print(f"Split: {len(train)} train / {len(test)} test (test set source: {test_source})")

    X_train, y_train = [r["text"] for r in train], [r["label"] for r in train]
    X_test, y_test = [r["text"] for r in test], [r["label"] for r in test]

    # Choose C (inverse regularisation strength) by 5-fold cross-validation on the TRAIN set only,
    # so the test set plays no part in any decision.
    print("Choosing C by 5-fold cross-validation on the training set ...")
    folds = min(5, min(Counter(y_train).values()))
    C_GRID = [0.5, 1, 2, 5, 10, 20, 50, 100, 200]
    grid = GridSearchCV(
        build_pipeline(),
        {"clf": [logreg(C) for C in C_GRID]},
        scoring="f1_macro",
        cv=StratifiedKFold(n_splits=folds, shuffle=True, random_state=SEED),
    )
    grid.fit(X_train, y_train)
    best = grid.best_params_["clf"]
    best_C = round(1.0 / best.alpha, 6) if USES_ALPHA else best.C
    print(f"  best C = {best_C} (CV macro-F1 {grid.best_score_:.3f})")

    pipe = build_pipeline(best_C)
    pipe.fit(X_train, y_train)
    vec, clf = pipe.named_steps["tfidf"], pipe.named_steps["clf"]
    classes = list(clf.classes_)

    # ---- evaluation ------------------------------------------------------------------
    y_pred = pipe.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    macro_f1 = f1_score(y_test, y_pred, average="macro", labels=LABELS, zero_division=0)
    p, r, f, s = precision_recall_fscore_support(y_test, y_pred, labels=LABELS, average=None, zero_division=0)
    cm = confusion_matrix(y_test, y_pred, labels=LABELS)
    print(f"Test accuracy {acc:.3f}   macro-F1 {macro_f1:.3f}")
    for i, lab in enumerate(LABELS):
        print(f"  {lab:22s} P {p[i]:.2f}  R {r[i]:.2f}  F1 {f[i]:.2f}  n={s[i]}")

    # ---- export the model for Node ------------------------------------------------------
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    vocab = vec.get_feature_names_out().tolist()
    trained_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    model = {
        "format": "scamkavach-tfidf-logreg-v1",
        "tokenizer": TOKENIZER_VERSION,
        "trainedAt": trained_at,
        "tfidf": {
            "ngramRange": list(TFIDF_SETTINGS["ngram_range"]),
            "sublinearTf": TFIDF_SETTINGS["sublinear_tf"],
            "smoothIdf": TFIDF_SETTINGS["smooth_idf"],
            "norm": TFIDF_SETTINGS["norm"],
            "minDf": TFIDF_SETTINGS["min_df"],
            "maxFeatures": TFIDF_SETTINGS["max_features"],
            "ngramJoiner": " ",
        },
        "classes": classes,
        "vocabulary": vocab,                       # feature index -> term ("kyc", "kyc update", "__url__")
        "idf": vec.idf_.tolist(),
        "coef": clf.coef_.tolist(),                # one row per class, one column per feature
        "intercept": clf.intercept_.tolist(),
        "C": best_C,
    }
    with open(MODEL_DIR / "model.json", "w", encoding="utf-8") as fh:
        json.dump(model, fh, ensure_ascii=False, separators=(",", ":"))

    metrics = {
        "trainedAt": trained_at,
        "model": "TF-IDF (word 1-2 grams) + multinomial logistic regression",
        "C": best_C,
        "cvMacroF1": round(float(grid.best_score_), 4),
        "vocabularySize": len(vocab),
        "rows": {
            "total": len(rows),
            "bySource": {"synthetic": by_source.get("synthetic", 0), "collected": by_source.get("collected", 0)},
            "byLabel": {lab: by_label.get(lab, 0) for lab in LABELS},
            "bySourceAndLabel": {
                src: {lab: sum(1 for x in rows if x["source"] == src and x["label"] == lab) for lab in LABELS}
                for src in ("synthetic", "collected")
            },
            "train": len(train),
            "test": len(test),
        },
        "testSetSource": test_source,
        "accuracy": round(float(acc), 4),
        "macroF1": round(float(macro_f1), 4),
        "perClass": {
            lab: {"precision": round(float(p[i]), 4), "recall": round(float(r[i]), 4),
                  "f1": round(float(f[i]), 4), "support": int(s[i])}
            for i, lab in enumerate(LABELS)
        },
        "confusionMatrix": {"labels": LABELS, "matrix": cm.tolist(),
                            "note": "rows = true label, columns = predicted label"},
    }
    with open(MODEL_DIR / "metrics.json", "w", encoding="utf-8") as fh:
        json.dump(metrics, fh, ensure_ascii=False, indent=2)

    probs = pipe.predict_proba(PARITY_STRINGS)
    parity = {
        "classes": classes,
        "tolerance": 1e-6,
        "cases": [
            {"text": t, "tokens": tokenize(t), "probabilities": [float(v) for v in pr]}
            for t, pr in zip(PARITY_STRINGS, probs)
        ],
    }
    with open(MODEL_DIR / "parity.json", "w", encoding="utf-8") as fh:
        json.dump(parity, fh, ensure_ascii=False, indent=2)

    # ---- confusion matrix figure ------------------------------------------------------------
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from sklearn.metrics import ConfusionMatrixDisplay

    fig, ax = plt.subplots(figsize=(7.5, 6.5))
    ConfusionMatrixDisplay(cm, display_labels=LABELS).plot(ax=ax, cmap="Blues", colorbar=False, xticks_rotation=35)
    ax.set_title(f"TF-IDF + LogReg  (test n={len(test)}, {test_source})\naccuracy {acc:.3f}   macro-F1 {macro_f1:.3f}")
    fig.tight_layout()
    fig.savefig(ML_DIR / "confusion_matrix.png", dpi=160)

    print("Wrote server/model/model.json, metrics.json, parity.json, ml/confusion_matrix.png and ml/data/split/")


if __name__ == "__main__":
    random.seed(SEED)
    np.random.seed(SEED)
    main()
