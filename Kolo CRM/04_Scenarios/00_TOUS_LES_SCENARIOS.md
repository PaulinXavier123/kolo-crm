# Scénarios d'automatisation (18)

Tous actifs dans le CRM (Automatisations). Les e-mails partent dans la seconde qui suit l'événement ; les attentes sont vérifiées toutes les 30 secondes.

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

## Rendez-vous réservé — confirmation et préparation

Déclencheur : meeting.booked

1. [s1] Ajouter l’étiquette « RDV pris »
2. [s2] Envoyer l’e-mail « Rendez-vous — confirmation »
3. [s3] Attribuer à l’administrateur
4. [s4] Créer la tâche : Préparer le rendez-vous de {{contact.first_name}} {{contact.last_name}} (analyser site et réseaux)
5. [s5] Fin

## Lettre — série de bienvenue (3 e-mails)

Déclencheur : form.submitted (formulaire « newsletter »)

1. [s1] Envoyer l’e-mail « Lettre — bienvenue et 7 erreurs de marque »
2. [s2] Ajouter l’étiquette « Abonné lettre »
3. [s3] Attendre 3 jour(s)
4. [s4] Envoyer l’e-mail « Lettre — positionnement en 3 questions (J+3) »
5. [s5] Attendre 4 jour(s)
6. [s6] Si status = customer → s8, sinon → s7
7. [s7] Envoyer l’e-mail « Lettre — votre audit offert (J+7) »
8. [s8] Fin

## Demande de devis — prise en charge sous 24 h

Déclencheur : form.submitted (formulaire « demande-devis »)

1. [s1] Envoyer l’e-mail « Devis — demande reçue »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Devis demandé »
4. [s4] Créer l’opportunité : {{contact.attributes.need|Accompagnement}} — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Rappeler {{contact.first_name}} pour son devis (budget : {{contact.attributes.budget|à préciser}})
6. [s6] Notifier l’équipe : Demande de devis : {{contact.first_name}} {{contact.last_name}}
7. [s7] Fin

## Client gagné — bienvenue, avis, recommandation, suite

Déclencheur : deal.won

1. [s1] Ajouter l’étiquette « Client »
2. [s2] Ajouter à la liste
3. [s3] Envoyer l’e-mail « Client — bienvenue chez Kolo »
4. [s4] Créer la tâche : Organiser la réunion de lancement avec {{contact.first_name}} {{contact.last_name}}
5. [s5] Attendre 30 jour(s)
6. [s6] Envoyer l’e-mail « Client — votre avis (J+30) »
7. [s7] Attendre 30 jour(s)
8. [s8] Envoyer l’e-mail « Client — recommandation (J+60) »
9. [s9] Attendre 60 jour(s)
10. [s10] Envoyer l’e-mail « Client — et maintenant ? (J+120) »
11. [s11] Créer la tâche : Point trimestriel avec {{contact.first_name}} : nouveaux besoins ?
12. [s12] Fin

## Opportunité perdue — reprise de contact à 60 jours

Déclencheur : deal.lost

1. [s1] Ajouter l’étiquette « À recontacter »
2. [s2] Attendre 60 jour(s)
3. [s3] Si status = customer → s6, sinon → s4
4. [s4] Envoyer l’e-mail « Reprise de contact (opportunité perdue, J+60) »
5. [s5] Créer la tâche : Reprendre contact avec {{contact.first_name}} {{contact.last_name}}
6. [s6] Fin

## Paiement reçu — remerciement

Déclencheur : payment.succeeded

1. [s1] Envoyer l’e-mail « Paiement reçu — merci »
2. [s2] Ajouter l’étiquette « A payé »
3. [s3] Fin

## Panier abandonné — rappel et aide

Déclencheur : cart.abandoned

1. [s1] Envoyer l’e-mail « Panier abandonné — rappel »
2. [s2] Créer la tâche : Panier abandonné : proposer de l’aide à {{contact.first_name}} sur WhatsApp
3. [s3] Fin

## Anniversaire — vœux et code -10 %

Déclencheur : date.birthday

1. [s1] Envoyer l’e-mail « Anniversaire — code -10 % »
2. [s2] Fin

## Ticket ouvert — accusé de réception

Déclencheur : ticket.created

1. [s1] Envoyer l’e-mail « Ticket — accusé de réception »
2. [s2] Fin

## Offre Essentiel — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-essentiel »)

1. [s1] Envoyer l’e-mail « Offre Essentiel — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Offre Essentiel »
4. [s4] Créer l’opportunité : Offre Essentiel — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Offre Essentiel
6. [s6] Notifier l’équipe : Demande Offre Essentiel : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Offre Essentiel — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Offre Essentiel — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Offre Essentiel — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Offre Essentiel, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Offre Essentiel — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin

## Offre Croissance — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-croissance »)

1. [s1] Envoyer l’e-mail « Offre Croissance — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Offre Croissance »
4. [s4] Créer l’opportunité : Offre Croissance — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Offre Croissance
6. [s6] Notifier l’équipe : Demande Offre Croissance : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Offre Croissance — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Offre Croissance — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Offre Croissance — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Offre Croissance, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Offre Croissance — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin

## Offre Sur mesure — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-sur-mesure »)

1. [s1] Envoyer l’e-mail « Offre Sur mesure — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Offre Sur mesure »
4. [s4] Créer l’opportunité : Offre Sur mesure — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Offre Sur mesure
6. [s6] Notifier l’équipe : Demande Offre Sur mesure : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Offre Sur mesure — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Offre Sur mesure — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Offre Sur mesure — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Offre Sur mesure, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Offre Sur mesure — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin

## Audit digital complet — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-audit-digital »)

1. [s1] Envoyer l’e-mail « Audit digital complet — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Audit digital complet »
4. [s4] Créer l’opportunité : Audit digital complet — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Audit digital complet
6. [s6] Notifier l’équipe : Demande Audit digital complet : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Audit digital complet — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Audit digital complet — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Audit digital complet — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Audit digital complet, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Audit digital complet — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin

## Identité de marque — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-identite »)

1. [s1] Envoyer l’e-mail « Identité de marque — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Identité de marque »
4. [s4] Créer l’opportunité : Identité de marque — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Identité de marque
6. [s6] Notifier l’équipe : Demande Identité de marque : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Identité de marque — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Identité de marque — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Identité de marque — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Identité de marque, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Identité de marque — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin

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

## Site vitrine professionnel — accueil et relances J0, J+1, J+2, J+4, J+7

Déclencheur : form.submitted (formulaire « demande-site »)

1. [s1] Envoyer l’e-mail « Site vitrine professionnel — demande reçue (J0) »
2. [s2] Attribuer à l’administrateur
3. [s3] Ajouter l’étiquette « Intérêt : Site vitrine professionnel »
4. [s4] Créer l’opportunité : Site vitrine professionnel — {{contact.attributes.company|}} {{contact.first_name}}
5. [s5] Créer la tâche : Écrire sur WhatsApp à {{contact.first_name}} ({{contact.phone|pas de numéro}}) : demande Site vitrine professionnel
6. [s6] Notifier l’équipe : Demande Site vitrine professionnel : {{contact.first_name}} {{contact.last_name}}
7. [w1] Attendre 1 jour(s)
8. [c1a] Si l’étiquette « RDV pris » est présente → fin, sinon → c1b
9. [c1b] Si l’étiquette « Client » est présente → fin, sinon → e1
10. [e1] Envoyer l’e-mail « Site vitrine professionnel — comment ça se passe (J+1) »
11. [w2] Attendre 1 jour(s)
12. [c2a] Si l’étiquette « RDV pris » est présente → fin, sinon → c2b
13. [c2b] Si l’étiquette « Client » est présente → fin, sinon → e2
14. [e2] Envoyer l’e-mail « Site vitrine professionnel — ils nous ont fait confiance (J+2) »
15. [w3] Attendre 2 jour(s)
16. [c3a] Si l’étiquette « RDV pris » est présente → fin, sinon → c3b
17. [c3b] Si l’étiquette « Client » est présente → fin, sinon → e3
18. [e3] Envoyer l’e-mail « Site vitrine professionnel — vos questions (J+4) »
19. [t3] Créer la tâche : Relance téléphonique : {{contact.first_name}} (Site vitrine professionnel, J+4)
20. [w4] Attendre 3 jour(s)
21. [c4a] Si l’étiquette « RDV pris » est présente → fin, sinon → c4b
22. [c4b] Si l’étiquette « Client » est présente → fin, sinon → e4
23. [e4] Envoyer l’e-mail « Site vitrine professionnel — dernière relance et alternative (J+7) »
24. [g] Ajouter l’étiquette « Séquence offre terminée »
25. [fin] Fin

## Diagnostic par secteur — e-mail adapté et relances audit

Déclencheur : form.submitted (formulaire « diagnostic-secteur »)

1. [q0] Si attributes.sector = PME et entreprises → m0, sinon → q1
2. [m0] Envoyer l’e-mail « Secteur — PME et entreprises »
3. [q1] Si attributes.sector = Start-up → m1, sinon → q2
4. [m1] Envoyer l’e-mail « Secteur — Start-up »
5. [q2] Si attributes.sector = Restaurants et hôtellerie → m2, sinon → q3
6. [m2] Envoyer l’e-mail « Secteur — Restaurants et hôtellerie »
7. [q3] Si attributes.sector = Immobilier → m3, sinon → q4
8. [m3] Envoyer l’e-mail « Secteur — Immobilier »
9. [q4] Si attributes.sector = Commerce et distribution → m4, sinon → q5
10. [m4] Envoyer l’e-mail « Secteur — Commerce et distribution »
11. [q5] Si attributes.sector = Santé et bien-être → m5, sinon → q6
12. [m5] Envoyer l’e-mail « Secteur — Santé et bien-être »
13. [q6] Si attributes.sector = Institutions et organisations → m6, sinon → q7
14. [m6] Envoyer l’e-mail « Secteur — Institutions et organisations »
15. [q7] Si attributes.sector = Événementiel → m7, sinon → q8
16. [m7] Envoyer l’e-mail « Secteur — Événementiel »
17. [q8] Si attributes.sector = Industrie → m8, sinon → mx
18. [m8] Envoyer l’e-mail « Secteur — Industrie »
19. [mx] Envoyer l’e-mail « Secteur — autre activité »
20. [tag] Ajouter l’étiquette « Diagnostic sectoriel »
21. [as] Attribuer à l’administrateur
22. [tk] Créer la tâche : Diagnostic sectoriel : écrire à {{contact.first_name}} ({{contact.attributes.sector|secteur ?}}) sur WhatsApp
23. [w1] Attendre 2 jour(s)
24. [c1] Si l’étiquette « RDV pris » est présente → fin, sinon → e1
25. [e1] Envoyer l’e-mail « Audit — choisissez votre créneau (J+2) »
26. [w2] Attendre 3 jour(s)
27. [c2] Si l’étiquette « RDV pris » est présente → fin, sinon → e2
28. [e2] Envoyer l’e-mail « Audit — dernières places du mois (J+5) »
29. [fin] Fin
