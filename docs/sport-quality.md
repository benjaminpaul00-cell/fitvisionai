# Qualité des démonstrations et parcours sportif

## Revue des médias

```powershell
python scripts/audit-exercise-media.py
Invoke-Item .expo/exercise-media-review/index.html
Get-Content .expo/exercise-media-review/report.json
```

L’audit ouvre entièrement les WebP, vérifie leurs dimensions et compare leurs empreintes au manifeste. Il prépare une file locale avec le nom, le matériel, les consignes et les phases côte à côte. Le contrôle visuel vérifie le nombre de membres, les appuis, l’orientation des articulations, l’équipement et le mouvement représenté. Consigne les observations et l’action de présentation dans [exercise-media-review.json](../src/fit/exercise-media-review.json). La revue de la forme reste une étape visuelle distincte du contrôle technique.

L’image basse du développé couché à la barre est masquée. Les deux positions des pompes ont été réordonnées pour correspondre aux instructions. Les fiches incertaines et celles en attente affichent une mention dans le programme et leur détail.

Sur 689 fiches illustrées, 513 conservent deux positions à l’écran, dont 473 des 562 exercices générables. L’audit a décodé 1 203 WebP en 10,65 s sur le poste Windows, avec zéro erreur. La revue visuelle a porté sur 13 positions de sept fiches RepDB. Quatre fiches passent la revue visuelle, trois restent incertaines et 682 attendent leur première revue. Une image a été écartée. Les sept fiches examinées ont reçu un nom et des instructions en français. RepDB fournit les noms et les consignes en anglais et en espagnol pour les 689 fiches.

La démonstration animée des pompes utilise le GIF original, octet pour octet, de Videoplasty.com. Il figure comme média autonome dans la fiche, avec son attribution et sa licence. La lecture affiche un schéma en mouvement. Les positions statiques restent accessibles. [Fichier original sur Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Man_Doing_Push_Ups_GIF_Animation_Loop.gif) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## Tests sportifs

Les 43 tests automatisés passent. La matrice des 30 profils a produit 384 séances et sélectionné 314 exercices différents. Un scénario de cinq semaines a vérifié la montée de 10 à 10,25 kg, le retour à 10 kg lors de la récupération et la reprise à 10,5 kg. Deux jours distincts de fatigue élevée avec des séries confirmées déclenchent la semaine suivante une prescription de deux séries au lieu de trois pour le profil avancé testé. Les charges peuvent encore baisser pendant cette semaine et les hausses sont suspendues. Le scénario de séance active couvre l’ajout, le remplacement, la réorganisation, le retrait, la confirmation des séries, le repos et l’archivage du bilan.

Dans Edge, la recherche ouvre les pompes avec les deux phases. Le bouton charge le GIF et permet de revenir aux positions. Passer à Ring Push-Up puis revenir aux pompes restaure les médias corrects. TypeScript, Expo lint et l’export Android contenant le GIF passent. ADB ne détecte aucun appareil. Le chronomètre en arrière-plan, la latence d’affichage et le PSS sur Samsung restent à mesurer.

## Essais Samsung

La modification utilise Expo Image, Expo Router et les notifications déjà intégrés au projet Expo SDK 58. Une build de développement SDK 58 qui contient ces modules peut charger le code via Metro. La version effectivement installée reste à vérifier sur le Samsung.

Active le débogage USB, connecte le Samsung avec un câble de données et accepte l’autorisation affichée sur le téléphone. `adb devices -l` doit afficher le statut `device`. Depuis la racine du dépôt dans PowerShell, lance Metro dans une fenêtre.

```powershell
adb version
adb devices -l
adb shell pm path com.fitvisionai.mobile
adb reverse tcp:8081 tcp:8081
npx expo start --dev-client --localhost --port 8081
```

Ouvre la build de développement et charge le serveur Metro. Dans une deuxième fenêtre, utilise les commandes ci-dessous après l’ouverture de l’application.

```powershell
$fitVisionAndroidPid = (adb shell pidof -s com.fitvisionai.mobile).Trim()
adb logcat --pid=$fitVisionAndroidPid -v threadtime | Tee-Object -FilePath .expo/fitvision-workout-android.log
```

Dans une troisième fenêtre, prends trois relevés mémoire avec la même build et le même profil. Relève le PSS au repos, après dix transitions entre exercices, puis après trois lectures et fermetures du GIF. Compare aussi le premier affichage et le second affichage de la même fiche. Les images occupent au maximum environ 2 Mio décodés en RGBA pour une paire de 512 × 512, hors caches, surfaces graphiques et mémoire du processus.

```powershell
adb shell dumpsys meminfo com.fitvisionai.mobile
```

Parcours à rejouer sur appareil

1. Choisis un profil de salle et un programme. Ouvre une fiche à deux phases, lance la démonstration des pompes et reviens aux positions.
2. Démarre la séance, ajoute un exercice compatible, réorganise, remplace et retire un exercice sans séries saisies.
3. Saisis les charges et répétitions, confirme une série, passe à l’exercice suivant puis reviens. Vérifie les médias, la conservation des données et le décompte.
4. Mets l’application en arrière-plan pendant le repos et vérifie la notification. Reviens, termine et vérifie la durée et les séries archivées.
5. Rouvre l’application et vérifie l’historique et la séance suivante. Un test hors connexion à froid requiert une build contenant son propre bundle.

Les contenus visuels restant à contrôler, les descriptions françaises du catalogue, la couverture animée et le comportement sur appareil sont les écarts principaux avec Fitbod. [Matrice comparative](fitbod-catalogue-validation.md)
