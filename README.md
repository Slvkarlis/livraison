# FleetPulse — Livraison

> **Soutenance** : plan de présentation, scénario de démonstration et liste de contrôle complète dans
> [docs/SOUTENANCE.md](docs/SOUTENANCE.md). Démarrage rapide : `docker compose up -d` (MySQL, Redis, IA) puis
> `demarrer-tout.bat`. Sur un PC qui n'a **que Docker** : `lancer-docker.bat` lance tout en conteneurs et prépare
> la base simulée si elle est vide ([docs/DOCKER.md](docs/DOCKER.md)).

| Sujet | Document |
|---|---|
| Docker (MySQL, Redis, service d'IA) | [docs/DOCKER.md](docs/DOCKER.md) |
| Redis : où, comment, pourquoi | [docs/REDIS.md](docs/REDIS.md) |
| Sécurité (secrets, jetons, limiteur) | [docs/SECURITE.md](docs/SECURITE.md) |
| IA : service, contrats, notebooks | [ia/README.md](ia/README.md), [ia/CONTRATS.md](ia/CONTRATS.md), [ia/notebooks/](ia/notebooks/README.md) |
| Données simulées (120 jours) | [outils/donnees/README.md](outils/donnees/README.md) |
| Application coursier : GPS en arrière-plan, hors ligne | [docs/MOBILE_LIVREUR.md](docs/MOBILE_LIVREUR.md) |

Le [rapport Sprint 9 — Livraison de quartier](docs/SPRINT9.md) décrit les groupes,
les remises, les nouveaux écrans, la démo et les résultats des simulations.

Dans **Mon panier**, la **livraison privée** est choisie par défaut. Le client peut
sélectionner **Livraison de quartier** pour partager le trajet chez le même commerce ;
chaque voisin doit également choisir cette option pour participer.

| Dossier | Contenu |
|---|---|
| `backend/` | Backend Spring Boot 4 / Java 25 / MySQL (port `8083`) |
| `mobile/mobile-client/` | Application client (Expo / React Native) : inscription OTP, espace partenaire, commandes COD/carte, livraison de quartier et carte OpenStreetMap |
| `mobile/mobile-livreur/` | Application livreur (Expo / React Native) : candidature, offres, lots et groupes de quartier, véhicule affecté |
| `web-responsable/` | Application web du responsable (React + Vite) : commandes, dispatch, Quartier, simulations, livreurs et véhicules |
| `mobile/packages/shared/` | Code partagé : types API, client HTTP avec refresh, session JWT, formulaires, libellés, composants UI |
| `scripts/e2e_mobile_api.py` | Vérification de bout en bout des appels API utilisés par les apps |

## Lancer le backend

Prérequis : **Java 25** dans `JAVA_HOME` et **MySQL 8+** (MySQL 5.7 n'est pas supporté : les verrous du Sprint 2
utilisent `SELECT … FOR UPDATE OF`). Le rapport [Sprint 1](docs/SPRINT1.md) décrit les écrans,
les contrats API, les vérifications et les limites.

MySQL 8, Redis et le service d'IA avec Docker Compose (MySQL sur le port `3307` pour ne pas gêner un MySQL local
sur `3306`, mot de passe root `fleetpulse`) — le backend, lui, reste hors Docker :

```bash
docker compose up -d          # voir docs/DOCKER.md
```

Puis, dans PowerShell (démo : données Sprint 2, codes OTP dans les logs, apercu web autorisé) :

```powershell
$env:SPRING_DATASOURCE_URL="jdbc:mysql://localhost:3307/livraison?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true"
$env:SPRING_DATASOURCE_USERNAME="root"; $env:SPRING_DATASOURCE_PASSWORD="fleetpulse"
$env:APP_REDIS_ACTIF="true"; $env:APP_IA_URL="http://localhost:8090"   # facultatifs : sans eux, repli memoire/MySQL et regles Java
$env:APP_JWT_SECRET="<au moins 32 caracteres aleatoires>"   # obligatoire, voir docs/SECURITE.md
$env:SPRING_PROFILES_ACTIVE="demo"; $env:APP_DEMO_ENABLED="true"; $env:SPRINT2_DONNEES_DEMO="true"
$env:CORS_ORIGINES="http://localhost:8081,http://localhost:8082"
cd backend
./mvnw spring-boot:run
```

Compte responsable créé au démarrage : `admin@fleetpulse.tn` / `admin12345`.

Le [rapport Sprint 2](docs/SPRINT2.md) décrit le catalogue, les zones, les adresses, le panier et les commandes COD,
les endpoints, la migration et les vérifications. Les frais viennent de la zone de l’adresse ; une adresse
sans couverture est refusée. Le paiement se fait **uniquement à la livraison (COD)**.

Le [rapport Sprint 3](docs/SPRINT3.md) couvre le suivi GPS du livreur, la carte et l’heure d’arrivée côté client,
les notifications, la remise par QR dynamique ou code SMS avec confirmation du montant encaissé, et les interventions
du responsable. Variables utiles : `APP_JWT_SECRET` (obligatoire, jamais dans le dépôt), `APP_REMISE_SECRET` (clé des QR de remise, par défaut le secret JWT),
`APP_PUSH_EXPO_ACTIF` / `APP_PUSH_EXPO_JETON` (push Expo, désactivé par défaut : notifications visibles dans l’application).

### Tester les API avec Swagger

Une fois le backend lancé, ouvrir [Swagger UI](http://localhost:8083/swagger-ui.html).
La spécification OpenAPI JSON est disponible sur [api-docs](http://localhost:8083/api-docs).

1. Dans Swagger, ouvrir `POST /api/auth/login`, cliquer sur **Try it out**, saisir
   `{"email":"admin@fleetpulse.tn","motDePasse":"admin12345"}`, puis **Execute**.
2. Copier la valeur `token` de la réponse.
3. Cliquer sur **Authorize**, coller le token seul (sans le préfixe `Bearer`), puis valider.
4. Tester les routes correspondant au rôle du compte connecté avec **Try it out**.

Les routes `/api/auth/**` sont publiques ; les autres API nécessitent un JWT valide.

### Comptes et authentification (sprint 1)

| Endpoint | Rôle |
|---|---|
| `POST /api/auth/login` | Email **ou téléphone** + mot de passe → `token` (JWT, profil dans l'en-tête) + `refreshToken` |
| `POST /api/auth/refresh`, `POST /api/auth/logout` | Rotation / révocation du jeton de rafraîchissement |
| `POST /api/auth/otp/demande`, `POST /api/auth/otp/inscription` | Inscription client par téléphone + code OTP |

| `POST /api/auth/inscription/partenaire`, `POST /api/auth/inscription/livreur` | Dossiers soumis à validation (`EN_ATTENTE`) |
| `POST /api/auth/mot-de-passe/oubli`, `POST /api/auth/mot-de-passe/reinitialiser` | Réinitialisation par code à 6 chiffres |
| `GET/PUT /api/dossier` | Le candidat suit et corrige son dossier |
| `/api/admin/dossiers/{id}/valider \| refuser \| complement` | Décision du Responsable (motif obligatoire pour refus / complément) |
| `/api/admin/comptes/{id}/suspendre \| reactiver` | Suspension / réactivation avec motif |
| `POST /api/admin/responsables` | Comptes Responsable `OPERATIONS` / `FINANCE` (administrateur principal uniquement) |
| `GET /api/admin/audit` | Journal d'audit (`?acteur=&action=&cibleId=&limite=`) |

Les codes OTP / réinitialisation sont **écrits dans les logs du serveur** uniquement avec
`APP_DEMO_ENABLED=true` et le profil `dev` ou `demo` (`SPRING_PROFILES_ACTIVE=demo`). Le bandeau
« Mode démonstration » apparaît alors dans les interfaces. Hors démo, une passerelle SMS/email réelle est
nécessaire ; les envois non configurés répondent 503. Au premier démarrage, `MigrationComptes` convertit l'ancienne
colonne `utilisateur.actif` en `statut` (aucun script SQL à lancer).

## Lancer les applications mobiles

Prérequis : Node 20.19+, l'application **Expo Go** sur le téléphone, téléphone et PC sur le même Wi-Fi.

```bash
cd mobile
npm install          # une seule fois, dans mobile/ (npm workspaces)
npm run client       # client : QR sur le port 8081
npm run partenaire   # partenaire : QR sur le port 8082 (dans un autre terminal)
npm run livreur      # livreur : QR sur le port 8084 (dans un autre terminal)
```

Ces commandes détectent l'adresse réseau du PC et la transmettent à Expo et au client API.
Scannez le QR code avec Expo Go. Le backend doit tourner sur `http://<IP du PC>:8083`.
Après un changement de réseau, relancez ces commandes et scannez les nouveaux QR.
Pour une autre adresse dans PowerShell :

```powershell
$env:EXPO_PUBLIC_API_URL="http://192.168.1.20:8083"
npm run client
```

Si le téléphone n'arrive pas à joindre le backend, autorisez le port 8083 dans le pare-feu Windows.

**Aperçu dans le navigateur** (Expo web, backend lancé avec `CORS_ORIGINES`) :

```bash
npm run web --prefix mobile/mobile-client -- --port 8081
```

En web, la session reste en mémoire : recharger la page déconnecte. La carte utilise une iframe
(`CarteLeaflet.web.tsx`) à la place de la WebView.

Les coursiers peuvent déposer une candidature depuis leur app et suivre sa validation. Le responsable peut
toujours créer un livreur avec le CRUD existant. Les clients s'inscrivent par OTP depuis leur app ;
« Devenir partenaire » ouvre la candidature commerciale.

## Lancer l'application web du responsable

```bash
cd web-responsable
npm install          # une seule fois
npm run dev          # http://localhost:5173
```

Connexion avec le compte responsable (`admin@fleetpulse.tn` / `admin12345`) ; les comptes client et livreur sont refusés.
Vite relaie `/api` vers `http://localhost:8083` (pas de CORS à configurer). Autre adresse : `API_URL=http://... npm run dev`.

Pages : **Commandes** (US-07, filtre par statut, recherche, détail), **Livreurs** (US-02 création/modification/activation,
choix du véhicule), **Véhicules** (US-03 création/modification/activation, affectation à un livreur).
Le Sprint 1 ajoute **Dossiers**, **Comptes**, **Journal d’audit** et **Mot de passe oublié**.
Le sous-rôle FINANCE accède au journal ; OPERATIONS et l’administrateur principal accèdent à la gestion.
Le Sprint 4 ajoute **Dispatch** : commandes prêtes en attente, offres de lots, livreurs disponibles, affectation forcée.
Le Sprint 5 ajoute **Finance** (sous-rôle FINANCE et administrateur principal) : cash des livreurs et dépôts avec reçu,
closing hebdomadaire, commissions, barèmes de rémunération et ledger. Rapport : [`docs/SPRINT5.md`](docs/SPRINT5.md).

## Lancer le service d'IA (Sprint 4, facultatif)

Regroupement en lots et ETA prédictive (`ia/`, Python 3.11+). Sans lui, le backend applique ses règles Java.

```bash
cd ia
pip install -r requirements.txt
uvicorn fleetpulse_ia.app:app --port 8090
# puis lancer le backend avec APP_IA_URL=http://localhost:8090
```

Détails, entraînement sur l'export de l'entrepôt et tests : [`ia/README.md`](ia/README.md). Rapport : [`docs/SPRINT4.md`](docs/SPRINT4.md).

## Vérifications

Le [guide du TP 5](docs/TP5_TESTS_ET_SWAGGER.md) explique le CRUD testé,
les annotations JUnit/Mockito/Spring/Swagger et la différence entre tests unitaires et intégration.
La [validation du TP 5](docs/TP5_VALIDATION.md) présente les résultats et le périmètre contrôlé.

```powershell
cd backend
.\mvnw.cmd -Punit-tests verify   # tests isolés + target/site/jacoco-unit/index.html
.\mvnw.cmd verify               # suite complète + target/site/jacoco/index.html
```

```bash
npm run typecheck --prefix mobile               # TypeScript (apps + shared)
npm run build --prefix web-responsable          # TypeScript + build de l'app web
npm run lint --prefix mobile                    # ESLint (apps + shared)
node --test scripts/*.test.cjs                  # logique partagée (dont suivi, remise, notifications du Sprint 3)
python scripts/e2e_mobile_api.py                # API (backend lancé)
```
