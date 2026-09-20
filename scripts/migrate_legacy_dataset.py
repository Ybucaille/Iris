#!/usr/bin/env python3
"""Copy a historical class-folder dataset into a review area.

Deliberately does NOT mark old images as approved because the original project
mixed full camera frames and detector crops. Review/crop the data before using
it as a clean v2 training baseline.
"""
from pathlib import Path
import argparse, shutil
p=argparse.ArgumentParser();p.add_argument("source",type=Path);p.add_argument("--dest",type=Path,default=Path("data/legacy_raw"));args=p.parse_args()
args.dest.mkdir(parents=True,exist_ok=True)
count=0
for class_dir in sorted(x for x in args.source.iterdir() if x.is_dir()):
    target=args.dest/class_dir.name.lower();target.mkdir(parents=True,exist_ok=True)
    for f in class_dir.iterdir():
        if f.suffix.lower() in {'.jpg','.jpeg','.png','.webp'}:
            shutil.copy2(f,target/f.name);count+=1
print(f"Copied {count} legacy images to {args.dest}. REVIEW REQUIRED; nothing was added to data/approved.")
