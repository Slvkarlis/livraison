# Docker : MySQL, Redis et service d’IA

`docker-compose.yml` (à la racine) lance les **services d’appui**. Le backend Spring Boot, le web responsable et
les applications mobiles restent lancés **hors Docker** (`demarrer-tout.bat`, ou `mvn spring-boot:run` / `npm run dev`) :
c’est plus simple à déboguer pendant le développement et la démonstration.

| Service | Image | Port machine | Données |
|---|---|---|---|
| `mysql` | `mysql:8.4` | **3307** (pour ne pas gêner un MySQL/WAMP local sur 3306) | volume `mysql-donnees` |
| `redis` | `redis:7.4-alpine` (AOF activé, 128 Mo) | 6379 | volume `redis-donnees` |
| `ia` | construite depuis `ia/Dockerfile` (Python 3.12, FastAPI) | 8090 | modèles lus dans `ia/modeles/` (monté) |

## Commandes

```bash
docker compose up -d                 # les trois services
docker compose up -d mysql redis     # sans l'IA
docker compose ps                    # état et santé (healthy)
docker compose logs -f ia            # journal du service d'IA
docker compose stop redis            # simuler une panne Redis (docs/REDIS.md §5)
docker compose down                  # arrêt, données conservées
docker compose down -v               # arrêt ET base effacée (base neuve pour le seed)
```

Les trois services reviennent avec Docker Desktop (`restart: unless-stopped`), sauf s'ils ont été arrêtés à la main
(`docker compose stop`) ; dans tous les cas, `demarrer-tout.bat` les relance.

Mot de passe root MySQL : `fleetpulse` (modifiable : variable `MYSQL_ROOT_PASSWORD` avant le premier lancement).

## Tout dans Docker : `lancer-docker.bat` (machine avec Docker seulement)

Pour un PC qui n'a **que Docker Desktop** (ni Java, ni Node, ni Python) : `lancer-docker.bat`, à la racine, lance
toute l'application en conteneurs avec `docker-compose.yml` **+** `docker-compose.complet.yml`. Le développement
continue avec `docker compose up -d` + `demarrer-tout.bat` (ci-dessus) ; ce second fichier ne sert qu'à ce lanceur.

```bat
lancer-docker.bat          :: construit, prépare la base si elle est vide, lance tout
lancer-docker.bat stop     :: arrête tout (données conservées)
lancer-docker.bat reset    :: EFFACE la base et Redis puis repart de zéro (taper OUI)
```

| Service ajouté | Construit depuis | Port |
|---|---|---|
| `backend` | `backend/Dockerfile` (Maven + Java 25, puis JRE 25) | 8083 |
| `web` | `web-responsable/Dockerfile` (build Vite, `vite preview` relaie `/api` vers `backend`) | 5173 |
| `mobile-client`, `mobile-partenaire`, `mobile-livreur` | `mobile/Dockerfile` (Expo, Node 24) | 8081, 8082, 8084 |
| `generateur` (ponctuel) | `python:3.12-slim` sur `outils/donnees/` | — |

Ce que fait le script, dans l'ordre :

1. Vérifie Docker, crée le secret JWT (`.secrets/jwt.txt`, ignoré par git), détecte l'IP du PC sur le Wi-Fi
   (`LAN_IP`, pour Expo Go), copie les modèles d'IA depuis `FleetPulse_resultats.zip` (posé à la racine) s'ils
   manquent dans `ia/modeles/`, et refuse de continuer si un port est pris hors Docker (`demarrer-tout.bat stop`).
2. Construit les images (première fois : 15 à 30 min ; scikit-learn 1.9.1 pour l'IA).
3. Démarre MySQL, Redis et l'IA et attend qu'ils soient prêts.
4. **Base vide** : démarre une fois le backend (création des tables et du compte admin, sans données de sprint),
   l'arrête, génère l'historique **simulé** de 120 jours (qui finit hier), le charge et affiche `verifier_seed.sql`
   (chaque ligne `trouve = attendu`). **Base déjà remplie** : rien n'est touché.
5. Lance backend, web et les trois serveurs Expo ; sur une base neuve, crée l'adresse Tunis Centre de
   `client0001` et écrit `sauvegarde_demo.sql` s'il n'existe pas ; ouvre le navigateur et une fenêtre de QR par app.

Téléphones : même Wi-Fi que le PC ; Expo Go scanne le QR de la fenêtre de l'app. Si l'IP détectée n'est pas la bonne
(plusieurs cartes réseau), `set LAN_IP=192.168.x.y` avant le script. À la première connexion d'un téléphone, autoriser
Docker Desktop dans le pare-feu Windows (réseau privé). Revoir un QR :
`docker compose -f docker-compose.yml -f docker-compose.complet.yml logs -f mobile-client`.

Le projet Compose est le même (`fleetpulse`) : la base est partagée avec le mode développement. Pour une base de
test séparée : `set COMPOSE_PROJECT_NAME=fleetpulse-essai` avant le script (autres volumes, mêmes ports).

## Brancher le backend

`demarrer-tout.bat` s'occupe de tout, Docker Desktop ouvert :

1. Il attend que Docker réponde (3 min au plus), lance MySQL, Redis et l'IA et attend que MySQL soit prêt. Docker fermé :
   il s'arrête avec un message. Il n'utilise **jamais** un autre MySQL de la machine (WAMP, port 3306) sans qu'on le
   demande (`set DB_URL=...` avant le script : ni Docker ni base de démo ne sont alors vérifiés).
2. Il contrôle la base de démonstration (`outils/docker/etat-demo.sql`) :

| Base | Ce que fait le script |
|---|---|
| Vide | Crée les tables, génère l'historique **simulé** de 120 jours (il finit hier), le charge, affiche `verifier_seed.sql` (3 à 5 min). |
| Prête | Rien. Avertit si l'historique s'arrête il y a 3 jours ou plus. |
| Remplie mais incomplète | Dit ce qui manque et continue. **Jamais d'effacement automatique.** |

Repartir d'une base neuve, par exemple la veille de la soutenance (**efface tout**, prospects trouvés compris) :
`docker compose down -v`, puis `demarrer-tout.bat`.

Variables réglées par le script :
`DB_URL=jdbc:mysql://localhost:3307/livraison…`, `DB_PASSWORD=fleetpulse`, `APP_REDIS_ACTIF=true`,
`APP_IA_URL=http://localhost:8090`. À la main (PowerShell) :

```powershell
$env:SPRING_DATASOURCE_URL="jdbc:mysql://localhost:3307/livraison?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true"
$env:SPRING_DATASOURCE_PASSWORD="fleetpulse"
$env:APP_REDIS_ACTIF="true"
$env:APP_IA_URL="http://localhost:8090"
```

## Modèles d’IA

Copier les `modele_eta.joblib`, `modele_demande.joblib`, `modele_prospection.joblib` produits par les notebooks dans
`ia/modeles/`, puis `docker compose restart ia`. Sans fichier, le service démarre sur un historique simulé.
Le fichier doit être relu avec **la même version de scikit-learn** que celle de l’entraînement (champ `sklearn`
des `metriques_*.json`) :

```bash
SKLEARN_VERSION=1.6.1 docker compose build ia && docker compose up -d ia
```

## Charger les données simulées dans le MySQL Docker

`demarrer-tout.bat` le fait tout seul sur une base vide (ci-dessus). À la main, voir `outils/donnees/README.md` : `docker compose down -v && docker compose up -d mysql redis`, démarrer le backend
une fois (tables créées), l’arrêter, puis :

```bash
docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/seed_fleetpulse.sql
docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/verifier_seed.sql
```
