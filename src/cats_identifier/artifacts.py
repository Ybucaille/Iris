from __future__ import annotations
from pathlib import Path
from datetime import datetime, UTC
import json, os, tempfile

class ArtifactStore:
    def __init__(self, root: Path):
        self.root=root
        self.runs=root/"training-runs"
        self.models=root/"models"
        self.runs.mkdir(parents=True,exist_ok=True); self.models.mkdir(parents=True,exist_ok=True)

    @property
    def active_pointer(self) -> Path: return self.models/"active.json"

    def active(self) -> dict | None:
        if not self.active_pointer.exists(): return None
        return json.loads(self.active_pointer.read_text(encoding="utf-8"))

    def active_paths(self) -> tuple[Path, Path] | None:
        active=self.active()
        if not active: return None
        weights=Path(active["weights"]); metadata=Path(active["metadata"])
        if not weights.is_absolute(): weights=self.root/weights
        if not metadata.is_absolute(): metadata=self.root/metadata
        return weights.resolve(), metadata.resolve()

    def run_dir(self, run_id: str) -> Path: return self.runs/run_id

    def promote(self, run_id: str) -> dict:
        run=self.run_dir(run_id)
        eval_path=run/"evaluation.json"
        metadata_path=run/"model.metadata.json"
        weights_path=run/"model.pth"
        if not all(p.exists() for p in (eval_path,metadata_path,weights_path)):
            raise FileNotFoundError("Candidate artifact is incomplete")
        evaluation=json.loads(eval_path.read_text(encoding="utf-8"))
        if not evaluation.get("promotion_gate",{}).get("passed",False):
            raise ValueError("Candidate did not pass promotion gates")
        previous=self.active()
        pointer={
            "schema_version":1,
            "run_id":run_id,
            "previous_run_id":previous.get("run_id") if previous else None,
            "weights":str(weights_path.relative_to(self.root)),
            "metadata":str(metadata_path.relative_to(self.root)),
            "promoted_at":datetime.now(UTC).isoformat(),
        }
        fd,tmp=tempfile.mkstemp(prefix="active-",suffix=".json",dir=self.models)
        os.close(fd); tmp_path=Path(tmp)
        tmp_path.write_text(json.dumps(pointer,indent=2)+"\n",encoding="utf-8")
        os.replace(tmp_path,self.active_pointer)
        return pointer
