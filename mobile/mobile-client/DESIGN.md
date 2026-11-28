---
name: FleetPulse Client
description: Livraison des commerces de quartier du Grand Tunis, au standard des apps de livraison.
colors:
  ambre: "#F2B233"
  ambre-fonce: "#B7791F"
  ambre-clair: "#FDF3DC"
  creme-pastille: "#FFF4D6"
  encre: "#15171A"
  doux: "#6B6F76"
  ligne: "#E7E5DF"
  fond: "#F5F4F0"
  surface: "#FFFFFF"
  vert-action: "#1F7A4D"
  vert-clair: "#E3F4EA"
  violet-quartier: "#6D28D9"
  violet-banniere: "#5B2BC2"
  violet-clair: "#EFE9FF"
  trait-illustration: "#2A2420"
typography:
  display:
    fontFamily: "Nunito_900Black"
    fontSize: "30px"
    lineHeight: 1.13
    letterSpacing: "-0.6px"
  headline:
    fontFamily: "Nunito_900Black"
    fontSize: "24px"
    letterSpacing: "-0.5px"
  title:
    fontFamily: "Nunito_900Black"
    fontSize: "19px"
    letterSpacing: "-0.2px"
  label-fort:
    fontFamily: "Nunito_800ExtraBold"
    fontSize: "15px"
  body:
    fontFamily: "System (SF Pro / Roboto)"
    fontSize: "15px"
    lineHeight: 1.45
  meta:
    fontFamily: "System (SF Pro / Roboto)"
    fontSize: "13.5px"
rounded:
  sm: "14px"
  md: "20px"
  lg: "22px"
  xl: "28px"
  entete: "32px"
  pilule: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-commander:
    backgroundColor: "{colors.vert-action}"
    textColor: "{colors.surface}"
    typography: "{typography.label-fort}"
    rounded: "{rounded.xl}"
    height: "56px"
    padding: "0 20px"
  barre-panier:
    backgroundColor: "{colors.encre}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "14px 16px"
  pastille-adresse:
    backgroundColor: "{colors.creme-pastille}"
    textColor: "{colors.encre}"
    typography: "{typography.label-fort}"
    rounded: "{rounded.pilule}"
    padding: "10px 16px"
  champ-recherche:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.encre}"
    rounded: "{rounded.sm}"
    height: "54px"
    padding: "0 16px"
  bulle-categorie:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.pilule}"
    size: "86px"
  bulle-categorie-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.encre}"
  carte-commerce:
    backgroundColor: "{colors.fond}"
    rounded: "{rounded.lg}"
    height: "132px"
  option-selectionnee:
    backgroundColor: "{colors.ambre-clair}"
    textColor: "{colors.encre}"
    rounded: "{rounded.sm}"
  option-quartier-selectionnee:
    backgroundColor: "{colors.violet-clair}"
    textColor: "{colors.encre}"
    rounded: "{rounded.sm}"
  onglets:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    height: "70px"
  onglet-actif:
    backgroundColor: "{colors.ambre-clair}"
    rounded: "{rounded.pilule}"
    width: "60px"
    height: "32px"
---

# Design System: FleetPulse Client

## Overview

**Creative North Star: "Le marché du quartier, livré"**

L'app client suit volontairement le standard de la catégorie des apps de livraison (direction choisie par le propriétaire le 27/11/2026), exécuté au niveau de finition de Glovo, la seule référence de qualité. Structure et conventions familières : adresse en haut, recherche, bulles de catégories, grandes cartes commerce, barre panier flottante, paiement sur un seul écran. L'identité est propre à FleetPulse : ambre et graphite, illustrations vectorielles dessinées pour l'app, violet réservé au quartier. Rien n'est repris de la marque, des couleurs ou des illustrations de Glovo.

Les données ne contiennent aucune photo. Les illustrations plates (formes rondes, 3 à 4 couleurs, contour graphite fin) tiennent ce rôle et donnent l'effet « waw » demandé pour le marketing, sans inventer de contenu. Densité confortable, une action principale évidente par écran.

**Key Characteristics:**
- En-tête ambre bord à bord, arrondi en bas, pastille d'adresse crème centrée.
- Titres en Nunito Black (rond, chaleureux) ; texte courant en police système.
- Illustrations vectorielles propres à FleetPulse ; aucun emoji, aucune photo inventée.
- Vert réservé à l'action qui engage (Commander) ; violet réservé à la livraison de quartier.

## Colors

Une base claire et chaude, un ambre de marque, un graphite pour l'encre, et deux accents à rôle unique.

### Primary
- **Ambre FleetPulse** (#F2B233) : fond de l'en-tête d'accueil, compteur de la barre panier, total dans la barre. Jamais sur du texte courant (contraste trop faible sur blanc).
- **Ambre brûlé** (#B7791F) : liens texte (« Changer »), icônes accent sur fond clair, anneau de l'option privée choisie.
- **Ambre clair** (#FDF3DC) : fond des options sélectionnées hors quartier, pastille de l'onglet actif, disques d'icônes d'info.

### Secondary
- **Vert action** (#1F7A4D) : uniquement le bouton qui passe la commande et les confirmations de réussite.

### Tertiary
- **Violet quartier** (#6D28D9, bannière #5B2BC2, fond #EFE9FF) : tout ce qui touche à la livraison de quartier, et rien d'autre (ruban « Quartier −50 % », bannière, groupe ouvert, option quartier).

### Neutral
- **Graphite** (#15171A) : texte, carte « commande en cours », barre panier, contour de la bulle de catégorie active.
- **Gris doux** (#6B6F76) : métadonnées (catégorie, distance, frais).
- **Fond chaud** (#F5F4F0) et **Surface** (#FFFFFF) : fond d'écran et cartes ; **Ligne** (#E7E5DF) pour les séparateurs.

### Named Rules
**La règle du rôle unique.** Le vert ne sert qu'à commander, le violet qu'au quartier. Une option « Livraison privée » sélectionnée prend l'ambre, jamais le violet.

## Typography

**Display Font:** Nunito (Black 900, ExtraBold 800, Bold 700), chargée au démarrage via `@expo-google-fonts/nunito`.
**Body Font:** police système (SF Pro sur iOS, Roboto sur Android).

### Hierarchy
- **Display** (Nunito Black, 30px, interligne 34px, −0.6px) : la question d'accueil, intégrant le prénom (« Voisin 3, qu'est-ce qui vous ferait plaisir ? »).
- **Headline** (Nunito Black, 24px) : titres de section (« Près de chez vous »), nom du commerce sur sa page.
- **Title** (Nunito Black, 19–22px) : nom sur la carte commerce, titres de bloc du paiement (20px), titre de bannière.
- **Label fort** (Nunito ExtraBold, 12.5–16px) : pastille d'adresse, étiquettes de catégories, libellés d'options.
- **Body** (système, 15px, interligne 22px) : explications, descriptions d'options.
- **Meta** (système, 13.5px, gris doux) : ligne catégorie · distance · frais.

### Named Rules
**Pas de sur-titre.** Aucun petit libellé posé au-dessus d'un titre : on l'intègre au titre ou on le supprime.
**Ponctuation française.** Une espace fine insécable (U+202F) précède « ? », « ! » et « % », pour qu'aucun signe ne passe seul à la ligne.

## Layout

Écran mobile en une colonne, marges latérales de 16px. L'accueil enchaîne : en-tête ambre (adresse, question, recherche, bulles), commande en cours et groupes de quartier ouverts en lignes compactes, puis directement « Près de chez vous ». Une carte commerce doit apparaître dans le premier écran. La bannière explicative du quartier vient après la première carte, et disparaît quand un groupe est déjà ouvert à proximité.

La barre d'onglets flotte à `max(insets.bottom, 12)` du bas pour ne jamais couvrir l'indicateur d'accueil iOS ni la barre de navigation Android ; la barre panier flotte 96px au-dessus. Les listes réservent 200px de marge basse pour ne pas finir sous ces deux barres.

## Elevation & Depth

Surfaces surtout plates, superposition tonale (fond chaud, cartes blanches). Les ombres sont réservées aux éléments qui flottent : pastille d'adresse et recherche (ombre ambre douce, `#7A5200` à 16–18 %), bulles de catégories, barre d'onglets (noir à 12 %, rayon 18), barre panier (noir à 25 %, rayon 16).

## Shapes

Formes rondes partout, en accord avec Nunito et les illustrations : en-tête arrondi en bas à 32px, cartes à 22px, barre d'onglets et bouton Commander à 28px, champs et options à 14–18px, pastilles et bulles entièrement rondes. Les vignettes commerce (initiales sur couleur stable) ont un rayon de 28 % de leur taille.

## Components

### Couverture de commerce
Fond à la couleur stable du commerce (tirée de son nom), motif de disques translucides, un grand disque blanc portant le dessin principal et un petit disque incliné portant un second dessin. Les deux sujets sont tirés de la catégorie selon le nom : deux restaurants voisins n'ont pas la même couverture, et chacun garde toujours la sienne. Le logo (vignette) chevauche le bas de la couverture.

### Bulles de catégories
Disque blanc de 86px, liseré ambre pâle, illustration de 58px, étiquette en pilule qui chevauche le bas. Sélection : liseré graphite et étiquette graphite à texte blanc.

### Barre panier
Pilule graphite flottante : compteur ambre, « Voir le panier » et nom du commerce, total en ambre à chiffres tabulaires. Elle monte doucement à son apparition (désactivé si la réduction des animations est active).

### Bouton Commander
Vert action, 56px de haut, total dans le libellé (« Commander · 5,500 DT »), une seule fois par écran.

### Choix de livraison
Cartes radio : privée sélectionnée en ambre (anneau ambre brûlé, fond ambre clair), quartier sélectionné en violet. Une option indisponible reste visible, atténuée, avec sa raison.

### Barre d'onglets
Barre blanche flottante, trois onglets. L'onglet actif est marqué par une pastille ambre clair derrière l'icône seulement, et une icône pleine.

### Menu et fiche produit
Ligne produit : nom, prix, dessin du plat sur une tuile teintée, bouton « + » de 44px. La fiche produit s'ouvre en feuille basse : grand dessin, nom en Nunito, sélecteur de quantité, bouton « Ajouter n · total ».

## Do's and Don'ts

### Do:
- **Do** dessiner les plats et catégories avec les illustrations de `src/composants/client/illustrations.tsx` (aplats, contour #2A2420).
- **Do** garder une carte commerce dans le premier écran d'accueil.
- **Do** donner aux cibles tactiles au moins 44px, et un libellé d'accessibilité aux boutons icônes.
- **Do** passer par `EntreeAnimee` / `useMouvementReduit` pour tout mouvement.

### Don't:
- **Don't** utiliser d'emoji dans l'interface (exigence explicite du propriétaire) : icônes Ionicons ou SVG seulement.
- **Don't** inventer de photos, notes, délais ou descriptions de produits : les données ne les contiennent pas.
- **Don't** utiliser le violet hors livraison de quartier, ni le vert hors action de commande.
- **Don't** répéter la même information dans deux blocs voisins (bannière quartier + groupe ouvert).
- **Don't** reprendre la marque, les couleurs ou les illustrations de Glovo.
