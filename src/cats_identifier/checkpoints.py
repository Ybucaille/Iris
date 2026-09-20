from __future__ import annotations
from pathlib import Path
from typing import Any

def inspect_checkpoint(path: Path) -> dict[str, Any]:
    import torch
    state=torch.load(path,map_location="cpu",weights_only=True)
    if not isinstance(state,dict): return {"format":type(state).__name__,"architecture":"unknown"}
    keys=set(state)
    if "fc.weight" in state:
        shape=tuple(state["fc.weight"].shape)
        return {"format":"state_dict","architecture":"resnet18_classifier" if shape[1]==512 else "resnet_classifier_unknown","num_outputs":shape[0],"tensors":len(state)}
    key="roi_heads.box_predictor.cls_score.weight"
    if key in state:
        shape=tuple(state[key].shape)
        return {"format":"state_dict","architecture":"fasterrcnn_resnet50_fpn_identity","num_outputs":shape[0],"foreground_classes":max(0,shape[0]-1),"tensors":len(state),"class_names_embedded":False}
    return {"format":"state_dict","architecture":"unknown","tensors":len(state),"sample_keys":sorted(keys)[:20]}
