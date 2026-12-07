# Sécurité : secrets, jetons et tentatives de connexion

## Secrets hors du dépôt

| Variable | Rôle | Obligatoire |
|---|---|---|
| `APP_JWT_SECRET` | Clé HMAC qui signe les jetons d'accès (JWT). 32 caractères minimum. | Oui : sans elle, le backend refuse de démarrer avec un message clair. |
| `APP_REMISE_SECRET` | Clé HMAC des QR de remise (US-305). | Non : à défaut, le secret JWT est utilisé. |

- **Aucune valeur par défaut** n'est écrite dans `application.properties` : l'ancien secret, publié dans l'historique git, ne doit plus servir.
- `demarrer-tout.bat` génère une fois un secret aléatoire (48 octets, Base64) dans `.secrets/jwt.txt`, dossier ignoré par git, et le réutilise ensuite.
- En PowerShell, à la main :
  ```powershell
  $b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  $env:APP_JWT_SECRET = [Convert]::ToBase64String($b)
  ```
- Changer le secret invalide les jetons d'accès en cours (15 min au plus) ; les jetons de rafraîchissement, stockés en base, restent valables.

## Jetons

| Jeton | Durée | Réglage |
|---|---|---|
| Accès (JWT) | **15 minutes** (24 h auparavant) | `APP_JWT_EXPIRATION_MS` |
| Rafraîchissement | 30 jours, renouvelé à chaque usage, réutilisation détectée (US-102) | `app.jwt.refresh-expiration-ms` |

Les applications renouvellent le jeton d'accès seules : sur une réponse 401, le client HTTP partagé appelle `/api/auth/refresh`. Avant chaque (re)connexion temps réel (WebSocket), l'application fait d'abord un appel léger à `/api/me` pour disposer d'un jeton valide.

## Limite des tentatives de connexion

`POST /api/auth/login` refuse les essais avec **429 `TROP_DE_TENTATIVES`** au-delà de :

| Compteur | Limite par défaut | Variable |
|---|---|---|
| Échecs par identifiant (email ou téléphone) | 5 | `APP_CONNEXION_MAX_ECHECS` |
| Échecs par adresse IP | 30 | `APP_CONNEXION_MAX_ECHECS_IP` |
| Fenêtre glissante | 15 minutes | `APP_CONNEXION_FENETRE_MINUTES` |

- Une connexion réussie remet à zéro le compteur de l'identifiant.
- Le message indique dans combien de minutes réessayer, sans dire si le compte existe.
- Les compteurs sont gardés dans **Redis** quand il est actif (partagés entre instances, conservés au redémarrage), sinon en mémoire : voir [REDIS.md](REDIS.md).
- Code : `Security/LimiteurConnexion.java` ; tests : `LimiteurConnexionTest`.

## Invitations par email (Prospection)

| Sujet | Règle |
|---|---|
| Secrets | `.secrets/gemini.txt` (clé Gemini) et `.secrets/gmail.txt` (1re ligne l'adresse, 2e le mot de passe d'application), ignorés par git, lus par le backend seulement, jamais journalisés. |
| Données envoyées à Google | Nom, catégorie et quartier du commerce, plus le texte de l'offre. Ni client, ni score, ni compte. L'offre gratuite de Gemini autorise Google à utiliser ces textes. |
| Contrôle du texte | Chiffre, montant, lien ou adresse inventés : texte écarté, second modèle, puis email standard. La signature est ajoutée par le backend. |
| Envoi | Au clic du responsable (`OPERATIONS`) seulement, une invitation par commerce. `INVITATION_DEMO=true` par défaut : tout part à l'adresse du responsable, jamais au commerce. |
| Sans clé, sans boîte mail ou sans Internet | Email standard ; envoi simulé dans le journal sans boîte mail ; en cas d'échec SMTP, rien n'est enregistré. |
