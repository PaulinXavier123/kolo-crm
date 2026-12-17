# Retrouver et réinstaller KOLO CRM sur un autre ordinateur

## Cas 1 — Utiliser le CRM depuis un autre ordinateur (le plus courant)
Rien à installer : le CRM est en ligne.
1. Copiez le dossier « Kolo CRM » sur le nouvel ordinateur (clé USB, Google Drive ou e-mail du fichier zip).
2. Double-cliquez sur **Ouvrir KOLO CRM.html** (dans ce dossier) ou allez sur https://paulinxavier123.github.io/kolo-crm/
3. Connectez-vous avec votre e-mail et votre mot de passe administrateur.
Vos contacts, scénarios, pages et campagnes sont tous là : ils sont enregistrés dans la base en ligne (Supabase), pas sur l'ordinateur.

## Cas 2 — Réinstaller tout le CRM sur votre propre serveur ou ordinateur (secours)
À faire seulement si vous voulez une copie indépendante d'Internet (environnement de secours ou de test).
1. Installez **Docker Desktop** (gratuit) : https://www.docker.com/products/docker-desktop/ puis redémarrez l'ordinateur.
2. Décompressez `10_Code_source/kolo-crm-code-source.zip` dans un dossier, par exemple `Documents/kolo-crm`.
3. Dans ce dossier, copiez le fichier `.env.example` et renommez la copie `.env`. Ouvrez-le avec le Bloc-notes et remplissez au minimum :
   - `POSTGRES_PASSWORD` : un mot de passe long de votre choix ;
   - `ENCRYPTION_KEY` : 64 caractères (chiffres et lettres a à f) ;
   - `CRON_SECRET` : une phrase secrète d'au moins 24 caractères ;
   - `SEED_ADMIN_EMAIL` et `SEED_ADMIN_PASSWORD` : le compte administrateur ;
   - `APP_URL` et `API_PUBLIC_URL` : `http://localhost`.
4. Ouvrez un terminal dans ce dossier (Windows : clic droit dans le dossier → « Ouvrir dans le terminal ») et tapez :
   `docker compose --env-file .env -f infra/docker-compose.yml up -d --build`
5. Après quelques minutes, ouvrez http://localhost : le CRM s'affiche.
6. Pour installer les automatisations Kolo (pages, e-mails, scénarios, promotions), tapez :
   `docker compose -f infra/docker-compose.yml exec -T postgres psql -U kolo -d kolo_crm < "../Kolo CRM/09_Sauvegarde_base/kit-automatisations.sql"`
   (adaptez le chemin vers le fichier `kit-automatisations.sql` de ce dossier).
7. Pour retrouver vos données réelles, suivez la procédure de restauration de `08_Guides_mode_emploi/SAUVEGARDE.md`.

## Ce que ce dossier ne contient pas, volontairement
- Aucun mot de passe ni aucune clé (Brevo, WhatsApp, PayPal, Claude…). Ils sont chiffrés dans le CRM : Intégrations.
- Aucune donnée de contact : elles restent protégées dans la base en ligne et ses sauvegardes automatiques.
