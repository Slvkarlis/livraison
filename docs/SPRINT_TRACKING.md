# First deliverly — Sprint tracking

Source: *Cahier des charges — First deliverly* (9 sprints × 2 weeks, 72 US, 372 points, capacity 40–45 pts/sprint).
Branch reviewed: `corrections` @ `1962784` — 2026-11-03.

How each sprint is planned, run and documented: [`SPRINT_PLAN.md`](SPRINT_PLAN.md).

Legend: ✅ done · 🟡 partial (see note) · ⬜ not started · ➖ descoped · 🧪 verified by automated tests · 📱 not yet verified on a device

## Branche `soutenance-finale` (2026-12-02) — dernière ligne droite

Six étapes, un commit chacune (détail : `git log soutenance-finale`). Le code avait été écrit sans accès à Maven
Central ni à npm ; il a été compilé, testé et corrigé le 02/12 (section suivante).

| Étape | Contenu | Tests |
|---|---|---|
| 0 · Sécurité | Secret JWT hors du dépôt (`APP_JWT_SECRET`), jeton d'accès 15 min, limite de tentatives de connexion (429) | `LimiteurConnexionTest` |
| 1 · IA intégrée | Modèles joblib des notebooks, marge de promesse calibrée, prévision avec fourchette à 80 %, pluie (Open-Meteo), jours fériés, `partenairesOuverts` (fin de la fuite `partenairesActifs`), import OSM dans Prospection | Python 28 (3 ignorés sans FastAPI) ; `MeteoServiceTest`, `JoursFeriesTest`, `PrevisionCalculsTest`, `ServiceIaTest`… |
| 2 · BI Finance | `GET /api/admin/finance/bi/graphes` + page aux graphiques validés (SVG maison) ; journal `meteo_jour` | `Sprint6BiTest`, captures `web-responsable/screenshots/bi-finance-v2/` |
| 3 · Redis + Docker | Positions GEO, cache BI 60 s, limiteur partagé, repli systématique ; `docker-compose.yml` (MySQL, Redis, IA) | `RedisFleetPulseTest`, `CacheBiEtPositionsTest` ; doc [REDIS.md](REDIS.md) |
| 4 · Mobile coursier | GPS en arrière-plan (build de développement), file hors ligne des scans/remises sans double envoi | `node --test` 6 cas, `EspaceLivreurServiceTest` |
| 5 · Design | Formats français, sélecteur de semaine ← →, ⓘ, titres collés aux tableaux, graphique des ventes partenaire | `Sprint6BiTest` (série ventes) |
| 6 · Documentation | Ce fichier, README, ROADMAP, [SOUTENANCE.md](SOUTENANCE.md) | — |

**Données** : toutes les données de démonstration et les métriques des modèles viennent d'un **historique simulé de
120 jours** (`outils/donnees/`), jamais présenté comme un pilote réel.

### Vérification du 02/12/2026 (machine de démonstration)

| Contrôle | Résultat |
|---|---|
| `cd backend && mvn test` | 🧪 **463 tests, 0 échec** |
| Web : `npm run typecheck`, `lint`, `build` | ✅ (Node 24 ; Expo et le web demandent Node ≥ 22.13) |
| Mobile : `typecheck`, `lint`, `npm test -w @fleetpulse/shared` | ✅, 6 tests |
| IA : `python -m unittest discover -s tests` | ✅ 28 tests ; `/sante` → `gbr` / `gbr` / `logistique` (`source: export`) |
| Base simulée sur base neuve + `verifier_seed.sql` | ✅ chaque ligne `trouve = attendu` (8 563 commandes, 15 closings, 11 jours de pluie) |
| `GET /api/admin/infra` | ✅ Redis `ACTIF`, IA configurée, météo active |
| Pages web une à une | ✅ aucune erreur console |
| Parcours [SOUTENANCE.md](SOUTENANCE.md) §4 | ✅ étapes 1 à 29 par l'API et le web ; 30 (coupure d'Internet) non testée ; à refaire sur téléphones |

Anomalies trouvées et corrigées (un commit chacune) :

| Problème constaté | Correction |
|---|---|
| Compilation : records de `PrevisionService` différents de leurs appels ; `EntrepotServiceTest` sans `MeteoService` | Records alignés ; mock ajouté |
| Service d'IA jamais utilisé (422) : le client Java envoyait un en-tête de passage HTTP/2 refusé par Uvicorn | Client HTTP/1.1 (+ test qui vérifie l'absence d'en-tête `Upgrade`) |
| Recalcul des scores de prospects : délai de 800 ms dépassé | Délai des traitements par lot |
| pandas 3 : `dayofweek` déprécié | `day_of_week` |
| Supervision du dispatch 31,7 s ; forcer un coursier bloquait | Ne relire que les lots encore actifs : 0,2 s |
| Prévisions 18 s, KPI Pilote 6,9 s, jeu de demande 17,8 s, import de prospects lent | Projection légère des commandes : 1,4 s / 0,3 s / 0,65 s / 8 s pour 200 lignes |
| Écran Prévisions « Serveur injoignable » : deux calculs d'IA identiques en parallèle > 10 s | Un seul calcul par jour partagé (60 s) |
| `GET /api/livraisons` : 48 s, 12 Mo (tout l'historique) ; Tour de contrôle, Commandes et Suivi en direct en échec | 7 derniers jours + commandes en cours, relations chargées d'un coup : 0,3 s |
| Liste des commandes du partenaire 4,2 s ; échecs 2,5 s | 50 dernières terminées : 0,4 s ; graphe d'entités : 0,1 s |
| Swagger : schémas homonymes écrasés (`DecisionRequest`, `Scenario`…) | Noms de schémas distincts |
| Données : aucun coursier en ligne (pas d'alerte de couverture, pas d'offre à Karim) ; toutes les semaines déjà clôturées | Générateur : coursiers en ligne au départ ; dernière semaine laissée à clôturer |
| `demarrer-tout.bat` prenait Node 20 (Expo SDK 58 refuse) et chargeait les données Sprint 2 sur la base simulée | Choix de Node ≥ 22.13 ; `SPRINT2_DONNEES_DEMO=false` sur MySQL 3307 |

Limites connues : l'export `GET /api/admin/entrepot/jeu-eta` prend ~20 s (outil hors ligne pour les notebooks) ;
le réentraînement de l'étape 26 remplace le modèle de demande (recopier celui du zip) ; les versions de correctif
d'Expo signalées par `expo install --check` n'ont pas été montées.

## Decisions

| Date | Decision | Impact |
|---|---|---|
| 2026-11-03 | **Database stays MySQL** (no PostgreSQL/PostGIS, unlike spec §4.2). | Zones keep JTS + WKT. MySQL **8+** is required: MAMP's 5.7 is not enough for Hibernate 7 and `sprint2-mysql.sql`. |
| 2026-11-03 | **Payment is cash on delivery only.** Stripe card payment is out of scope. | Remove the Stripe code and the old card/depot order flow (see `ASSESSMENT.md` §4.3). |
| 2026-11-03 | ~~The partner interface moves to a responsive web app.~~ **Revised the same day: the partner stays in the mobile app for now** (inside `mobile-client`, as today). | No new front-end. Sprint 2 bis partner stories are built in the mobile app. The spec's "web + tablet" partner interface can be revisited later. The backend `/api/partenaire/**` endpoints don't depend on this choice. |
| 2026-11-03 | **The 2-minute order expiry is not needed.** | US-2B3 is descoped. Acceptance criterion 1 is reduced to "client can place a COD order". |
| 2026-11-03 | **Security findings are handled last**, after the functional sprints. | Tracked in `ASSESSMENT.md` §4.1. Not part of the next sprint. |
| 2026-11-04 | **Product options (US-202) are not implemented for now.** | US-202 is accepted as products + prices + availability. |
| 2026-12-02 | **Redis facultatif, avec repli.** | MySQL reste la source de vérité ; Redis sert aux positions GEO, au cache BI et au limiteur ([REDIS.md](REDIS.md)). |
| 2026-12-02 | **Pas de backend dans Docker.** | Docker Compose ne lance que MySQL, Redis et le service d'IA ; le backend se lance avec `demarrer-tout.bat`. |
| 2026-12-02 | **Lanceur « tout Docker » en plus** (`lancer-docker.bat`, `docker-compose.complet.yml`). | Pour un PC sans Java/Node/Python : backend, web et Expo en conteneurs, base simulée préparée si vide. Le mode de développement ne change pas. |
| 2026-12-02 | **Données de démonstration simulées.** | 120 jours générés (`outils/donnees/`), présentés comme tels à la soutenance. |
| 2026-12-02 | **Reportés après la soutenance :** Flyway, intégration continue, recherche du catalogue en SQL. | `ddl-auto=update` conservé. |

## Overview

| Sprint | Theme | US | Pts | Status | Done pts (est.) |
|---|---|---|---|---|---|
| 1 | Authentification, rôles et gestion des comptes | 9 | 42 | ✅ Done | 42 |
| 2 | Catalogue, zones et prise de commande | 9 | 44 | 🟡 Nearly done | ~39 |
| 2 bis | Interface partenaire et First Mile | 10 (1 descoped) | 43 (40 in scope) | ✅ Done (device pass pending) | 40 |
| 3 | Tracking temps réel et Last Mile | 8 | 42 | ✅ Done (live demo + device pass pending) | 42 |
| 4 | Dispatch IA par lots | 7 | 45 | ✅ Done (tests written, run pending) | 45 |
| 5 | Chaîne financière | 7 | 40 | ✅ Done (tests written, run pending) | 40 |
| 6 | Dashboard BI et notation | 8 | 42 | ⬜ **Next** | 0 |
| 7 | Échecs, litiges et pilote | 8 | 37 | ⬜ | 0 |
| 8 | Prospection automatisée et prévision de la demande | 6 | 37 | ⬜ | 0 |
| **Total** | | **72 (1 descoped)** | **372 (369 in scope)** | | **~248 (≈ 67 %)** |

Branch `sprint-5` (2026-11-17, from `sprint-4`): financial chain, 7 stories implemented with unit and HTTP tests; same pending test run as Sprint 4. Sprint 5 report: [`SPRINT5.md`](SPRINT5.md).

Branch `sprint-4` (2026-11-17): all 7 stories implemented with unit and HTTP tests, Python AI service in `ia/` (17 tests run). **`mvn test`, mobile typecheck/lint, Node tests and the web build still have to be run** (the code was written without access to Maven Central). Sprint 4 report: [`SPRINT4.md`](SPRINT4.md).

_Verification on branch `sprint-3` (2026-11-13): backend `mvn test` **106/106**, Node tests **67/67**, mobile typecheck ✅, mobile ESLint ✅, web build ✅. Not yet demoed on MySQL in the browser, no device pass. Sprint 3 report: [`SPRINT3.md`](SPRINT3.md)._

_Verification on branch `sprint-2bis` (2026-11-06): backend `mvn test` **77/77**, Node tests **49/49**, mobile typecheck ✅, mobile ESLint ✅, web build ✅. Runs locally on MySQL 8.4 (Docker); every Sprint 2 bis step demoed in the browser preview. Sprint 2 bis report: [`SPRINT2BIS.md`](SPRINT2BIS.md)._

_2026-11-03 baseline on `corrections`: 53/53 backend, 32/32 Node; client app opened on an iPhone through Expo Go._

---

## Sprint 1 — Authentification, rôles et gestion des comptes (42 pts) ✅

| ID | User story | Pts | Status | Notes / evidence |
|---|---|---|---|---|
| US-101 | Client signup with phone + OTP | 5 | ✅ 🧪 📱 | `AuthService`, `InscriptionOtp` (shared). No real SMS provider: codes only in the server log (demo mode). |
| US-102 | Secure login/logout, access + refresh token | 3 | ✅ 🧪 | Refresh rotation + reuse detection, logout revokes. Login rate limiting (5 per account, 30 per IP / 15 min, Redis or memory) and 15-minute access token since 2026-12-02 (`docs/SECURITE.md`). |
| US-103 | Roles CLIENT / PARTENAIRE / LIVREUR / ADMIN + sub-roles OPERATIONS / FINANCE | 8 | ✅ 🧪 | `UtilisateurDetailsService` authorities, route guards on web and mobile. |
| US-104 | Merchant submits their application | 5 | ✅ 🧪 | Partner application in the **client** app. Text fields only, no document upload. |
| US-105 | Responsable validates / refuses (reason) / asks for more on partner files | 5 | ✅ 🧪 | Web `/dossiers`. |
| US-106 | Courier application (identity, vehicle) + validation | 5 | ✅ 🧪 | Courier app `candidature.tsx`. No document upload. |
| US-107 | Password reset | 3 | ✅ 🧪 | 6-digit code, revokes refresh tokens. |
| US-108 | Audit log of sensitive actions | 3 | ✅ 🧪 | Paginated, filters. Visible to FINANCE. |
| US-109 | Suspend / reactivate an account with a recorded reason | 5 | ✅ 🧪 | Web `/comptes`. Takes effect immediately. |

Known limits carried forward: no real SMS/email gateway (`NotificationSender` only logs), no UI to create OPERATIONS/FINANCE responsables (API only), an OTP client cannot convert to partner/courier.

---

## Sprint 2 — Catalogue, zones et prise de commande (44 pts) 🟡

| ID | User story | Pts | Status | Notes / evidence |
|---|---|---|---|---|
| US-201 | Browse open partners serving my address (category filter, search) | 5 | ✅ 🧪 📱 | `CatalogueService.rechercher`. Filtering happens in memory after `findAll()`, which won't scale. |
| US-202 | View a partner's catalogue (products, prices, **options**) | 3 | 🟡 🧪 | Products, prices and availability are done. **Product options are not implemented** (no model). No product photo or description. |
| US-203 | Partner manages catalogue (create, edit, mark unavailable) | 8 | ✅ 🧪 | Currently **only in the client mobile app** (`mobile-client/src/app/catalogue-partenaire.tsx` → `composants/CataloguePartenaire.tsx`, React Native). There's no web version, and it **stays in the mobile app** (decision 2026-11-03). No delete or photo. |
| US-204 | Single-partner cart (quantities, notes) | 5 | ✅ 🧪 | Enforced server-side as well. The cart lives in memory only and is lost when the app restarts. |
| US-205 | Save a geolocated delivery address | 5 | ✅ 🧪 | Up to 20 addresses, Leaflet map + GPS. |
| US-206 | See delivery fee + total before confirming | 5 | ✅ 🧪 | Server quote with a SHA-256 fingerprint, fee taken from the zone. |
| US-207 | Confirm a COD order with anti-abuse checks | 5 | ✅ 🧪 | Idempotency key, min/max, 3 active orders max, 30 s interval, pessimistic locks. Status `PENDING_PARTNER`. |
| US-208 | Draw zones (polygons, **adjacent zones**, partner coverage) + fee per zone | 5 | ✅ 🧪 | Polygon CRUD, fees and overlap checks (JTS, stored as WKT). Adjacent zones are derived from shared borders (`ZoneService.voisinages`) and used by Sprint 4 batching and overflow. A partner serves only its own zone. |
| US-209 | Order history | 3 | ✅ 🧪 📱 | `GET /livraisons/mes`, enriched detail. |

### To close Sprint 2

**Missing scope (from the backlog):**
- [x] ~~**US-202, product options**~~: **not implemented for now** (decision 2026-11-04). US-202 is accepted without options and can be revisited later.
- [x] **US-208, adjacent zones:** computed from the shared borders (`ZoneService.voisinages`), shown on the zones page and used by Sprint 4 batching and overflow.

**Clean-up (decided 2026-11-03, COD only):**
- [x] Remove Stripe and the old depot/slot order flow: groups A and the mobile part of B done in Sprint 2 bis step 0. **Left:** group C (entity fields + migration).
- [ ] Remove the leftover fields from the responsable order detail (Type / Créneau / Distance / Supplément immédiat).

**Small gaps worth closing in the same pass:**
- [ ] US-201: category is a free-text field that must match exactly. Replace it with chips built from the categories of the open partners.
- [ ] US-203: no product delete. A soft delete (hide) is enough, so frozen order lines stay intact.
- [ ] US-204: the cart is lost when the app restarts. Optionally persist it per account with AsyncStorage.

**Verification:**
- [x] Database on MySQL **8** (Docker `mysql:8.4` on port 3307, see README).
- [ ] Run `backend/migrations/sprint2-mysql.sql` on a copy (it has never been run).
- [ ] Device pass of the full flow on Android + iOS (Expo Go): partner opens shop → client orders → responsable sees the order.
- [ ] Full test suite green + sprint review with the PO.

### What users can do once Sprint 2 is closed

| Who | Where | Can do |
|---|---|---|
| **Client** | `mobile-client` app | Sign up with phone + SMS code, log in/out, reset password. Save up to 20 delivery addresses (map pin or GPS). Browse the **open** partners that serve the chosen address, filtered by category and name. Open a partner's catalogue (prices, availability, options if kept). Build a single-partner cart with quantities and notes. See items + zone delivery fee + total before confirming. Place a **cash-on-delivery** order (anti-abuse limits apply). See order history and order detail. Apply to become a partner (with a separate account). |
| **Partner** | `mobile-client` app (partner screens) | Submit an application (shop, category, address/GPS, tax number), follow it and correct it when asked. Once validated: create/edit products, set prices and availability (and options if kept), open or close the shop. A shop outside every zone can't open. |
| **Courier** | `mobile-livreur` app | Apply (identity, declared vehicle), follow and correct the application. Once validated: log in, see the vehicle assigned by the Responsable and the profile. |
| **Responsable: main admin / OPERATIONS** | `web-responsable` | Review partner and courier applications (validate / refuse with reason / ask for more). Suspend or reactivate any account with a reason. Draw zones on the map and set their delivery fees (and see adjacent zones). See all orders with filters and detail. Manage couriers and vehicles and assign vehicles. Read the audit log. The main admin can create OPERATIONS/FINANCE accounts through the API (there's no screen for it). |
| **Responsable: FINANCE** | `web-responsable` | Read the audit log only, for now. |

**What still doesn't happen after Sprint 2** (this is Sprint 2 bis and later): the partner **doesn't see or answer incoming orders**, so every order stays "En attente du partenaire". There's no client cancellation, no courier mission, pickup or delivery, no tracking, and no real SMS (codes appear in the server log in demo mode).
---

## Sprint 2 bis — Interface partenaire et First Mile (43 pts, 40 in scope) ✅

All partner stories are built in the **mobile app** (partner screens inside `mobile-client`, decision 2026-11-03). Branch `sprint-2bis`, one commit per step. Full report, API contracts and limits: [`SPRINT2BIS.md`](SPRINT2BIS.md). 📱 = device pass still to do for the whole sprint.

| ID | User story | Pts | Status | Prerequisites / notes |
|---|---|---|---|---|
| US-2B1 | Partner gets new orders in real time (notification, sound ~~, 2-min countdown~~) | 5 | ✅ 🧪 📱 | Partner tabs + order list/detail/history; STOMP WebSocket `/ws` with JWT; banner + sound (`expo-audio`) while the app is open. **Background push** (app closed) moves to US-304, Sprint 3. |
| US-2B2 | Partner accepts / refuses (reason, incl. out of stock) | 5 | ✅ 🧪 | `CommandeWorkflow` state machine + `HistoriqueStatut`. Accept with prep time; refuse with RUPTURE / FERMETURE / TROP_DE_COMMANDES / AUTRE (+comment). |
| US-2B3 | ~~Order auto-expires after 2 min with no answer~~ | 3 | ➖ | **Descoped 2026-11-03.** An unanswered order stays `PENDING_PARTNER` until the partner answers, the client cancels (US-2B12) or the Responsable cancels (US-311). |
| US-2B4 | Partner sets / adjusts (max 2×) prep time, signals prep start | 3 | ✅ 🧪 | Client sees the updated ready time and a timeline. |
| US-2B5 | Partner signals the order is ready | 3 | ✅ 🧪 | Generates the pickup code and triggers courier assignment. |
| US-2B8 | Courier goes available / unavailable in authorised zones and receives pickup missions (simple assignment) | 8 | ✅ 🧪 📱 | GPS must be inside a zone in force. Assignment: main > secondary > temporary, then fewest missions, max 3; waiting orders assigned when a courier frees up. Replaced by AI dispatch in Sprint 4. |
| US-2B9 | Courier scans the parcel QR in store → `PICKED_UP` | 5 | ✅ 🧪 📱 | Status `RECUPEREE`. `expo-camera` scan or typed 6-char code; wrong code / other order's QR / other courier refused. No rate limit on wrong attempts yet (security pass). |
| US-2B10 | Partner generates and prints the parcel QR | 3 | ✅ 🧪 | Random single-use code (not signed, stored in clear for reprint). Label with QR, print/share via `expo-print`. |
| US-2B11 | Responsable assigns each courier a main zone, secondary zones and temporary assignments | 5 | ✅ 🧪 | `AffectationZone` + web "Zones" dialog in **Livreurs**, audited. |
| US-2B12 | Client cancels while `PENDING_PARTNER` or `ACCEPTED` | 3 | ✅ 🧪 | Free, optional reason; partner sees "Annulée par le client". |

---

## Sprint 3 — Tracking temps réel et Last Mile (42 pts) ✅

| ID | User story | Pts | Status | Notes / evidence |
|---|---|---|---|---|
| US-301 | Courier GPS sent during missions | 5 | ✅ 🧪 | Every 10 s / 25 m while a mission is open; accuracy > 150 m or speed > 150 km/h rejected; track stored only during missions. Foreground only (background GPS needs a development build). Demo: simulated route. |
| US-302 | Client follows the courier live on a map + status | 8 | ✅ 🧪 | STOMP `/user/queue/positions`, courier shown only once the parcel is on board; `A_PROXIMITE` at 300 m, once. |
| US-303 | Rule-based ETA (prep time + distance ÷ zone average speed) | 3 | ✅ 🧪 | Haversine × 1.3, 2 min at the shop, zone speed editable in the back-office (default 20 km/h). |
| US-304 | Notification on every status change | 5 | ✅ 🧪 | Inbox + live banner + Expo push. Push off by default and needs an EAS development build; no inbox screen in the app yet. |
| US-305 | Single-use dynamic client QR | 5 | ✅ 🧪 | HMAC-signed, 2 min, only the latest valid, consumed by the handover. |
| US-306 | Courier confirms the exact cash amount (gap must be justified), scans the client QR → `DELIVERED` | 8 | ✅ 🧪 | Status `LIVREE`, payment `ENCAISSE`; amount, gap, reason and mode recorded. |
| US-310 | 6-digit SMS fallback code | 3 | ✅ 🧪 | Sent at pickup (email if no phone); BCrypt, 5 attempts; resend after 1 min, 4 sends max. Demo: code in the server log. |
| US-311 | Responsable cancels / manually validates a pickup or handover, with recorded reason | 5 | ✅ 🧪 | OPERATIONS; reason required; history + audit; client told who cancelled and why. Web order detail shows the timeline. |

## Sprint 4 — Dispatch IA par lots (45 pts) ✅

Branch `sprint-4`. 🧪* = unit and HTTP tests written, to be run (`mvnw test`). Report: [`SPRINT4.md`](SPRINT4.md).

| ID | User story | Pts | Status | Notes / evidence |
|---|---|---|---|---|
| US-401 | Event history into the data warehouse (statuses, GPS, prep, offers, zones) | 3 | ✅ 🧪* | `EvenementEntrepot` (after commit, own transaction); GPS stays in `position_livreur`; `/api/admin/entrepot/export` adds traces and zones with neighbours. |
| US-402 | Auto-assign by proximity / load / availability / zones | 8 | ✅ 🧪* | `ChoixLivreur` score; secondary zone penalised; overflow to adjacent zones flagged *hors zone*; alert after 10 min without courier. |
| US-403 | Batch 2–3 nearby pickups (same or adjacent zones) | 8 | ✅ 🧪* | Rules: `RegroupementLots`; AI: Clarke–Wright savings in `ia/`. Zone adjacency comes from the shared-border rule of `ZoneService` (closes the US-208 gap). |
| US-404 | Optimise pickup/drop order under a max in-vehicle time | 8 | ✅ 🧪* | Exhaustive search (≤ 3 orders), 35 min on board max; same results in Java and Python. OR-Tools left for larger batches. |
| US-405 | Courier accepts/refuses a batch offer with a time limit, re-offer on refusal | 5 | ✅ 🧪* 📱 | 60 s countdown in the courier app; refusal / expiry / unavailability → next courier, never the same one. |
| US-406 | AI ETA + promised time frozen at acceptance | 8 | ✅ 🧪* | Promise at partner acceptance (AI or punctuality rule + 15 % margin); live ETA along the batch route. Model trained on simulated data until real history exists. |
| US-407 | Responsable supervises dispatch live, forces an assignment | 5 | ✅ 🧪* | Back-office *Dispatch* page (10 s refresh), forced assignment audited `AFFECTATION_FORCEE`, manual cycle. |

## Sprint 5 — Chaîne financière (40 pts) ✅

Branch `sprint-5`. 🧪* = unit and HTTP tests written, to be run. Report: [`SPRINT5.md`](SPRINT5.md).

| ID | User story | Pts | Status | Notes / evidence |
|---|---|---|---|---|
| US-501 | Auto commission (12 % default) + partner net at delivery | 5 | ✅ 🧪* | Booked in the handover transaction, once per order (`FinanceCommande` unique). Delivery fees stay with the platform. |
| US-502 | Commission rates global / category / partner (most specific wins) | 3 | ✅ 🧪* | Rate frozen on each delivered order; changes audited. |
| US-503 | Immutable financial ledger per order | 8 | ✅ 🧪* | `EcritureLedger` (`@Immutable`): GMV, commission, net, fees, cash, pay, gaps, deposits, payouts, payments; compensation/refund reserved for Sprint 7. |
| US-504 | Courier sees cash balance, collected orders, deposit receipts | 3 | ✅ 🧪* 📱 | *Caisse* tab in the courier app (also pending pay and weekly statements). |
| US-505 | FINANCE records the full cash deposit, receipt, reconciliation | 5 | ✅ 🧪* | Full deposit, gap only with a reason, receipt `RC-AAAA-NNNNNN`, idempotency key, lock per courier. |
| US-506 | Weekly closing with payout statement per partner (reconciled cash only) | 8 | ✅ 🧪* | Finished weeks only, once per week, carry-over of unreconciled orders; payouts recorded, not executed. |
| US-512 | Pay scale per zone, pay per mission, weekly courier statement | 8 | ✅ 🧪* | Default 3 DT + 0.5 DT/km; pay frozen at delivery; statement per courier in each closing. |

## Sprint 6 — Dashboard BI et notation (42 pts) ⬜

| ID | User story | Pts | Status |
|---|---|---|---|
| US-507 | BI Finance dashboard | 8 | ⬜ |
| US-508 | BI Operations dashboard (heatmap, zone coverage, batching gains) | 8 | ⬜ |
| US-514 | Configurable alert thresholds in the cockpit | 5 | ⬜ |
| US-509 | BI Partners dashboard | 5 | ⬜ |
| US-510 | BI Couriers & Zones dashboard | 5 | ⬜ |
| US-511 | Courier/partner rate the client / courier | 3 | ⬜ |
| US-309 | Client rates partner + courier | 3 | ⬜ |
| US-2B7 | Partner sales dashboard | 5 | ⬜ |

## Sprint 7 — Échecs, litiges et pilote (37 pts) ⬜

| ID | User story | Pts | Status |
|---|---|---|---|
| US-308 | Courier declares a failed delivery with a reason | 5 | ⬜ |
| US-312 | Responsable decides re-delivery / return / loss + financial policy | 5 | ⬜ |
| US-516 | Client opens a claim after delivery | 3 | ⬜ |
| US-517 | Responsable handles the dispute, refund + who bears the cost | 5 | ⬜ |
| US-2B6 | Partner opening hours + pause ~~(incl. auto-pause after repeated expiries)~~ | 3 | ⬜ (only a manual `ouvert` flag exists; with no expiry, there's no auto-pause trigger. Unanswered or refused orders could replace it if wanted.) |
| US-307 | Courier guided to the store then to the client | 3 | ⬜ |
| US-518 | Simulator + batches vs single dispatch comparison | 8 | ⬜ |
| US-519 | Pilot on 1–3 zones, KPI supervision, recalibration | 5 | ⬜ |

## Sprint 8 — Prospection automatisée et prévision de la demande (37 pts) ⬜

| ID | User story | Pts | Status |
|---|---|---|---|
| US-801 | Collect prospective merchants per zone from authorised sources (OSM/Overpass) | 8 | ⬜ |
| US-802 | AI prospect potential score | 8 | ⬜ |
| US-803 | Prioritised prospect list + status follow-up | 5 | ⬜ |
| US-804 | Order forecast per zone × time slot | 8 | ⬜ |
| US-805 | Forecast vs available couriers, under-coverage alert, reinforcement suggestion | 5 | ⬜ |
| US-806 | Evaluate / retrain both models (precision; MAE, WAPE) | 3 | ⬜ |

---

## Global acceptance criteria (spec §7.2)

| # | Criterion | Status |
|---|---|---|
| 1 | Client can place a COD order ~~; it expires at 2 min without a partner answer~~ | ✅ (expiry descoped 2026-11-03) |
| 2 | Accepted order auto-assigned to an authorised courier, in a batch of 2–3 when possible | ✅ Sprint 4 batch dispatch (tests to run) |
| 3 | Live tracking + updated ETA + promised time | ✅ Sprint 3 tracking + Sprint 4 promise frozen at acceptance |
| 4 | Delivery validated only after amount confirmation + valid QR (or fallback code) | ⬜ |
| 5 | Cash traced per courier and reconcilable | ✅ Sprint 5 (tests to run) |
| 6 | Weekly closing produces partner payout + courier pay statements | ✅ Sprint 5 (tests to run) |
| 7 | Failed delivery declared with a reason and resolved by the Responsable | ⬜ |
| 8 | BI dashboard with financial, operational and performance indicators | ⬜ |
| 9 | Prospection model gives a scored merchant list with status tracking | ⬜ |
| 10 | Forecast per zone × slot with an under-coverage alert | ⬜ |

## Schedule check

3 sprints (6 → 8, **116 pts**) remain, about 6 weeks at 2 weeks per sprint. The team's capacity is 40–45 pts, which roughly matches the plan. The Python AI service now exists (`ia/`, Sprint 4); Sprint 8 adds the prospection and demand-forecast models to it. See `docs/ASSESSMENT.md` for risks and recommendations.

## Change log

| Date | Change |
|---|---|
| 2026-11-03 | File created from the spec + review of branch `corrections` (`1962784`). |
| 2026-11-03 | Decisions recorded: MySQL kept, COD only, partner web app, US-2B3 descoped, security last. |
| 2026-11-03 | Partner decision revised: stays in the mobile app for now. |
| 2026-11-06 | Sprint 2 bis done on branch `sprint-2bis` (9 US, 40 pts), report in `SPRINT2BIS.md`. Device pass pending. |
| 2026-11-06 | Added `SPRINT_PLAN.md`: the general structure every sprint follows (plan template, steps, checks, commits, docs). |
| 2026-11-13 | Sprint 3 done on branch `sprint-3` (8 US, 42 pts), report in `SPRINT3.md`. Live MySQL demo and device pass pending. |
| 2026-11-17 | Sprint 4 done on branch `sprint-4` (7 US, 45 pts), report in `SPRINT4.md`; AI service in `ia/`. Test run pending (no Maven access when written). US-208 adjacency closed. |
| 2026-11-17 | Sprint 5 done on branch `sprint-5` (7 US, 40 pts), report in `SPRINT5.md`. Test run pending. |
| 2026-12-02 | `soutenance-finale` : tout compilé et testé (backend 463 tests), base simulée rechargée, parcours de soutenance rejoué, anomalies corrigées (voir la section du haut). |
| 2026-12-03 | Page d'accueil publique `/` avant connexion (`web-responsable/src/pages/Vitrine.tsx`) : service, commerçants, livreurs et recrutement, applications, à propos, contact (mailto) ; chiffres présentés comme simulés. `demarrer-tout.bat` : détection de Java 25 par `JAVA_HOME` corrigée. |
| 2026-12-05 | **Prospection automatique** : découverte hebdomadaire des commerces sur OpenStreetMap (Overpass) avec tri des doublons et des partenaires, score sans clic (après découverte, après import, chaque nuit ; tout ou rien), rattrapage au démarrage ; carte « Dernière découverte » (icône IA, nouveaux commerces en violet, filtre). Concurrents proches comptés à 500 m comme le contrat IA. Tableaux Prévisions et Prospection restylés, pagination. Fiche d'un commerce suggéré (contact OpenStreetMap, raisons du score, carte à 500 m). Détails : `docs/SPRINT8.md`. |
| 2026-12-07 | **Invitation par email** (branche `prospection-email`) : bloc « À contacter en priorité » (score ≥ 80), onglet Email de la fiche, texte proposé par Gemini (offre gratuite) ou email standard, modifiable, confirmation avant de quitter, envoi SMTP avec mode démonstration par défaut (tout part au responsable), historique et audit `PROSPECT_INVITE`. Chez Amira ouvre à 8 h dans la base de démonstration. |
