from pathlib import Path
import json
from cats_identifier.artifacts import ArtifactStore

def test_promotion_requires_passed_gate(tmp_path):
    s=ArtifactStore(tmp_path);r=s.run_dir("r1");r.mkdir(parents=True);(r/"model.pth").write_bytes(b"x");(r/"model.metadata.json").write_text("{}")
    (r/"evaluation.json").write_text(json.dumps({"promotion_gate":{"passed":False}}))
    try:s.promote("r1");assert False
    except ValueError:pass
    (r/"evaluation.json").write_text(json.dumps({"promotion_gate":{"passed":True}}));p=s.promote("r1")
    assert p["run_id"]=="r1" and s.active()["run_id"]=="r1"
    weights,metadata=s.active_paths(); assert weights==r/"model.pth" and metadata==r/"model.metadata.json"
    assert not Path(s.active()["weights"]).is_absolute()
