# Application coursier : GPS en arrière-plan et mode hors ligne

Deux exigences du cahier des charges pour le terrain : la position doit suivre le coursier **téléphone en poche**,
et un scan ou une remise faits **sans réseau** (parking souterrain, immeuble) ne doivent pas être perdus.

## 1. Position en arrière-plan

| Élément | Fichier |
|---|---|
| Tâche système `fleetpulse-position-arriere-plan` (définie au chargement, `startLocationUpdatesAsync`) | `mobile-livreur/src/composants/suivi/suiviArrierePlan.ts` |
| Choix du mode et repli au premier plan | `mobile-livreur/src/composants/suivi/SuiviPosition.tsx` |
| Permissions « toujours », service de premier plan Android | `mobile-livreur/app.json` (plugin `expo-location`) |

- Le suivi ne tourne **que pendant une mission** (batterie, vie privée) et s’arrête à la dernière livraison ou à la
  déconnexion. Android affiche la notification « Livraison en cours ».
- Le bandeau GPS indique le mode : « continue en arrière-plan » ou « gardez l’application ouverte ».
- **Limite d’Expo Go** : Expo Go n’exécute pas de tâches en arrière-plan (TaskManager indisponible sur Android, pas
  d’exécution en arrière-plan sur iOS). L’application le détecte et garde le suivi au premier plan, comme avant.
  Pour la vraie fonctionnalité : build de développement (`cd mobile/mobile-livreur && npx expo run:android`, ou EAS).
- Après `git pull` : `cd mobile && npm install` (nouvelle dépendance `expo-task-manager`) ; `demarrer-tout.bat` le fait
  s’il ne la trouve pas.

## 2. Actions hors ligne (scan de collecte, remise)

| Élément | Fichier |
|---|---|
| File d’attente (logique pure, testée) | `packages/shared/src/fileHorsLigne.ts`, tests `packages/shared/tests/` (`npm test -w @fleetpulse/shared`) |
| Stockage (SecureStore), rejeu, bandeau | `mobile-livreur/src/composants/horsLigne.tsx` |
| Panneaux de collecte et de remise | `mobile-livreur/src/composants/missions/PanneauCollecte.tsx`, `PanneauRemise.tsx` |

Déroulé : sans réseau (pas de réponse, serveur injoignable, erreur 5xx), l’action est gardée sur le téléphone et
l’écran l’indique. Elle est rejouée **dans l’ordre** au retour au premier plan et toutes les 15 s, puis retirée.

**Pas de double envoi** :
1. une action n’est retirée qu’après la réponse du serveur, et un seul rejeu tourne à la fois ;
2. si la réponse s’est perdue alors que le serveur avait enregistré l’action, le rejeu est **sans effet** : la
   collecte renvoie la mission déjà collectée (même si elle est déjà en route ou livrée), la remise renvoie la mission
   déjà livrée — pas de second encaissement (`EspaceLivreurService`, `RemiseLivreurService`, testés) ;
3. une même action (même mission, même type) n’est jamais mise deux fois en file.

Un refus du serveur (code faux, QR expiré) retire l’action et s’affiche en rouge. Le QR client expire en
2 minutes : hors ligne, le coursier utilise de préférence le **code à 6 chiffres** du client, qui n’expire pas.

## 3. Tester

- **Hors ligne** : mode avion pendant une mission → scanner le colis → l’écran affiche « Scan enregistré sans
  réseau » → couper le mode avion → au plus 15 s après, la mission passe à « Récupérée » (web responsable : suivi).
- **Arrière-plan** (build de développement) : accepter une mission, verrouiller le téléphone, marcher 2 minutes →
  la carte du client et le suivi du responsable avancent ; `GET /api/admin/dispatch/coursiers-proches` trouve le
  coursier.
