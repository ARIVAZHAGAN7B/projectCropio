from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import xgboost as xgb

WEIGHTS_DIR = Path(__file__).resolve().parents[2] / "weights"
DEFAULT_XGB_MODEL_PATH = WEIGHTS_DIR / "crop_xgb.json"
DEFAULT_XGB_META_PATH = WEIGHTS_DIR / "crop_metadata.json"

FEATURE_ORDER = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]

# Canonical agronomic feature profiles (mean, std) across 22 standard crops
CROP_PROFILES: dict[str, dict[str, tuple[float, float]]] = {
    "rice": {"N": (80, 12), "P": (48, 8), "K": (40, 6), "temperature": (23.7, 2.0), "humidity": (82.3, 2.5), "ph": (6.4, 0.5), "rainfall": (236.0, 34.0)},
    "maize": {"N": (78, 12), "P": (48, 8), "K": (20, 4), "temperature": (22.4, 2.2), "humidity": (65.0, 6.0), "ph": (6.2, 0.4), "rainfall": (85.0, 15.0)},
    "chickpea": {"N": (40, 10), "P": (68, 8), "K": (80, 6), "temperature": (18.9, 1.5), "humidity": (16.9, 2.0), "ph": (7.3, 0.5), "rainfall": (80.0, 10.0)},
    "kidneybeans": {"N": (21, 8), "P": (68, 8), "K": (20, 4), "temperature": (20.1, 2.0), "humidity": (21.6, 2.0), "ph": (5.7, 0.2), "rainfall": (106.0, 18.0)},
    "pigeonpeas": {"N": (21, 8), "P": (68, 8), "K": (20, 4), "temperature": (27.7, 4.0), "humidity": (48.0, 10.0), "ph": (5.8, 0.6), "rainfall": (149.0, 28.0)},
    "mothbeans": {"N": (21, 8), "P": (48, 8), "K": (20, 4), "temperature": (28.2, 2.0), "humidity": (53.0, 6.0), "ph": (6.8, 1.0), "rainfall": (51.0, 12.0)},
    "mungbean": {"N": (21, 8), "P": (48, 8), "K": (20, 4), "temperature": (28.5, 1.0), "humidity": (85.5, 3.0), "ph": (6.7, 0.3), "rainfall": (48.0, 8.0)},
    "blackgram": {"N": (40, 10), "P": (67, 8), "K": (19, 3), "temperature": (29.9, 2.2), "humidity": (65.1, 3.0), "ph": (7.1, 0.3), "rainfall": (67.9, 5.0)},
    "lentil": {"N": (19, 8), "P": (68, 8), "K": (19, 3), "temperature": (24.5, 3.0), "humidity": (64.8, 3.0), "ph": (6.9, 0.5), "rainfall": (45.7, 6.0)},
    "pomegranate": {"N": (19, 8), "P": (19, 6), "K": (40, 4), "temperature": (21.8, 2.0), "humidity": (90.1, 3.0), "ph": (6.4, 0.5), "rainfall": (107.5, 5.0)},
    "banana": {"N": (100, 12), "P": (82, 8), "K": (50, 4), "temperature": (27.4, 1.5), "humidity": (80.4, 2.5), "ph": (6.0, 0.3), "rainfall": (104.6, 10.0)},
    "mango": {"N": (20, 8), "P": (27, 6), "K": (30, 4), "temperature": (31.2, 2.2), "humidity": (50.2, 3.0), "ph": (5.8, 0.6), "rainfall": (94.7, 4.0)},
    "grapes": {"N": (23, 8), "P": (132, 8), "K": (200, 6), "temperature": (23.8, 7.0), "humidity": (81.9, 2.0), "ph": (6.0, 0.3), "rainfall": (69.6, 4.0)},
    "watermelon": {"N": (99, 12), "P": (17, 6), "K": (50, 4), "temperature": (25.6, 1.0), "humidity": (85.2, 3.0), "ph": (6.5, 0.3), "rainfall": (50.8, 6.0)},
    "muskmelon": {"N": (100, 12), "P": (18, 6), "K": (50, 4), "temperature": (28.7, 0.9), "humidity": (92.3, 2.0), "ph": (6.4, 0.2), "rainfall": (24.7, 3.0)},
    "apple": {"N": (21, 8), "P": (134, 8), "K": (200, 6), "temperature": (22.6, 0.9), "humidity": (92.3, 1.8), "ph": (5.9, 0.3), "rainfall": (112.7, 8.0)},
    "orange": {"N": (20, 8), "P": (17, 6), "K": (10, 3), "temperature": (22.8, 6.0), "humidity": (92.2, 1.8), "ph": (7.0, 0.5), "rainfall": (110.5, 6.0)},
    "papaya": {"N": (50, 12), "P": (59, 8), "K": (50, 4), "temperature": (33.7, 5.0), "humidity": (92.4, 1.6), "ph": (6.7, 0.2), "rainfall": (142.6, 42.0)},
    "coconut": {"N": (22, 8), "P": (17, 6), "K": (30, 4), "temperature": (27.4, 1.4), "humidity": (94.8, 2.5), "ph": (6.0, 0.3), "rainfall": (175.7, 29.0)},
    "cotton": {"N": (118, 12), "P": (46, 8), "K": (20, 4), "temperature": (24.0, 1.2), "humidity": (79.8, 3.0), "ph": (6.9, 0.6), "rainfall": (80.4, 11.0)},
    "jute": {"N": (78, 12), "P": (47, 8), "K": (40, 4), "temperature": (25.0, 1.2), "humidity": (79.6, 5.0), "ph": (6.7, 0.4), "rainfall": (174.8, 16.0)},
    "coffee": {"N": (101, 12), "P": (29, 6), "K": (30, 4), "temperature": (25.5, 1.5), "humidity": (58.9, 5.0), "ph": (6.8, 0.4), "rainfall": (158.1, 25.0)},
}


def generate_training_data(samples_per_crop: int = 120, seed: int = 42) -> tuple[np.ndarray, np.ndarray, list[str]]:
    rng = np.random.default_rng(seed)
    labels = sorted(CROP_PROFILES.keys())
    x_rows = []
    y_rows = []
    for class_idx, crop in enumerate(labels):
        profile = CROP_PROFILES[crop]
        cols = []
        for feat in FEATURE_ORDER:
            mean, std = profile[feat]
            values = rng.normal(mean, std, size=samples_per_crop)
            if feat == "ph":
                values = np.clip(values, 3.5, 9.5)
            elif feat == "humidity":
                values = np.clip(values, 10.0, 99.0)
            else:
                values = np.clip(values, 1.0, None)
            cols.append(values)
        x_rows.append(np.column_stack(cols))
        y_rows.append(np.full(samples_per_crop, class_idx, dtype=np.int64))
    return np.vstack(x_rows), np.concatenate(y_rows), labels


def train_in_memory() -> tuple[xgb.XGBClassifier, list[str], dict[str, Any]]:
    x, y, labels = generate_training_data(samples_per_crop=100, seed=42)
    clf = xgb.XGBClassifier(
        n_estimators=80,
        max_depth=4,
        learning_rate=0.12,
        subsample=0.9,
        colsample_bytree=0.9,
        objective="multi:softprob",
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=2,
    )
    clf.fit(x, y)
    return clf, labels, {"model_version": "crop-xgb-v1.0", "labels": labels, "source": "in-memory-fit"}


class CropRecommenderService:
    """Loads XGBoost crop classifier and returns top-k agronomic recommendations."""

    def __init__(
        self,
        model_path: Path = DEFAULT_XGB_MODEL_PATH,
        meta_path: Path = DEFAULT_XGB_META_PATH,
    ) -> None:
        self.model = xgb.XGBClassifier()
        self.labels: list[str] = sorted(CROP_PROFILES.keys())
        self.model_version = "crop-xgb-v1.0"
        self.metrics: dict[str, Any] = {}

        if model_path.exists() and meta_path.exists():
            self.model.load_model(str(model_path))
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            self.labels = meta.get("labels", self.labels)
            self.model_version = meta.get("model_version", self.model_version)
            self.metrics = meta.get("metrics", {})
        else:
            self.model, self.labels, meta = train_in_memory()
            self.metrics = {"weights_status": "runtime-fitted"}

    def _build_rationale(self, crop_name: str, features: dict[str, float]) -> list[str]:
        profile = CROP_PROFILES.get(crop_name, {})
        notes: list[str] = []
        for feat, label in [("ph", "Soil pH"), ("rainfall", "Rainfall (mm)"), ("temperature", "Temperature (°C)")]:
            if feat in profile:
                mean, std = profile[feat]
                val = features[feat]
                if abs(val - mean) <= 1.5 * std:
                    notes.append(f"{label} ({val:.1f}) aligns closely with optimal range (~{mean:.1f}).")
                else:
                    notes.append(f"{label} ({val:.1f}) differs from typical baseline (~{mean:.1f}); monitor field conditions.")
        return notes

    def predict(self, features: dict[str, float], top_k: int = 3) -> dict[str, Any]:
        row = np.array([[float(features[col]) for col in FEATURE_ORDER]], dtype=np.float32)
        probs = self.model.predict_proba(row)[0]
        ranked_indices = np.argsort(probs)[::-1][:top_k]

        recommendations = []
        for idx in ranked_indices:
            crop_name = self.labels[int(idx)]
            recommendations.append(
                {
                    "crop": crop_name.title(),
                    "crop_key": crop_name,
                    "confidence": round(float(probs[int(idx)]), 4),
                    "rationale": self._build_rationale(crop_name, features),
                }
            )

        best = recommendations[0]
        return {
            "recommended_crop": best["crop"],
            "confidence": best["confidence"],
            "recommendations": recommendations,
            "inputs": features,
            "model_version": self.model_version,
        }
