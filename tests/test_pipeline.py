import numpy as np
from cats_identifier.core.pipeline import IdentityPipeline
from cats_identifier.types import Detection, IdentityResult
class Detector:
    def detect(self,img):return [Detection((2,2,8,8),.9)]
class Runtime:
    def classify(self,crop):
        assert crop.shape[:2]==(6,6)
        return IdentityResult("mao",.94,True,"test-v1")
def test_pipeline_structured_result():
    r=IdentityPipeline(Detector(),Runtime()).predict(np.zeros((10,10,3),dtype=np.uint8))
    p=r.predictions[0];assert p.identity=="mao" and p.known and p.model_version=="test-v1"
