"""Training and PlantVillage validation script for PlantDiseaseCNN.

Usage (with PlantVillage train/val ImageFolder directories):
    python -m training.train_disease_cnn --data-dir /path/to/PlantVillage --epochs 20
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import torch
import torch.nn as nn
import torchvision.transforms as T
from sklearn.metrics import f1_score
from torch.utils.data import DataLoader
from torchvision.datasets import ImageFolder

from app.models.disease_cnn import PLANTVILLAGE_CLASSES, PlantDiseaseCNN

WEIGHTS_DIR = Path(__file__).resolve().parents[1] / "weights"


def evaluate(model: nn.Module, loader: DataLoader, device: torch.device) -> float:
    model.eval()
    all_preds: list[int] = []
    all_targets: list[int] = []
    with torch.inference_mode():
        for images, targets in loader:
            images = images.to(device)
            logits = model(images)
            preds = torch.argmax(logits, dim=-1).cpu().tolist()
            all_preds.extend(preds)
            all_targets.extend(targets.tolist())
    return float(f1_score(all_targets, all_preds, average="macro"))


def train(data_dir: Path, epochs: int, batch_size: int, lr: float) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    train_tf = T.Compose(
        [
            T.Resize((128, 128)),
            T.RandomHorizontalFlip(),
            T.RandomRotation(12),
            T.ToTensor(),
            T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )
    val_tf = T.Compose(
        [
            T.Resize((128, 128)),
            T.ToTensor(),
            T.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        ]
    )

    train_ds = ImageFolder(data_dir / "train", transform=train_tf)
    val_ds = ImageFolder(data_dir / "val", transform=val_tf)
    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, num_workers=2)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False, num_workers=2)

    model = PlantDiseaseCNN(num_classes=len(train_ds.classes)).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)
    criterion = nn.CrossEntropyLoss()

    best_f1 = 0.0
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    weights_path = WEIGHTS_DIR / "disease_cnn.pt"
    metrics_path = WEIGHTS_DIR / "disease_metrics.json"

    for epoch in range(1, epochs + 1):
        model.train()
        for images, targets in train_loader:
            images, targets = images.to(device), targets.to(device)
            optimizer.zero_grad()
            loss = criterion(model(images), targets)
            loss.backward()
            optimizer.step()
        scheduler.step()

        val_f1 = evaluate(model, val_loader, device)
        print(f"Epoch {epoch}/{epochs} | val_macro_f1={val_f1:.4f}")
        if val_f1 >= best_f1:
            best_f1 = val_f1
            torch.save(
                {"state_dict": model.state_dict(), "model_version": "plantvillage-cnn-v1.0", "weights_status": "trained"},
                weights_path,
            )

    metrics = {
        "dataset": "PlantVillage",
        "num_classes": len(train_ds.classes or PLANTVILLAGE_CLASSES),
        "validation_macro_f1": round(best_f1, 4),
        "epochs": epochs,
        "architecture": "PlantDiseaseCNN (Residual ConvNet)",
    }
    metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-3)
    args = parser.parse_args()
    train(args.data_dir, args.epochs, args.batch_size, args.lr)
