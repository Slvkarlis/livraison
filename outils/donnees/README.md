# FleetPulse — données simulées

> ⚠️ **Toutes ces données sont fictives.** Elles sortent d'une simulation (`generer_donnees.py`). Dans le rapport et à la soutenance, les présenter comme « historique simulé de 120 jours », jamais comme des données réelles d'un pilote.

## Ce qui est simulé

- **4 zones de Tunis** : Tunis Centre – Lafayette, Ennasr – El Menzah, Les Berges du Lac, La Marsa (frais, vitesse et niveau de demande propres à chaque zone).
- **25 commerces** (restaurants, boulangeries, épiceries, pharmacies) avec leur catalogue et leurs prix en DT, **12 coursiers**, **1 600 clients**.
- **120 jours, environ 70 commandes par jour** (≈ 8 500 commandes) : pics de midi et du soir, week-end plus chargé.
- **Jours fériés tunisiens** (13 août, Mouled, 15 octobre) : +30 à 45 % de commandes. **Épisodes de pluie** (septembre à décembre) : jusqu'à +45 % de commandes le soir et des trajets jusqu'à 35 % plus lents.
- Toute la chaîne de la plateforme : refus et annulations, lots de 2 ou 3 collectes, échecs de livraison et décisions, encaissement, **dépôts de cash**, **closings hebdomadaires**, notes, prospects.
- **Situation au dernier jour** : Karim Bouaziz n'a pas déposé son cash depuis 3 jours (au-dessus du seuil d'alerte de 500 DT) ; quelques coursiers n'ont pas encore fait leur dépôt du jour ; la semaine en cours n'est pas clôturée, ni la dernière semaine terminée (closing à valider pendant la démonstration).

`resume.json` donne les chiffres exacts (commandes, ventes, commissions, jours de pluie…).

## 1. Entraîner les modèles (Colab ou Kaggle)

Générer d'abord les fichiers (dossier `sortie/`, ignoré par git) :

```bash
cd outils/donnees
python3 generer_donnees.py --sortie sortie     # export.json, seed_fleetpulse.sql, verifier_seed.sql, resume.json
```

Dans chaque notebook de `ia/notebooks/` (`FleetPulse_ETA`, `FleetPulse_Demande`, `FleetPulse_Prospection`), cellule « Réglages » :

```python
SOURCE = "export"          # Prospection : SOURCE_SCORE = "export"
EXPORT_PATH = ""           # Colab : laisser vide, une fenêtre demande export.json
                           # Kaggle : "/kaggle/input/<votre-dataset>/export.json"
```

Puis *Exécuter tout*. Résultats attendus sur ces données :

| Modèle | Résultat |
|---|---|
| ETA | erreur ≈ 3,6 min contre 7,4 min pour la règle actuelle ; jours de pluie ≈ 3,2 contre 9,5 min ; promesse tenue ≈ 80 % |
| Demande | backtest 8 semaines : le modèle bat la moyenne habituelle, surtout les jours fériés et de pluie |
| Prospection | AUC ≈ 0,73 contre 0,61 pour la règle |

Chaque notebook télécharge son `modele_*.joblib` : les copier dans `ia/modeles/` (voir `ia/README.md`). Sans Colab, `python entrainer.py --tout sortie/export.json --dossier modeles` (depuis `ia/`) produit les mêmes fichiers.

## 2. Charger la même histoire dans l'application (MySQL)

Le seed ne fonctionne que sur une **base neuve** : il refuse de s'exécuter s'il trouve déjà des zones ou des commandes.

**Automatique** : sur une base Docker vide, `demarrer-tout.bat` fait toutes les étapes ci-dessous (docs/DOCKER.md). À la main :

1. **Créer une base neuve** avec Docker (MySQL sur le port 3307, voir `docs/DOCKER.md`) :
   ```bash
   docker compose down -v          # efface l'ancienne base Docker
   docker compose up -d mysql redis
   ```
2. **Démarrer le backend une fois** sur cette base, **sans les données démo des sprints** (`SPRINT2_DONNEES_DEMO`,
   `SPRINT6_DONNEES_DEMO` et `SPRINT9_DONNEES_DEMO` à `false`) : Hibernate crée les tables (dont `meteo_jour`) et le
   compte `admin@fleetpulse.tn`. Attendre « Started », puis **arrêter** le backend.
   ```powershell
   $env:SPRINT2_DONNEES_DEMO="false"; $env:SPRINT6_DONNEES_DEMO="false"; $env:SPRINT9_DONNEES_DEMO="false"
   # puis les variables de connexion de docs/DOCKER.md (« Brancher le backend ») et, dans backend/ :
   mvn -DskipTests spring-boot:run
   ```
3. **Charger le seed** (≈ 20 Mo, une à deux minutes), depuis la racine du dépôt :
   ```bash
   docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/seed_fleetpulse.sql
   ```
   En cas d'erreur, rien n'est enregistré (une seule transaction) et le message dit pourquoi : colonnes absentes, base non vide, compte admin manquant.
4. **Contrôler** : chaque ligne doit afficher `trouve` = `attendu`.
   ```bash
   docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/verifier_seed.sql
   ```
5. **Redémarrer le backend.** Les pages BI, Finance, Prévisions, Prospection et Échecs affichent l'historique.

### Comptes de démonstration

Tous les comptes simulés ont **le même mot de passe que l'admin** (`admin12345` par défaut).

| Rôle | Compte |
|---|---|
| Client | `client0001@demo.fleetpulse.tn` (jusqu'à `client1600@…`) |
| Partenaire | `chezamira@partenaire.fleetpulse.tn` (un compte par commerce, nom sans accents ni espaces) |
| Coursier | `karim.bouaziz@livreur.fleetpulse.tn` (prénom.nom) |

## 3. Régénérer pour une autre date

L'historique se termine **hier** par défaut, pour que les tableaux de bord soient « à jour » le jour de la démonstration. **La veille ou le matin de la soutenance**, régénérer puis recharger le seed sur une base neuve :

```bash
python3 generer_donnees.py --sortie sortie     # historique de 120 jours jusqu'à hier
python3 generer_donnees.py --fin 2026-12-04    # ou une date précise
python3 generer_donnees.py --commandes-par-jour 90 --jours 150 --graine 7   # autres réglages
```

Depuis `outils/donnees/`, le script relit les entités JPA du backend et vérifie qu'aucune colonne obligatoire n'est oubliée. Python 3.9 ou plus, sans bibliothèque à installer.

## Limites connues

- **Pluie** : le seed remplit aussi la table `meteo_jour` (source `SIMULATION`) : les bandes « Pluie » de BI Finance et la météo de l'IA correspondent à l'histoire simulée. `export.json` contient `pluieMm`, comme l'export du backend (qui la lit chez Open-Meteo ; 0 hors ligne).
- **`partenairesOuverts`** : commerces de la zone ouverts sur le créneau d'après leurs horaires, comme l'export du backend. L'ancien `partenairesActifs` (commerces ayant eu une commande) a été retiré partout : il révélait la réponse (voir le notebook Demande).
- Les **positions GPS** des trajets, l'historique détaillé des statuts et le journal d'audit ne sont pas simulés.
- Les dates des fêtes religieuses sont approximatives.
