# Sauvegardes

Règle tenue : **une sauvegarde valide n'est jamais écrasée par un état remis à zéro.**

## Le scénario reproduit

1. Le jeu est mis à jour. Le joueur joue sur la nouvelle version ; sa sauvegarde porte le nouveau numéro.
2. Une page restée sur l'ancienne version se recharge (onglet oublié, module sorti d'un cache).
3. Elle lit une sauvegarde plus récente qu'elle et la refuse (`INCOMPATIBLE_VERSION`).
4. **Avant** : elle copiait la sauvegarde en quarantaine, démarrait une partie neuve, et l'enregistrait par-dessus à la première sauvegarde périodique. Deux écritures plus tard, la copie de secours était elle aussi une partie neuve. Il ne restait que la quarantaine — un emplacement unique, que tout refus ultérieur écrasait.

`tests/sauvegarde-protegee.test.mjs` rejoue ce scénario. Quatre de ses six cas échouaient sur le code d'origine.

## Corrections

| Cas | Avant | Maintenant |
|---|---|---|
| Sauvegarde authentique d'une autre version | Quarantaine, partie neuve, écrasement | Laissée intacte. Aucune écriture. Avis : « rechargez la page » |
| Même cas, avec une copie de secours lisible | La copie de secours remplaçait la sauvegarde récente | Idem : rien n'est touché |
| Sauvegarde corrompue ou falsifiée | Quarantaine, partie neuve | Inchangé — il n'y a rien de valide à protéger |
| Second refus après une première quarantaine | La quarantaine était écrasée | Une quarantaine authentique n'est pas remplacée par une enveloppe illisible |
| Deux onglets ouverts | Le dernier à écrire gagnait, toutes les 30 s | L'onglet qui voit l'autre écrire se met en pause et le dit |
| Import d'une vieille sauvegarde | — | Ne compte pas comme une absence : pas de gain hors-ligne |

## Compatibilité

Les champs ajoutés par la refonte ont tous une valeur par défaut posée par `normalizePlayerProfile` : `jalons`, `suivi` (`premierLancement`, `morts`, `expeditions`, `tentativesBoss`, `debitRunes`).

Une sauvegarde antérieure :
- reçoit le jalon `herite` : pas de première mort épargnée, pas d'arme offerte, tous les écrans ouverts, aucun jalon de télémétrie ;
- garde sa cendre équipée et sa sélection de consommable telles quelles ;
- n'a pas de `debitRunes` : le gain hors-ligne commence après sa prochaine expédition de plus d'une minute.

La version de sauvegarde n'a pas été incrémentée : aucun champ existant ne change de sens.

`tests/etat-restaure.test.mjs` vérifie que chaque clé du profil survit à un aller-retour.

## Restes

- **Fermer l'onglet en expédition met les runes portées au coffre** au rechargement. C'est voulu à l'origine (« sécuriser le butin ») mais cela contourne la mort. Décision de jeu, non tranchée.
- **`localStorage` seul** : pas de sauvegarde distante. L'export par fichier existe.
- **Cytoscape** vient toujours d'unpkg, sans empreinte d'intégrité. L'héberger dans le dépôt réglerait la question ; cela demande de télécharger le fichier.
