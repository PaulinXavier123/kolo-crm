## Stratégie de marque sur 3 mois — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-strategie »)

1. [s1] Envoyer l’e-mail « Stratégie de marque sur 3 mois — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Stratégie de marque sur 3 mois »
4. [s4] Créer l’opportunité : Stratégie de marque sur 3 mois — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Stratégie de marque sur 3 mois
6. [s6] Notifier l’équipe : Demande Stratégie de marque sur 3 mois : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Stratégie de marque sur 3 mois — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Stratégie de marque sur 3 mois — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Stratégie de marque sur 3 mois — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Stratégie de marque sur 3 mois, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Stratégie de marque sur 3 mois — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin
