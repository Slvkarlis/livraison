# Redis dans FleetPulse : où, comment, pourquoi

Redis est une base de données **en mémoire** clé → valeur, très rapide (de l’ordre de la milliseconde),
qui sait aussi gérer des types spécialisés : ensembles triés, index géographiques, clés à durée de vie.
Dans FleetPulse, il est **facultatif** : l’application fonctionne sans lui, et il apporte trois améliorations
précises là où MySQL est mal adapté.

> **En une phrase pour le jury** : MySQL garde la vérité (commandes, argent, comptes) ; Redis garde ce qui est
> **éphémère et très sollicité** (positions GPS des coursiers, compteurs de tentatives, résultats BI d’une minute),
> et si Redis tombe, l’application bascule automatiquement sur la mémoire ou sur MySQL.

---

## 1. Pourquoi Redis (et pourquoi pas seulement MySQL)

| Besoin | Problème avec MySQL seul | Ce que Redis apporte |
|---|---|---|
| « Quels coursiers sont à moins de 3 km de ce commerce ? » | Il faut lire **tous** les coursiers puis calculer une distance pour chacun (aucun index géographique sur deux colonnes `double`). | Index géographique natif : `GEOSEARCH` renvoie directement les coursiers du rayon, **triés par distance**. |
| Limiter les tentatives de connexion (anti-force brute) | En mémoire du processus : compteurs **perdus au redémarrage** et **propres à une instance** (deux backends = deux fois plus d’essais). | Compteurs partagés, conservés, avec **expiration automatique** de la fenêtre de 15 min. |
| Tableau de bord BI Finance (16 semaines de commandes agrégées) | Chaque ouverture, chaque rafraîchissement, chaque responsable relance la même agrégation. | Résultat gardé **60 secondes** et partagé : une seule agrégation par minute, quel que soit le nombre d’écrans ouverts. |

Ce qui **n’est pas** dans Redis, volontairement : les commandes, la comptabilité, les comptes, l’historique des
positions. Redis peut perdre ses données (mémoire) ; ces données-là doivent être durables et transactionnelles.

## 2. Où Redis est utilisé (carte des clés)

Toutes les clés commencent par `fp:` (une base Redis partagée reste lisible).

| Clé | Type Redis | Contenu | Durée de vie | Code |
|---|---|---|---|---|
| `fp:livreurs:positions` | GEO (ensemble trié géohashé) | dernière position de chaque coursier (membre = id du coursier) | permanente, mise à jour à chaque position GPS retenue | `Service/InterfaceImpl/PositionsTempsReelImpl.java` |
| `fp:livreurs:positions:date` | HASH | id du coursier → instant de la position (ms) ; les positions de plus de 10 min sont ignorées | permanente | idem |
| `fp:connexion:id:<email>` | ZSET (ensemble trié) | un élément par échec de connexion, score = instant (ms) | expire après la fenêtre (15 min) | `Security/RedisCompteursEchecs.java` |
| `fp:connexion:ip:<adresse>` | ZSET | échecs par adresse IP | expire après 15 min | idem |
| `fp:bi:finance:graphes:<période>:<date>` | STRING (JSON) | réponse de `GET /api/admin/finance/bi/graphes` | **60 s** (`app.cache.bi.ttl-secondes`) | `Service/InterfaceImpl/CacheBiImpl.java`, `Service/InterfaceImpl/BiGraphesFinanceServiceImpl.java` |

### 2.1 Positions des coursiers (index géographique)

1. L’application coursier envoie sa position (`PUT /api/livreur/position`, toutes les quelques secondes en mission,
   y compris en arrière-plan).
2. `SuiviPositionService` filtre les points aberrants (précision > 150 m, saut > 150 km/h), écrit la position dans
   **MySQL** (source de vérité, table `livreur`), puis la copie dans Redis : `GEOADD fp:livreurs:positions lng lat id`.
3. Le responsable (ou un futur écran de dispatch) demande les coursiers proches :
   `GET /api/admin/dispatch/coursiers-proches?latitude=36.80&longitude=10.18&rayonKm=3`
   → Redis : `GEOSEARCH fp:livreurs:positions FROMLONLAT 10.18 36.80 BYRADIUS 3 km ASC WITHDIST`.
   La réponse indique `"source": "redis"` (ou `"mysql"` en repli).
4. Au démarrage du backend, l’index est **reconstruit** depuis MySQL (positions de moins de 10 min) : un Redis vidé
   n’« oublie » aucun coursier actif.

### 2.2 Limiteur de connexion

`LimiteurConnexion` (voir `docs/SECURITE.md`) : 5 échecs par identifiant et 30 par adresse IP sur 15 minutes
glissantes, puis réponse **429** « Réessayez dans N minutes ». Chaque échec est un élément d’un ensemble trié :

```
ZREMRANGEBYSCORE fp:connexion:id:karim@...  0  <maintenant − 15 min>   # purge de la fenêtre
ZADD             fp:connexion:id:karim@...  <maintenant>  <id unique>
EXPIRE           fp:connexion:id:karim@...  900
ZCARD            fp:connexion:id:karim@...                            # nombre d’échecs récents
```

Une connexion réussie efface la clé de l’identifiant (`DEL`).

### 2.3 Cache BI

`CacheBi.obtenir(clé, type, calcul)` : `GET` → si présent, on renvoie le JSON ; sinon on calcule, puis
`SET clé json EX 60`. La clé contient la période et la date de fin : changer de période ou de jour ne sert jamais
un résultat d’une autre période. Les chiffres peuvent avoir **au plus une minute de retard**, sans effet sur des
tendances journalières (règle écrite en bas de la page BI Finance). Les tests désactivent ce cache (`ttl = 0`).

## 3. Comment c’est construit (et pourquoi Redis peut tomber sans casser l’application)

```
                 ┌──────────────────────────── RedisFleetPulse ────────────────────────────┐
 Positions ───▶  │ executer(commandeRedis, repli)                                         │
 Limiteur  ───▶  │   Redis désactivé ? ─────────────────────────────▶ repli               │
 Cache BI  ───▶  │   disjoncteur ouvert (échec < 30 s) ? ───────────▶ repli               │
                 │   sinon commande Redis ; en cas d’exception : ouvre le disjoncteur     │
                 │   30 s, journalise une fois, ─────────────────────▶ repli               │
                 └─────────────────────────────────────────────────────────────────────────┘
 Replis : positions → calcul sur MySQL · limiteur → compteurs en mémoire · cache BI → mémoire (60 s, 200 entrées max)
```

- **Une seule porte d’entrée** (`Config/RedisFleetPulse.java`) : aucun service n’appelle Redis directement, donc
  aucun service ne peut oublier le repli.
- **Disjoncteur** : après un échec, Redis n’est plus sollicité pendant 30 s. Sans cela, chaque requête attendrait
  le délai de connexion (500 ms) avant de basculer.
- **Délais courts** : `spring.data.redis.timeout=500ms`, `connect-timeout=500ms`.
- **Santé** : `management.health.redis.enabled=false` — un Redis absent ne rend pas l’état de santé Spring « DOWN »,
  puisque l’application a un repli. L’état réel est donné par `GET /api/admin/infra` (responsable connecté) :
  `ACTIF`, `REPLI` (ne répond pas, avec la cause) ou `DESACTIVE`.
- **MySQL reste la source de vérité** : la position est écrite dans MySQL **avant** Redis ; perdre Redis ne perd rien.

## 4. Configuration

| Propriété | Variable d’environnement | Défaut | Rôle |
|---|---|---|---|
| `app.redis.actif` | `APP_REDIS_ACTIF` | `false` | active l’usage de Redis |
| `spring.data.redis.url` | `REDIS_URL` | `redis://localhost:6379` | adresse (mot de passe : `redis://:motdepasse@hote:6379`) |
| `app.cache.bi.ttl-secondes` | `APP_CACHE_BI_TTL` | `60` | durée du cache BI ; `0` = pas de cache |

Lancer Redis : `docker compose up -d redis` (voir `docs/DOCKER.md`). `demarrer-tout.bat` détecte le port 6379 et
positionne `APP_REDIS_ACTIF=true` tout seul.

## 5. Vérifier (recette et démonstration)

```bash
docker compose exec redis redis-cli
> KEYS fp:*                                         # clés présentes
> GEOPOS fp:livreurs:positions 126                  # position d’un coursier (Karim, données simulées)
> GEOSEARCH fp:livreurs:positions FROMLONLAT 10.1815 36.8065 BYRADIUS 3 km ASC WITHDIST
> ZCARD fp:connexion:id:admin@fleetpulse.tn          # après quelques mauvais mots de passe
> TTL fp:bi:finance:graphes:56:2026-12-04            # ≤ 60 après ouverture de BI Finance
> MONITOR                                           # voir passer les commandes en direct
```

**Scénario « panne Redis » (2 minutes, convaincant à l’oral)** :
1. `GET /api/admin/infra` → `redis.statut = ACTIF`.
2. `docker compose stop redis`.
3. Ouvrir BI Finance, se connecter, demander les coursiers proches : **tout fonctionne** ; `source` vaut `mysql`,
   `GET /api/admin/infra` → `REPLI`, et le journal du backend contient un seul avertissement.
4. `docker compose start redis` : au plus 30 s après, `ACTIF` de nouveau.

## 6. Limites connues et pistes

- Les positions de plus de 10 minutes ne sont pas retirées de l’index ; elles sont **filtrées** à la lecture
  (taille négligeable : un élément par coursier).
- En repli mémoire, le limiteur et le cache sont propres à l’instance (comme avant Redis).
- Le cache BI n’est pas invalidé à la livraison d’une commande : c’est un choix (60 s de retard maximum).
- Pistes : session WebSocket partagée (Pub/Sub Redis) pour plusieurs instances du backend ; file de dispatch.

## 7. Tests

| Test | Ce qu’il prouve |
|---|---|
| `Config/RedisFleetPulseTest` | Redis désactivé → repli ; panne → disjoncteur 30 s puis nouvel essai ; limiteur efficace sans Redis et pendant une panne |
| `Service/CacheBiEtPositionsTest` | cache mémoire et expiration à 60 s ; cache coupé à 0 s ; coursiers proches calculés sur MySQL (rayon, fraîcheur, disponibilité, tri, limite) |
| `Service/SuiviPositionServiceTest` | chaque position retenue est publiée dans l’index ; un point rejeté ne l’est pas |
| `Controller/DispatchControllerTest` | `GET /api/admin/dispatch/coursiers-proches` et le champ `source` |
