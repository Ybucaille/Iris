from __future__ import annotations
from pathlib import Path
from collections import defaultdict
import json
from cats_identifier.metadata import ModelMetadata
from cats_identifier.training.dataset import ManifestDataset


def _evaluate(weights: Path, metadata_path: Path, approved_dir: Path, split_manifest: Path, split: str, device: str) -> dict:
    import torch
    from torch import nn
    from torch.utils.data import DataLoader
    from torchvision import models, transforms
    md=ModelMetadata.load(metadata_path)
    transform=transforms.Compose([
        transforms.Resize((md.input_size,md.input_size)),transforms.ToTensor(),
        transforms.Normalize(list(md.normalization_mean),list(md.normalization_std)),
    ])
    ds=ManifestDataset(approved_dir,split_manifest,split,transform)
    model=models.resnet18(weights=None);model.fc=nn.Linear(model.fc.in_features,len(md.classes));model.load_state_dict(torch.load(weights,map_location=device,weights_only=True));model.to(device);model.eval()
    correct=defaultdict(int); total=defaultdict(int)
    with torch.inference_mode():
        for x,y in DataLoader(ds,batch_size=32,shuffle=False,num_workers=0):
            pred=model(x.to(device)).argmax(dim=1).cpu()
            for gt,pr in zip(y,pred):
                name=md.index_to_class[int(gt)]; total[name]+=1; correct[name]+=int(gt==pr)
    per={name:(correct[name]/total[name] if total[name] else 0.0) for name in md.classes}
    return {"per_class_accuracy":per,"macro_accuracy":sum(per.values())/len(per),"samples":sum(total.values())}


def evaluate_candidate(run_id: str, artifacts_dir: Path, approved_dir: Path, split_manifest: Path, active_weights: Path | None, active_metadata: Path | None, device: str="cpu", min_macro_accuracy: float=0.85, allowable_class_drop: float=0.01) -> dict:
    run=artifacts_dir/"training-runs"/run_id
    candidate=_evaluate(run/"model.pth",run/"model.metadata.json",approved_dir,split_manifest,"validation",device)
    baseline=None
    if active_weights and active_metadata and active_weights.exists() and active_metadata.exists():
        baseline=_evaluate(active_weights,active_metadata,approved_dir,split_manifest,"validation",device)
    passed=candidate["macro_accuracy"] >= min_macro_accuracy
    reasons=[]
    if not passed: reasons.append("macro_accuracy_below_threshold")
    if baseline:
        for name,value in candidate["per_class_accuracy"].items():
            if value < baseline["per_class_accuracy"].get(name,0)-allowable_class_drop:
                passed=False; reasons.append(f"class_regression:{name}")
    result={
        "candidate":candidate,"baseline":baseline,
        "promotion_gate":{"passed":passed,"min_macro_accuracy":min_macro_accuracy,"allowable_class_drop":allowable_class_drop,"reasons":reasons},
        "selection_split":"validation",
        "test_split_used_for_gate":False,
    }
    (run/"evaluation.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    return result
