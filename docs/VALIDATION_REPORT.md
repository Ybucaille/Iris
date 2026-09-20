# Validation report — Cats Identifier v2 reconstruction

## Automated checks

- `pytest`: **8 passed** in the reconstruction environment.
- `python -m compileall`: passed for `src/`, `tests/`, and `scripts/`.
- editable package install: passed with local build tooling (`pip install -e . --no-deps --no-build-isolation`).
- `cats-id inspect-checkpoint` correctly identifies the supplied ResNet18 and both Faster R-CNN checkpoints.
- the supplied `cats_identifier.pth` loads successfully through the v2 `ModelMetadata` + `ResNet18IdentityClassifier` path, including SHA-256 verification.

## Historical checkpoint sanity probe

A small, non-scientific probe was run on four historical non-640×480 images per class from the archived dataset. With the recovered **v1** class order (`mao=0`, `pupuce=1`, `anthares=2`):

- Anthares: 4 / 4 predicted Anthares;
- Mao: 4 / 4 predicted Mao;
- Pupuce: 1 / 4 predicted Pupuce, 3 / 4 predicted Mao.

This probe exists only to validate checkpoint lineage/mapping. It is **not** a model-quality metric: the sample is tiny, historical data quality is mixed, and no clean frozen test set existed in the old project.

## Important discovery

The project history contains incompatible mappings:

- v1 `cats_identifier.pth`: `mao=0`, `pupuce=1`, `anthares=2` (explicit `LABELS` list in v1 inference);
- v1.2 `cats_identifier_last.pth`: `anthares=0`, `mao=1`, `pupuce=2` (`ImageFolder` / `class_index.json`).

The supplied `cats_identifier.pth` must therefore **not** use the v1.2 mapping. Separate metadata files are used in v2 to make this impossible silently.

## Not executed in this environment

A complete live-camera web test was not run because Flask and Ultralytics were not preinstalled in the isolated execution environment and network installation is unavailable. Their integration paths are lazy where practical; installation instructions are present in `README.md`.

The Faster R-CNN checkpoints were structurally loaded against `torchvision.models.detection.fasterrcnn_resnet50_fpn`, but their semantic foreground-class mapping cannot be recovered from a raw `state_dict` alone and is intentionally not guessed.
