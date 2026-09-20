from __future__ import annotations
from pathlib import Path
from PIL import Image
import json

class ManifestDataset:
    def __init__(self, approved_dir: Path, manifest_path: Path, split: str, transform=None):
        from torch.utils.data import Dataset
        raw=json.loads(manifest_path.read_text(encoding="utf-8"))
        self.items=raw["splits"][split]
        self.classes=tuple(raw["classes"])
        self.class_to_index={name:i for i,name in enumerate(self.classes)}
        self.approved_dir=approved_dir
        self.transform=transform
    def __len__(self): return len(self.items)
    def __getitem__(self,index):
        item=self.items[index]
        image=Image.open(self.approved_dir/item["path"]).convert("RGB")
        if self.transform: image=self.transform(image)
        return image,self.class_to_index[item["label"]]
