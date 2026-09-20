import json, pytest
from cats_identifier.metadata import ModelMetadata

def test_metadata_rejects_mapping_drift(tmp_path):
    p=tmp_path/"m.json";p.write_text(json.dumps({"schema_version":1,"model_id":"x","model_version":"1","architecture":"resnet18_classifier","classes":["anthares","mao","pupuce"],"class_to_index":{"mao":0,"pupuce":1,"anthares":2},"weights_filename":"x.pth"}))
    with pytest.raises(ValueError): ModelMetadata.load(p)

def test_legacy_mapping_is_stable():
    from pathlib import Path
    p=Path(__file__).parents[1]/"models/legacy/cats_identifier.metadata.json"
    md=ModelMetadata.load(p)
    assert md.class_to_index=={"mao":0,"pupuce":1,"anthares":2}


def test_fasterrcnn_mapping_is_one_based(tmp_path):
    p=tmp_path/"m.json";p.write_text(json.dumps({"schema_version":1,"model_id":"x","model_version":"1","architecture":"fasterrcnn_resnet50_fpn_identity","classes":["a","b","c"],"class_to_index":{"a":1,"b":2,"c":3},"weights_filename":"x.pth"}))
    assert ModelMetadata.load(p).index_to_class[3]=="c"
