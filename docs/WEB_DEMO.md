# Démo web : choix et mesures

Mesures faites entre le 28 décembre 2026 et le 1er janvier 2027.

## Reconnaissance

Test dans l'application elle-même, avec 6 chats différents venus de jeux de photos publics (Hugging Face). Iris apprend 5 chats, avec 3 à 5 photos chacun. Le sixième lui reste inconnu. On lui montre ensuite des photos qu'elle n'a jamais vues. Le test est fait deux fois, avec d'autres photos et un autre chat inconnu.

| Photos montrées | Bonne réponse | Prudente | Fausse |
| --- | --- | --- | --- |
| 44 photos de chats appris | 41 | 3 | 0 |
| 12 photos du chat inconnu | 12 | 0 | 0 |

« Prudente » : Iris répond « chat inconnu » ou hésite pour un chat appris, ou ne repère aucun chat.

**Limites.** C'est un petit test. Les six chats ont des pelages assez différents, et les photos d'un même chat se ressemblent souvent (même lieu, même lumière). Deux chats de la même couleur seront plus difficiles à distinguer, et ce cas n'a pas été mesuré.

Le seuil de ressemblance (0,57) vient de la même collection de photos : un chat appris obtient en médiane 0,69 avec 3 photos, le meilleur des autres chats 0,46.

## Détection

81 photos de chats et 37 photos de chiens. Temps mesurés hors navigateur, sur un seul cœur.

| Modèle | Taille | Chats trouvés | Chiens pris pour des chats | Précision du cadre | Temps |
| --- | --- | --- | --- | --- | --- |
| YOLOX nano (seuil 0,25) | 3,7 Mo | 74 | 4 | | 32 ms |
| YOLOX tiny (seuil 0,25) | 20 Mo | 76 | 3 | | 71 ms |
| D-FINE nano, 640 px (seuil 0,20) | 4,5 Mo | 79 | 3 | 0,86 | 141 ms |
| **D-FINE nano, 512 px (seuil 0,20)** | **4,5 Mo** | **77** | **3** | **0,84** | **99 ms** |
| D-FINE nano, 384 px (seuil 0,20) | 4,5 Mo | 76 | 2 | 0,68 | 67 ms |

La précision du cadre est son recouvrement moyen avec celui de D-FINE non compressé à 640 px (1 = identique). À 384 px, le cadre coupe souvent les oreilles ou le corps.

Les corgis restent le piège principal.

YOLO11, utilisé par l'application Python, est sous licence AGPL-3.0. D-FINE et YOLOX sont sous Apache 2.0.

## Pourquoi WebAssembly et pas WebGPU

Les modèles sont compressés en 8 bits, un format prévu pour le processeur. WebAssembly marche partout et donne les mêmes empreintes sur tous les appareils. Les hébergeurs statiques comme GitHub Pages n'envoient pas les en-têtes nécessaires au multithread : Iris utilise donc un seul cœur. Sur la machine de test, une image avec un chat prend environ 0,5 seconde.

## Vie privée

Les modèles et les polices sont servis avec le site. Pendant le test complet, la page n'a fait aucune requête vers un autre domaine.
