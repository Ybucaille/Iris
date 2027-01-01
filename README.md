# Iris

**Iris reconnaît ton chat parmi les autres.** Donne-lui trois ou quatre photos, puis montre-lui une image ou ouvre la caméra : elle repère les chats, nomme ceux qu'elle connaît et le dit quand elle n'en a jamais vu un.

**[Essayer la démo](https://ybucaille.github.io/Iris/)**

Tout tourne dans le navigateur. Il n'y a ni serveur, ni compte, ni photo envoyée quelque part.

[![Iris reconnaît Caramel, un chat roux, à partir de quatre photos](docs/demo.jpg)](https://ybucaille.github.io/Iris/)

## Essayer en local

Il faut Node.js 22 ou plus récent.

```bash
cd web
npm install
npm run models   # télécharge les deux modèles (29 Mo)
npm run dev
```

Pas de chat sous la main ? La page propose deux chats d'exemple.

## Comment ça marche

1. **Repérer.** [D-FINE nano](https://huggingface.co/onnx-community/dfine_n_coco-ONNX) trouve les chats dans l'image.
2. **Décrire.** [DINOv2 small](https://huggingface.co/onnx-community/dinov2-small) transforme chaque chat en une empreinte de 384 nombres.
3. **Comparer.** L'empreinte est comparée à celles des photos déjà apprises. Trop loin de toutes, c'est un chat inconnu. Trop proche de deux chats, Iris hésite et le dit.

Apprendre un chat revient à enregistrer quelques empreintes : il n'y a aucun entraînement, et c'est immédiat.

Les modèles tournent dans un Web Worker avec ONNX Runtime (WebAssembly). L'interface est en React et TypeScript. Les chats appris sont gardés dans IndexedDB, sur l'appareil.

Sur un petit test de six chats, Iris n'en a confondu aucun. Les mesures, leurs limites et les choix techniques sont dans [docs/WEB_DEMO.md](docs/WEB_DEMO.md).

## D'où vient le projet

Iris a commencé comme une application Flask qui ne connaissait que trois chats : Mao, Pupuce et Anthares. En ajouter un quatrième demandait de réentraîner le modèle. La version web garde l'idée de départ (repérer, puis identifier) et remplace le classifieur figé par une comparaison d'empreintes, ce qui la fait marcher avec n'importe quel chat.

L'application Python est toujours dans le dépôt : [docs/PYTHON_APP.md](docs/PYTHON_APP.md).

## Mise en ligne

`.github/workflows/web.yml` teste et construit la démo à chaque pull request, puis la publie sur GitHub Pages à chaque changement de `main`.

## Crédits

- Photos d'exemple : [DreamBooth dataset](https://github.com/google/dreambooth), CC BY 4.0, recadrées et réduites.
- D-FINE et DINOv2 : licence Apache 2.0.

## Licence

Le code d'Iris est sous [licence MIT](LICENSE). Les modèles et les photos d'exemple gardent leur propre licence, indiquée ci-dessus. L'application Python dépend d'Ultralytics YOLO, sous licence AGPL-3.0.
