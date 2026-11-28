# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Particuliers du Grand Tunis qui commandent un repas ou des courses auprès des commerces de leur quartier (restaurants, épiceries, boulangeries), sur leur téléphone, souvent au dernier moment. Le même code (Expo / React Native) sert aussi d'app partenaire (commerçant) ; ce document concerne l'expérience client.

## Product Purpose

Permettre au client de trouver en quelques secondes les commerces qui livrent chez lui, de commander, puis de suivre et recevoir sa commande en toute confiance. Succès : une commande passée sans hésitation et une remise sans incident.

## Positioning

Ce qu'une app de livraison généraliste ne peut pas revendiquer à l'identique :
- **Livraison de quartier** : le client choisit de partager le trajet avec ses voisins chez le même commerce ; frais réduits (−40 % à deux, −50 % à trois, le dernier arrivé livré gratuitement), jamais plus chers que le devis.
- **Commerces de proximité** : les commerces de la zone du client, pas des chaînes lointaines.
- **Suivi en direct** : carte GPS du livreur, trajet parcouru et restant, arrivée estimée.
- **Remise sécurisée** : le colis n'est remis qu'avec le QR ou le code à 6 chiffres du client.

## Operating Context

- Parcours : position ou adresse → commerces de la zone → page commerce → panier → paiement (espèces à la livraison, carte selon activation) → suivi → remise par QR/code → notation.
- Le client choisit « Livraison privée » (par défaut) ou « Livraison de quartier » à chaque commande.
- Démonstration sur navigateur (Expo web) et sur téléphone via Expo Go ; mode démonstration avec adresses fictives.

## Capabilities and Constraints

- Stack existante : Expo SDK 58, Expo Router, React Native (web via react-native-web), cartes MapLibre / Leaflet dans WebView (iframe sur le web), package partagé `@fleetpulse/shared`.
- Données disponibles par commerce : nom, catégorie (texte libre), adresse, ouvert, zone, frais de livraison de la zone, position, quartier activé. Par produit : nom, prix, disponible.
- Absences : pas de photos de commerces ni de produits, pas de notes moyennes affichées, pas de descriptions ni d'options de produits, pas d'estimation de délai par commerce. Ne pas en inventer.
- Langue : français.

## Brand Commitments

- Nom : FleetPulse.
- Aucun emoji dans l'interface : icônes vectorielles uniquement (exigence explicite du propriétaire).
- L'interface doit être impressionnante et attirante (objectif marketing), tout en restant très claire et simple à utiliser.
- Direction visuelle choisie (27/11/2026) : le standard de la catégorie des apps de livraison, exécuté au niveau de finition de **Glovo** (référence unique choisie par le propriétaire). Structure et conventions familières ; identité FleetPulse propre, sans reprendre la marque, les couleurs ou les illustrations de Glovo.

## Evidence on Hand

- Comptes et données de démonstration (commerces « Chez Amira », « La Table du quartier », voisins de démo). Aucun témoignage, chiffre client ou presse : ne pas en fabriquer.

## Product Principles

1. Clarté avant tout : chaque écran a une action principale évidente.
2. Montrer d'abord ce qui est proche et livrable maintenant.
3. Rendre visibles les avantages uniques (quartier, suivi, remise sécurisée) au moment où ils comptent, pas en bannière décorative.
4. Ne jamais promettre ce que les données ne garantissent pas (délais, notes, prix).

## Accessibility & Inclusion

Cibles tactiles d'au moins 44 px, libellés d'accessibilité sur les boutons icônes, contraste lisible en extérieur, respect de la réduction des animations.
