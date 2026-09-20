#!/usr/bin/env python3
from pathlib import Path
from collections import Counter
from PIL import Image
import argparse, json

p=argparse.ArgumentParser();p.add_argument("dataset",type=Path);args=p.parse_args()
report={}
for d in sorted(x for x in args.dataset.iterdir() if x.is_dir()):
    sizes=Counter();bad=[]
    for f in d.iterdir():
        if f.suffix.lower() not in {'.jpg','.jpeg','.png','.webp'}: continue
        try:
            with Image.open(f) as im:sizes[f"{im.width}x{im.height}"]+=1
        except Exception: bad.append(f.name)
    report[d.name]={"images":sum(sizes.values()),"sizes":dict(sizes.most_common()),"unreadable":bad}
print(json.dumps(report,indent=2))
