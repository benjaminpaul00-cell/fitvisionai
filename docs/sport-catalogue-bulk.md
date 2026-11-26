# Catalogue sportif · import en lots

## Reproduction locale

```powershell
python -m pip install Pillow ctranslate2 sentencepiece
python scripts/import-exercise-media.py
New-Item -ItemType Directory -Force .expo/translation | Out-Null
curl.exe -fLsS https://data.argosopentech.com/argospm/v1/translate-en_fr-1_9.argosmodel -o .expo/translation/en-fr.argosmodel
Get-FileHash .expo/translation/en-fr.argosmodel -Algorithm SHA256
python scripts/translate-exercise-catalogue.py .expo/translation/en-fr.argosmodel
python scripts/audit-exercise-media.py
python scripts/import-wger-demonstrations.py
npm test
npx expo lint
npx tsc --noEmit
```

L’empreinte du modèle est `3a65ed83364f4e7b06e30f9dd823db1934899ed3ce839e63f46dc7b09dc797b4`. Le modèle ne fait pas partie du bundle mobile. Il utilise OPUS-MT, par Jörg Tiedemann et Santhosh Thottingal, sous CC BY 4.0 selon le dossier du modèle. Les sorties françaises sont des traductions automatiques avec normalisation et corrections ciblées. Les métadonnées structurées passent par le glossaire sportif trilingue. Les variantes proviennent des groupes de variantes de RepDB. Une fiche dépourvue de variante de source demeure sans variante affichée. [Projet Argos](https://github.com/argosopentech/argos-translate) · [Modèle OPUS-MT](https://aclanthology.org/2020.eamt-1.61/)

Le catalogue RepDB et ses dérivés générés sont des entrées de build exclues du dépôt par défaut. Sur une copie neuve, exécute l’import avant la traduction, puis les deux avant Expo. Pour une build distante, le même ordre s’applique dans l’environnement privé.

## Bibliothèques et droits des fichiers

| Source | Couverture et droits observés |
| --- | --- |
| RepDB Free Tier | Les WebP fixes actuellement intégrés autorisent l’usage commercial dans l’application avec attribution. Les fichiers animés de prévisualisation relèvent de conditions distinctes. [Licence gratuite](https://huggingface.co/datasets/RepDB/exercise-dataset/blob/main/LICENSE.md) |
| AscendAPI ExerciseDB gratuit | Plus de 1 500 mouvements annoncés avec GIF. Le fournisseur réserve les données et les GIF de cette offre à l’usage non commercial. La licence du code hébergeant l’API ne donne pas de droits sur les médias. [Documentation gratuite](https://oss.exercisedb.dev/docs) |
| wger | L’inventaire de l’API publique a trouvé 78 clips pour 46 exercices. La licence et l’auteur sont vérifiés clip par clip. Les trois correspondances de nom appartiennent au même exercice et dépassent le budget local de 48 Mio. Une correspondance de nom seule ne qualifie pas un mouvement. [API wger](https://wger.de/api/v2/) |
| Free Exercise DB | Les photos existent pour 868 des 871 fiches référencées. Les droits sur les photographies héritées restent à établir indépendamment de l’Unlicense du dépôt. [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) |
| Wikimedia Commons | La licence varie par fichier. L’animation des pompes déjà embarquée reste sous CC BY-SA 4.0 avec attribution. Les ressources consultées ne constituaient pas une bibliothèque homogène à l’échelle du catalogue. [Catégorie Wikimedia](https://commons.wikimedia.org/wiki/Category:Fitness_animations) |
| RepDB Standard | 499 $ en paiement unique. Le fournisseur annonce 728 fiches et 571 clips de mouvement dans sa comparaison datée de novembre 2026. La couverture exacte pour nos identifiants reste à vérifier sur le manifeste du lot acheté. [Prix](https://repdb.co/pricing/) · [Couverture](https://repdb.co/blog/best-exercise-datasets-with-animations/) · [Licence Standard](https://repdb.co/license/) |
| EDB Exercise Intelligence de DevWorx | 1 394 fiches avec GIF. Starter 199 $ et Pro 599 $ en paiement unique. Licence pour un produit, avec restrictions sur la redistribution brute. Lire les conditions applicables au produit monétisé avant achat. [Offres](https://exercisedb.io/) · [Conditions](https://exercisedb.io/terms) |
| MuscleWiki API | Plus de 1 900 exercices et 7 700 vidéos annoncés. Offre de test à 10 $ par mois. Offre Growth multilingue à 39,99 $ par mois. Utilisation commerciale dans les offres payantes, attribution et conservation de la marque sur les vidéos. [Prix](https://api.musclewiki.com/pricing) · [FAQ sur les droits des vidéos](https://api.musclewiki.com/faq) |

Le script wger prépare un inventaire de candidats. Pour mettre en attente des clips autorisés, il reçoit un fichier JSON d’approbation dont les clés sont les identifiants FitVisionAI et les valeurs sont les identifiants vidéos wger. Il vérifie la licence, l’auteur, l’origine et le format, conserve l’empreinte et place les fichiers dans `.expo/wger-demonstrations`. L’association à l’exercice et les angles doivent être examinés avant toute intégration. RepDB Free Tier conserve l’identité visuelle des démonstrations fixes de l’application.

## Revue et essais

Ouvre `.expo/exercise-media-review/index.html` pour la file de revue découpée en lots de 40. Un fichier décodé et conforme à l’empreinte est « validé techniquement seulement ». La revue visuelle est consignée avec les phases observées et une note. Les entrées incorrectes ou explicitement bloquées sont retirées des futurs exercices admissibles. Les entrées déjà enregistrées dans l’historique conservent leur identifiant.

L’audit traite 18 lots, 689 fiches et 1 203 fichiers WebP. Il a relevé zéro fichier invalide. La revue visuelle cumulée a examiné 21 images fixes sur 12 fiches. Huit fiches passent la revue, trois restent incertaines et une contient une phase incorrecte masquée. Les 677 autres fiches ont un contrôle technique seul. Les 562 fiches de force restent dans le catalogue de référence du moteur. Le développé couché à la barre et le goblet squat sont mis en quarantaine pour les futures prescriptions, ce qui laisse 560 exercices sélectionnables. Un test couvre la reprise d’une séance déjà ouverte qui incluait un exercice désormais mis en quarantaine.

Les 689 fiches disposent de noms, consignes, conseils et métadonnées trilingues. Parmi elles, 483 ont au moins une variante reliée par la source. Le lot français contient 1 949 conseils traduits. La traduction automatique reste signalée dans les fiches et la validation linguistique exhaustive demeure ouverte.

Pour la validation sur Samsung, utilise le [protocole ADB, Metro et mémoire](sport-quality.md). Les évolutions ajoutent l’édition avant démarrage, un affichage de l’inventaire du lieu, et un historique de charge par exercice. La comparaison avec Fitbod reste ouverte sur la couverture animée multi-angle, les profils plus détaillés de charge par équipement et la granularité anatomique. [Génération Fitbod](https://help.fitbod.me/hc/en-us/articles/360004429814-How-Fitbod-Creates-Your-Workout) · [Récupération Fitbod](https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery)

La suite finale compte 45 tests réussis. Les 30 profils ont produit 384 séances, 337 séquences et 313 exercices distincts. TypeScript, Expo lint et l’export Android passent. Le test Edge vérifie les médias des pompes, leur restauration après changement d’exercice, l’ouverture et la persistance du brouillon puis son démarrage avec chronomètre. ADB ne voit aucun appareil. La latence, le PSS, les gestes et les notifications en arrière-plan restent à mesurer sur Samsung.
