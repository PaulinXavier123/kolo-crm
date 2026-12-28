# Vidéos des services Kolo (53 sujets, 9:16, 60 i/s)
Un film = `films/<nom>/` : `film.json` (texte, `|` = sous-titres), `film.js` (mise en scène), `film.css`.
Ordre : clone.py (voix) → `moteur/prise.py <film> <dossier> A1 B1 …` → `moteur/voix.py <film>` → `moteur/planche.sh` (contrôle) → `node moteur/rendu.js <film> compte` → `moteur/finir.sh <film> son|images|film`.
Musique : « Curiosity », Diego Nava, Mixkit Stock Music Free License (réseaux sociaux et publicité en ligne autorisés). Sons d'eau synthétisés.
Voix : synthèse Qwen3-TTS (Apache 2.0) d'après la voix off du film Koffi & Diabaté V3, à la demande de l'utilisateur. Ne pas publier l'extrait de voix.
Photos : Unsplash et site Kolo. Marques et prix de la comparaison : fictifs.

## Nouveau moteur 3D (`monde/`), depuis le 28/12/2026
Le premier modèle (écran d'ordinateur, `films/strategie-de-marque`) a été refusé par le client. Le modèle suivi est `films/strategie` : une histoire en 3D, sans ordinateur.
Récit : un problème précis → pourquoi ça bloque → la méthode Kolo → le résultat → une question à commenter → le lien.
Un film = `film.json` (texte), `scene.js` (décor, jeu, caméra, sons, calés sur les mots par `w('mot',phrase,n)`).
Voix fluide : `python3 moteur/voix.py <film> .2 .26 -l` (`-l` = débit libre, silences courts, pas de calage sur la mesure ; `souffles` dans film.json ajoute une respiration).
Contrôle : `monde/planche.sh <film> t1,t2,… sortie.jpg`. Montage : `monde/finir.sh <film> son|images|film`.
`monde/lib` : Three.js (licence MIT) et contours de la police Outfit (OFL). Awa, sa boutique et sa promesse « 48 h » sont fictives.

## Règles validées par le client le 28/12/2026
- Logo Kolo en 3D : disque noir, K blanc.
- Aucune superposition : chaque élément a son étage (en haut ce qui apparaît, en bas la boutique et le personnage). À vérifier sur planche avant le rendu.
- Intonation dirigée phrase par phrase : `films/<film>/jeu.json` donne l'intention, la hauteur, la finale, le rythme, les mots appuyés et le silence qui suit.
  Ordre : enregistrer chaque phrase seule en plusieurs prises → `moteur/mots.py <dossier> <préfixe>` → choisir la prise la plus proche de l'intention → `moteur/jeu.py <film> <dossier> <préfixe>` → `moteur/temps.py <film>`.
