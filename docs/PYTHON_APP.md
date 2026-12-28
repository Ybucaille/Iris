# Application Python (Cats Identifier v2)

Reconstruction propre du projet historique **Cats Identifier**. Cette version conserve l'idée originale (caméra navigateur → détection de chat → identification) tout en séparant le cœur ML, Flask, le dataset, l'entraînement et les artefacts de modèles.

## Principes

- une seule source de vérité pour le mapping des classes ;
- aucun poids ML versionné dans Git ;
- détection et identification séparées ;
- le classifier peut recevoir directement un crop (préparation à Nexus Vision) ;
- les prédictions automatiques ne deviennent jamais directement des vérités d'entraînement ;
- train / validation / test sont séparés par un manifeste déterministe ;
- entraînement → candidate → évaluation → promotion explicite ;
- un seul `ModelRuntime` possède le modèle actif et assure le hot reload ;
- Flask est un adaptateur, pas le cœur du projet.

## Modèles historiques reconnus

Les checkpoints fournis avec l'ancien projet ont été inspectés lors de la reconstruction :

- `cats_identifier.pth` : `torchvision.models.resnet18`, tête `3 × 512`, ancien classifier d'identité ;
- `best_model.pth` et `last_model.pth` : `torchvision.models.detection.fasterrcnn_resnet50_fpn`, tête de classification à 4 sorties (background + 3 classes). Ces checkpoints ne contiennent **aucun nom de classe**, donc leur mapping ne doit jamais être deviné.

Les poids ne sont volontairement **pas inclus** dans cette archive.

### Installation du classifier historique

Copier :

```text
cats_identifier.pth
→ models/legacy/cats_identifier.pth
```

La metadata correspondante est déjà fournie :

```text
models/legacy/cats_identifier.metadata.json
```

Le checkpoint `cats_identifier.pth` fourni correspond au chemin v1, qui utilisait explicitement :

```text
mao      = 0
pupuce   = 1
anthares = 2
```

La v1.2 a ensuite introduit un autre mapping (`anthares=0, mao=1, pupuce=2`) pour `cats_identifier_last.pth`. Ce second checkpoint n'a pas été fourni ; sa metadata est donc conservée séparément comme exemple et ne doit pas être appliquée au modèle v1.

### Détecteur YOLO

Copier `yolo11n.pt` vers :

```text
models/detectors/yolo11n.pt
```

Aucun téléchargement silencieux n'est effectué par Cats Identifier v2.

### Gros checkpoints Faster R-CNN

Ils peuvent être inspectés avec :

```bash
cats-id inspect-checkpoint /chemin/vers/best_model.pth
```

Une metadata avec mapping explicite doit être fournie avant de les utiliser. La v2 garde le pipeline deux étapes comme baseline migrable vers Nexus Vision ; l'ancien Faster R-CNN est traité comme backend legacy optionnel et non comme vérité implicite.

## Installation

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
```

## Lancer l'application

```bash
cats-id serve
```

Puis ouvrir `http://127.0.0.1:5050`.

Pour une caméra navigateur depuis une autre machine du LAN, `getUserMedia()` requiert généralement un contexte sécurisé. Utiliser un reverse proxy HTTPS ou lancer Flask avec un certificat via les variables `CATS_TLS_CERT` et `CATS_TLS_KEY`.

## Workflow données

### Annotation humaine

Une image ajoutée manuellement passe d'abord par le détecteur de chat. Le **crop** est stocké dans :

```text
data/approved/<identité>/
```

Ainsi l'entraînement voit le même type d'entrée que l'inférence.

### Prédiction automatique

Lorsqu'elle est activée, une prédiction suffisamment confiante est enregistrée dans :

```text
data/candidates/
```

avec une sidecar JSON contenant le label proposé, la confiance et la provenance. Elle n'entre pas dans l'entraînement tant qu'elle n'est pas approuvée.

```bash
cats-id candidates list
cats-id candidates approve <sample_id> --label mao
cats-id candidates reject <sample_id>
```

## Split déterministe

```bash
cats-id dataset split --seed 2026
```

Produit un manifeste versionné dans `data/splits/`. Le manifeste est stratifié par classe et garantit qu'un même fichier n'appartient qu'à un seul split.

> Pour de futures captures en rafale, préférer également un `capture_session_id` et splitter par session afin d'éviter que des frames presque identiques ne soient distribuées entre train et test.

## Entraînement

Le chemin recommandé est une continuité depuis un modèle actif/importé :

```bash
cats-id train --epochs 5 --batch-size 16 --lr 0.0003
```

La sortie est un **candidate artifact** dans `artifacts/training-runs/<run_id>/`. Elle ne remplace jamais le modèle actif automatiquement.

## Évaluation et promotion

```bash
cats-id evaluate <run_id>
cats-id promote <run_id>
```

La promotion vérifie les gates enregistrées dans `evaluation.json` puis modifie atomiquement `artifacts/models/active.json`. Un reload explicite ou le redémarrage de l'application applique la nouvelle version.

Le jeu `validation` sert aux décisions de promotion. Le jeu `test` reste destiné au reporting final/ponctuel afin d'éviter de l'utiliser en boucle comme outil de sélection.

## Tests

```bash
pytest
```

Les tests unitaires n'ont pas besoin de poids ML.

## Structure

```text
src/cats_identifier/
├── core/       # détection, classification, runtime, pipeline
├── data/       # samples + splits
├── training/   # train, evaluate, promotion
├── web/        # adaptateur Flask
├── artifacts.py
├── config.py
├── metadata.py
└── cli.py
```

Le document original de procédure est conservé dans `docs/`.
