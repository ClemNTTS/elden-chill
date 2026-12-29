# Télémétrie

Un seul module, `telemetrie.js`. Tout passe par `suivre()` ou `jalon()` ; aucun autre fichier n'appelle `gtag`.

## Événements

Les jalons ne partent qu'une fois par partie : ils sont inscrits dans la sauvegarde (`gameState.jalons`).

| Événement | Type | Déclencheur | Paramètres propres |
|---|---|---|---|
| `game_started` | jalon | Premier lancement d'une partie neuve | — |
| `first_expedition_started` | jalon | Premier départ | `biome` |
| `first_enemy_defeated` | jalon | Premier ennemi vaincu | `enemy` |
| `first_item_equipped` | jalon | Premier objet équipé, hors poings | `item`, `slot`, `auto` |
| `first_ash_used` | jalon | Première cendre déclenchée | `ash` |
| `first_retreat` | jalon | Premier repli volontaire | `runes_secured` |
| `first_death` | jalon | Première mort | ennemi, runes perdues ou épargnées |
| `first_level_up` | jalon | Premier niveau acheté | `stat` |
| `first_boss_attempt` | jalon | Premier boss rencontré | boss, niveau |
| `first_boss_defeated` | jalon | Premier boss vaincu | boss, tentatives |
| `feature_unlocked` | répétable | Un écran s'ouvre | `feature` |
| `offline_progress_claimed` | répétable | Gain d'absence versé | `away_seconds`, `runes`, `capped` |
| `save_migration_failed` | répétable | Sauvegarde refusée, restaurée ou bloquée | `status`, `reason` |

Chaque événement porte aussi : `level`, `zone`, `runes_banked`, `play_seconds`, `rebirths`.

## Vie privée

- **Aucune donnée personnelle** : pas d'identifiant de joueur, pas de nom, pas de contenu de sauvegarde.
- **Liste fermée** : un nom d'événement inconnu est ignoré.
- **Paramètres filtrés** : nombres finis, booléens, ou identifiants courts (`[A-Za-z0-9_.-]`, 48 caractères). Un texte libre ne peut pas partir.
- **Refus respecté** : Do Not Track, Global Privacy Control, ou l'interrupteur « Statistiques anonymes » des Options. Dans ces cas Google Analytics est désactivé avant même son chargement (`index.html`).
- **Sauvegardes antérieures** : marquées « héritées », elles n'émettent aucun jalon — elles fausseraient l'entonnoir.

## Lire l'entonnoir

`game_started` → `first_expedition_started` → `first_enemy_defeated` → `first_level_up` → `first_boss_attempt` → `first_boss_defeated`. La chute entre deux étapes dit où les joueurs partent ; `play_seconds` dit après combien de temps.

En local : `window.telemetrie.derniers()` dans la console.

## Limites

- **GA4 inaccessible** depuis cet environnement : l'arrivée des événements chez Google n'a pas été constatée. À vérifier dans DebugView après déploiement.
- **Consentement** : acceptation par défaut avec possibilité de refus. Ce n'est pas le consentement préalable que la CNIL attend pour Google Analytics. Décision à prendre avant déploiement — bandeau de consentement, ou outil de mesure exempté.
- Les paramètres personnalisés doivent être **déclarés comme dimensions** dans GA4 pour apparaître dans les rapports.
