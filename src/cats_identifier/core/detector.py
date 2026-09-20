from __future__ import annotations
from pathlib import Path
from typing import Protocol
import numpy as np
from cats_identifier.types import Detection

class CatDetector(Protocol):
    def detect(self, image_bgr: np.ndarray) -> list[Detection]: ...

class UltralyticsCatDetector:
    COCO_CAT_CLASS_ID = 15

    def __init__(self, weights: Path, confidence_threshold: float = 0.60, device: str | None = None):
        if not weights.exists():
            raise FileNotFoundError(
                f"YOLO weights not found: {weights}. Place yolo11n.pt there; automatic downloads are disabled."
            )
        from ultralytics import YOLO
        self.weights = weights
        self.confidence_threshold = confidence_threshold
        self.device = device
        self._model = YOLO(str(weights))

    def detect(self, image_bgr: np.ndarray) -> list[Detection]:
        kwargs = {
            "source": image_bgr,
            "conf": self.confidence_threshold,
            "classes": [self.COCO_CAT_CLASS_ID],
            "verbose": False,
        }
        if self.device and self.device != "auto":
            kwargs["device"] = self.device
        results = self._model.predict(**kwargs)
        if not results or results[0].boxes is None:
            return []
        detections: list[Detection] = []
        for box in results[0].boxes:
            xyxy = box.xyxy[0].detach().cpu().numpy().astype(int)
            conf = float(box.conf[0].detach().cpu()) if box.conf is not None else 0.0
            detections.append(Detection(tuple(int(v) for v in xyxy), conf))
        detections.sort(key=lambda d: d.confidence, reverse=True)
        return detections
