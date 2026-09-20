# Legacy model inspection

This report records structural inspection of the three checkpoints supplied with the historical project. No class label is inferred when it is not embedded in the checkpoint.

## `cats_identifier.pth`

- size: ~44.8 MB
- SHA-256: `6310ae9a2a39dbc2b7e019bbee3c2c3094592aea3a9743ffdd409a60cb0a8a01`
- format: raw PyTorch `state_dict`
- architecture: ResNet18 classifier
- output head: `fc.weight = (3, 512)`
- mapping recovered from the **v1 inference code**: `mao=0`, `pupuce=1`, `anthares=2`
- the later v1.2 `class_index.json` (`anthares=0`, `mao=1`, `pupuce=2`) belongs to `cats_identifier_last.pth`, not safely to this checkpoint
- supported as the default migration baseline with v1 metadata.

## `best_model.pth`

- size: ~165.8 MB
- SHA-256: `ad7a41e5d18e92031436e35f2b6ea786cf5535ee6a321e294c790e42079b74fe`
- exact load match: `torchvision.models.detection.fasterrcnn_resnet50_fpn` (v1 architecture)
- output head: `roi_heads.box_predictor.cls_score.weight = (4, 1024)`
- interpretation: background + 3 foreground classes
- semantic class names are not stored in the raw `state_dict`.

## `last_model.pth`

- size: ~165.8 MB
- SHA-256: `5983bc793fd1a9aba1918906794a3c4f897bcf7300cc9a4e433d84799ae81d72`
- same Faster R-CNN architecture and output dimensions as `best_model.pth`
- 72 / 295 tensors differ from `best_model.pth`; relative L2 difference measured at approximately `5.83e-05`
- semantic class names are not stored in the raw `state_dict`.

## Migration decision

The standalone v2 uses the ResNet18 crop classifier as the supported baseline because its class mapping is recoverable and because a crop-level classifier is the correct future boundary for Nexus Vision. The two Faster R-CNN checkpoints are preserved as identifiable legacy assets, but activation requires an explicit recovered/verified foreground mapping. The project must never guess that mapping from output indices.

## Mapping drift discovered during migration

The repository history contains two incompatible class orders. This is a concrete example of why model metadata must travel with an artifact. Applying the v1.2 mapping to the v1 `cats_identifier.pth` would silently swap identities. The v2 therefore keeps one metadata file per checkpoint lineage and validates it before loading.
