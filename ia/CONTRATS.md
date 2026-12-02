# Contrats des jeux de données et du service d'IA

Un seul appel du back-office (jeton OPERATIONS) donne les trois jeux d'entraînement :
`GET /api/admin/entrepot/export-ia` → `{ "eta": [...], "demande": [...], "prospection": [...] }`, à enregistrer sous `export.json`.
Chaque ligne est un objet JSON à plat. Les champs marqués `?` peuvent être `null`.
Le générateur `outils/donnees/generer_donnees.py` produit exactement le même format (données **simulées**).

## 1. `eta` : préparation et trajet (US-401, US-406)

| Champ | Type | Sens |
|---|---|---|
| `commandeId` | entier | identifiant de la commande (interne) |
| `partenaireId` | entier | commerce |
| `zoneId` | entier ? | zone du commerce |
| `heure` | 0–23 | heure d'acceptation, fuseau Africa/Tunis |
| `jourSemaine` | 1–7 | lundi = 1 |
| `preparationAnnonceeMin` | entier ? | délai annoncé par le commerce |
| `preparationReelleMin` | nombre ? | `preteLe − accepteeLe`, en minutes (**cible 1**) |
| `distanceKm` | nombre | commerce → client, à vol d'oiseau |
| `vitesseZoneKmh` | nombre | vitesse moyenne de la zone |
| `tailleLot` | 1–3 | nombre de commandes dans le lot |
| `attenteCollecteMin` | nombre ? | `recupereeLe − preteLe` (attente du coursier au commerce) |
| `trajetReelMin` | nombre ? | collecte → livraison, en minutes (**cible 2**) |
| `pluieMm` | nombre | pluie du jour (Open-Meteo, 0 si inconnue) |

## 2. `demande` : commandes par zone et créneau (US-804)

Une ligne par zone et par heure ouvrée (10 h à 22 h), y compris les créneaux sans commande (`commandes: 0`).

| Champ | Type | Sens |
|---|---|---|
| `zoneId` | entier | zone du commerce |
| `date` | `AAAA-MM-JJ` | jour civil, fuseau Africa/Tunis |
| `heure` | 10–22 | heure civile de création |
| `jourSemaine` | 1–7 | lundi = 1 |
| `ferie` | booléen | jour férié tunisien (`JoursFeries.java` ; fêtes religieuses approximatives) |
| `partenairesOuverts` | entier | commerces de la zone **ouverts** sur ce créneau d'après leurs horaires (connu d'avance) |
| `commandes` | entier | **cible** : commandes créées dans ce créneau |
| `pluieMm` | nombre | pluie du jour (Open-Meteo, 0 si inconnue) |

> L'ancien champ `partenairesActifs` (commerces ayant eu au moins une commande) a été **retiré** : il n'est connu
> qu'après coup et révélait la réponse (fuite de la cible, démontrée dans le notebook Demande).

## 3. `prospection` : score de potentiel (US-802)

Une ligne par commerce prospect dont l'issue est connue (inscrit ou refusé).

| Champ | Type | Sens |
|---|---|---|
| `categorie` | texte | `RESTAURANT`, `BOULANGERIE`, `EPICERIE`, `PHARMACIE`, `AUTRE`… |
| `distanceClientsKm` | nombre | distance moyenne aux clients de la zone |
| `clientsZone` | entier | clients actifs dans la zone |
| `couvertureZonePct` | 0–100 | couverture actuelle de la zone |
| `concurrentsProches` | entier | commerces de même catégorie à moins de 500 m |
| `converti` | booléen | **cible** : le commerce s'est inscrit |

## 4. Routes du service d'IA

Le backend (`ServiceIa.java`) revalide chaque réponse ; si le service est absent, lent ou incohérent, il applique ses règles Java.

| Route | Entrée | Réponse |
|---|---|---|
| `POST /v1/eta` | caractéristiques d'une commande, dont `pluieMm` | `preparationMin`, `trajetMin`, `margeMin` (marge de promesse calibrée, tenue ~8 fois sur 10), `modele` |
| `POST /v1/demande/predire` | `{creneaux: [{zoneId, date, heure, ferie, pluieMm}], historique: [{zoneId, date, heure, commandes}]}` (500 créneaux au plus) | `previsions: [{zoneId, date, heure, commandesPrevues, bas, haut, regle}]` — `bas`/`haut` : fourchette à 80 % |
| `POST /v1/prospection/score` | liste de prospects (section 3 sans `converti`) | `scores: [{score 0–100, modele}]` |
| `POST /v1/lots` | commandes prêtes | lots de 1 à 3 et ordre des arrêts |
| `POST /v1/entrainement/eta` (alias `/v1/entrainement`) | jeu `eta` | métriques ; **422** si l'historique est insuffisant (modèle actuel conservé) |
| `POST /v1/entrainement/demande` | jeu `demande` (35 jours au moins) | idem |
| `POST /v1/entrainement/prospection` | jeu `prospection` (40 lignes, les deux issues) | idem |
| `GET /sante` | — | versions et métriques des trois modèles |

Le back-office appelle les routes d'entraînement par `POST /api/admin/ia/reentrainer/{eta|demande|prospection}`.

## 5. Fichiers de modèles

Format commun aux notebooks (`ia/notebooks/`), à `entrainer.py` et au service : un dictionnaire « paquet » enregistré avec joblib.

| Fichier | Contenu |
|---|---|
| `modele_eta.joblib` | deux `HistGradientBoostingRegressor` (perte absolue) + marges conformes (heures de pointe / creuses) |
| `modele_demande.joblib` | `HistGradientBoostingRegressor` (perte de Poisson) + dispersion de la fourchette |
| `modele_prospection.joblib` | `StandardScaler` + `LogisticRegression` |
| `metriques*.json` | MAE et couverture de la promesse (ETA), WAPE et couverture de la fourchette (demande), AUC et précision top-10 (prospection) |

Déposer les `.joblib` dans `ia/modeles/` (ou le dossier `FLEETPULSE_MODELES`) puis redémarrer le service.
Charger avec la même version de scikit-learn que l'entraînement (indiquée dans les métriques).

## Ce qui n'est jamais exporté

Noms, téléphones, e-mails, adresses et coordonnées de clients, identifiants de livreurs.
