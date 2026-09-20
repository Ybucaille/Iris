from __future__ import annotations
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
import hashlib, json

@dataclass(frozen=True)
class ModelMetadata:
    schema_version: int
    model_id: str
    model_version: str
    architecture: str
    classes: tuple[str, ...]
    class_to_index: dict[str, int]
    weights_filename: str
    identity_threshold: float = 0.70
    input_size: int = 224
    normalization_mean: tuple[float, float, float] = (0.485, 0.456, 0.406)
    normalization_std: tuple[float, float, float] = (0.229, 0.224, 0.225)
    sha256: str | None = None
    metrics: dict[str, Any] = field(default_factory=dict)
    source: str = "unknown"

    def validate(self) -> None:
        if self.schema_version != 1:
            raise ValueError(f"Unsupported metadata schema_version={self.schema_version}")
        if not self.classes:
            raise ValueError("classes must not be empty")
        start = 1 if self.architecture == "fasterrcnn_resnet50_fpn_identity" else 0
        expected = {name: idx + start for idx, name in enumerate(self.classes)}
        if self.class_to_index != expected:
            raise ValueError(f"class_to_index must exactly match classes order for {self.architecture}: {expected}")
        if not 0 <= self.identity_threshold <= 1:
            raise ValueError("identity_threshold must be between 0 and 1")
        if self.architecture not in {"resnet18_classifier", "fasterrcnn_resnet50_fpn_identity"}:
            raise ValueError(f"Unsupported architecture: {self.architecture}")

    @property
    def index_to_class(self) -> dict[int, str]:
        return {idx: name for name, idx in self.class_to_index.items()}

    @classmethod
    def load(cls, path: Path) -> "ModelMetadata":
        raw = json.loads(path.read_text(encoding="utf-8"))
        obj = cls(
            schema_version=int(raw["schema_version"]),
            model_id=str(raw["model_id"]),
            model_version=str(raw["model_version"]),
            architecture=str(raw["architecture"]),
            classes=tuple(raw["classes"]),
            class_to_index={str(k): int(v) for k, v in raw["class_to_index"].items()},
            weights_filename=str(raw["weights_filename"]),
            identity_threshold=float(raw.get("identity_threshold", 0.70)),
            input_size=int(raw.get("input_size", 224)),
            normalization_mean=tuple(raw.get("normalization_mean", [0.485, 0.456, 0.406])),
            normalization_std=tuple(raw.get("normalization_std", [0.229, 0.224, 0.225])),
            sha256=raw.get("sha256"),
            metrics=dict(raw.get("metrics", {})),
            source=str(raw.get("source", "unknown")),
        )
        obj.validate()
        return obj

    def to_dict(self) -> dict[str, Any]:
        return {
            "schema_version": self.schema_version,
            "model_id": self.model_id,
            "model_version": self.model_version,
            "architecture": self.architecture,
            "classes": list(self.classes),
            "class_to_index": self.class_to_index,
            "weights_filename": self.weights_filename,
            "identity_threshold": self.identity_threshold,
            "input_size": self.input_size,
            "normalization_mean": list(self.normalization_mean),
            "normalization_std": list(self.normalization_std),
            "sha256": self.sha256,
            "metrics": self.metrics,
            "source": self.source,
        }

    def save(self, path: Path) -> None:
        self.validate()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(self.to_dict(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()
