# Audit initial et état de référence

Branche `refonte/experience-joueur`, partie de `main` (`8a618c2`). État mesuré avant toute modification d'équilibrage.

## Méthode

| Source | Ce qu'elle établit | Limite |
|---|---|---|
| Lecture du code | Formules, flux mort/repli, sauvegarde | — |
| `tools/sim-debut.mjs` | Rythme des premières minutes, 200 parties par profil | Temps de clic humain = forfait par passage au camp (hypothèse) |
| Partie réelle dans le navigateur | Onboarding, lisibilité, mobile | Une seule session de test, pas de joueurs réels |
| GA4 | — | **Aucun accès** : acquisition et rétention réelles inconnues |

Le simulateur ne réécrit pas le combat : il remplace `setTimeout`, `Date.now` et `Math.random`, puis laisse `core.js`, `combat.js` et `spawn.js` jouer une partie neuve. Même graine = même partie.

## Acquisition ou rétention ?

Impossible à trancher sans GA4. Le jeu n'envoyait qu'une page vue : aucune donnée ne dit si les visiteurs partaient à la première mort ou n'arrivaient jamais. La télémétrie du Lot 0 permettra de le lire après déploiement. D'ici là, toute affirmation sur la rétention réelle serait inventée.

## Système de jeu (lu dans le code)

- **Combat** : automatique, un tour ≈ 2,1 s (`combat.js`). Dégâts du joueur = Force effective ; 300 PV au niveau 0, +45 par point de Vigueur jusqu'à 40 (`state.js`, `getHealth`).
- **Runes** : portées pendant l'expédition, mises au coffre au repli, au site de grâce (mi-parcours) et au boss vaincu. Perdues à la mort (`core.js`, `handleDeath`).
- **Niveaux** : coût `floor(0,1 × (niveau + 81)² + 1)` jusqu'au niveau 11, soit 657 runes pour le premier (`actions.js`).
- **Élites** : 15 % par rencontre, ×1,8 avec la Fiole du pisteur, sans condition de niveau (`core.js`, `nextEncounter`).
- **Zone 1** : soldat 19-38 PV / 5 d'attaque, loup 8-16 PV / 6 (groupes de 1 à 3), élite 84 PV / 16, boss 147 PV / 15 puis ×2 sous 50 % (`monster.js`).
- **Hors-ligne** : aucune progression simulée ; une banque d'au plus 1 h de vitesse ×3 (`tempo.js`, `player-profile.js`).
- **Sauvegarde** : `localStorage`, enveloppe scellée, copie de secours, quarantaine (`save.js`).

## Constats, confirmés ou non

| # | Constat | Statut | Preuve |
|---|---|---|---|
| A1 | Mort possible en ~70 s | **Confirmé** | Partie réelle ; simulateur : débutant, 18 morts (p50) avant le boss |
| A2 | Élite dès les premières rencontres | **Confirmé** | Élite avant le niveau 1 dans 98-99 % des parties simulées |
| A3 | Premier niveau hors de portée (657 runes) | **Confirmé** | Premier niveau à 613 s (p50) pour un débutant, 187-197 s en se repliant |
| A4 | Premier boss imbattable au niveau 0 | **Confirmé** | 29 tours pour le tuer, ~435 dégâts reçus pour 300 PV ; victoire au niveau 11-13 (p50) |
| A5 | 14 à 31 min de répétition | **Sous-estimé** | 34,8 min (p50) et 80 % de réussite en 45 min pour un débutant ; 14,5 à 21,5 min pour les autres profils |
| A6 | Zone de départ « Niv. 20-25 · Suicidaire » | **Confirmé** | `world-map.js` : la bande affichée est le plafond d'avant le premier boss |
| A7 | Soin du Sans-Éclat = 0 PV au niveau 0 | **Confirmé** | `ashes.js` : `niveau × 5` |
| A8 | Épée en Fer = poings | **Confirmé** | `item.js` : +5 Force dans les deux cas |
| A9 | Fiole du pisteur présélectionnée | **Confirmé** | `player-profile.js` : `selectedConsumableId: "rare_tracker"` |
| A10 | Retour silencieux au Hub après une mort | **Confirmé** | `handleDeath` : `toggleView("camp")` après 3 s, aucun écran |
| A11 | Mobile : barre d'actions ≈ 40 % de l'écran, PV deux écrans plus bas | **Confirmé** | Mesure à 375×812 : barres de vie à y ≈ 1600 |
| A12 | 1024 px : bouton Cendre recouvert par « Relance auto » | **Confirmé** | Capture d'écran |
| A13 | La molette zoome la carte au lieu de défiler | **Confirmé** | Test navigateur |
| A14 | Tout est visible dès la première seconde | **Confirmé** | 6 onglets, 2 monnaies, panoplies, critiques, préparation |
| A15 | Boutons de niveau : trois prix sans libellé | **Confirmé** | Écran Build |
| A16 | Aucune progression hors-ligne | **Confirmé** | Lecture du code |
| A17 | Le jeu avance mal en onglet caché | **Hypothèse** | Lu dans `tempo.js` (rattrapage plafonné à 5 s) ; à tester au Lot 6 |
| A18 | Sauvegarde plus récente mise en quarantaine par un ancien module | **Hypothèse** | Lu dans `save.js` ; à reproduire au Lot 7 |
| A19 | Cytoscape en script bloquant depuis unpkg | **Confirmé** | `index.html` |
| A20 | Français uniquement | **Confirmé** | Textes en dur |
| A21 | Univers et noms FromSoftware | **Confirmé** | Inventaire au Lot 8 |
| A22 | Camp : « 0/1 charges disponibles » sur la cendre | **Trouvé pendant l'audit** | Le compteur affiché est celui de l'expédition précédente |
| A23 | Vider le stockage puis recharger affiche « progression rendue » | **Non reproduit** | Artefact de test : la page réenregistre son état en se fermant |

## Référence chiffrée (avant)

`node tools/sim-debut.mjs --n=200`, graines 1 à 200, zone de départ, 45 min maximum par partie. Sortie brute : `sim-avant.txt` et `sim-avant.json`.

| Profil | Premier niveau (p50) | Boss vaincu (p50 / p90) | Morts avant victoire (p50) | Tentatives de boss (p50) |
|---|---|---|---|---|
| Débutant (ne se replie pas, n'équipe rien) | 613 s | 34,8 / 42,5 min, 80 % de réussite | 18 | 10 |
| Se replie sous 35 % des PV | 197 s | 21,5 / 25,4 min | 4 | 5 |
| Repli + meilleur équipement + cendre | 187 s | 17,8 / 21,5 min | 4 | 5 |
| Passif (relance auto, visite toutes les 3 min) | 366 s | 19,7 / 25,4 min | 8 | 5 |
| Actif (repli fin, encaisse avant le boss) | 188 s | 14,5 / 18,0 min | 1 | 2 |

Premier ennemi vaincu : 13 s (p50) pour tous les profils. Premier butin : 73 s à 379 s selon le profil.
