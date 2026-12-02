# CLAUDE.md — FleetPulse (livraison), fin de projet

Contexte de reprise pour Claude Code. Objectif de cette session : **faire tourner toute l'application en local,
corriger ce qui casse, et la rendre prête pour la soutenance**. Le document de référence est
[docs/SOUTENANCE.md](docs/SOUTENANCE.md) (plan, démo, liste de contrôle, parcours de test en 30 étapes).

## Règles de travail

- Branche : `soutenance-finale` (poussée sur `origin`). Travailler dessus ; un commit par correction logique,
  messages en français. Ne pas pousser ni fusionner sans accord explicite de l'utilisateur.
- Documentation et textes d'interface **en français**. L'utilisateur comprend mieux le français.
- **Jamais de secret dans le dépôt** : `APP_JWT_SECRET` vient de l'environnement ou de `.secrets/jwt.txt` (ignoré).
- **Données simulées** : la base de démo et les métriques des modèles viennent d'un historique **simulé** de 120 jours
  (`outils/donnees/`). Toujours le présenter comme tel. Ne pas versionner `seed_fleetpulse.sql`, `export.json`, `*.joblib`.
- **Pas de backend dans Docker** (décision de l'utilisateur) : Docker Compose ne lance que MySQL, Redis et l'IA.
  Exception demandée le 02/12 : `lancer-docker.bat` + `docker-compose.complet.yml` mettent tout en conteneurs pour un PC
  qui n'a que Docker ; `docker-compose.yml` seul reste le mode de développement (docs/DOCKER.md).
- Designs BI Finance **validés** par l'utilisateur : ne pas les redessiner (`web-responsable/src/bi/graphesFinance.ts`).
- Machine Windows ; scripts `.bat` en CRLF. Java 25, Node, Python 3.11+, Docker Desktop.

## Architecture (rappel)

| Dossier | Rôle | Lancer |
|---|---|---|
| `backend/` | Spring Boot 4 / Java 25 / Hibernate 7 / MySQL, port 8083, Swagger `/swagger-ui.html` | `mvn spring-boot:run` (via `demarrer-tout.bat`) |
| `web-responsable/` | React + Vite (responsable), port 5173 | `npm run dev` |
| `mobile/` | Expo SDK 58 : `mobile-client` (client + partenaire), `mobile-livreur`, `packages/shared` | `npm run client` / `partenaire` / `livreur` |
| `ia/` | FastAPI + scikit-learn 1.9.1, port 8090, modèles dans `ia/modeles/*.joblib` | `docker compose up -d ia` |
| `outils/donnees/` | Générateur de données simulées + seed MySQL | `python3 generer_donnees.py --sortie sortie` |
| `docker-compose.yml` | MySQL 8.4 (**3307**, root/`fleetpulse`), Redis 7.4 (6379), IA (8090) | `docker compose up -d` |

`demarrer-tout.bat` détecte MySQL 3307, Redis 6379 et l'IA 8090 et règle `DB_URL`, `APP_REDIS_ACTIF`, `APP_IA_URL`.
Compte admin : `admin@fleetpulse.tn` / `admin12345`. Comptes simulés : même mot de passe que l'admin
(`client0001@demo.fleetpulse.tn`, `chezamira@partenaire.fleetpulse.tn`, `karim.bouaziz@livreur.fleetpulse.tn`).

## Ce qui a été fait (commits de `soutenance-finale`)

0. Sécurité : secret JWT hors dépôt, jeton 15 min, limiteur de connexion (`docs/SECURITE.md`).
1. IA intégrée : modèles joblib, marge de promesse, fourchette de demande, pluie Open-Meteo (`MeteoService`), jours fériés,
   `partenairesOuverts`, import OSM dans Prospection. Notebooks `ia/notebooks/`, contrats `ia/CONTRATS.md`.
2. BI Finance : `GET /api/admin/finance/bi/graphes` + graphiques SVG validés ; table `meteo_jour` (journal de pluie).
3. Redis facultatif avec repli (positions GEO, cache BI 60 s, limiteur) + `docker-compose.yml` (`docs/REDIS.md`, `docs/DOCKER.md`).
4. Mobile coursier : GPS en arrière-plan (`expo-task-manager`, build natif seulement) et file hors ligne (`docs/MOBILE_LIVREUR.md`).
5. Design : formats français, sélecteur de semaine ← →, ⓘ, titres collés aux tableaux, ventes partenaire (`/api/partenaire/ventes/serie`).
6. Docs : README, ROADMAP, SPRINT_TRACKING, `docs/SOUTENANCE.md` (chiffres réels des modèles reportés).

**Modèles entraînés le 02/12** (sklearn 1.9.1, `source: export`) : ETA 7,40 → 3,59 min, promesse tenue 78,9 % ;
demande 20,3 % → 18,1 % ; prospection AUC 0,61 → 0,726. Fichiers fournis par l'utilisateur (zip `FleetPulse_resultats`) :
`2_modeles_integration/*.joblib` → à copier dans `ia/modeles/` ; `3_import_backoffice/import_prospects_{1,2,3}.json`
→ à importer depuis l'écran Prospection.

## ✅ Vérifié le 02/12/2026 (session de fin de projet)

Tout compile et les tests passent (backend 463, web, mobile, IA 28) ; base simulée rechargée et contrôlée ;
parcours §4 rejoué par l'API et le web (1 à 29) ; corrections et chiffres dans `docs/SPRINT_TRACKING.md`.
La section ci-dessous est l'ancienne liste des points à risque, gardée pour l'historique.

## Ce qui n'avait jamais été vérifié avant le 02/12 (le code avait été écrit sans compilateur ni npm)

Le Java des étapes 1 à 5 et le TypeScript web/mobile n'ont **pas été compilés**. Attendre des erreurs de compilation et
les corriger en priorité. Points les plus probables :

- Redis (Spring Data Redis 4) : `Config/RedisFleetPulse.java`, `Security/RedisCompteursEchecs.java`,
  `Service/PositionsTempsReel.java` (API `GeoReference`, `GeoSearchCommandArgs`, `opsForHash().multiGet`), `Service/CacheBi.java` (Jackson 3).
- `Service/PrevisionService.java`, `Service/BiGraphesFinanceService.java`, `Service/MeteoService.java` (`TransactionTemplate`),
  `Service/VentesPartenaireService.java`.
- Tests modifiés : `Sprint6BiTest`, `Sprint8ProspectionPrevisionTest`, `SuiviPositionServiceTest` (mock `PositionsTempsReel`),
  `DispatchControllerTest`, `EstimationLivraisonServiceTest`, `ServiceIaTest`, `MeteoServiceTest`, nouveaux tests Redis/cache.
- Web : `src/pages/BiFinance.tsx`, `src/bi/graphesFinance.ts` (vérifié seul avec tsc), `Previsions.tsx`, `Prospection.tsx`,
  `Finance.tsx` + `composants/SelecteurSemaine.tsx`, `composants/Info.tsx`, `composants/luxe.tsx`, `format.ts`.
- Mobile : `mobile-livreur/src/composants/horsLigne.tsx`, `suivi/suiviArrierePlan.ts`, `suivi/SuiviPosition.tsx`,
  `missions/PanneauCollecte.tsx`, `PanneauRemise.tsx` ; `mobile-client/.../partenaire/EcranVentes.tsx`.
  Dépendance ajoutée sans `npm install` : `expo-task-manager` `~58.0.0` (corriger avec `npx expo install expo-task-manager` si la version ne résout pas ;
  mettre à jour `package-lock.json`).

## Ce qui reste à faire, dans l'ordre

1. **Compiler et tester** (corriger jusqu'au vert, un commit par correction) :
   - `cd backend && mvn -q test`
   - `cd web-responsable && npm install && npm run typecheck && npm run lint && npm run build`
   - `cd mobile && npm install && npm run typecheck && npm run lint && npm test -w @fleetpulse/shared`
   - `cd ia && python -m unittest discover -s tests`
2. **Modèles** : copier les 3 `.joblib` dans `ia/modeles/` ;
   `SKLEARN_VERSION=1.9.1 docker compose build ia` (PowerShell : `$env:SKLEARN_VERSION="1.9.1"`) puis `docker compose up -d` ;
   `curl http://localhost:8090/sante` → `gbr`, `gbr`, `logistique` (pas « simulé »).
3. **Base simulée** (docs/SOUTENANCE.md §3.3) : `docker compose down -v && docker compose up -d mysql redis` ;
   démarrer le backend une fois avec `SPRINT2_DONNEES_DEMO=false`, `SPRINT6_DONNEES_DEMO=false`, `SPRINT9_DONNEES_DEMO=false`
   (le `.bat` met SPRINT2 à `true` par défaut : le définir avant) puis l'arrêter ;
   `cd outils/donnees && python generer_donnees.py --sortie sortie` ; charger `sortie/seed_fleetpulse.sql` puis
   `sortie/verifier_seed.sql` (chaque ligne `trouve = attendu`) ; sauvegarder la base (`mysqldump`).
4. **Lancer l'application** : `demarrer-tout.bat` ; vérifier dans Swagger `GET /api/admin/infra` (Redis ACTIF, IA configurée).
5. **Parcours de test fonctionnel** : les 30 étapes de `docs/SOUTENANCE.md` §4 ; corriger les anomalies ; ouvrir chaque page
   web sans erreur console ; importer les prospects OSM et recalculer les scores ; créer une adresse Tunis Centre pour `client0001`.
6. **Finir** : mettre à jour `docs/SPRINT_TRACKING.md` (résultats réels des tests), cocher `ROADMAP.md`, restaurer la base de démo.
   Demander à l'utilisateur avant de pousser / ouvrir la pull request.

État au 02/12 : étapes 1 à 6 faites ; reste la répétition sur téléphones (dont l'étape 30, coupure d'Internet).

## Pièges connus

- Le backend refuse de démarrer sans `APP_JWT_SECRET` (≥ 32 caractères) : voulu.
- Tests : `app.meteo.actif=false`, `app.redis.actif=false`, `app.cache.bi.ttl-secondes=0`, limiteur à 10000 (propriétés de test).
- `Sprint6BiTest` a un ordre fixe (`MethodOrderer.MethodName`) : le premier test vérifie des montants absolus.
- Sans Internet, la pluie vaut 0 hors des jours simulés (table `meteo_jour`, source `SIMULATION`).
- Expo Go n'exécute pas de tâche en arrière-plan : le GPS reste au premier plan, c'est attendu.
- Téléphones et PC sur le même Wi-Fi ; sinon `EXPO_PUBLIC_API_URL=http://<ip-du-pc>:8083`.
- Reporté volontairement : Flyway, intégration continue, recherche du catalogue en SQL.
- Node du PATH en 20.x (nvm) : Expo SDK 58 veut ≥ 22.13 ; `demarrer-tout.bat` choisit `C:\Program Files\nodejs` (24.x).
- Le réentraînement (`POST /api/admin/ia/reentrainer/demande`) écrase `ia/modeles/modele_demande.joblib` : recopier celui du zip.
- Spring devtools recharge le backend lancé quand `mvn compile`/`mvn test` réécrit `target/classes`.
- Export `GET /api/admin/entrepot/jeu-eta` : ~20 s (hors ligne, pour les notebooks), laissé tel quel.
