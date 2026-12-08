from __future__ import annotations

import io
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

from app.models.crop_recommender import CropRecommenderService
from app.models.disease_cnn import DiseaseClassifierService

disease_service: DiseaseClassifierService | None = None
crop_service: CropRecommenderService | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global disease_service, crop_service
    disease_service = DiseaseClassifierService()
    crop_service = CropRecommenderService()
    yield


app = FastAPI(
    title="Cropio AI Microservice",
    description="Decoupled PyTorch CNN (leaf disease detection) and XGBoost (crop recommendation) service.",
    version="1.0.0",
    lifespan=lifespan,
)


class CropRecommendationRequest(BaseModel):
    N: float = Field(..., ge=0, le=300, description="Soil Nitrogen ratio (kg/ha)")
    P: float = Field(..., ge=0, le=300, description="Soil Phosphorus ratio (kg/ha)")
    K: float = Field(..., ge=0, le=300, description="Soil Potassium ratio (kg/ha)")
    temperature: float = Field(..., ge=-10, le=60, description="Ambient temperature (°C)")
    humidity: float = Field(..., ge=0, le=100, description="Relative humidity (%)")
    ph: float = Field(..., ge=0, le=14, description="Soil pH")
    rainfall: float = Field(..., ge=0, le=2000, description="Seasonal rainfall (mm)")
    top_k: int = Field(3, ge=1, le=5)


def _get_services() -> tuple[DiseaseClassifierService, CropRecommenderService]:
    global disease_service, crop_service
    if disease_service is None:
        disease_service = DiseaseClassifierService()
    if crop_service is None:
        crop_service = CropRecommenderService()
    return disease_service, crop_service


@app.get("/health")
def health() -> dict:
    disease, crop = _get_services()
    return {
        "status": "ok",
        "service": "cropio-ai-service",
        "models": {
            "disease_cnn": {
                "framework": "PyTorch",
                "version": disease.model_version,
                "weights_loaded": disease.weights_loaded,
                "num_classes": len(disease.classes),
            },
            "crop_recommender": {
                "framework": "XGBoost",
                "version": crop.model_version,
                "num_crops": len(crop.labels),
            },
        },
    }


@app.get("/models/info")
def models_info() -> dict:
    disease, crop = _get_services()
    return {
        "disease_cnn": {
            "version": disease.model_version,
            "architecture": "PlantDiseaseCNN",
            "classes_count": len(disease.classes),
            "metrics": disease.metrics,
        },
        "crop_recommender": {
            "version": crop.model_version,
            "algorithm": "XGBClassifier",
            "crops": crop.labels,
            "metrics": crop.metrics,
        },
    }


@app.post("/predict/crop")
def predict_crop(payload: CropRecommendationRequest) -> dict:
    _, crop = _get_services()
    features = {
        "N": payload.N,
        "P": payload.P,
        "K": payload.K,
        "temperature": payload.temperature,
        "humidity": payload.humidity,
        "ph": payload.ph,
        "rainfall": payload.rainfall,
    }
    return crop.predict(features, top_k=payload.top_k)


@app.post("/predict/disease")
async def predict_disease(file: UploadFile = File(...), top_k: int = 3) -> dict:
    disease, _ = _get_services()
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be an image")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")

    try:
        image = Image.open(io.BytesIO(raw_bytes))
        image.verify()
        image = Image.open(io.BytesIO(raw_bytes))
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=400, detail="Invalid or corrupted image file") from exc

    return disease.predict(image, top_k=max(1, min(top_k, 5)))
