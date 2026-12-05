# Sprint 8 : prospection, prévisions et réentraînement

Branche `sprint-8` (backend), intégrée à `work-restyled` avec les écrans web.

## Livrées

| US | Livraison | Où |
|---|---|---|
| US-801 | Import de commerces prospects depuis une source déclarée (registre, recommandation, saisie terrain, import autorisé). Les lignes invalides sont signalées sans bloquer les autres. | `ProspectionService.importer`, web : page Prospection |
| US-802 | Score de potentiel 0 à 100 par prospect non clos : modèle d'IA, ou règle lisible en repli. | `ProspectionService.scorer`, `POST /api/admin/prospects/scoring` |
| US-803 | Changement de statut : A_CONTACTER → CONTACTE → INTERESSE → INSCRIT ; refus possible avant l'inscription, motif obligatoire. | `PUT /api/admin/prospects/{id}/statut` |
| US-804 | Prévision de demande par zone et créneau (10 h à 22 h), capacité par coursier, renfort conseillé. | `PrevisionService.prevoir`, web : page Prévisions |
| US-805 | Alertes de sous-couverture : créneaux où la demande prévue dépasse la capacité disponible. | `GET /api/admin/previsions/alertes` |
| US-806 | Réentraînement des modèles (`demande`, `prospection`) sur le jeu courant de l'entrepôt. Si le service IA ne répond pas, le modèle actuel est conservé et la réponse est 409. | `POST /api/admin/ia/reentrainer/{modele}` |

## Décisions

- **Sources d'import** : seules quatre sources déclarées sont acceptées pour l'import manuel. La découverte automatique (ci-dessous) lit OpenStreetMap, base ouverte sous licence ODbL, par son API publique : pas de collecte sur des sites tiers.
- **Repli du score** : identique à la règle lisible `score_regle` du service IA, pour que le résultat ne change pas quand le service tombe.
- **Réentraînement** : le modèle n'est jamais remplacé en cas d'échec. Le responsable voit l'erreur, rien d'autre.

## Vérifications

- `Sprint8ProspectionPrevisionTest` (5) et `Sprint8ReentrainerTest` (3) : verts sous JDK 25.
- Navigateur (Edge headless) : import de deux commerces, recalcul du score, simulation avec deux commandes voisines. Aucune erreur JavaScript.
- Suite complète du backend : voir le journal de la dernière exécution.

## Limites

- Le service IA n'a pas été lancé pendant les tests : le réentraînement réussi n'est pas vérifié de bout en bout. Il faut le jeu d'entraînement issu de Colab (`ia/handoff/`) pour cela.
- Les modèles n'ont pas été entraînés sur des données réelles : le score et les prévisions reposent sur des données simulées tant que le pilote n'a pas produit d'historique.
- L'import par fichier n'est pas encore branché sur l'écran : la saisie se fait ligne par ligne.

## Prospection automatique (ajout du 05/12/2026)

La recherche des commerces et leur score n'attendent plus personne ; **le contact reste humain**.

| Étape | Comment | Où |
|---|---|---|
| Découverte | Chaque lundi à 3 h (heure de Tunis), chaque zone est explorée sur OpenStreetMap (API Overpass, gratuite, sans clé) : boulangeries, restaurants et cafés, épiceries, pharmacies, comme le notebook de prospection. | `DecouverteProspectsService`, `ClientOverpass`, `PlanificateurProspection` |
| Tri | Écartés : objets sans nom, hors du polygone de la zone, déjà connus (même objet OSM, ou même nom à moins de 60 m), commerces déjà partenaires (même nom à moins de 60 m, ou tout partenaire à moins de 20 m). | `DecouverteProspectsService.trier` |
| Score | Dès la fin de la découverte, et après chaque import manuel ; puis chaque nuit à 3 h 30. Tout ou rien : si un lot reste sans réponse du service d'IA, toute la liste passe à la règle, pour que les scores restent comparables. | `ProspectionService.scorer` |
| Rattrapage | Au démarrage, si la dernière découverte aboutie a plus de 7 jours (PC éteint le lundi à 3 h), une découverte part 2 minutes après. | `PlanificateurProspection.rattraper` |
| Écran | Carte « Dernière découverte » (icône IA) : date, nombre de nouveaux commerces, analysés, doublons, partenaires, progression zone par zone, historique des 8 dernières, prochaine exécution, bouton *Lancer maintenant*. Les commerces trouvés depuis moins de 7 jours sont en violet, avec un filtre *Nouveaux*. L'import manuel (fichier JSON du notebook ou saisie) devient une section repliée en bas de page, marquée « Ancienne méthode ». | `web-responsable` : page Prospection |

Routes : `GET /api/admin/prospects/decouverte` (état), `POST /api/admin/prospects/decouverte` (lancer, 202 ; 409 si une découverte tourne déjà). Table `decouverte_prospects` ; colonnes `prospect.osm_id`, `prospect.decouverte_id` ; source `OPENSTREETMAP` ; action d'audit `PROSPECTS_DECOUVERTS`.

Réglages (`application.properties`, variables d'environnement) : `PROSPECTION_AUTO=false` coupe la planification (le bouton reste) ; `PROSPECTION_DECOUVERTE_CRON`, `PROSPECTION_SCORE_CRON`, `PROSPECTION_OVERPASS_URLS`, pauses entre zones (5 s), seconde tentative par serveur (20 s), reprise des zones en échec en fin d'exécution (60 s).

**Concurrents proches corrigés** : le backend comptait tous les prospects de même catégorie de la zone ; il compte désormais ceux à moins de 500 m, comme `ia/CONTRATS.md` et le notebook. Sans cela, un restaurant réel du centre avait plus de cent « concurrents » et un score nul.

**Limites** : les serveurs Overpass publics saturent souvent (HTTP 502/504, ou page d'erreur) ; une zone peut rester en échec jusqu'à l'exécution suivante. Les commerces sont réels, mais le modèle de score a été entraîné sur un historique **simulé** où un commerce a environ 2 concurrents à 500 m ; en ville, les commerces réels en ont souvent 10 à 20, d'où des scores bas : c'est l'argument pour réentraîner le modèle sur les vrais résultats de démarchage.

**Fiche d'un commerce suggéré** : un clic sur une ligne (Prospection ou Prévisions) ouvre sa fiche : score en jauge et modèle utilisé ; coordonnées publiques saisies dans OpenStreetMap (téléphone, site web, horaires traduits en français, lien vers l'objet OSM) ; « pourquoi ce score » (clients actifs de la zone, couverture, concurrents à 500 m, distance aux clients, catégorie), avec les points de la règle lisible pour chaque critère ; carte du rayon de 500 m avec les commerces de même catégorie ; suivi (date d'ajout, découverte d'origine, changement de statut). Colonnes `prospect.telephone`, `site_web`, `horaires`, remplies à la découverte et mises à jour à chaque passage pour les commerces déjà connus ; seuls les liens http(s) sont gardés. Au 05/12, 131 des 831 commerces OpenStreetMap ont au moins une coordonnée (92 téléphones, 46 sites, 65 horaires) : les autres sont à compléter au premier contact.

Tests : `DecouverteProspectsTriTest` (lecture OSM, coordonnées publiques, requête, tri), `DecouverteProspectsTest` (faux serveur Overpass local : ajout, score, seconde passe sans doublon, échec, import noté, droits), `ProspectionScoreTest` (score tout ou rien).
