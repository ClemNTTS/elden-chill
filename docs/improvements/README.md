# Refonte de l'expérience joueur — dossier de suivi

Branche `refonte/experience-joueur`, non poussée, non déployée. Sept commits, un par lot.

| Document | Contenu |
|---|---|
| [00-audit-initial.md](00-audit-initial.md) | Constats de départ, confirmés ou non, et référence chiffrée |
| [01-decisions-et-parametres.md](01-decisions-et-parametres.md) | Ce qui a été décidé, pourquoi, et où se règle chaque paramètre |
| [02-telemetrie.md](02-telemetrie.md) | Jalons de parcours ; Google Analytics retiré |
| [03-sauvegardes.md](03-sauvegardes.md) | Scénario reproduit, corrections, stratégie de compatibilité |
| [04-ip-identite-i18n.md](04-ip-identite-i18n.md) | Inventaire de propriété intellectuelle, proposition d'identité, plan de traduction |
| `sim-avant.*`, `sim-apres.*` | Sorties brutes du simulateur, 200 parties par profil |
| `captures/avant`, `captures/apres` | Écran de combat à 9 largeurs, avec `mesures.json` |

## Avant / après

Simulateur : 200 parties par profil, graines 1 à 200, vrai moteur de jeu sur horloge virtuelle. Ce sont des **résultats simulés**, pas des données de joueurs.

| Mesure | Cible | Avant | Après |
|---|---|---|---|
| Premier ennemi vaincu (p50) | 10-25 s | 13 s | 13 s |
| Premier butin utile (p50) | 20-45 s | 73 à 379 s | 13 s |
| Premier niveau, joueur guidé (p50) | < 60 s | 187 à 613 s | 26 s |
| Premier niveau, joueur qui ignore le conseil | < 60 s | 613 s | 131 s — **cible manquée** |
| Élite avant le niveau 1 | 0 % | 98-99 % des parties | 0 % |
| Premier boss rencontré, joueur guidé | 3-6 min | 9 à 12 min | 3,1 min |
| Premier boss vaincu, débutant (p50 / p90) | 5-10 min | 34,8 / 42,5 min, 80 % de réussite | 6,8 / 9,1 min, 100 % |
| Premier boss vaincu, joueur guidé (p50) | 5-10 min | — | 5,0 min |
| Tentatives de boss, débutant (p50) | 1-3 | 10 | 4 — **cible manquée de peu** |
| Tentatives de boss, joueur guidé (p50) | 1-3 | — | 2 |
| Morts avant la victoire, débutant (p50) | — | 18 | 3 |
| Soin de cendre au niveau 0 | utile | 0 PV | 60 PV |
| Zone de départ affichée | cohérente | « Niv. 20-25 · Suicidaire » | « Niv. 0-10 » |

Écran de combat, mesuré par `tools/capture-combat.mjs` :

| Largeur | PV visibles au premier écran (avant → après) | Barre d'actions, part de l'écran | Commandes qui se recouvrent |
|---|---|---|---|
| 320 px | non → oui | 64 % → 14 % | 0 → 0 |
| 375 px | non → oui | 40 % → 9 % | 0 → 0 |
| 390 px | non → oui | 39 % → 9 % | 0 → 0 |
| 430 px | non → oui | 35 % → 8 % | 0 → 0 |
| 768 px | non → oui | 18 % → 5 % | 4 → 0 (et 54 px de débordement → 0) |
| 1024 px | non → oui | 13 % → 7 % | 4 → 0 |
| 1280 px | oui → oui | 12 % → 7 % | 0 → 0 |
| 1440 px | oui → oui | 11 % → 6 % | 0 → 0 |
| 1920 px | oui → oui | 9 % → 5 % | 0 → 0 |

Tests automatisés : 256 → 310, tous verts. Lint : aucun défaut sur les 37 fichiers touchés ; 100 défauts préexistants dans le reste du dépôt (120 sur `main`).

## Checklist par lot

Statuts : À traiter · En cours · Implémenté, non vérifié · Vérifié · Bloqué · Reporté avec justification.

### Lot 0 — Audit et instrumentation

| Élément | Statut | Preuve |
|---|---|---|
| Audit technique et de jeu | Vérifié | `00-audit-initial.md` |
| Simulateur reproductible à graines, 6 profils | Vérifié | `tools/sim-debut.mjs`, `npm run sim` |
| État de référence chiffré | Vérifié | `sim-avant.txt` |
| Jalons de parcours, en local | Vérifié | `telemetrie.js`, 6 tests |
| Google Analytics | Retiré à la demande | Plus aucun appel ; test de non-régression |
| Données réelles de joueurs | Reporté avec justification | Aucune mesure d'audience : choix assumé |

### Lot 1 — Dix premières minutes

| Élément | Statut | Preuve |
|---|---|---|
| Coût des 12 premiers niveaux (657 → 98 runes au niveau 0) | Vérifié | `debut.js`, tests, simulation |
| Aucune élite avant le niveau 3 | Vérifié | Simulation : 0 % sur 1 200 parties |
| Soin du Sans-Éclat : 60 PV + 5 par niveau | Vérifié | Tests `cendres` |
| Premières armes meilleures que les poings | Vérifié | Test, partie réelle |
| Arme offerte au premier ennemi, équipée d'office | Vérifié | Test, partie réelle |
| Fiole du pisteur non présélectionnée | Vérifié | Profil par défaut, test `etat-restaure` |
| Danger de la zone de départ cohérent | Vérifié | Partie réelle : « Niv. 0-10 » |
| Late game inchangé | Vérifié | L'économie de la rampe est une somme fixe de 3 957 runes : 44 % du coût au niveau 12, 1,5 % au niveau 50, 0,2 % au niveau 100 |
| Premier niveau < 60 s sans suivre le conseil | **Reporté avec justification** | 131 s : la première sortie va jusqu'au boss. Y arriver demanderait d'ouvrir le Build en pleine expédition, un nouveau système |

### Lot 2 — Fin d'expédition

| Élément | Statut | Preuve |
|---|---|---|
| Panneau de bilan (cause, durée, ennemis, runes, butin, conseils, actions) | Vérifié | 8 tests, partie réelle (mort et repli) |
| Comptes exacts : obtenues = au coffre + perdues | Vérifié | Test |
| Première mort épargnée, une seule fois | Vérifié | Tests, partie réelle |
| Mort en relance automatique : bandeau, pas de panneau bloquant | Implémenté, non vérifié | Test côté état ; bandeau non observé en jeu |
| Mobile : feuille en bas d'écran | Vérifié | Capture à 375 px |
| Clavier : focus piégé, Échap | Implémenté, non vérifié | Code relu ; pas de test au clavier ni au lecteur d'écran |

### Lot 3 — Écran de combat

| Élément | Statut | Preuve |
|---|---|---|
| Combattants et PV dans le premier écran | Vérifié | 9 largeurs, `mesures.json` |
| Chevauchement Cendre / Relance auto | Vérifié | 4 → 0 à 768 et 1024 px |
| Barre d'actions mobile | Vérifié | 40 % → 9 % |
| Journaux repliables | Vérifié | Captures |
| Contrôle automatisé | Vérifié | `npm run check:combat` échoue si la mise en page régresse |
| Scène de combat | Vérifié | Sprites deux fois plus grands, face à face sur un sol ; `captures/scene`, contrôle aux 9 largeurs |
| Décor par zone | Vérifié | 9 familles dessinées par le code (`decors.js`), aucune image ajoutée ; 8 familles vues à l'écran |
| Marche entre les combats | Vérifié | Décor en parallaxe, l'ennemi entre par la droite |
| Mort des ennemis | Vérifié | Projection puis dispersion en particules, vue image par image |
| Scène sur boss et sur vrai téléphone | Implémenté, non vérifié | Taille des boss calculée, non observée ; émulation seulement |
| Test sur de vrais téléphones | **À traiter** | Émulation Chromium uniquement : ni Safari iOS, ni appareil réel |

### Lot 4 — Onboarding et navigation

| Élément | Statut | Preuve |
|---|---|---|
| Déblocage progressif des écrans | Vérifié | 4 tests, partie réelle |
| Joueurs existants : tout reste ouvert | Vérifié | Test « sauvegarde antérieure » |
| Boutons de niveau : pas et prix lisibles | Vérifié | Capture de l'écran Build |
| Conseil de repli en début de partie | Vérifié | Test, partie réelle |
| Molette sur la carte | Vérifié | Événement arrêté avant la carte, Ctrl + molette transmis |
| « Explorer cette zone » en haut de la fiche | Vérifié | Déjà en place sur `main` (#114) |
| `alert()`, `confirm()`, `prompt()` | Vérifié | 17 appels remplacés : messages brefs et boîtes de dialogue du jeu (`ui-dialogue.js`) |

### Lot 5 — Combat actif / passif

| Élément | Statut | Preuve |
|---|---|---|
| Pronostic : coups encaissables, coups à porter | Vérifié | 4 tests, capture |
| Cendre mise en avant sous 50 % de PV | Implémenté, non vérifié | Classe posée ; l'animation n'a pas été observée en jeu |
| Intention ennemie sans jargon | Vérifié | Capture |
| Nouveaux choix tactiques | Reporté avec justification | La mission interdit de nouveaux systèmes ; le lot rend lisibles les deux décisions existantes |

### Lot 6 — Hors-ligne et rétention

| Élément | Statut | Preuve |
|---|---|---|
| Gain de runes pendant l'absence | Vérifié | 6 tests, écran vu dans le navigateur |
| Idempotence (rechargement, second chargement) | Vérifié | Test |
| Import de sauvegarde ≠ absence | Vérifié | Test |
| Plafond 8 h, horloge avancée | Vérifié | Test |
| Onglet caché : rattrapage porté à 65 s | Implémenté, non vérifié | Tests de `tempo` verts ; le bridage réel d'un onglet en arrière-plan n'a pas pu être reproduit |
| Rendement de 10 % | Implémenté, non vérifié | Choisi après une mesure à 25 % jugée trop généreuse ; à valider sur données réelles |

### Lot 7 — Sauvegardes et architecture

| Élément | Statut | Preuve |
|---|---|---|
| Scénario d'écrasement reproduit | Vérifié | 4 tests rouges avant correction |
| Sauvegarde d'une autre version laissée intacte | Vérifié | Tests |
| Quarantaine authentique préservée | Vérifié | Test |
| Deux onglets : mise en pause | Vérifié | Test, événement simulé dans le navigateur |
| Bibliothèque de carte non bloquante | Vérifié | La carte s'affiche, le jeu démarre |
| Cytoscape hébergé localement, avec empreinte | **Bloqué** | Télécharger un fichier demande une autorisation |
| Requêtes au chargement | Vérifié | 122 → 67, 5,7 → 1,5 Mo. Restent 58 modules : les fusionner demande un outil de build |
| Fermer l'onglet met les runes portées au coffre | Vérifié | Comportement voulu, confirmé |

### Lot 8 — Traduction et identité

| Élément | Statut | Preuve |
|---|---|---|
| Inventaire de propriété intellectuelle | Vérifié | `04-ip-identite-i18n.md` |
| Proposition d'identité propre | Vérifié (proposition) | Même document ; **aucun renommage effectué** |
| Traduction FR + EN | **Reporté avec justification** | ~1 050 phrases dans le code, ~150 dans la page. Une bascule anglaise à moitié traduite serait pire que pas de bascule |

## Problèmes résiduels

1. **Aucune donnée réelle.** Tout le rythme est simulé. Les hypothèses du simulateur (temps passé au camp, politique de dépense) pèsent sur les chiffres.
3. **Licences des packs graphiques.** `assets/itch-assets/CREDITS.md` ne contient que des « ? ». Aucune publication commerciale n'est défendable en l'état.
4. **Noms et univers FromSoftware / Bandai Namco.** Voir le document 4.
5. **Pas de test sur appareil réel**, ni Safari, ni lecteur d'écran.
6. **Deux gains nouveaux touchent aussi le late game** : le hors-ligne (10 % du rythme, 8 h au plus, soit au mieux 48 min de jeu par nuit) et l'onglet caché, qui avance désormais à vitesse normale au lieu de 5 s par minute.
