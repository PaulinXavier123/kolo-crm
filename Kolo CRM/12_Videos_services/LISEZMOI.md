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

## Vidéo 2 « Positionnement » : vraies images dans la 3D
Accord du client le 28/12/2026 : photos et vidéos libres dans toute la série.
`kit.js` : `ecran` (vraie vidéo ou photo plein cadre, ouverture et sortie en cercle), `suite` (images d'une vidéo), `tuile` (photo encadrée), `bouteille`, `etiquette`, `ballon`, `epingle`, `coche`.
Source : Adobe Stock, licences gratuites. Ne pas déposer les fichiers d'origine dans ce dépôt public, seulement le film fini.
Photos : 119340108, 1575545555, 274875478, 356355346, 378276871, 415980526, 416688364, 463081835, 510258444, 576753445. Vidéos : 1183226644, 429105607, 521300166, 747885471 (boisson recolorée en bissap dans 429105607 et 521300166).
Yao, « Bissap de Yao » et « Après-match » sont fictifs.
Avant de choisir les prises de voix, vérifier que `mots-<préfixe>.json` dit bien le texte du script.

## Règles du client depuis le 28/12/2026 au soir (elles remplacent les précédentes)
- Toutes les vidéos durent 40 s. Une seule vitesse de voix du début à la fin ; seule l'intonation change.
- Voix : clone de la propre voix du client (son film GIR Vision Creative), pour cette série seulement. Ne jamais publier l'extrait.
- Appel à l'action : une vraie question, puis « cliquez sur le lien » (bio sur Instagram, légende ailleurs). Pas de demande de commentaire.
- Aucun chevauchement, icônes du site en 3D, vraie animation des photos.

Ordre de travail pour un film :
1. `outils/voix4.py` : une prise continue par film, vitesse contrôlée par `moteur/egal.py`, mots calés par `moteur/temps.py`.
2. `outils/voir.sh <film>` : planche complète avec la vraie voix, et `node moteur/audit.js <film> 0.25` : chevauchements. Si tout est bon : créer `films/<film>/vu-ok`.
3. `outils/chaine.sh` : rendu (seulement avec `voix-ok` et `vu-ok`), puis `outils/ctrl.sh <film>`.
4. `outils/publier.py <n>`, `outils/pousser.sh`, puis programmation dans le CRM (Instagram, Facebook, LinkedIn).
`outils/couches.py` sépare une personne de son décor (profondeur 2,5D). Masque : u2net_human_seg (Apache 2.0).
