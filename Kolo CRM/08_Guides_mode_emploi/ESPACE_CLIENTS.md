# Espace clients : le tableau de bord de chaque client

Menu de gauche → **Espace clients**.

## 1. Comment un client arrive dans l'Espace clients

Vous n'avez rien à faire. L'espace d'un client est créé automatiquement dans 3 cas :

1. Une opportunité passe à l'étape **Gagné** (Ventes → Pipeline).
2. Un paiement est confirmé pour ce contact.
3. Un contact passe au statut **client**.

Chaque nuit, le CRM rattrape aussi tous les contacts « client » qui n'ont pas encore d'espace.

À la création, le CRM fait trois choses :

- Il reconnaît les offres signées dans le nom de l'opportunité (Essentiel, Croissance, Sur mesure, Audit digital, Identité de marque, Stratégie de marque, Site vitrine, packs).
- Il prépare les livrables de chaque offre, avec des échéances.
- Il ajoute les plateformes à suivre et une tâche « demander les accès ».

Vous pouvez aussi :

- cliquer sur **Synchroniser** pour lancer le rattrapage tout de suite ;
- cliquer sur **Ajouter un client** pour un client signé hors du CRM.

## 2. La liste des clients

Pour chaque client, la liste affiche :

- ses offres et son étape dans la méthode Kolo ;
- son prochain livrable et les retards ;
- ses leads des 30 derniers jours et sa publicité ;
- son responsable et la santé de la relation.

Pour retrouver un client, utilisez les filtres :

- **Démarrage**, **En cours**, **En pause**, **Terminés**, **Archivés** ;
- **Alertes** : les livrables en retard ou une relation « à surveiller ».

La recherche et le tri complètent les filtres. La liste est paginée : elle reste rapide avec 1 000 clients et plus (test réalisé : moins de 25 millisecondes).

## 3. Le tableau de bord d'un client (cliquez sur son nom)

| Onglet | À quoi il sert |
|---|---|
| Vue d'ensemble | Chiffre d'affaires signé et encaissé, leads, publicité, livrables. Les 5 étapes de la méthode : cliquez sur une étape pour la marquer « en cours ». Fiche client, prochains livrables, indicateurs, dernières actions. |
| Accompagnement | Les livrables classés par étape (Diagnostic, Stratégie, Production, Mesure, Fidélisation). Changez le statut directement dans la liste. |
| Stratégie | Objectifs mesurables, cibles, positionnement et messages, notes internes. |
| Plateformes | Facebook, Instagram, site, fiche Google, compte publicitaire… avec l'état de l'accès. Ne demandez et n'enregistrez **jamais** de mot de passe : demandez un rôle (Business Manager, administrateur). |
| Publicité | Les campagnes du client : budget, dépense, clics, demandes, coût par résultat. Le budget est payé par le client. |
| Indicateurs | Les chiffres réels du mois (abonnés, messages, visites, ventes…), avec leur source. |
| Leads du client | Les demandes reçues par le client grâce à l'accompagnement, et leur suite (contacté, converti…). |
| Suivi commercial | Ventes signées, tâches, rendez-vous, devis et paiements liés au client. |
| Rapports | Préparer, compléter, valider, imprimer en PDF et envoyer le rapport au client. |
| Journal | Toutes les actions, avec la date et l'auteur. |

## 4. Les rapports (service après-vente)

Le CRM prépare un brouillon de rapport chaque mois, du 1er au 5, pour chaque client en cours. Il crée aussi une tâche « Relire et envoyer » pour le responsable.

Pour un rapport à une autre date : onglet **Rapports** → choisissez les dates → **Préparer le rapport**.

Le rapport reprend seulement les chiffres saisis dans le CRM :

- livrables réalisés ;
- demandes reçues et ventes converties ;
- publicité : dépense et résultats ;
- indicateurs du mois, comparés au mois précédent.

Aucun chiffre n'est inventé. Pour envoyer un rapport :

1. Cliquez sur **Compléter**. Relisez le résumé, puis écrivez ce que vous avez réalisé, vos recommandations et les prochaines étapes. Le cadre « Points à vérifier » vous aide ; il n'est pas envoyé.
2. Cliquez sur **Valider**.
3. Cliquez sur **Envoyer au client**. L'adresse e-mail du contact est proposée ; vous pouvez la changer.
4. Pour un PDF : cliquez sur **Aperçu et PDF**, puis **Imprimer ou enregistrer en PDF**.

Un rapport envoyé ne peut plus être modifié : il sert de preuve.

## 5. Prix selon la complexité

Ces 4 prestations ponctuelles ont un prix de départ :

- l'audit digital complet : à partir de 50 000 FCFA ;
- l'identité de marque : à partir de 200 000 FCFA ;
- la stratégie de marque : à partir de 300 000 FCFA ;
- le site vitrine : à partir de 400 000 FCFA.

Le montant final dépend de la complexité du projet. Il est fixé dans la proposition commerciale, avant tout démarrage.

Le texte « selon la complexité » apparaît partout où ces prix sont cités :

- les pages des offres, avec un bloc « Comment le prix est fixé » et une question « Pourquoi à partir de ? » ;
- les e-mails ;
- la page de liens et la page des packs ;
- les fiches produits ;
- les modèles de réponse et l'onglet Funnel.

| Prestation | Le prix augmente avec |
|---|---|
| Audit digital | le nombre de pages, réseaux et sites ; les concurrents étudiés ; l'historique publicitaire ; le nombre de marques ou de points de vente |
| Identité de marque | la taille de l'entreprise ; les supports à décliner ; les sous-marques ou gammes ; la création du nom ; les délais |
| Stratégie de marque | la taille de l'organisation ; les offres, cibles et marchés ; le nombre d'entretiens ; plusieurs marques ou filiales ; un repositionnement complet |
| Site vitrine | le nombre de pages ; les langues ; la rédaction ; les fonctions spéciales (réservation, catalogue) ; les délais |

Les textes que vous aviez déjà modifiés vous-même n'ont pas été remplacés.

## 6. Import automatique Meta Ads (Facebook et Instagram)

Les campagnes publicitaires de chaque client arrivent seules dans son onglet **Publicité**, chaque nuit. Le CRM lit les chiffres (droit `ads_read`) : il ne crée, ne modifie et ne paie aucune publicité.

### À faire une seule fois (Kolo)

1. Ouvrez business.facebook.com, puis **Paramètres de l'entreprise**.
2. Allez dans **Utilisateurs**, puis **Utilisateurs système**. Ouvrez l'utilisateur système déjà créé pour WhatsApp (ou créez-en un, rôle Administrateur).
3. Cliquez sur **Générer un jeton**. Choisissez votre application Meta, cochez **ads_read**, expiration **Jamais**. Copiez le jeton.
4. Dans le CRM : **Intégrations**, carte **Meta Ads (import des campagnes de vos clients)**. Collez le jeton. Ajoutez la clé secrète de l'application (Paramètres de l'app, Général) : c'est facultatif, mais cela protège le jeton.
5. Cliquez sur **Enregistrer**, puis **Tester**.

Ne collez jamais ce jeton dans une conversation ou un e-mail : seulement dans la page Intégrations, où il est chiffré.

### Pour chaque nouveau client

1. Demandez au client un **accès partenaire** à son compte publicitaire : dans son Business Manager, **Comptes publicitaires**, **Attribuer des partenaires**, avec l'identifiant de votre Business Manager. Jamais de mot de passe.
2. Dans votre Business Manager, attribuez ce compte publicitaire à votre utilisateur système (Utilisateurs système, **Ajouter des éléments**, droit « Voir les performances »).
3. Dans le CRM : fiche du client, onglet **Plateformes**, **Ajouter une plateforme**, choisissez **Compte publicitaire Meta**. La liste des comptes partagés avec Kolo s'affiche : sélectionnez le bon. Accès : **Accordé**.
4. Onglet **Publicité**, bouton **Importer depuis Meta** pour le premier import. Ensuite, tout se fait seul chaque nuit.

### Ce qui est importé

- Chaque campagne : nom, objectif, statut, dates, budget, montant dépensé, clics, demandes (formulaires) et conversations (messages).
- Les totaux des 3 derniers mois dans l'onglet **Indicateurs** (Publicité Meta : dépenses, personnes atteintes, clics, demandes et messages).
- Les montants sont en FCFA. Un compte en euros est converti au taux fixe (1 € = 655,957 FCFA). Un compte en dollars reste en dollars, la devise est affichée.
- Les rapports mensuels reprennent ces chiffres automatiquement.

Si un import échoue (accès retiré, compte fermé), le message s'affiche sous la plateforme et dans le Journal. Les campagnes Google Ads et TikTok Ads se saisissent encore à la main.
