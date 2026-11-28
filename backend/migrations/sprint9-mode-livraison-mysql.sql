-- Évolution du Sprint 9, sur une base qui possède déjà le schéma quartier.
-- Une seule exécution si ddl-auto=none/validate ; Hibernate update ajoute déjà cette colonne.
-- Les commandes historiques conservent NULL et leurs lots existants.
-- CommandeService fixe PRIVEE sur toute nouvelle commande qui ne choisit pas QUARTIER.
ALTER TABLE livraison ADD mode_livraison VARCHAR(20) NULL;
