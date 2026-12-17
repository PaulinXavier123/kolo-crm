# Guide utilisateur et administrateur

## Se repérer
- **Barre latérale** : 15 rubriques (Accueil, CRM, Ventes, Marketing, Automatisations, Conversations, Service client, Campagnes, Formulaires et pages, E-commerce, Fidélisation, Données, Analytics, Intégrations, Administration). Seules celles autorisées par votre rôle apparaissent.
- **Recherche globale** : `Ctrl K` (ou `⌘ K`) : contacts, entreprises, opportunités, tickets.
- **Cloche** : notifications (tâches attribuées, tickets, exports prêts).
- Sur téléphone : menu ☰ en haut à gauche ; toutes les listes et fiches sont utilisables.

## Usage quotidien
| Je veux… | Où |
|---|---|
| Ajouter un prospect | CRM → Contacts → *Nouveau* (ou import CSV/XLSX dans Données → Import) |
| Enregistrer un consentement | Fiche contact → *Consentements* |
| Suivre une affaire | Ventes → Pipeline (glisser la carte ou *Déplacer vers…*) |
| Faire un devis | Ventes → Devis → *Nouveau* → lignes, remise, TVA → *Imprimer / PDF* |
| Planifier une relance | Fiche contact ou opportunité → *Tâche* |
| Répondre à un client | Conversations (e-mail, WhatsApp, chat web) |
| Traiter une demande SAV | Service client → Tickets |
| Envoyer une campagne | Campagnes → *Nouvelle* → contenu → audience → test → envoi ou programmation |
| Automatiser un parcours | Automatisations → *Nouveau scénario* |
| Proposer un rendez-vous | Ventes → Pages de réservation → partager le lien `/reserver/…` |
| Obtenir un chiffre | Analytics, ou Accueil → *Personnaliser* |
| Rédiger avec l'IA | Assistant IA, ou bouton IA dans les fiches et l'éditeur de campagne (toujours relire avant envoi) |

## Règles d'or Kolo dans le CRM
- Toute campagne mène vers une prestation (audit, atelier, accompagnement) : lien et appel à l'action dans le contenu.
- Audit gratuit : réservé aux **10 premiers clients du mois** — tagger `audit-offert` chaque bénéficiaire et créer un segment « tag = audit-offert ET créé après le 1er du mois » pour suivre le compteur.
- Visuels de campagne et landing pages : une photo nette sur chaque visuel, sans voile noir, textes lisibles.
- Ne jamais écrire à un contact sans consentement : les campagnes excluent automatiquement les contacts sans consentement sur le canal et ceux de la liste de suppression.

## Administration
1. **Utilisateurs** : *Inviter* (e-mail + rôle). Désactiver plutôt que supprimer ; la suppression anonymise et garde l'historique.
2. **Rôles** : partir d'un rôle système et ajuster les cases module × action.
3. **Sécurité** : imposer la MFA aux administrateurs ; consulter *Audit* et cliquer *Vérifier l'intégrité* chaque mois.
4. **Clés API / Webhooks** : une clé par outil (Make, n8n…), avec le minimum de droits ; révoquer dès qu'un outil n'est plus utilisé.
5. **Intégrations** : renseigner puis *Tester* chaque fournisseur ; les coûts estimés s'affichent.
6. **Sauvegardes** : vérifier qu'elles sont « ok » ; tester une restauration chaque trimestre (docs/SAUVEGARDE.md).
7. **Santé** : files de tâches, base, Redis, espace disque.

## Rôles fournis
Administrateur principal, Administrateur système, Direction générale, Responsable commercial, Responsable marketing, Responsable communication, Responsable relation client, Commercial, Chargé de clientèle, Collaborateur, Analyste, Lecture seule — les 12 profils du cahier des charges — plus des rôles personnalisés. Aucun coût par utilisateur.
