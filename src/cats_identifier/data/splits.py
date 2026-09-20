from __future__ import annotations
from datetime import datetime, UTC
from pathlib import Path
from collections import defaultdict
import json, random

IMAGE_SUFFIXES={".jpg",".jpeg",".png",".webp"}

def build_split_manifest(approved_dir: Path, output_path: Path, seed: int = 2026, train_ratio: float = 0.70, validation_ratio: float = 0.15) -> dict:
    if not 0 < train_ratio < 1 or not 0 < validation_ratio < 1 or train_ratio + validation_ratio >= 1:
        raise ValueError("Invalid split ratios")
    by_class=defaultdict(list)
    for class_dir in sorted(p for p in approved_dir.iterdir() if p.is_dir()) if approved_dir.exists() else []:
        for image in sorted(class_dir.iterdir()):
            if image.suffix.lower() in IMAGE_SUFFIXES:
                by_class[class_dir.name].append(str(image.relative_to(approved_dir)))
    if not by_class:
        raise ValueError("No approved images found")
    rng=random.Random(seed)
    splits={"train":[],"validation":[],"test":[]}
    for label, items in sorted(by_class.items()):
        items=list(items); rng.shuffle(items); n=len(items)
        if n < 3: raise ValueError(f"Class {label!r} needs at least 3 images")
        n_val=max(1, round(n*validation_ratio)); n_test=max(1, round(n*(1-train_ratio-validation_ratio)))
        if n_val+n_test >= n: n_val=n_test=1
        n_train=n-n_val-n_test
        splits["train"].extend({"path":p,"label":label} for p in items[:n_train])
        splits["validation"].extend({"path":p,"label":label} for p in items[n_train:n_train+n_val])
        splits["test"].extend({"path":p,"label":label} for p in items[n_train+n_val:])
    for values in splits.values(): values.sort(key=lambda x:x["path"])
    all_paths=[x["path"] for values in splits.values() for x in values]
    if len(all_paths) != len(set(all_paths)): raise AssertionError("Split leakage detected")
    manifest={
        "schema_version":1,
        "created_at":datetime.now(UTC).isoformat(),
        "seed":seed,
        "ratios":{"train":train_ratio,"validation":validation_ratio,"test":1-train_ratio-validation_ratio},
        "classes":sorted(by_class),
        "splits":splits,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
    return manifest
