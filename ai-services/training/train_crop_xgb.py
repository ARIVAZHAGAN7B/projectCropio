from __future__ import annotations

import json
from pathlib import Path

import xgboost as xgb
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split

from app.models.crop_recommender import FEATURE_ORDER, generate_training_data

WEIGHTS_DIR = Path(__file__).resolve().parents[1] / "weights"


def main() -> None:
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    x, y, labels = generate_training_data(samples_per_crop=140, seed=42)
    x_train, x_val, y_train, y_val = train_test_split(
        x, y, test_size=0.2, random_state=42, stratify=y
    )

    model = xgb.XGBClassifier(
        n_estimators=120,
        max_depth=5,
        learning_rate=0.1,
        subsample=0.9,
        colsample_bytree=0.9,
        objective="multi:softprob",
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=2,
    )
    model.fit(x_train, y_train)

    preds = model.predict(x_val)
    accuracy = float(accuracy_score(y_val, preds))
    macro_f1 = float(f1_score(y_val, preds, average="macro"))

    model_path = WEIGHTS_DIR / "crop_xgb.json"
    meta_path = WEIGHTS_DIR / "crop_metadata.json"
    model.save_model(str(model_path))

    metadata = {
        "model_version": "crop-xgb-v1.0",
        "features": FEATURE_ORDER,
        "labels": labels,
        "metrics": {
            "validation_accuracy": round(accuracy, 4),
            "validation_macro_f1": round(macro_f1, 4),
            "train_samples": int(len(x_train)),
            "val_samples": int(len(x_val)),
        },
    }
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Saved XGBoost model to {model_path} | accuracy={accuracy:.4f}, macro_f1={macro_f1:.4f}")


if __name__ == "__main__":
    main()
