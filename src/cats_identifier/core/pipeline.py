from __future__ import annotations
from dataclasses import dataclass
import time
import numpy as np
from cats_identifier.core.detector import CatDetector
from cats_identifier.core.model_runtime import ModelRuntime
from cats_identifier.types import Prediction

@dataclass(frozen=True)
class PipelineResult:
    predictions: tuple[Prediction, ...]
    detection_ms: float
    classification_ms: float

    def to_dict(self):
        return {
            "predictions": [p.to_dict() for p in self.predictions],
            "timings_ms": {
                "detection": round(self.detection_ms, 2),
                "classification": round(self.classification_ms, 2),
            },
        }

class IdentityPipeline:
    def __init__(self, detector: CatDetector, runtime: ModelRuntime):
        self.detector = detector
        self.runtime = runtime

    @staticmethod
    def crop(image_bgr: np.ndarray, bbox: tuple[int, int, int, int]) -> np.ndarray:
        h, w = image_bgr.shape[:2]
        x1, y1, x2, y2 = bbox
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w, x2), min(h, y2)
        if x2 <= x1 or y2 <= y1:
            return image_bgr[0:0, 0:0]
        return image_bgr[y1:y2, x1:x2]

    def predict(self, image_bgr: np.ndarray) -> PipelineResult:
        t0 = time.perf_counter()
        detections = self.detector.detect(image_bgr)
        t1 = time.perf_counter()
        predictions: list[Prediction] = []
        class_ms = 0.0
        for det in detections:
            crop = self.crop(image_bgr, det.bbox)
            c0 = time.perf_counter()
            identity = self.runtime.classify(crop)
            class_ms += (time.perf_counter() - c0) * 1000
            predictions.append(Prediction(
                object=det.object_class,
                bbox=det.bbox,
                detection_confidence=det.confidence,
                identity=identity.identity,
                identity_confidence=identity.confidence,
                known=identity.known,
                model_version=identity.model_version,
                reason=identity.reason,
            ))
        return PipelineResult(tuple(predictions), (t1 - t0) * 1000, class_ms)
