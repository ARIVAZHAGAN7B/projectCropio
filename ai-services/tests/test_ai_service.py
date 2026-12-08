import io

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["models"]["disease_cnn"]["framework"] == "PyTorch"
    assert body["models"]["crop_recommender"]["framework"] == "XGBoost"


def test_models_info_endpoint():
    response = client.get("/models/info")
    assert response.status_code == 200
    body = response.json()
    assert body["disease_cnn"]["classes_count"] == 38
    assert len(body["crop_recommender"]["crops"]) == 22


def test_crop_recommendation_xgboost():
    payload = {
        "N": 82,
        "P": 48,
        "K": 41,
        "temperature": 24.0,
        "humidity": 82.0,
        "ph": 6.4,
        "rainfall": 230.0,
        "top_k": 3,
    }
    response = client.post("/predict/crop", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["recommended_crop"] == "Rice"
    assert len(body["recommendations"]) == 3
    assert 0 < body["confidence"] <= 1


def test_disease_detection_pytorch_cnn():
    img = Image.new("RGB", (128, 128), color=(46, 125, 50))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    response = client.post(
        "/predict/disease",
        files={"file": ("leaf.png", buf, "image/png")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["prediction"]
    assert body["model_version"] == "plantvillage-cnn-v1.0"
    assert 0 <= body["confidence"] <= 1
    assert isinstance(body["guidance"], list) and len(body["guidance"]) > 0
    assert len(body["top_predictions"]) == 3


def test_disease_detection_rejects_non_image():
    response = client.post(
        "/predict/disease",
        files={"file": ("notes.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 400
