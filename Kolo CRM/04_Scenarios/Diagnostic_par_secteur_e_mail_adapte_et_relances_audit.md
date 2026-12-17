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
