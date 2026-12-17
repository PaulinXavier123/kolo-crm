## Audit offert — accueil, qualification et relances

Déclencheur : form.submitted (formulaire « demande-audit »)

1. [s1] Envoyer l’e-mail « Audit — demande reçue »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Audit demandé »
4. [s4] Créer l’opportunité : Audit de marque — {{contact.first_name}} {{contact.last_name}}
5. [s5] Créer la tâche : Appeler {{contact.first_name}} {{contact.last_name}} pour fixer l’audit (besoin : {{contact.attributes.need|à préciser}})
6. [s6] Notifier l’équipe : Nouvelle demande d’audit : {{contact.first_name}} {{contact.last_name}}
7. [s7] Attendre 2 jour(s)
8. [s8] Si l’étiquette « RDV pris » est présente → s14, sinon → s9
9. [s9] Envoyer l’e-mail « Audit — choisissez votre créneau (J+2) »
10. [s10] Attendre 3 jour(s)
11. [s11] Si l’étiquette « RDV pris » est présente → s14, sinon → s12
12. [s12] Envoyer l’e-mail « Audit — dernières places du mois (J+5) »
13. [s13] Créer la tâche : Relancer {{contact.first_name}} sur WhatsApp : audit pas encore réservé
14. [s14] Fin
