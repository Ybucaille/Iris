# Architecture standalone

```text
Browser / API / Tests
        │
        ▼
   Flask adapter
        │
        ▼
  IdentityPipeline
    │          │
    ▼          ▼
CatDetector   ModelRuntime
(YOLO)        │
              ▼
       ResNet18 classifier

Data path
─────────
manual label ──► approved samples
model guess  ──► candidate samples ──► explicit approval ──► approved samples

Training path
─────────────
approved data
   ↓
split manifest
   ↓
training run
   ↓
candidate artifact
   ↓
validation evaluation
   ↓
promotion gate
   ↓
active model pointer
   ↓
ModelRuntime.reload()
```

## Boundary prepared for Nexus

`IdentityClassifier.classify(crop)` is independent from camera acquisition and Flask. A future Nexus Vision adapter can therefore provide a tracked crop directly and bypass the standalone YOLO detector.

No Nexus dependency is allowed in this standalone project.
