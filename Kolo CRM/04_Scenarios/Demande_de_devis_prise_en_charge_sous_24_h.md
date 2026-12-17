## Demande de devis — prise en charge sous 24 h

Déclencheur : form.submitted (formulaire « demande-devis »)

1. [s1] Envoyer l’e-mail « Devis — demande reçue »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Devis demandé »
4. [s4] Créer l’opportunité : {{contact.attributes.need|Accompagnement}} — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Rappeler {{contact.first_name}} pour son devis (budget : {{contact.attributes.budget|à préciser}})
6. [s6] Notifier l’équipe : Demande de devis : {{contact.first_name}} {{contact.last_name}}
7. [s7] Fin
