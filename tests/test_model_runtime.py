from pathlib import Path
import json
from cats_identifier.core.model_runtime import ModelRuntime
from cats_identifier.types import IdentityResult

class Fake:
    def __init__(self,version):self.version=version
    def classify(self,crop):return IdentityResult("mao",1.0,True,self.version)

def metadata(path,version):
    path.write_text(json.dumps({"schema_version":1,"model_id":"x","model_version":version,"architecture":"resnet18_classifier","classes":["anthares","mao","pupuce"],"class_to_index":{"anthares":0,"mao":1,"pupuce":2},"weights_filename":"x.pth"}))

def test_reload_swaps_actual_classifier(tmp_path):
    w=tmp_path/"x.pth";w.write_bytes(b"x");m=tmp_path/"m.json";metadata(m,"A")
    rt=ModelRuntime(w,m,"cpu",lambda w,md,d:Fake(md.model_version)); assert rt.load().model_version=="A"
    metadata(m,"B"); assert rt.reload().model_version=="B"; assert rt.classify(None).model_version=="B"

def test_failed_reload_keeps_previous_model(tmp_path):
    w=tmp_path/"x.pth";w.write_bytes(b"x");m=tmp_path/"m.json";metadata(m,"A")
    def load(w,md,d):
        if md.model_version=="B": raise RuntimeError("boom")
        return Fake(md.model_version)
    rt=ModelRuntime(w,m,"cpu",load);rt.load();metadata(m,"B");status=rt.reload()
    assert status.model_version=="A";assert status.error;assert rt.classify(None).model_version=="A"
