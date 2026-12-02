# Soutenance FleetPulse : plan, démonstration et liste de contrôle

Ce document sert à préparer la soutenance : **ce qu’on dit** (§1), **ce qu’on montre** (§2), **ce qu’on vérifie
avant** (§3), **le parcours de test fonctionnel complet** (§4), **les questions probables** (§5) et **le plan B** (§6).

> Règle d’honnêteté, à respecter partout : les tableaux de bord et les métriques des modèles viennent d’un
> **historique simulé de 120 jours** (`outils/donnees/`). On le dit dès la première minute de la démonstration.

---

## 1. Plan de présentation (20 minutes + questions)

| # | Durée | Diapositive | Message clé (une phrase) | Support |
|---|---|---|---|---|
| 1 | 0:30 | Titre, équipe, encadrant | — | logo, noms |
| 2 | 1:30 | **Le problème** | À Tunis, un commerce de quartier perd des ventes faute de livraison fiable ; le livreur roule à vide, le client ne sait pas quand il sera livré, le cash se perd. | 3 chiffres du cahier des charges, une photo de rue |
| 3 | 1:00 | **La solution en une image** | Une plateforme, quatre interfaces : client, partenaire, coursier, responsable. | schéma des 4 acteurs autour du backend |
| 4 | 1:30 | **Périmètre livré** | 9 sprints, 72 user stories, dont 1 retirée du périmètre ; ce qui est fait, ce qui ne l’est pas. | tableau sprints (docs/SPRINT_TRACKING.md) |
| 5 | 2:00 | **Architecture** | Spring Boot + MySQL au centre ; Redis et l’IA en services **facultatifs** avec repli ; WebSocket pour le temps réel. | schéma : apps → API REST/STOMP → backend → MySQL / Redis / IA Python / Open-Meteo |
| 6 | 1:30 | **Le cycle d’une commande** | Commande → acceptation → préparation → lot → collecte par QR → suivi GPS → remise par QR ou code → encaissement → closing. | frise des statuts |
| 7 | **10:00** | **DÉMONSTRATION** (§2) | — | écran partagé + téléphones |
| 8 | 1:30 | **L’IA, honnêtement** | Trois modèles utiles et mesurés contre une règle simple : ETA (erreur ÷ 2), demande (fourchette à 80 %), prospection (AUC 0,73 contre 0,61). Une fuite de données trouvée et corrigée. | 1 graphique par modèle, issus des notebooks |
| 9 | 1:00 | **Redis : où, comment, pourquoi** | Positions GEO, compteurs anti-force brute, cache BI d’une minute ; MySQL reste la vérité ; Redis peut tomber sans casser l’application. | schéma du disjoncteur (docs/REDIS.md §3) |
| 10 | 1:00 | **Qualité** | Tests automatisés (backend, Python, file hors ligne), Swagger, sécurité (secrets hors dépôt, jeton 15 min, limiteur). | chiffres des tests du jour J |
| 11 | 1:00 | **Limites et suite** | Données simulées ; GPS en arrière-plan seulement en build natif ; pas de Flyway ni d’intégration continue ; pistes. | liste courte, assumée |
| 12 | 0:30 | Merci / questions | — | lien du dépôt |

Répartition conseillée : une personne présente (1–6, 8–12), une autre pilote la démonstration (7), une troisième
tient les téléphones. Répéter **deux fois en entier** avec chronomètre.

### Chiffres à avoir en tête (notebooks exécutés le 02/12/2026, scikit-learn 1.9.1, données simulées)

| Modèle | Référence | Modèle | Comment le dire |
|---|---|---|---|
| ETA totale (erreur moyenne, 1 577 commandes de contrôle) | règle actuelle 7,40 min | **3,59 min** ; trajet 6,69 → 2,41 min | « deux fois moins d’erreur, surtout sur le trajet » |
| Promesse client | marge fixe +15 % | marge calibrée de 3,7 min en moyenne, tenue **78,9 %** des fois (objectif 80 %) | « une promesse qu’on tient 8 fois sur 10, mesurée » |
| Demande (erreur par zone et par jour, 14 jours de contrôle) | moyenne habituelle 20,3 % | **18,1 %** | — |
| Demande, backtest 8 semaines | 21,5 % (jours fériés ou de pluie : 23,5 %) | **20,5 %** (jours fériés ou de pluie : **21,4 %**) | « le gain est là où ça compte : les jours atypiques » |
| Fourchette de demande | — | couvre 89,4 % des créneaux (prudente : visé 80 %) | « on préfère un renfort de trop qu’une commande en retard » |
| Prospection (208 prospects à l’issue connue) | règle AUC 0,61 · hasard 0,50 | **AUC 0,726** ; précision top-10 égale à la règle (0,6) | « il classe mieux l’ensemble ; sur les 10 premiers, pas encore mieux que la règle » |

À dire aussi : les 454 commerces à démarcher viennent d’OpenStreetMap (licence ODbL) ; toutes ces mesures sont faites sur
l’**historique simulé**, ce qui prouve la chaîne et la méthode, pas la performance en production.

---|---|---|---|
| ETA (minutes d’erreur) | règle actuelle ≈ 7,4 | ≈ 3,6 ; promesse tenue ≈ 80 % | « deux fois moins d’erreur, et une promesse calibrée » |
| Demande (erreur par zone et par jour) | moyenne habituelle ≈ 21 % | ≈ 20 %, ≈ 18 % les jours fériés/de pluie | « le gain est là où ça compte : les jours atypiques » |
| Prospection (AUC) | règle ≈ 0,61–0,63 | ≈ 0,69–0,73 | « il classe mieux les commerces à démarcher en premier » |

Ces valeurs viennent des données **simulées** ; remplacer par celles de `metriques_*.json` après l’entraînement.

---

## 2. Scénario de démonstration (10 minutes)

**Avant de commencer** : base chargée avec les données simulées (§3.3), Docker lancé, backend + web démarrés,
trois applications ouvertes (client, partenaire, coursier) sur deux téléphones ou sur le navigateur, onglets web
déjà connectés. Comptes (mot de passe = celui de l’admin, `admin12345` par défaut) :

| Rôle | Compte | Où |
|---|---|---|
| Responsable (admin) | `admin@fleetpulse.tn` | web http://localhost:5173 |
| Client | `client0001@demo.fleetpulse.tn` | app client (Expo, port 8081) |
| Partenaire | `chezamira@partenaire.fleetpulse.tn` | app client, mode partenaire (port 8082) |
| Coursier | `karim.bouaziz@livreur.fleetpulse.tn` | app coursier (port 8084) |

| Temps | Écran | Action | Ce qu’on dit |
|---|---|---|---|
| 0:00 | Web · Accueil | Montrer la pastille « Données simulées ». | « 120 jours simulés : 4 zones de Tunis, 25 commerces, 12 coursiers. » |
| 0:30 | App client | Choisir *Chez Amira*, 2 articles, adresse Tunis Centre, paiement à la livraison, commander. | Frais calculés par zone ; promesse d’heure. |
| 1:30 | App partenaire | La commande arrive en temps réel → *Accepter*, temps de préparation 10 min → *Prête*. | WebSocket ; QR imprimé sur le sac. |
| 2:30 | Web · Dispatch | La commande attend un coursier, le lot est proposé. | Lots de 1 à 3, ordre d’arrêts optimal. |
| 3:00 | App coursier | *Disponible* (position Tunis centre) → accepter l’offre → *Scanner le QR du colis*. | Contrôle de zone, preuve de collecte. |
| 3:45 | App coursier | Bouton *Simuler* le trajet. | (En vrai : GPS du téléphone, y compris en poche avec un build natif.) |
| 4:00 | App client | Carte qui avance, heure d’arrivée qui se met à jour, alerte « à proximité ». | Suivi temps réel, ETA de l’IA avec marge calibrée. |
| 4:45 | App client → coursier | Le client affiche son QR de remise ; le coursier le scanne, confirme le montant encaissé. | QR signé valable 2 min, ou code à 6 chiffres. |
| 5:30 | Web · Finance | Le cash de Karim apparaît ; **alerte cash > 500 DT** ; enregistrer un dépôt avec un petit écart. | Chaîne financière, rapprochement. |
| 6:15 | Web · Finance › Closing | Flèche ← → jusqu’à la semaine dernière, aperçu, montants par partenaire. | Aucun virement automatique : relevés. |
| 7:00 | Web · BI Finance | Onglets de métriques, bandes de pluie, pastille *Férié*, survol synchronisé avec les zones, cascade, chaleur. | « Les jours de pluie font +X % : la plateforme le voit. » |
| 8:00 | Web · Prévisions | Grille zone × heure, cases encadrées, renfort conseillé (haut de la fourchette). | Prévoir la moyenne = sous-effectif un créneau sur deux. |
| 8:45 | Web · Prospection | Importer `import_prospects_1.json` (OpenStreetMap), *Recalculer les scores*, tri par score. | Source déclarée, licence ODbL. |
| 9:15 | Terminal | `docker compose stop redis` → recharger BI Finance, se reconnecter : tout marche ; `GET /api/admin/infra` = `REPLI` ; `docker compose start redis`. | « Redis accélère, il n’est jamais indispensable. » |
| 9:50 | — | Conclure. | — |

**Si quelque chose bloque** pendant la démonstration : ne pas déboguer en direct ; passer à l’étape suivante et
montrer la capture correspondante (§6).

---

## 3. Liste de contrôle « prêt pour la démo »

Cocher dans l’ordre. **J-3** : tout ce qui demande du temps ou un téléchargement. **J-1** : répétition complète.
**Jour J, 1 h avant** : la section 3.10.

### 3.1 Code et dépôt

- [ ] Branche `soutenance-finale` à jour ; fusionnée (ou poussée) selon la décision de l’équipe.
- [ ] `git status` propre ; aucun secret versionné : `git grep -n "APP_JWT_SECRET=" -- ':!*.md'` ne renvoie rien de réel ; `.secrets/` et `.env` ignorés.
- [ ] Pas de fichier lourd versionné : ni `seed_fleetpulse.sql`, ni `export.json`, ni `*.joblib` (`git ls-files | grep -E "seed|export.json|joblib"`).

### 3.2 Backend (Java 25, Spring Boot 4)

- [ ] `cd backend && mvn -q test` : **tous les tests passent** (le code des étapes 1 à 5 a été écrit sans compilation locale ; c’est la première vérification à faire).
- [ ] `mvn -DskipTests package` produit le jar.
- [ ] Démarrage sans erreur ; journal : pas d’exception au démarrage ; `Started … in N s`.
- [ ] `APP_JWT_SECRET` défini (sinon le backend refuse de démarrer — normal) ; `demarrer-tout.bat` le crée dans `.secrets/jwt.txt`.
- [ ] Swagger : http://localhost:8083/swagger-ui.html s’ouvre ; connexion admin ; 2 routes testées.
- [ ] Dans Swagger (connecté admin), `GET /api/admin/infra` → Redis `ACTIF`, IA `configure: true`, météo `active: true` (ou repli assumé).

### 3.3 Base de données (MySQL 8.4 via Docker)

- [ ] `docker compose down -v && docker compose up -d mysql redis` (base neuve).
- [ ] Backend démarré **une fois** avec `SPRINT2_DONNEES_DEMO=false`, `SPRINT6_DONNEES_DEMO=false`, `SPRINT9_DONNEES_DEMO=false`, puis arrêté.
- [ ] `cd outils/donnees && python3 generer_donnees.py --sortie sortie` (**la veille** : l’historique finit hier).
- [ ] Seed chargé : `docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/seed_fleetpulse.sql`.
- [ ] `verifier_seed.sql` : chaque ligne `trouve = attendu` (dont les jours de pluie simulés).
- [ ] Le client de démonstration a une **adresse dans Tunis Centre** (à créer une fois dans l’app si besoin).
- [ ] Sauvegarde de la base prête : `docker compose exec mysql mysqldump -uroot -pfleetpulse livraison > sauvegarde_demo.sql` (pour revenir en 1 minute après une répétition).

### 3.4 Redis

- [ ] `docker compose ps` : `redis` **healthy**.
- [ ] `docker compose exec redis redis-cli PING` → `PONG`.
- [ ] Après une position de coursier : `GEOPOS fp:livreurs:positions <id>` renvoie des coordonnées.
- [ ] Après ouverture de BI Finance : `TTL fp:bi:finance:graphes:56:<date>` ≤ 60.
- [ ] Trois mauvais mots de passe → `ZCARD fp:connexion:id:<email>` = 3 ; 5 → message « Réessayez dans … minutes ».
- [ ] Scénario panne répété une fois (docs/REDIS.md §5).

### 3.5 Service d’IA

- [ ] Les trois notebooks exécutés sur `export.json` (Colab ou Kaggle) ; `modele_*.joblib` copiés dans `ia/modeles/`.
- [ ] Version de scikit-learn identique à l’entraînement (`SKLEARN_VERSION=… docker compose build ia`).
- [ ] `docker compose up -d ia` ; `curl http://localhost:8090/sante` → versions `gbr` / `logistique` et métriques (pas « simulé »).
- [ ] `cd ia && python -m unittest discover -s tests` : OK.
- [ ] Web · Prévisions : source « Modèle d’IA (gbr) » ; Prospection : scores recalculés.
- [ ] Sans réseau Internet, la pluie vaut 0 hors des jours simulés : **normal**, le dire si on le demande.

### 3.6 Web responsable

- [ ] `cd web-responsable && npm install && npm run typecheck && npm run build` sans erreur.
- [ ] `npm run lint` sans erreur.
- [ ] Pages ouvertes une à une sans erreur dans la console : Accueil, Commandes, Dispatch, Suivi, Quartier, Échecs, Finance (4 onglets), BI ×4, Prévisions, Prospection, Simulateur, Zones, Livreurs, Véhicules, Comptes, Audit.
- [ ] BI Finance : 7 jours / 4 / 8 semaines, Jour/Semaine, Tableau, survol ; montants au format « 12 345 DT ».
- [ ] Affichage à 1366 × 768 (vidéoprojecteur) vérifié ; zoom du navigateur à 90 % si besoin.

### 3.7 Applications mobiles

- [ ] `cd mobile && npm install` (nouvelle dépendance `expo-task-manager`).
- [ ] `npm run typecheck` et `npm run lint` sans erreur ; `npm test -w @fleetpulse/shared` → 6 tests OK.
- [ ] PC et téléphones **sur le même Wi-Fi** (pas un réseau invité qui isole les appareils) ; sinon partage de connexion du téléphone vers le PC.
- [ ] Pare-feu Windows : ports 8081, 8082, 8084 (Expo) et 8083 (backend) autorisés sur le réseau privé.
- [ ] Expo Go à jour sur les téléphones (SDK 58) ; QR scannés ; les trois apps se connectent (`EXPO_PUBLIC_API_URL` si l’IP n’est pas détectée).
- [ ] Coursier : localisation autorisée ; bouton *Simuler* visible (mode démonstration).
- [ ] Hors ligne testé une fois : mode avion → scan → « Scan enregistré sans réseau » → retour réseau → mission « Récupérée ».
- [ ] (Facultatif) build de développement Android pour montrer le GPS en arrière-plan : `npx expo run:android`.
- [ ] Batterie des téléphones > 80 %, luminosité au maximum, notifications des autres apps coupées.

### 3.8 Démonstration et présentation

- [ ] Diapositives terminées (§1), chiffres réels des notebooks reportés.
- [ ] Deux répétitions chronométrées, démo comprise (≤ 10 min).
- [ ] **Vidéo de secours** de la démo complète enregistrée (OBS ou enregistreur Windows `Win + Alt + R`).
- [ ] Captures de secours de chaque étape dans un dossier sur le bureau (BI Finance : `web-responsable/screenshots/bi-finance-v2/`).
- [ ] Onglets ouverts dans l’ordre de la démo ; terminal prêt avec `docker compose stop redis` tapé (sans Entrée).

### 3.9 Matériel et salle

- [ ] PC branché sur secteur, mise en veille désactivée, notifications coupées (mode concentration).
- [ ] Adaptateur HDMI / USB-C testé sur le vidéoprojecteur (ou un écran externe).
- [ ] Partage d’écran du téléphone sur le PC (scrcpy pour Android, ou caméra de bureau) si la salle est grande.
- [ ] Clé USB : diapositives (PDF), vidéo de secours, sauvegarde de la base.

### 3.10 Jour J, une heure avant

- [ ] `docker compose up -d` → `docker compose ps` : 3 services *healthy / running*.
- [ ] Restaurer la base si une répétition l’a modifiée (`mysql … < sauvegarde_demo.sql`).
- [ ] `demarrer-tout.bat` : lignes « MySQL OK (3307) », « Redis OK », « IA http://localhost:8090 », « Backend OK ».
- [ ] `GET /api/admin/infra` → tout vert.
- [ ] Une commande test de bout en bout (§4, étapes 1 à 12), **puis restaurer la base**.
- [ ] Téléphones connectés aux trois apps, écrans de départ ouverts.

---

## 4. Parcours de test fonctionnel complet

À dérouler à J-1 sur la base simulée. Chaque ligne a un résultat attendu vérifiable ; noter ✅ / ❌ et la cause.

| # | Acteur · interface | Action | Résultat attendu |
|---|---|---|---|
| **Comptes** | | | |
| 1 | Client · app | Inscription par téléphone : code OTP lu dans le journal du backend (mode démo). | Compte créé, connecté. |
| 2 | Responsable · web | Comptes : valider un dossier partenaire en attente ; refuser un autre **avec motif**. | Statuts mis à jour ; entrée dans l’Audit. |
| 3 | Tous | Cinq mauvais mots de passe sur le même compte. | 6ᵉ essai refusé (429) avec « Réessayez dans … minutes ». |
| 4 | Client | Laisser l’app ouverte plus de 15 minutes puis agir. | Le jeton est renouvelé sans déconnexion visible. |
| **Commande** | | | |
| 5 | Client | Catalogue Chez Amira → panier → adresse Tunis Centre → paiement à la livraison. | Frais de la zone affichés ; commande « En attente du partenaire ». |
| 6 | Client | Adresse hors zone. | Refus clair « adresse hors couverture ». |
| 7 | Partenaire · app | Accepter, saisir 10 min, puis *Prête*. | Statut en temps réel côté client et responsable. |
| 8 | Partenaire | Refuser une autre commande avec motif. | Client prévenu ; motif visible. |
| **Dispatch et livraison** | | | |
| 9 | Coursier · app | *Disponible* hors zone, puis en zone. | Refus hors zone ; acceptation en zone. |
| 10 | Coursier | Accepter l’offre ; scanner le QR du sac (ou code à 6 caractères). | Mission « Récupérée » ; code de remise envoyé au client. |
| 11 | Coursier | *Simuler* le trajet. | Client : carte en direct, ETA, « Le coursier arrive ». Web · Suivi : position. |
| 12 | Coursier | Scanner le QR du client, montant exact. | Commande « Livrée », paiement « Réglée au livreur ». |
| 13 | Coursier | Autre commande : montant différent **sans** motif, puis avec motif. | Refus sans motif ; accepté avec motif. |
| 14 | Coursier | Mode avion → scan de collecte → réseau rétabli. | « Scan enregistré sans réseau », puis mission « Récupérée » en ≤ 15 s, une seule fois (historique). |
| 15 | Coursier | Déclarer un échec (client absent). | Web · Échecs : à décider ; décision enregistrée. |
| 16 | Responsable · web | Dispatch : forcer un coursier avec motif. | Offre forcée, entrée d’audit. |
| 17 | Responsable | `GET /api/admin/dispatch/coursiers-proches?latitude=36.81&longitude=10.18` (Swagger). | Karim listé, `source: "redis"` (ou `mysql` sans Redis). |
| **Finance** | | | |
| 18 | Responsable FINANCE · web | Finance › Caisses : Karim > 500 DT en alerte. | Bandeau d’alerte cash. |
| 19 | Responsable | Enregistrer son dépôt avec 2 DT de manque et motif. | Reçu « ÉCART » ; écart visible dans BI Finance › Écarts. |
| 20 | Responsable | Closing : ← jusqu’à une semaine terminée, *Valider*. | Relevés par partenaire ; validation refusée une 2ᵉ fois. |
| 21 | Responsable | Réclamation client : rembourser partiellement. | Montant et imputation enregistrés. |
| **Pilotage, BI et IA** | | | |
| 22 | Responsable · web | BI Finance : périodes, Jour/Semaine, Tableau, survol. | Totaux cohérents entre onglets ; pluie et férié visibles. |
| 23 | Responsable | BI Opérations / Partenaires / Coursiers : période 30 jours. | Chiffres non nuls ; dates en JJ/MM/AAAA ; ⓘ lisibles. |
| 24 | Responsable | Prévisions. | Grille, source « Modèle d’IA » ; alertes avec renfort. |
| 25 | Responsable | Prospection : import JSON, recalcul, changement de statut (refus avec motif). | Prospects créés, classés, statut tracé. |
| 26 | Responsable | `POST /api/admin/ia/reentrainer/demande` (Swagger). | Métriques renvoyées, ou 422 si historique insuffisant (modèle conservé). |
| 27 | Partenaire · app | Mes ventes : 7 jours, toucher une barre. | Montant et nombre de commandes du jour ; une seule requête réseau. |
| **Robustesse** | | | |
| 28 | Terminal | `docker compose stop ia` puis une commande. | La commande passe normalement : promesse calculée par les règles Java ; Prévisions en « moyenne des 8 dernières semaines ». |
| 29 | Terminal | `docker compose stop redis` puis BI, connexion, coursiers proches. | Tout fonctionne ; `/api/admin/infra` = `REPLI`. |
| 30 | Terminal | Couper Internet. | Pluie = 0 hors jours simulés ; cartes en cache ou grises ; le reste fonctionne. |

---

## 5. Questions probables du jury (réponses courtes)

| Question | Réponse |
|---|---|
| Vos données sont-elles réelles ? | Non : historique simulé de 120 jours, généré avec des effets connus (pluie, fériés) ; c’est ce qui permet de **vérifier** que les modèles les retrouvent. Le code d’export et d’entraînement est prêt pour des données réelles. |
| Pourquoi Redis si MySQL suffit ? | MySQL garde la vérité ; Redis prend ce qui est éphémère et très lu : index géographique des coursiers, compteurs anti-force brute partagés, cache BI. Il est facultatif, avec disjoncteur et repli. |
| Que se passe-t-il si l’IA tombe ? | Le backend valide chaque réponse et applique ses règles Java (ETA à +15 %, moyenne historique, score par règle). L’écran indique la source. |
| Comment évitez-vous la double remise hors ligne ? | Une action n’est retirée qu’après réponse, un seul rejeu à la fois, et le serveur ignore un rejeu (mission déjà collectée ou livrée). Testé. |
| Comment est calculée l’heure promise ? | Préparation prédite + collecte + trajet prédit + marge calibrée pour être tenue 8 fois sur 10 (conformal), arrondie aux 5 minutes. |
| Pourquoi pas PostgreSQL/PostGIS ? | Décision du 03/11 : MySQL 8 + JTS pour les zones ; l’index géographique temps réel est dans Redis. |
| Sécurité ? | JWT 15 min + rafraîchissement avec détection de réutilisation, secrets hors dépôt, limiteur, rôles par route, audit des actions sensibles, QR de remise signés HMAC et expirant en 2 min. |
| Le GPS marche-t-il téléphone en poche ? | Oui avec un build natif (tâche système et service de premier plan Android) ; Expo Go ne le permet pas, l’app bascule alors au premier plan et l’indique. |
| Qu’auriez-vous fait avec plus de temps ? | Flyway, intégration continue, données réelles d’un pilote, Pub/Sub Redis pour plusieurs instances, build natif publié. |

---

## 6. Plan B

| Incident | Réaction immédiate |
|---|---|
| Le backend ne démarre pas | Lancer la **vidéo de secours** ; expliquer l’architecture sur le schéma. |
| Téléphones non connectés (Wi-Fi) | Ouvrir les apps dans le navigateur (`npm run web` dans `mobile-client` / `mobile-livreur`) ; mode démo et *Simuler*. |
| Docker indisponible | MySQL local (WAMP, port 3306) + base restaurée ; Redis et IA absents : le dire, montrer le repli. |
| Une étape échoue en direct | Ne pas déboguer : capture de l’étape, puis étape suivante. |
| Vidéoprojecteur | PDF des diapositives sur clé USB, démo sur l’écran du PC tourné vers le jury. |
