from __future__ import annotations
from pathlib import Path
from datetime import datetime, UTC
import json, uuid
from cats_identifier.metadata import ModelMetadata, sha256_file
from cats_identifier.training.dataset import ManifestDataset


def train_resnet18(approved_dir: Path, split_manifest: Path, artifacts_dir: Path, seed_model: Path, seed_metadata: Path, *, epochs: int=5, batch_size: int=16, lr: float=0.0003, device: str="cpu") -> str:
    import torch
    from torch import nn
    from torch.utils.data import DataLoader
    from torchvision import models, transforms
    torch.manual_seed(2026)
    metadata=ModelMetadata.load(seed_metadata)
    if metadata.architecture != "resnet18_classifier": raise ValueError("Training currently supports resnet18_classifier only")
    transform=transforms.Compose([
        transforms.Resize((metadata.input_size,metadata.input_size)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.ColorJitter(brightness=0.15,contrast=0.15,saturation=0.10),
        transforms.ToTensor(),
        transforms.Normalize(list(metadata.normalization_mean),list(metadata.normalization_std)),
    ])
    dataset=ManifestDataset(approved_dir,split_manifest,"train",transform)
    if tuple(dataset.classes) != metadata.classes:
        raise ValueError(f"Dataset classes {dataset.classes} differ from model classes {metadata.classes}")
    loader=DataLoader(dataset,batch_size=batch_size,shuffle=True,num_workers=0)
    model=models.resnet18(weights=None); model.fc=nn.Linear(model.fc.in_features,len(metadata.classes))
    state=torch.load(seed_model,map_location=device,weights_only=True); model.load_state_dict(state); model.to(device); model.train()
    criterion=nn.CrossEntropyLoss(); optimizer=torch.optim.Adam(model.parameters(),lr=lr)
    history=[]
    for epoch in range(epochs):
        total_loss=0.0; seen=0
        for inputs,labels in loader:
            inputs,labels=inputs.to(device),labels.to(device)
            optimizer.zero_grad(set_to_none=True); outputs=model(inputs); loss=criterion(outputs,labels); loss.backward(); optimizer.step()
            total_loss += float(loss.item())*len(inputs); seen += len(inputs)
        history.append({"epoch":epoch+1,"loss":total_loss/max(seen,1)})
    run_id=datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")+"-"+uuid.uuid4().hex[:8]
    run_dir=artifacts_dir/"training-runs"/run_id; run_dir.mkdir(parents=True,exist_ok=False)
    weights=run_dir/"model.pth"; torch.save(model.state_dict(),weights)
    candidate=ModelMetadata(
        schema_version=1, model_id=f"cats-{run_id}", model_version=run_id,
        architecture="resnet18_classifier", classes=metadata.classes, class_to_index=metadata.class_to_index,
        weights_filename="model.pth", identity_threshold=metadata.identity_threshold, input_size=metadata.input_size,
        normalization_mean=metadata.normalization_mean, normalization_std=metadata.normalization_std,
        sha256=sha256_file(weights), metrics={}, source=f"fine_tune:{metadata.model_version}",
    )
    candidate.save(run_dir/"model.metadata.json")
    (run_dir/"training.json").write_text(json.dumps({"run_id":run_id,"epochs":epochs,"batch_size":batch_size,"lr":lr,"device":device,"history":history,"split_manifest":str(split_manifest)},indent=2)+"\n",encoding="utf-8")
    return run_id
