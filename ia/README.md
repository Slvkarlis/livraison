# Service d'IA FleetPulse

Service Python isolé (cahier des charges §4.1) appelé par le backend Spring Boot (`ServiceIa.java`).
Il est **facultatif** : sans lui (ou s'il ne répond pas à temps), le backend applique ses règles Java
(mode dégradé) et l'écran l'indique (« source : moyenne historique » ou « REGLES »).

| Route | Rôle | User story |
|---|---|---|
| `POST /v1/lots` | Regroupe les commandes prêtes en lots de 1 à 3 (économies de Clarke et Wright) | US-403 |
| `POST /v1/eta` | Préparation réelle, trajet et **marge de promesse** calibrée (gradient boosting, pluie incluse) | US-406 |
| `POST /v1/demande/predire` | Commandes attendues par zone et par heure, avec **fourchette à 80 %** (perte de Poisson) | US-804 |
| `POST /v1/prospection/score` | Score de potentiel 0–100 des commerces prospects (régression logistique) | US-802 |
| `POST /v1/entrainement/{eta,demande,prospection}` | Réentraîne un modèle avec le jeu exporté ; 422 et modèle conservé si l'historique est insuffisant | US-806 |
| `GET /sante` | Versions et métriques des trois modèles | — |

Contrats détaillés : [`CONTRATS.md`](CONTRATS.md). Notebooks d'entraînement : [`notebooks/`](notebooks/README.md).

## Lancer

```bash
cd ia
python -m venv .venv && . .venv/bin/activate      # Windows : .venv\Scripts\activate
pip install -r requirements.txt
uvicorn fleetpulse_ia.app:app --port 8090
# backend : APP_IA_URL=http://localhost:8090
```

Le service charge `modeles/modele_eta.joblib`, `modele_demande.joblib` et `modele_prospection.joblib`
(dossier modifiable avec `FLEETPULSE_MODELES`). Un fichier absent ou illisible n'empêche pas le démarrage :
le modèle concerné est entraîné sur un historique **simulé** et un avertissement est journalisé.

## Produire les modèles

- **Notebooks** (Colab ou Kaggle) : voir [`notebooks/README.md`](notebooks/README.md).
- **En ligne de commande**, avec l'export du back-office ou les données simulées de `outils/donnees/` :
  ```bash
  curl -H "Authorization: Bearer $JETON" http://localhost:8083/api/admin/entrepot/export-ia -o export.json
  python entrainer.py --tout export.json --dossier modeles
  ```
- **Depuis le back-office** : `POST /api/admin/ia/reentrainer/{eta|demande|prospection}` envoie le jeu courant au service,
  qui enregistre le nouveau modèle dans `modeles/`.

## Ce qui entre dans les modèles

- **Pluie** : le backend lit la pluie du jour chez Open-Meteo (gratuit, sans clé, cache de 3 h). Hors ligne : 0 mm,
  et le modèle prévoit comme un jour sec.
- **Jours fériés** : `JoursFeries.java` (fêtes civiles fixes, fêtes religieuses approximatives pour 2026–2027).
- **Commerces ouverts** : d'après les horaires déclarés, connus d'avance (jamais une variable calculée après coup).

## Tests

```bash
python -m unittest discover -s tests -v
```

Les tests de l'API HTTP sont ignorés si FastAPI n'est pas installé ; la logique (itinéraires, lots, ETA, demande,
prospection, format des fichiers de modèle) est toujours testée.
