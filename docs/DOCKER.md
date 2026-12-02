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

Mot de passe root MySQL : `fleetpulse` (modifiable : variable `MYSQL_ROOT_PASSWORD` avant le premier lancement).

## Brancher le backend

`demarrer-tout.bat` détecte tout seul les ports 3307, 6379 et 8090 et règle :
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

Voir `outils/donnees/README.md` : `docker compose down -v && docker compose up -d mysql redis`, démarrer le backend
une fois (tables créées), l’arrêter, puis :

```bash
docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/seed_fleetpulse.sql
docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/verifier_seed.sql
```
