from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path
from threading import RLock
from typing import Callable, Protocol
import numpy as np
from cats_identifier.metadata import ModelMetadata
from cats_identifier.types import IdentityResult

class Classifier(Protocol):
    def classify(self, crop_bgr: np.ndarray) -> IdentityResult: ...

Loader = Callable[[Path, ModelMetadata, str], Classifier]

@dataclass(frozen=True)
class RuntimeStatus:
    loaded: bool
    model_id: str | None
    model_version: str | None
    architecture: str | None
    classes: tuple[str, ...]
    device: str
    error: str | None = None

class ModelRuntime:
    """Single owner of the active identity model.

    Reload constructs a complete new classifier first and atomically swaps the
    reference only after a successful load. A failed reload therefore keeps the
    previous model alive.
    """
    def __init__(self, weights_path: Path, metadata_path: Path, device: str, loader: Loader):
        self.weights_path = weights_path
        self.metadata_path = metadata_path
        self.device = device
        self.loader = loader
        self._lock = RLock()
        self._classifier: Classifier | None = None
        self._metadata: ModelMetadata | None = None
        self._error: str | None = None

    def load(self) -> RuntimeStatus:
        return self.reload(self.weights_path, self.metadata_path)

    def reload(self, weights_path: Path | None = None, metadata_path: Path | None = None) -> RuntimeStatus:
        weights = weights_path or self.weights_path
        metadata_file = metadata_path or self.metadata_path
        try:
            metadata = ModelMetadata.load(metadata_file)
            candidate = self.loader(weights, metadata, self.device)
        except Exception as exc:
            with self._lock:
                self._error = f"{type(exc).__name__}: {exc}"
                return self.status()
        with self._lock:
            self._classifier = candidate
            self._metadata = metadata
            self.weights_path = weights
            self.metadata_path = metadata_file
            self._error = None
            return self.status()

    def classify(self, crop_bgr: np.ndarray) -> IdentityResult:
        with self._lock:
            classifier = self._classifier
            metadata = self._metadata
        if classifier is None or metadata is None:
            raise RuntimeError("No active classifier is loaded")
        return classifier.classify(crop_bgr)

    def status(self) -> RuntimeStatus:
        with self._lock:
            md = self._metadata
            return RuntimeStatus(
                loaded=self._classifier is not None,
                model_id=md.model_id if md else None,
                model_version=md.model_version if md else None,
                architecture=md.architecture if md else None,
                classes=md.classes if md else (),
                device=self.device,
                error=self._error,
            )
