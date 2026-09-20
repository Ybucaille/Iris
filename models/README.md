# Model weights

Weights are deliberately excluded from the repository/archive.

Expected historical baseline:

```text
models/
├── legacy/
│   ├── cats_identifier.pth                  # add manually
│   └── cats_identifier.metadata.json        # included
└── detectors/
    └── yolo11n.pt                           # add manually
```

`best_model.pth` and `last_model.pth` supplied separately were identified as raw `fasterrcnn_resnet50_fpn` state dicts with 4 classifier outputs. Because a raw state dict does not encode semantic class names, do not activate either checkpoint until its original label mapping is recovered or independently verified.

## Important mapping split

- `cats_identifier.pth` (provided, v1): `mao=0`, `pupuce=1`, `anthares=2`.
- `cats_identifier_last.pth` (referenced by v1.2 but not provided): `anthares=0`, `mao=1`, `pupuce=2`.

These mappings are intentionally kept in separate metadata files.
