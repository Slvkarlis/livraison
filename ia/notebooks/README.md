# Notebooks d'entraînement (Colab ou Kaggle)

Trois notebooks autonomes, un par modèle. Chacun explique sa démarche (données, pièges, métriques, limites) et
télécharge à la fin un `modele_*.joblib` directement utilisable par le service d'IA.

| Notebook | Modèle | Ce qu'il prouve |
|---|---|---|
| `FleetPulse_ETA.ipynb` | préparation + trajet, marge de promesse | erreur moyenne contre la règle actuelle ; promesse tenue ~80 % ; effet de la pluie |
| `FleetPulse_Demande.ipynb` | commandes par zone et par heure, fourchette à 80 % | fuite de `partenairesActifs` ; backtest de 8 semaines contre la moyenne habituelle |
| `FleetPulse_Prospection.ipynb` | score de potentiel des commerces | AUC et précision top-10 contre la règle ; collecte OpenStreetMap et fichiers d'import |

## Utilisation

1. Obtenir `export.json` : `GET /api/admin/entrepot/export-ia` (jeton OPERATIONS), ou les données **simulées** de
   `outils/donnees/` (`python3 generer_donnees.py`).
2. Ouvrir le notebook dans Colab (Fichier → Importer) ou Kaggle. Cellule « Réglages » :
   ```python
   SOURCE = "export"        # Prospection : SOURCE_SCORE = "export" ; "simulation" pour essayer sans fichier
   EXPORT_PATH = ""         # Colab : vide (une fenêtre demande le fichier) ; Kaggle : /kaggle/input/<dataset>/export.json
   ```
3. *Exécuter tout*. Récupérer `modele_*.joblib` et `metriques_*.json`.
4. Copier les `.joblib` dans `ia/modeles/`, puis redémarrer le service (`GET /sante` affiche les nouvelles métriques).

Le notebook Prospection produit aussi `import_prospects_N.json` (commerces OpenStreetMap, 200 par fichier) :
les importer depuis l'écran **Prospection** du back-office (bouton « Importer un fichier JSON »).

Sans Colab : `python entrainer.py --tout export.json --dossier modeles` (depuis `ia/`) donne les mêmes fichiers.

## Seuils minimaux

- ETA : 30 échantillons avec préparation et trajet réels.
- Demande : 35 jours d'historique (sinon moyennes du même créneau).
- Prospection : 40 prospects dont des inscrits **et** des refus.

## À dire à la soutenance

Les chiffres obtenus sur `outils/donnees/` viennent d'un **historique simulé de 120 jours**, pas d'un pilote réel.
Ils montrent que la chaîne fonctionne et que les modèles retrouvent les effets injectés (pluie, jours fériés) ;
seule la production mesurera la qualité réelle. Ne pas versionner `export.json` (identifiants internes).
