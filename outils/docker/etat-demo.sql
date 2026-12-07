-- Etat de la base pour la demonstration, lu par demarrer-tout.bat (une ligne, champs separes par ;) :
--   VIDE        ni zone, ni commande, ni compte simule : le seed (outils/donnees) peut etre charge
--   PRETE       historique simule complet et comptes de demonstration actifs
--   INCOMPLETE  base remplie mais il manque un element : jamais effacee automatiquement
-- puis : nombre de commandes ; dernier jour d'historique ; age en jours ; adresses de client0001 ; ce qui manque.
-- A lancer quand les tables existent (premier demarrage du backend fait).
SELECT CONCAT_WS(';',
         CASE WHEN commandes = 0 AND zones = 0 AND simules = 0 THEN 'VIDE'
              WHEN manque = '' THEN 'PRETE'
              ELSE 'INCOMPLETE' END,
         commandes, COALESCE(dernier, '-'), COALESCE(DATEDIFF(UTC_DATE(), dernier), 0), adresses,
         IF(manque = '', '-', manque)) AS etat
FROM (
  SELECT c.*, CONCAT_WS(', ',
           IF(commandes < 1000, 'historique de commandes', NULL),
           IF(zones = 0, 'zones', NULL),
           IF(comptes < 4, 'comptes de demonstration actifs', NULL),
           IF(produits = 0, 'produits de Chez Amira', NULL),
           IF(ecritures = 0, 'comptabilite', NULL),
           IF(closings = 0, 'closings', NULL),
           IF(prospects = 0, 'prospects', NULL)) AS manque
  FROM (
    SELECT
      (SELECT COUNT(*) FROM livraison) AS commandes,
      -- dernier jour charge : quelques commandes passees en repetition ne rajeunissent pas l'historique
      (SELECT MAX(jour) FROM (SELECT DATE(date_creation) AS jour FROM livraison GROUP BY jour HAVING COUNT(*) >= 20) j) AS dernier,
      (SELECT COUNT(*) FROM zone) AS zones,
      (SELECT COUNT(*) FROM utilisateur WHERE id BETWEEN 100 AND 1999) AS simules,
      (SELECT COUNT(*) FROM utilisateur WHERE statut = 'ACTIF' AND email IN ('admin@fleetpulse.tn',
        'client0001@demo.fleetpulse.tn', 'chezamira@partenaire.fleetpulse.tn', 'karim.bouaziz@livreur.fleetpulse.tn')) AS comptes,
      (SELECT COUNT(*) FROM produit p JOIN utilisateur u ON u.id = p.partenaire_id
        WHERE u.email = 'chezamira@partenaire.fleetpulse.tn' AND p.disponible) AS produits,
      (SELECT COUNT(*) FROM adresse_livraison a JOIN utilisateur u ON u.id = a.client_id
        WHERE u.email = 'client0001@demo.fleetpulse.tn') AS adresses,
      (SELECT COUNT(*) FROM ecriture_ledger) AS ecritures,
      (SELECT COUNT(*) FROM closing) AS closings,
      (SELECT COUNT(*) FROM prospect) AS prospects
  ) c
) e;
