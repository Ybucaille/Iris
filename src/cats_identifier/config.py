from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path
import os


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}

@dataclass(frozen=True)
class Settings:
    project_root: Path
    host: str = "127.0.0.1"
    port: int = 5050
    device: str = "auto"
    pipeline_mode: str = "two_stage"
    identity_threshold: float = 0.70
    detection_threshold: float = 0.60
    auto_capture_threshold: float = 0.85
    auto_capture_enabled: bool = False
    auto_capture_cooldown_seconds: float = 10.0
    classifier_weights: Path = Path("models/legacy/cats_identifier.pth")
    classifier_metadata: Path = Path("models/legacy/cats_identifier.metadata.json")
    yolo_weights: Path = Path("models/detectors/yolo11n.pt")
    artifacts_dir: Path = Path("artifacts")
    data_dir: Path = Path("data")
    tls_cert: Path | None = None
    tls_key: Path | None = None

    @classmethod
    def from_env(cls, project_root: Path | None = None) -> "Settings":
        root = (project_root or Path.cwd()).resolve()
        def rel(name: str, default: str) -> Path:
            p = Path(os.getenv(name, default))
            return p if p.is_absolute() else root / p
        cert = os.getenv("CATS_TLS_CERT")
        key = os.getenv("CATS_TLS_KEY")
        return cls(
            project_root=root,
            host=os.getenv("CATS_HOST", "127.0.0.1"),
            port=int(os.getenv("CATS_PORT", "5050")),
            device=os.getenv("CATS_DEVICE", "auto"),
            pipeline_mode=os.getenv("CATS_PIPELINE_MODE", "two_stage"),
            identity_threshold=float(os.getenv("CATS_IDENTITY_THRESHOLD", "0.70")),
            detection_threshold=float(os.getenv("CATS_DETECTION_THRESHOLD", "0.60")),
            auto_capture_threshold=float(os.getenv("CATS_AUTO_CAPTURE_THRESHOLD", "0.85")),
            auto_capture_enabled=_bool("CATS_AUTO_CAPTURE_ENABLED", False),
            auto_capture_cooldown_seconds=float(os.getenv("CATS_AUTO_CAPTURE_COOLDOWN_SECONDS", "10")),
            classifier_weights=rel("CATS_CLASSIFIER_WEIGHTS", "models/legacy/cats_identifier.pth"),
            classifier_metadata=rel("CATS_CLASSIFIER_METADATA", "models/legacy/cats_identifier.metadata.json"),
            yolo_weights=rel("CATS_YOLO_WEIGHTS", "models/detectors/yolo11n.pt"),
            artifacts_dir=rel("CATS_ARTIFACTS_DIR", "artifacts"),
            data_dir=rel("CATS_DATA_DIR", "data"),
            tls_cert=(Path(cert).resolve() if cert else None),
            tls_key=(Path(key).resolve() if key else None),
        )

    def resolved_device(self) -> str:
        if self.device != "auto":
            return self.device
        try:
            import torch
            return "cuda" if torch.cuda.is_available() else "cpu"
        except Exception:
            return "cpu"
