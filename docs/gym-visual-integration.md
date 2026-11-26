# Animations Gym visual

La source est le dépôt fourni par le titulaire du projet à la révision `7455efae41b330c265e7cd4b78dfa848e7ce5ebd`. Le titulaire a confirmé les droits commerciaux nécessaires pour FitVisionAI. La licence MIT du dépôt concerne les données. Les GIF et les JPEG conservent les conditions Gym visual et leur attribution. [Dépôt et attribution des médias](https://github.com/hasaneyldrm/exercises-dataset/blob/7455efae41b330c265e7cd4b78dfa848e7ce5ebd/NOTICE.md) · [Conditions Gym visual](https://gymvisual.com/content/3-terms-and-conditions-of-use)

## Réimporter sur un poste autorisé

Exécuter d’abord les étapes RepDB sur une copie neuve du projet, puis les commandes ci-dessous depuis la racine de FitVisionAI.

```powershell
python -m pip install Pillow
$gymVisualSource = Join-Path $env:TEMP ('fitvision-gym-visual-' + [guid]::NewGuid())
git clone https://github.com/hasaneyldrm/exercises-dataset.git $gymVisualSource
git -C $gymVisualSource checkout --detach 7455efae41b330c265e7cd4b78dfa848e7ce5ebd
python scripts/import-gym-visual.py $gymVisualSource
npm test
npx expo lint
npx tsc --noEmit
```

Le registre généré et les médias sont des entrées de build. Ils doivent être produits dans l’environnement de build privé avant le bundling. Une build autonome intègre les ressources et peut les consulter hors connexion. Un serveur Metro reste nécessaire pour une build de développement qui charge le bundle à distance.

## Méthode de rapprochement

La normalisation rapproche les variantes d’orthographe, les abréviations d’équipement et les pluriels. Une correspondance automatique doit être unique et satisfaire la signature du mouvement, l’équipement et les groupes musculaires. La [liste de correspondances examinées sur les fiches](../src/fit/gym-visual-approved.json) couvre aussi des synonymes exacts vérifiés avec les consignes. Les ressemblances textuelles servent à constituer une file de revue. Le résultat détaillé est dans `.expo/gym-visual-matches.json`.

L’import valide le décodage de chaque image et de toutes les trames du GIF, l’attribution et les dimensions maximales de 180 × 180. Il conserve les fichiers à leurs dimensions d’origine. Trois GIF ont reçu une extension de boucle infinie sans réencodage des trames. La fiche détaillée lance le GIF au premier plan. Les aperçus compacts utilisent le JPEG. Un échec de chargement du GIF affiche le JPEG, puis une image statique originale en secours si nécessaire. L’écran affiche le crédit Gym visual.

## Premier import

L’inventaire source contient 1 324 fiches, 1 324 GIF et 1 324 JPEG. L’import final livre 174 GIF et 174 JPEG, soit 18 132 053 octets au total. Les GIF occupent 16 954 983 octets. Parmi les 174 rapprochements confirmés, 121 sont des correspondances uniques vérifiées par les métadonnées et 53 ont été rapprochées par examen des fiches. L’inventaire compte aussi 204 rapprochements incertains et 184 exercices sans candidat suffisamment proche.

Sur les 560 exercices précédemment admissibles, 172 ont reçu une animation. La revue des trames a permis de réintégrer le développé couché à la barre et le goblet squat via le registre média. La couverture finale atteint 174 sur 562, soit 31,0 %.

Les 46 tests du projet, TypeScript et Expo lint passent. L’export Android contient les 174 GIF et les 174 JPEG. Dans Edge, les pompes ont été testées depuis la fiche et pendant une séance active. Dans les deux cas, le GIF local se lance automatiquement et le bouton affiche le JPEG. Le changement d’exercice libère le lecteur et la fiche retrouve le bon GIF à son retour. ADB ne détecte aucun appareil. La lecture hors ligne sur téléphone reste à vérifier avec une build autonome.

## Revue des 204 cas incertains

Le rapport initial a été figé dans `.expo/gym-visual-review/baseline.json`. Les 26 planches montrent les références FitVisionAI et plusieurs phases des 538 propositions. La revue porte sur le mouvement visible, le support, la charge, les angles et les variantes. Les rapprochements conservés ont fait l’objet d’une deuxième lecture des phases avec des images agrandies. Cette lecture a notamment écarté un pistol squat avec un seul haltère et un muscle-up aux anneaux qui s’arrête avant l’appui bras tendus.

Le [registre de revue](../src/fit/gym-visual-visual-review.json) conserve la décision pour chacun des 204 exercices, les identifiants des candidats et la raison. Il contient 50 confirmations, 142 rejets et 12 cas incertains. Les 174 anciennes associations sont conservées. La couverture passe à 224 animations sur 562 exercices, soit 39,9 %. Les GIF et JPEG référencés occupent 23 041 825 octets. La liste des 338 exercices encore sans animation est dans `.expo/gym-visual-review/exercices-sans-animation.csv`.

Une recherche complémentaire dans le catalogue source a permis de confirmer visuellement trois autres clips. Le [registre complémentaire](../src/fit/gym-visual-second-pass.json) couvre le squat sur demi-ballon, l’abduction assise avec bande et le lancer de ballon au sol. La couverture actuelle est de 227 sur 562 exercices. Le CSV local liste les 335 exercices qui utilisent encore des illustrations statiques.

Le [lever de jambes allongé](../assets/workout-free-videos/README.md) dispose désormais d’une démonstration CC0. Le total du catalogue importé passe à 228 sur 562, dont 227 animations Gym visual. Le [squat arrière à la barre](../assets/commons-exercise-videos/README.md) a également reçu un GIF, avec attribution CC BY 3.0. Son identifiant historique `barbellSquat` se trouve hors des 562 fiches suivies dans ce rapport.

## Catalogue complet et positions WebP

Le pipeline utilise la révision `7455efae41b330c265e7cd4b78dfa848e7ce5ebd`
du dépôt [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset).
Le dépôt source contient les GIF, les JPEG, les métadonnées, les crédits et les consignes
dans les dix langues. Les titres français et espagnols sont des traductions
automatiques du titre anglais. Les consignes FR, EN et ES proviennent du dépôt.

Depuis la racine de FitVisionAI, avec Pillow, OpenCV, CTranslate2 et SentencePiece
installés dans l’environnement Python :

```powershell
git clone https://github.com/hasaneyldrm/exercises-dataset.git .expo/exercises-dataset
git -C .expo/exercises-dataset checkout 7455efae41b330c265e7cd4b78dfa848e7ce5ebd
python scripts/extract-gym-visual-stills.py .expo/exercises-dataset --workers 8
python scripts/translate-gym-visual-names.py .expo/exercises-dataset .expo/gym-visual-stills/names.json --fr en-fr.argosmodel --es https://data.argosopentech.com/argospm/v1/translate-en_es-1_0.argosmodel
python scripts/build-gym-visual-catalogue.py .expo/exercises-dataset
```

Le modèle Argos EN→FR peut être fourni par un fichier local ou via une URL HTTPS.
Les 227 rapprochements historiques utilisent `assets/gym-visual/manifest.json`.
Le registre Metro référence des fichiers WebP embarqués dans le bundle autonome.

La première commande Python conserve les résultats dans `progress.jsonl`. Relancer
la même commande valide les fichiers déjà produits et reprend les entrées manquantes
ou endommagées. L’option `--only 0001 0662` force le retraitement de ces entrées.
L’option `--overrides corrections.json` accepte par exemple `{"0001":[0,6]}`,
avec les indices de trame à partir de zéro.

Le script analyse toute la séquence. Il sélectionne une trame représentative de la
pose initiale, puis un point de retournement significatif du mouvement. Une pose
maintenue peut avoir une phase de mise en place. Les fiches concernées et les cycles
à plusieurs phases sont identifiables dans le rapport. Les résultats automatiques
restent des estimations visuelles. Le champ `anatomicalValidation` demeure `pending`
jusqu’à une revue humaine.

Le dossier `.expo/gym-visual-stills` contient `illustrations.zip`, `report.json`
avec les trames, empreintes et anomalies par exercice, et `integration.json` avec
les données de couverture et la liste des variantes écartées de l’interface.

La revue des poses fixes a comparé les quatre premières propositions disponibles
pour chacun des 153 exercices candidats sans animation. Sept fiches existantes
utilisent désormais les WebP validés dans le
[registre des poses](../src/fit/gym-visual-reviewed-stills.ts). Le développé incliné
aux haltères inverse l’ordre des trames du ZIP pour suivre les consignes. L’équilibre
sur les mains montre seulement la position tenue. Le registre réutilise 13 fichiers
déjà embarqués et n’ajoute aucun fichier au bundle.
