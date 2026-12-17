# Sécurité et conformité

## Authentification
- E-mail + mot de passe (12 caractères min., minuscules, majuscules, chiffres), hachés en **Argon2id**.
- Connexion par code à usage unique envoyé par e-mail (OTP, 5 essais max, expiration courte).
- **MFA TOTP** (application d'authentification) activable dans *Mon compte* ; obligatoire recommandé pour les administrateurs.
- Verrouillage après 5 échecs pendant 15 min ; limitation de débit globale 300 requêtes/min/IP (Redis) et plus stricte sur les routes d'authentification.
- Sessions côté serveur (cookie `httpOnly`, `Secure` en production, `SameSite=Strict`), durée 12 h, liste et révocation dans *Mon compte*.
- Réinitialisation par code à 8 chiffres ; réponse identique que le compte existe ou non.
- Passkeys : **non implémentées** (prévu).

## Autorisations
RBAC `module:action` (lecture, création, modification, suppression, export) vérifié **côté serveur** sur chaque route ; 12 rôles système (ceux du cahier des charges) + rôles personnalisés. Les clés API ont une portée limitée et sont stockées hachées. Testé : un compte en lecture seule reçoit 403 sur toute écriture et sur l'administration.

## Protections techniques
| Menace | Protection |
|---|---|
| Injection SQL | Requêtes paramétrées partout ; identifiants de tables/colonnes en liste blanche ; segments compilés en SQL paramétré (testé) |
| XSS | Échappement des variables, nettoyage du HTML personnalisé, CSS en liste blanche, React côté interface |
| CSRF | Jeton par session exigé en en-tête `x-csrf-token` sur toute écriture (testé : 403 sans jeton) |
| SSRF | Webhooks et appels sortants : refus des IP privées/locales, pas de redirection, délai max |
| Force brute | Verrouillage, limitation de débit, codes à essais limités |
| Fichiers | Taille max 15 Mo, types contrôlés, empreinte SHA-256, servis en téléchargement |
| Formules Excel | Cellules commençant par `= + - @` neutralisées à l'export |
| Secrets | Connecteurs chiffrés AES-256-GCM (`ENCRYPTION_KEY`), jamais renvoyés à l'interface |
| Webhooks entrants | Signatures Stripe et Meta (`X-Hub-Signature-256`) vérifiées ; pour CinetPay, le statut est revérifié auprès de son API avant toute mise à jour |
| Webhooks sortants | En-tête `x-kolo-signature: t=<horodatage>,v1=<HMAC-SHA256(secret, "t.corps")>`, `x-kolo-delivery` pour dédoublonner, rejeu manuel journalisé |
| En-têtes | Helmet (nosniff, frame, referrer, HSTS en production), `X-Frame-Options: DENY` sur l'interface |

## Journal d'audit
Connexions, échecs, permissions, créations, modifications, suppressions, imports, exports, clés API, connecteurs, paramètres, sauvegardes. Table en ajout seul (trigger SQL) et chaîne d'empreintes : *Administration → Audit → Vérifier l'intégrité*. Correctif v1.0.1 : empreinte calculée sur un JSON canonique et écriture sérialisée (verrou transactionnel), testé sous 30 écritures simultanées.

## Paiements
Aucune donnée de carte n'est saisie, transmise ni stockée par KOLO CRM : le client paie sur la page du prestataire (CinetPay, Stripe) via un lien ; le CRM ne reçoit que le statut signé.

## IA
Masquage des e-mails et numéros avant envoi au fournisseur, journal de chaque requête, désactivation globale possible, et **aucune action financière ni suppression massive** déclenchable par l'IA : elle ne propose que du texte, l'utilisateur valide.

## Conformité (Côte d'Ivoire — loi n° 2013-450 — et RGPD pour les contacts européens)
Consentement par canal avec source et date, désinscription en un clic dans chaque e-mail, liste de suppression, rectification depuis la fiche, effacement (suppression définitive du contact), accès et portabilité via la fiche, son historique et l'export CSV/XLSX/JSON filtré sur ce contact. **Manque** : un bouton unique « exporter toutes les données de ce contact » (dossier complet) et une purge automatique selon une durée de conservation — à développer. À faire par Kolo : déclaration/autorisation auprès de l'ARTCI et registre des sous-traitants (SMTP, SMS, Meta, paiement, IA).

## Points de vigilance connus
- `npm audit` signale des vulnérabilités dans des dépendances indirectes d'`exceljs` (`unzipper`, `glob`, `uuid`). Risque limité : les XLSX importés sont lus en mémoire, jamais décompressés sur disque. À suivre à chaque mise à jour d'exceljs.
- Changer le mot de passe de démo et activer la MFA avant toute mise en ligne ; ne jamais lancer `seed --demo` en production.
