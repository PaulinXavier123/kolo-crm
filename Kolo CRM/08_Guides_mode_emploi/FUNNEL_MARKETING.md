# Funnel marketing Kolo Brand Studio

Onglet **Funnel marketing** du CRM (juste sous Accueil). Il montre le parcours complet, du premier contact à la recommandation,
avec les chiffres réels du CRM, et relie chaque étape aux pages, formulaires et scénarios qui la font tourner.

## Les 5 étapes

| Étape | Objectif | Ce qui accroche | Passage à l'étape suivante |
|---|---|---|---|
| **TOFU · Découverte** | Se faire connaître et obtenir un premier contact | Test de marque en 2 minutes, lettre « Le Regard Stratégique », diagnostic par secteur, publications avec le mot-clé AUDIT | Test fait, audit ou diagnostic demandé, ou score ≥ 30 |
| **MOFU · Considération** | Créer la confiance, qualifier le besoin | Audit gratuit (10 places / mois), réponse WhatsApp immédiate, suite de la lettre (3 e-mails pour choisir) | Offre, pack ou devis demandé, proposition envoyée |
| **BOFU · Décision** | Faire signer | 7 offres avec prix affichés, packs, relances J+1 à J+7, alternative proposée | Opportunité « Gagné » |
| **Client et montée en gamme** | Réussir le démarrage, proposer l'offre suivante | Bienvenue, réunion de lancement, offre suivante proposée automatiquement | Avis, recommandation ou deuxième vente |
| **Fidélité et recommandation** | Faire des clients des ambassadeurs | Club Partenaires, Ambassadeurs, avis récompensé, code anniversaire | Les recommandations entrent à leur tour dans le funnel |

Chaque contact est placé automatiquement à l'étape la plus avancée qu'il a atteinte (tags posés par les scénarios,
opportunités, devis, statut, score). Aucune saisie manuelle n'est nécessaire.

## Nouveautés installées

- **Test de marque en 2 minutes** (TOFU) : page `p/test-de-marque/`. 5 questions. Le contact reçoit un résultat personnalisé
  (la priorité à traiter, 2 conseils applicables seul, l'offre qui y répond), puis l'audit gratuit à J+3 et les packs à J+7.
  Une tâche et une notification préviennent l'équipe.
- **Suite de la lettre** (MOFU) : 3 e-mails à J+10, J+17 et J+24 après l'inscription (quelle offre pour votre situation,
  notre méthode, les packs). Ils s'arrêtent dès qu'un rendez-vous, un devis, un pack ou une signature existe.
- **Packs Kolo** (BOFU) : page `p/packs-kolo/`, formulaire, opportunité créée avec le bon montant, relances J+2 et J+5.
  - Pack Lancement : Identité de marque + Site vitrine, dès 600 000 FCFA
  - Pack Visibilité : Identité de marque + Essentiel 3 mois, dès 950 000 FCFA
  - Pack Conquête : Site vitrine + Croissance 3 mois, dès 1 600 000 FCFA
  - Pack Repositionnement : Stratégie de marque + Identité de marque, dès 500 000 FCFA
  - Pour l'identité, la stratégie, l'audit et le site, ce sont des prix de départ : le montant évolue selon la complexité (voir « Prix selon la complexité » dans ESPACE_CLIENTS.md).
  Le montant d'un pack est la somme des offres incluses. Les 4 packs sont aussi dans le catalogue (devis).
- **Montée en gamme après la vente** : quand une opportunité est gagnée, l'offre suivante est proposée au bon moment
  (e-mail + tâche pour l'équipe), sauf si le client l'a déjà.

| Offre signée | Proposée ensuite |
|---|---|
| Audit digital complet | Stratégie de marque (J+10), puis Essentiel (J+30) |
| Identité de marque | Essentiel (J+14), puis Site vitrine (J+45) |
| Stratégie de marque | Identité de marque (J+21), puis Croissance (J+60) |
| Site vitrine | Croissance (J+14) |
| Offre Essentiel | Croissance (J+60), puis Site vitrine (J+100) |
| Offre Croissance | Site vitrine (J+60), puis Sur mesure (J+120) |

**Important :** le nom de l'opportunité gagnée doit contenir le nom de l'offre (c'est le cas des opportunités créées par
les formulaires). Pour un audit gratuit réalisé, déplacez l'opportunité à l'étape « Audit / diagnostic », pas à « Gagné ».

- **Bio des réseaux** (`p/kolo-liens/`) et page des offres : le test de marque et les packs y sont ajoutés.

## Liens à partager

Dans **Formulaires et pages → Liens & partage**, choisissez le réseau, puis copiez le lien du test de marque ou des packs :
chaque demande indiquera le réseau d'origine sur la fiche du contact.

- Test de marque : https://paulinxavier123.github.io/kolo-crm/p/test-de-marque/
- Packs Kolo : https://paulinxavier123.github.io/kolo-crm/p/packs-kolo/

## Chaque jour, dans l'onglet

1. Regardez **À faire aujourd'hui** : les prospects chauds sans tâche et les opportunités sans mouvement depuis 3 jours.
2. Cliquez sur une étape de l'entonnoir pour voir ses contacts les plus avancés et ce qui tourne pour elle.
3. Suivez le taux de passage entre les étapes : c'est là que se voit ce qui bloque.
