from __future__ import annotations
from dataclasses import dataclass, asdict
from datetime import datetime, UTC
from pathlib import Path
import json, shutil, uuid
import cv2
import numpy as np

@dataclass(frozen=True)
class SampleRecord:
    sample_id: str
    state: str
    proposed_label: str | None
    approved_label: str | None
    confidence: float | None
    source: str
    created_at: str
    image_filename: str

class SampleStore:
    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.candidates_dir = data_dir / "candidates"
        self.approved_dir = data_dir / "approved"
        self.rejected_dir = data_dir / "rejected"
        for p in (self.candidates_dir, self.approved_dir, self.rejected_dir):
            p.mkdir(parents=True, exist_ok=True)

    def _write_image(self, path: Path, image_bgr: np.ndarray) -> None:
        if image_bgr.size == 0 or not cv2.imwrite(str(path), image_bgr):
            raise ValueError(f"Could not write sample image: {path}")

    def save_candidate(self, image_bgr: np.ndarray, proposed_label: str | None, confidence: float | None, source: str) -> SampleRecord:
        sample_id = uuid.uuid4().hex
        image_name = f"{sample_id}.jpg"
        self._write_image(self.candidates_dir / image_name, image_bgr)
        record = SampleRecord(sample_id, "candidate", proposed_label, None, confidence, source, datetime.now(UTC).isoformat(), image_name)
        (self.candidates_dir / f"{sample_id}.json").write_text(json.dumps(asdict(record), indent=2) + "\n", encoding="utf-8")
        return record

    def save_approved(self, image_bgr: np.ndarray, label: str, source: str = "human") -> SampleRecord:
        sample_id = uuid.uuid4().hex
        target = self.approved_dir / label.lower()
        target.mkdir(parents=True, exist_ok=True)
        image_name = f"{sample_id}.jpg"
        self._write_image(target / image_name, image_bgr)
        record = SampleRecord(sample_id, "approved", None, label.lower(), None, source, datetime.now(UTC).isoformat(), image_name)
        (target / f"{sample_id}.json").write_text(json.dumps(asdict(record), indent=2) + "\n", encoding="utf-8")
        return record

    def list_candidates(self) -> list[SampleRecord]:
        records=[]
        for path in sorted(self.candidates_dir.glob("*.json")):
            raw=json.loads(path.read_text(encoding="utf-8")); records.append(SampleRecord(**raw))
        return records

    def approve_candidate(self, sample_id: str, label: str) -> SampleRecord:
        meta_path=self.candidates_dir / f"{sample_id}.json"
        if not meta_path.exists(): raise FileNotFoundError(sample_id)
        raw=json.loads(meta_path.read_text(encoding="utf-8"))
        image_path=self.candidates_dir / raw["image_filename"]
        image=cv2.imread(str(image_path))
        if image is None: raise ValueError("Candidate image is unreadable")
        record=self.save_approved(image,label,source=f"candidate:{sample_id}")
        image_path.unlink(missing_ok=True); meta_path.unlink(missing_ok=True)
        return record

    def reject_candidate(self, sample_id: str) -> None:
        meta_path=self.candidates_dir / f"{sample_id}.json"
        if not meta_path.exists(): raise FileNotFoundError(sample_id)
        raw=json.loads(meta_path.read_text(encoding="utf-8"))
        for src in (meta_path, self.candidates_dir / raw["image_filename"]):
            if src.exists(): shutil.move(str(src), str(self.rejected_dir / src.name))
