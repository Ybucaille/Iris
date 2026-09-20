from dataclasses import dataclass
import pytest
pytest.importorskip("flask")
from pathlib import Path
import numpy as np
from cats_identifier.config import Settings
from cats_identifier.web.app import create_app
from cats_identifier.types import Detection
@dataclass
class Status:
    loaded: bool=True
    model_id: str="x"
    model_version: str="1"
    architecture: str="fake"
    classes: tuple[str,...] = ("anthares","mao","pupuce")
    device: str="cpu"
    error: str|None=None
class Runtime:
    def status(self):return Status()
    def reload(self):return Status()
class Detector:
    def detect(self,img):return []
class Pipeline:
    detector=Detector()
    def predict(self,img):
        class R:
            predictions=()
            def to_dict(self):return {"predictions":[],"timings_ms":{"detection":0,"classification":0}}
        return R()
class Samples:
    def list_candidates(self):return []
def test_status_endpoint(tmp_path):
    app=create_app(Settings(project_root=tmp_path,data_dir=tmp_path/"data",artifacts_dir=tmp_path/"artifacts"),pipeline=Pipeline(),samples=Samples(),runtime=Runtime())
    c=app.test_client();r=c.get('/api/status');assert r.status_code==200 and r.json['model_version']=='1'
