---
version: 1
slug: "src-app-onglets-index-tsx"
primary_target: "src/app/(onglets)/index.tsx"
related_targets: ["src/app/commerce/[id].tsx","src/app/panier.tsx"]
---

# Surface : app client — accueil, commerce, fiche produit, paiement

Mode : operate (app de commande). Public : particuliers du Grand Tunis. Tâche : trouver un commerce qui livre chez soi, composer un panier, commander.

## Direction contract

THESIS: le standard des apps de livraison, au niveau de finition de Glovo : un client qui connaît Glovo sait tout de suite où cliquer. Refuse la version « liste de cartes grises » ; chaque écran porte des illustrations vectorielles signées FleetPulse là où les concurrents mettent des photos.

OWN-WORLD: en-tête ambre FleetPulse (#F2B233) avec pastille d'adresse crème, fond clair chaud, encre graphite, vert action (#1F7A4D) pour le bouton de commande, violet réservé au quartier. Illustrations vectorielles plates, formes rondes, 3 à 4 couleurs, un contour graphite fin, pour catégories, couvertures de commerces et vignettes de plats. Aucun emoji.

STORY: le client voit en un écran les commerces qui livrent chez lui, comprend frais et distance, ouvre un commerce, ajoute en un geste, voit son panier flotter, commande depuis une seule page.

FIRST VIEWPORT: en-tête ambre plein écran en largeur : pastille d'adresse centrée, salutation, recherche blanche ; puis une rangée de grandes bulles de catégories illustrées ; puis la bannière « Livraison de quartier » illustrée ; puis les grandes cartes commerce à couverture illustrée. Action principale : toucher une carte commerce.

FORM: canon (standard de la catégorie, référence Glovo), seed:cd9b714e922dd4f4.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
