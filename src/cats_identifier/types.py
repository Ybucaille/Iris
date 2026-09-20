from __future__ import annotations
from dataclasses import dataclass, asdict
from typing import Any

BBox = tuple[int, int, int, int]

@dataclass(frozen=True)
class Detection:
    bbox: BBox
    confidence: float
    object_class: str = "cat"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

@dataclass(frozen=True)
class IdentityResult:
    identity: str | None
    confidence: float
    known: bool
    model_version: str
    reason: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

@dataclass(frozen=True)
class Prediction:
    object: str
    bbox: BBox
    detection_confidence: float
    identity: str | None
    identity_confidence: float
    known: bool
    model_version: str
    reason: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
