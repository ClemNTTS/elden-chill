# Jalons de parcours

**Google Analytics a été retiré** : il ne servait pas. Le jeu n'appelle plus aucun service de mesure, et `tests/chargement.test.mjs` échoue si un appel revient dans la page.

`telemetrie.js` reste, parce que le jeu s'appuie sur les jalons, portés par la sauvegarde (`gameState.jalons`) :

| Jalon | Ce que le jeu en fait |
|---|---|
| `herite` | Sauvegarde antérieure : tout reste ouvert, aucune aide de début de partie |
| `premiere_mort_epargnee` | La première mort n'épargne les runes qu'une fois |
| premier butin remis | L'arme du premier ennemi n'est offerte qu'une fois |
| `acces_<ecran>` | Un écran du camp s'est ouvert |
| `first_*`, `game_started` | Repères de parcours, lisibles en local |

En local : `window.telemetrie.derniers()` dans la console liste les jalons franchis depuis le chargement. Rien ne quitte le navigateur.

Conséquence assumée : il n'existe aucune mesure de ce que font les vrais joueurs. Le rythme du début de partie reste validé par simulation seulement.
