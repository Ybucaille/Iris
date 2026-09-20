# Cats Identifier — Upgrade standalone puis adaptation en Skill Nexus

**Statut :** procédure cible  
**Projet source :** Cats Identifier standalone  
**Destination finale :** skill `cats_identifier` hébergé par le plugin `vision`  
**Séquencement :** deux Goals distincts après stabilisation du Plugin/Skill/Vision Runtime.

---

## 1. Objet

Cette procédure définit deux travaux volontairement séparés :

1. remise à niveau du projet Cats Identifier comme application standalone saine et testable ;
2. adaptation de son cœur fonctionnel en skill Nexus conforme au contrat Vision.

L’objectif est d’éviter qu’une migration Nexus masque des défauts historiques du projet ou qu’un runtime générique soit conçu autour de contraintes propres à l’ancienne application Flask.

---

## PARTIE A — Goal Cats Identifier Standalone Upgrade

## 2. Conditions d’entrée

Le Goal standalone peut démarrer lorsque :

- Stable Foundation v1 a été stabilisée ;
- le Goal Plugin/Skill/Vision a défini son contrat générique ;
- aucune intégration Nexus du vrai Cats Identifier n’est engagée ;
- le projet source Cats Identifier est conservé comme projet indépendant pendant toute cette phase.

Aucun code Nexus n’est requis pour valider ce Goal.

---

## 3. Baseline technique connue

Le projet actuel contient notamment :

- backend Flask ;
- détection de chat avec YOLO11n ;
- classification d’identité avec PyTorch / ResNet18 ;
- modèle `.pth` ;
- dataset local organisé par identité ;
- interface web ;
- entraînement ;
- validation ;
- mécanisme de sauvegarde d’images et d’auto-entraînement.

Le projet doit rester utilisable comme application standalone à la fin de la Partie A.

---

## 4. Problèmes à corriger avant toute migration Nexus

### 4.1 Mapping des classes

Le mapping identité ↔ index doit posséder une source unique de vérité.

Le pipeline actuel ne doit plus dépendre simultanément :

- de l’ordre implicite des dossiers d’`ImageFolder` ;
- d’un mapping hardcodé dans l’inférence ;
- d’un mapping différent dans les scripts de validation.

Le modèle doit embarquer ou référencer une metadata versionnée contenant au minimum :

```json
{
  "model_version": "...",
  "architecture": "resnet18",
  "classes": ["anthares", "mao", "pupuce"],
  "class_to_index": {
    "anthares": 0,
    "mao": 1,
    "pupuce": 2
  },
  "identity_threshold": 0.0
}
```

Les valeurs exactes sont produites par l’entraînement et réutilisées par l’inférence, l’évaluation et les tests.

Aucun mapping d’identité concurrent ne doit subsister.

### 4.2 Chargement du modèle et reload

Une seule abstraction de modèle d’inférence doit être responsable du modèle actif.

Le chargement en double dans plusieurs modules doit être supprimé.

Le mécanisme de reload doit garantir que le prochain appel d’inférence utilise réellement la nouvelle version validée.

Le test suivant est obligatoire :

```text
modèle A chargé
   ↓
inférence → version A
   ↓
promotion modèle B
   ↓
reload
   ↓
inférence → version B
```

La version active doit être observable.

### 4.3 Séparation train / validation / test

L’évaluation ne doit pas réutiliser naïvement les mêmes données que l’entraînement.

Le projet doit distinguer au minimum :

```text
data
├── train
├── validation
└── test
```

ou fournir un mécanisme équivalent déterministe et traçable.

Un jeu d’évaluation final/frozen ne doit jamais être injecté dans l’entraînement.

Les seeds et règles de split doivent être enregistrées.

### 4.4 Auto-labelling

Une prédiction confiante ne doit plus devenir automatiquement une vérité d’entraînement sans garde-fou.

Flux cible :

```text
observation
   ↓
prédiction
   ↓
candidate sample
   ↓
validation / règle d’acceptation
   ↓
approved dataset
```

Les images candidates et les images approuvées doivent être distinguées.

Une erreur confiante ne doit pas pouvoir contaminer silencieusement le dataset puis renforcer sa propre erreur.

### 4.5 Promotion de modèle

Un modèle entraîné devient d’abord `candidate`.

Promotion cible :

```text
training
  ↓
candidate
  ↓
evaluation gates
  ↓
accept/reject
  ↓
active model
```

La promotion ne doit pas dépendre d’un simple succès du script d’entraînement.

---

## 5. Découplage du cœur fonctionnel

Flask ne doit plus constituer le cœur du projet.

Architecture cible indicative :

```text
cats_identifier/
├── core/
│   ├── detector.py
│   ├── classifier.py
│   ├── pipeline.py
│   ├── model_runtime.py
│   └── types.py
│
├── training/
│   ├── dataset.py
│   ├── train.py
│   ├── evaluate.py
│   └── promote.py
│
├── storage/
│   ├── samples.py
│   └── artifacts.py
│
├── models/
│   └── metadata / registry
│
├── web/
│   └── adaptateur Flask
│
└── tests/
```

Les noms peuvent évoluer. La séparation des responsabilités est normative.

Le cœur doit pouvoir être appelé depuis :

```text
Flask
Tests
CLI locale éventuelle
Nexus adapter futur
```

sans dépendre d’un serveur Flask déjà démarré.

---

## 6. Contrat d’inférence standalone

Une entrée d’inférence doit produire un résultat structuré.

Exemple :

```json
{
  "object": "cat",
  "identity": "mao",
  "confidence": 0.94,
  "known": true,
  "bbox": [312, 84, 671, 498],
  "model_version": "cats-1.0.0"
}
```

Sous le seuil :

```json
{
  "object": "cat",
  "identity": null,
  "confidence": 0.52,
  "known": false,
  "reason": "below_identity_threshold",
  "model_version": "cats-1.0.0"
}
```

Une classe connue ne doit pas être forcée lorsque la confiance est insuffisante.

---

## 7. Séparation détection / identité

La détection d’un chat et l’identification du chat sont deux responsabilités distinctes.

```text
image
  ↓
detector
  ↓
cat bbox
  ↓
classifier identity
```

Le classifier doit pouvoir accepter directement un crop préparé par un appelant externe.

Cette propriété est nécessaire pour l’intégration future avec Vision, qui fournira potentiellement le résultat d’un détecteur partagé.

---

## 8. Gestion des modèles

Chaque modèle promu doit posséder :

- version ;
- date/identifiant d’entraînement ;
- architecture ;
- classes ;
- preprocessing ;
- seuils ;
- métriques d’évaluation ;
- hash ou identité d’artefact ;
- statut `candidate`, `rejected` ou `active`.

Le code d’inférence ne doit pas deviner ces propriétés à partir de constantes dispersées.

---

## 9. Tests minimum du Goal standalone

### Modèle / mapping

- mapping classes stable ;
- cohérence train/inférence/évaluation ;
- refus d’un metadata incompatible.

### Reload

- changement réel du modèle actif ;
- version active observable ;
- absence de double singleton concurrent.

### Dataset

- splits disjoints ;
- absence de fuite test → train ;
- samples candidats distincts des samples approuvés.

### Promotion

- candidate rejeté si gate échoue ;
- modèle actif inchangé après rejet ;
- modèle actif remplacé uniquement après succès des gates.

### Inference

- chat connu ;
- confiance sous seuil → unknown ;
- aucun chat ;
- plusieurs chats si le pipeline le supporte ;
- image invalide ;
- modèle absent/corrompu.

### Web

- l’UI Flask utilise le même core que les tests ;
- aucune logique ML critique dupliquée dans les routes Flask.

---

## 10. Observabilité standalone

Le projet doit exposer au minimum :

- version du modèle actif ;
- device CPU/GPU ;
- latence de détection ;
- latence de classification ;
- résultat et confiance ;
- statut des jobs d’entraînement ;
- résultat des gates de promotion.

---

## 11. Definition of Done — Standalone Upgrade

Le Goal est terminé lorsque :

1. mapping des classes unifié ;
2. modèle actif chargé par une seule abstraction ;
3. reload prouvé par tests ;
4. train/validation/test séparés ;
5. fuite de données contrôlée ;
6. auto-labelling sécurisé ;
7. candidate/promotion explicites ;
8. cœur ML indépendant de Flask ;
9. classifier utilisable directement sur un crop ;
10. résultat d’inférence structuré ;
11. gestion `unknown` réelle ;
12. metadata modèle versionnée ;
13. tests principaux passants ;
14. application Flask toujours fonctionnelle ;
15. documentation d’architecture mise à jour.

Aucune dépendance Nexus n’est nécessaire pour satisfaire cette DoD.

---

## PARTIE B — Goal Cats Identifier → Nexus Skill

## 12. Conditions d’entrée

Ce Goal ne démarre que si :

1. le Plugin Runtime v1 est stable ;
2. le Skill Runtime v1 est stable ;
3. Vision Plugin v1 est stable ;
4. activation/désactivation à chaud fonctionne avec un skill de test générique ;
5. sources, reconnexion, Frame Broker et scheduler sont validés ;
6. le Goal Cats Identifier Standalone Upgrade est terminé ;
7. le modèle standalone utilisé comme baseline est identifié et reproductible ;
8. une review humaine valide l’intégration du premier skill réel.

---

## 13. Principe d’adaptation

L’intégration Nexus doit être un **adaptateur autour du core standalone**, et non une réécriture complète de l’algorithme dans le plugin Vision.

Architecture cible :

```text
Cats Identifier core
      │
      ├── Flask adapter       (standalone)
      │
      └── Nexus skill adapter
                │
                ▼
          Vision Skill Runtime
```

Le format exact du dossier et du manifest doit utiliser le contrat produit par le Goal Plugin/Skill Runtime.

Aucun second format de skill ne doit être inventé spécifiquement pour Cats Identifier.

Structure conceptuelle uniquement :

```text
plugins/vision/
└── skills/
    └── cats_identifier/
        ├── <manifest défini par le Skill Runtime>
        ├── adapter/
        ├── model integration
        └── tests/
```

---

## 14. Suppression des responsabilités incompatibles avec Vision

La version Nexus du skill ne doit pas :

- ouvrir une webcam ;
- établir une connexion RTSP ;
- capturer des frames en boucle ;
- lancer son propre preview ;
- gérer la reconnexion des caméras ;
- maintenir une seconde queue vidéo ;
- exécuter un détecteur de chat séparé lorsque Vision fournit déjà un track/crop compatible.

Ces responsabilités appartiennent au plugin Vision.

---

## 15. Contrat d’entrée Nexus

Le skill doit accepter une entrée provenant du runtime Vision.

Exemple conceptuel :

```json
{
  "source_id": "salon",
  "track_id": "cat-42",
  "object_class": "cat",
  "crop_ref": "frame-or-crop-reference",
  "timestamp": "..."
}
```

Une image ponctuelle explicitement fournie peut également être supportée en mode ON-DEMAND via le contrat générique Vision.

---

## 16. Contrat de sortie Nexus

Exemple :

```json
{
  "identity": "mao",
  "confidence": 0.94,
  "known": true,
  "source_id": "salon",
  "track_id": "cat-42",
  "model_version": "cats-1.0.0"
}
```

Le résultat doit être exploitable par :

- le chat ;
- le Dashboard ;
- un WATCH ;
- une automation ;
- les traces ;
- de futurs consommateurs.

---

## 17. Modes Nexus

### ON-DEMAND

Le skill ne consomme du compute que sur demande.

Exemple :

```text
"Qui est devant la caméra du salon ?"
```

Le runtime Vision fournit la meilleure observation disponible ou déclenche une observation fraîche selon la policy.

### WATCH

Le skill est invoqué lorsqu’un événement compatible apparaît, typiquement un nouveau track `cat`.

Exemple :

```text
source: entree
skill: cats_identifier
mode: WATCH
condition: identity == mao && confidence >= 0.85
```

La notification ou action relève du runtime Nexus, pas du skill lui-même.

### ALWAYS-ON

Le skill maintient l’identité des tracks chat actifs selon un budget explicite.

ALWAYS-ON ne signifie pas classification sur chaque frame.

---

## 18. Réutilisation du tracking

Après identification d’un track :

```text
track cat-42 → Mao 94 %
```

le résultat peut être attaché au track.

La reclassification est déclenchée uniquement selon les règles prévues :

- nouveau track ;
- TTL ;
- confiance insuffisante ;
- crop de meilleure qualité ;
- demande explicite ;
- changement détecté ;
- règle propre au skill.

Cette stratégie évite une classification inutile à chaque frame.

---

## 19. Détection partagée

Le YOLO historiquement intégré au projet Cats Identifier doit être traité selon le contrat Vision final.

Deux possibilités valides :

### A. Vision fournit déjà `cat detected`

```text
Vision shared detector
       ↓
cat track/crop
       ↓
cats_identifier
```

Le skill ne relance pas YOLO.

### B. Vision ne possède pas encore cette primitive

Le détecteur peut être enregistré comme une capability/perception primitive de Vision, réutilisable par d’autres skills.

Il ne doit pas rester caché dans un pipeline privé de `cats_identifier` si plusieurs consommateurs peuvent en bénéficier.

---

## 20. Modèles et artefacts dans Nexus

Le skill doit utiliser le mécanisme d’artefacts/modèles défini par le Plugin Runtime.

Les propriétés suivantes doivent rester visibles :

- modèle actif ;
- version ;
- classes ;
- threshold ;
- métriques ;
- état de chargement ;
- device ;
- erreur éventuelle.

Le skill ne doit pas silencieusement télécharger, remplacer ou promouvoir un modèle.

---

## 21. Entraînement dans Nexus

L’entraînement n’appartient pas au chemin d’inférence live.

Flux cible :

```text
approved samples
   ↓
training job explicite
   ↓
candidate artifact
   ↓
evaluation gates
   ↓
promotion contrôlée
   ↓
hot reload du skill
```

Un job d’entraînement doit être :

- observable ;
- interruptible lorsque le runtime le permet ;
- séparé du worker d’inférence live ;
- traçable ;
- soumis aux règles de ressources ;
- incapable de remplacer le modèle actif sans gate de promotion.

---

## 22. Intégration Dashboard

La surface Vision doit pouvoir afficher pour `cats_identifier` :

- état du skill ;
- mode par source ;
- modèle actif ;
- dernière identité observée ;
- confiance ;
- track concerné ;
- nombre d’invocations ;
- latence ;
- erreurs ;
- bouton/commande de test ON-DEMAND ;
- événements WATCH récents.

Aucune seconde interface d’administration obligatoire ne doit être nécessaire.

---

## 23. Intégration CLI / Chat

Les commandes passent par le mécanisme générique défini par Nexus.

Exemples conceptuels :

```text
nexus vision skill enable cats_identifier --source salon --mode watch
nexus vision skill disable cats_identifier --source salon
```

Langage naturel équivalent :

```text
"Active Cats Identifier sur le salon en mode watch."
"Qui est devant la webcam ?"
"Préviens-moi si Mao apparaît à l'entrée."
```

Les chemins CLI, Hub et chat doivent converger vers le même runtime.

---

## 24. Observabilité Nexus

Chaque invocation doit permettre de retrouver :

- source ;
- frame/track logique ;
- skill ;
- mode ;
- modèle/version ;
- latence ;
- résultat ;
- confiance ;
- reason si unknown/error ;
- trace/run parent ;
- consommation de ressources lorsque disponible.

Les images brutes ne doivent pas être ajoutées automatiquement aux logs généraux.

---

## 25. Tests d’intégration Nexus

### ON-DEMAND

- image avec Mao ;
- image avec Pupuce ;
- image avec Anthares ;
- chat inconnu / confiance insuffisante ;
- aucun chat ;
- source indisponible.

### WATCH

- nouveau track chat ;
- identité trouvée ;
- condition match ;
- cooldown ;
- déduplication ;
- track terminé ;
- caméra perdue puis retrouvée.

### Multi-skill

- Cats Identifier + un skill synthétique sur la même source ;
- une seule capture ;
- perception partagée lorsque possible ;
- aucune queue indépendante non bornée.

### Multi-source

- même skill sur deux caméras ;
- modes différents par source ;
- état indépendant ;
- reconnexion indépendante.

### Modèle

- chargement ;
- échec de chargement isolé ;
- promotion ;
- hot reload ;
- modèle précédent conservé en cas d’échec de candidate.

### Isolation

- exception du skill ;
- Vision continue à capturer ;
- autres skills continuent ;
- erreur visible dans les traces.

---

## 26. Definition of Done — Nexus Skill

L’intégration est considérée terminée lorsque :

1. le core standalone reste indépendant de Nexus ;
2. l’adaptateur Nexus respecte le contrat officiel de skill ;
3. aucune caméra n’est ouverte par le skill ;
4. aucun preview séparé n’est créé ;
5. la détection partagée est réutilisée lorsque disponible ;
6. ON-DEMAND fonctionne ;
7. WATCH fonctionne ;
8. ALWAYS-ON respecte le scheduler ;
9. modes configurables par source ;
10. résultat attachable à un track ;
11. `unknown` fonctionne ;
12. modèle/version observables ;
13. hot reload contrôlé ;
14. source disconnect/reconnect ne perd pas le binding ;
15. skill failure n’arrête pas Vision ;
16. Hub, CLI et chat convergent vers le même runtime ;
17. traces complètes ;
18. tests multi-source et multi-skill passants ;
19. aucune régression du projet standalone ;
20. documentation et diagrammes Nexus mis à jour.

---

## 27. Raccourcis explicitement interdits

L’intégration ne doit pas :

- copier l’application Flask entière dans `plugins/vision` ;
- traiter Flask comme runtime du skill ;
- coder un chemin Cats spécifique dans le core Nexus ;
- ouvrir `/dev/video0` depuis le skill ;
- dupliquer YOLO par skill sans nécessité ;
- créer une queue de frames non bornée ;
- hardcoder un mapping d’identités différent du modèle ;
- entraîner sur le jeu de test ;
- auto-accepter toute prédiction confiante comme label ;
- promouvoir automatiquement un modèle simplement parce que l’entraînement s’est terminé ;
- contourner les permissions, policies ou traces ;
- ajouter une nouvelle béquille sans la documenter.

---

## 28. Séquence de travail globale

```text
1. Stable Foundation v1 terminée
2. Review / stabilisation v1
3. Goal Plugin Runtime + Skill Runtime + Vision Plugin
4. Review de l’architecture Vision
5. Goal Cats Identifier Standalone Upgrade
6. Validation standalone indépendante
7. Goal Cats Identifier → Nexus Skill
8. Review du premier skill réel
9. Validation du contrat générique avant multiplication des skills
```

La réussite de `cats_identifier` doit servir de preuve que le système de skills est générique, observable, contrôlé et réutilisable — et non de justification pour introduire des exceptions spécifiques à Cats Identifier.
