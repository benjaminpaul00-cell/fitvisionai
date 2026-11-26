# FitVisionAI · Catalogue sportif et comparaison Fitbod

## Catalogue local

| Mesure | Résultat |
| --- | ---: |
| Fiches Free Exercise DB conservées comme référence | 871 |
| Fiches RepDB traitées | 708 |
| Fiches RepDB affichées dans le catalogue illustré | 689 |
| Fiches RepDB affichant deux phases | 514 |
| Exercices RepDB sélectionnables par le moteur et effectivement forcés par les tests de préférence | 562 |
| Exercices historiques avec schéma | 12 |
| Exercices avec animation native parmi les 12 historiques | 2 |
| Fichiers WebP contrôlés | 1 231 |
| Groupes de fichiers identiques détectés | 26 |
| Fiches RepDB écartées pour média partagé | 19 |
| Fichiers attendus manquants | 0 |
| Taille des WebP téléchargés puis optimisés | 15 561 516 octets |
| Taille des WebP référencés par les 689 fiches | 15 197 736 octets |

Les bibliothèques contiennent des mouvements en commun. Les deux nombres de fiches ne constituent donc pas un total de mouvements distincts. Le manifeste conserve la provenance, l’empreinte, le nombre d’octets, les phases et l’exercice propriétaire de chaque doublon. Le script redimensionne les WebP à 512 px au maximum. La validation de format et de concordance des identifiants est automatisée. Un contrôle visuel a porté sur les deux phases du développé couché. Une revue humaine exhaustive de la forme et des accessoires de chaque illustration reste à faire.

RepDB fournit des illustrations statiques générées par IA. La licence Free Tier autorise l’utilisation commerciale dans l’application avec attribution et interdit la redistribution du catalogue comme jeu de données ou service API. La bibliothèque Free Exercise DB reste consultable sous sa forme textuelle. La chaîne de droits de ses photographies héritées du projet wrkout reste à confirmer avant redistribution. Les médias Fitbod ont servi de référence d’analyse. Les conditions consultées réservent l’utilisation des contenus au cadre prévu par la licence utilisateur. [Licence RepDB à la révision importée](https://huggingface.co/datasets/RepDB/exercise-dataset/blob/f0347a22f309cfef33139a273f2391b69e0254a5/LICENSE.md) · [Dépôt Free Exercise DB](https://github.com/yuhonas/free-exercise-db) · [Conditions de Fitbod](https://fitbod.me/terms-conditions/)

La comparaison automatisée des 871 identifiants de référence avec l’arbre Git complet de Free Exercise DB a trouvé les deux JPEG attendus pour 868 fiches. Les trois identifiants sans répertoire média sont `Kettlebell_Halo`, `Kettlebell_Halo_With_Overhead_Extension` et `Kettlebell_Overhead_Triceps_Extension`. Le mainteneur du dépôt source wrkout indique que les photos ont été récupérées sur Internet et qu’il ne détient pas leurs droits. Pour une intégration commerciale, chaque photo issue de ce lot doit être reliée à une autorisation de son ayant droit. FitVisionAI utilise les illustrations RepDB existantes pour les exercices sans animation. [Arbre Git vérifié](https://api.github.com/repos/yuhonas/free-exercise-db/git/trees/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5?recursive=1) · [Déclaration du mainteneur wrkout sur les images](https://github.com/wrkout/exercises.json/blob/master/CONTRIBUTING.md#exercise-images)

## XAPK Fitbod 8.40.0-1

Le paquet Android contient 1 460 fiches d’exercices, 1 199 JPEG, 1 191 correspondances par `external_resource_id` et 1 246 fiches de démonstration reliées aux exercices. Les fiches déclarent une miniature et une image d’en-tête, puis une vidéo complète, une vidéo d’en-tête et une vidéo d’une répétition. La structure contient 2 438 entrées JPEG/MP4 par angle. Il y a 1 010 fiches à deux angles, 105 à un angle, 103 à trois angles, une à quatre angles et 27 sans angle déclaré. Les angles dégagés du manifeste sont des indices de caméra. Leur orientation exacte et les phases du mouvement dans chaque vidéo demanderaient une observation des médias. Le catalogue déclare 1 246 relations musculaires principales et 2 385 secondaires.

| Valeur de `coefficient` | Fiches | Fiches cardio incluses |
| ---: | ---: | ---: |
| 0 | 120 | 19 |
| 1 | 552 | 5 |
| 2 | 554 | 4 |
| 4 | 17 | 0 |
| Absente | 217 | 2 |

Le coefficient est un attribut de la fiche exercice. Les tables de relation aux muscles lient les identifiants d’exercice et de groupe musculaire sans coefficient par liaison. Après jointure, chacun des 16 groupes principaux est associé à plusieurs valeurs. Les 17 fiches de valeur 4 se répartissent entre quadriceps (11), abdominaux (5) et ischio-jambiers (1). Sa signification opérationnelle, la formule de progression et les données historiques agrégées côté serveur restent inconnues. FitVisionAI emploie ses propres règles. L’analyse de Fitbod combine les ressources statiques du XAPK et la documentation officielle. La variante ARM64 n’a pas pu être exécutée sur l’environnement Android x86 disponible. [Génération Fitbod](https://help.fitbod.me/hc/en-us/articles/360004429814-How-Fitbod-Creates-Your-Workout) · [Récupération Fitbod](https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery)

## Comparaison fonctionnelle

| Parcours | Fitbod, documentation ou XAPK | FitVisionAI | Validation et écart |
| --- | --- | --- | --- |
| Profil sportif | Objectif, expérience, fréquence, durée et préférences | Le moteur lit ces réglages du profil | Tests de 30 profils |
| Lieux et équipements | Paramètres d’équipement et de salle | Plusieurs lieux avec équipement et grille de charges en kg | Sélection et compatibilité testées côté moteur. Interface à tester sur appareil |
| Génération et prochaine séance | Historique, récupération, durée et répartition | Catalogue adaptatif, Full Body, Upper/Lower et Push/Pull/Legs dans les profils de salle | 384 séances simulées en test, 337 séquences distinctes, 314 exercices distincts, sept volumes distincts mesurés en séries |
| Préférences | Sélection influencée par les commentaires et réglages | Favoriser, défavoriser et exclure | Les 562 fiches ont chacune été sélectionnées dans un scénario compatible |
| Détail d’un exercice | Miniature, images et séquences vidéo multi-angles | 689 fiches avec images et instructions. Deux phases pour 514. Deux animations historiques | Import et export contrôlés. Vérification visuelle exhaustive et équivalence vidéo à faire |
| Modifier une séance | Remplacement et édition | Ajouter, retirer, réordonner et remplacer en séance. Retrait bloqué si des données sont saisies pour cet exercice | Rechargement et conservation des données testés. Éditeur libre avant démarrage à faire |
| Enregistrer une série | Séries, charges et répétitions | Confirmation individuelle, reps ou secondes, charge, édition du nombre de séries et données persistées | Tests automatisés |
| Chronomètre | Repos pendant la séance | Repos lancé après validation, durée ajustable, notification locale si l’autorisation est accordée | Affichage pris en charge. Notification en arrière-plan à vérifier sur Android et iOS |
| Fin de séance | Récapitulatif et mesures d’effort | Durée hors pauses explicites, fatigue, effort, répétitions en réserve et historique | Durée archivée testée. Un arrêt forcé sans pause compte dans le temps écoulé |
| Progression et records | Ajustement de la prescription selon les résultats et historiques | Maintien, hausse ou baisse selon les séries, l’effort et la grille de charges. Records et graphique de volume hebdomadaire calculés à partir des séries confirmées | Test 8 / 10 / 10,25 kg. Détection structurée des stagnations et semaines allégées à faire |
| Récupération musculaire | Score modifiable, historique et ajustement des séances | Sept zones avant/arrière, charge relative, effort, séries, répétitions, durée, primaire/secondaire et ajustement journalier | Tests de l’effet du temps, de l’effort et de l’ajustement sur la sélection. La granularité par muscle précis reste à développer |
| Restrictions physiques | Préférences et règles Fitbod documentées | Le catalogue adaptatif est réservé aux profils admissibles. Les restrictions continuent d’emprunter les parcours de sécurité existants | Cas de restriction testés. Métadonnées détaillées de contre-indications par fiche à faire |

Dans le scénario de test isolé, l’estimation du groupe principal est de 82 % après un effort facile et de 72 % après un effort difficile, à charge égale. Elle atteint 93 % trois jours plus tard. Un scénario avec fatigue élevée ramène la prescription suivante de trois à deux séries. Ces chiffres illustrent le comportement des règles locales.

La suite compte 42 tests réussis. TypeScript et Expo lint passent, ainsi que les exports Android, iOS et web. Dans Edge, la recherche « bench press » ouvre la fiche Barbell Bench Press et ses deux illustrations locales se chargent. ADB ne détecte aucun appareil. Les interactions tactiles et la notification de repos en arrière-plan restent à vérifier sur Samsung et iPhone.

## Rejouer les vérifications localement

```powershell
python -m pip install Pillow
python scripts/import-exercise-media.py
npm test
npx expo lint
npx tsc --noEmit
npx expo export --platform all --output-dir .expo/catalogue-sport-verification
adb devices -l
npx expo start --dev-client
```

L’import doit précéder le bundling sur une copie neuve du dépôt. Les données et les médias générés sont exclus de Git pour limiter leur distribution au contexte autorisé de l’application. Pour une build distante, la préparation du catalogue doit être exécutée dans l’environnement de build privé avant Metro. Une build de développement déjà équipée des modules Expo de notifications et d’images permet de vérifier ces changements avec Metro.
