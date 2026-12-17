## Opportunité perdue — reprise de contact à 60 jours

Déclencheur : deal.lost

1. [s1] Ajouter l’étiquette « À recontacter »
2. [s2] Attendre 60 jour(s)
3. [s3] Si status = customer → s6, sinon → s4
4. [s4] Envoyer l’e-mail « Reprise de contact (opportunité perdue, J+60) »
5. [s5] Créer la tâche : Reprendre contact avec {{contact.first_name}} {{contact.last_name}}
6. [s6] Fin
