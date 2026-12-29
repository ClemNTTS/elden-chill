# Décisions et paramètres

Chaque réglage vit à un seul endroit. Le changer ne demande pas de toucher au moteur.

## Paramètres d'équilibrage

| Paramètre | Valeur | Fichier | Pourquoi cette valeur |
|---|---|---|---|
| Rampe de coût : niveaux concernés | 12 | `debut.js` → `DEBUT.RAMPE_COUT` | Le premier boss tombait au niveau 11-13 : la rampe couvre exactement ce trajet |
| Rampe de coût : plancher | 0,15 | idem | Niveau 0 à 98 runes, ce que rapportent les deux premiers ennemis |
| Rampe de coût : exposant | 1,0 | idem | À 1,4 le boss tombait en 3,1 min (p10) : trop tôt |
| Niveau minimal des élites | 3 | `DEBUT.NIVEAU_MIN_ELITES` | Une élite (84 PV, 16 d'attaque) tue un niveau 0 ; au niveau 3 le combat est gagnable |
| Soin du Sans-Éclat | 60 + 5 × niveau, plafond 250 | `DEBUT.SOIN_CENDRE` | 20 % des PV au niveau 0 ; plafond d'origine conservé |
| Arme offerte | Épée en Fer (+8 Force) | `DEBUT.BUTIN_PREMIERE_VICTOIRE` | Les poings donnent +5 |
| Zone de départ affichée | Niv. 0-10 | `DEBUT.BANDE_DEPART` | Remplace le plafond 20-25 |
| Conseil de repli | jusqu'au niveau 5 | `debut.js` → `CONSEIL_REPLI_JUSQUAU_NIVEAU` | Le temps d'apprendre la boucle ; au-delà, c'est au joueur de juger |
| Conseil de cendre | sous 50 % des PV | `ui.js` → `SEUIL_CONSEIL_CENDRE` | — |
| Pronostic critique | 3 coups | `pronostic.js` → `COUPS_CRITIQUES` | — |
| Hors-ligne : absence minimale | 5 min | `hors-ligne.js` → `HORS_LIGNE` | En dessous, c'est un rechargement |
| Hors-ligne : plafond | 8 h | idem | Une nuit |
| Hors-ligne : rendement | 10 % | idem | À 25 %, 3 h d'absence au niveau 0 rapportaient 29 700 runes |
| Hors-ligne : expédition de référence | ≥ 60 s | idem | Une sortie plus courte ne dit rien du rythme |
| Rattrapage en arrière-plan | 65 s, 160 étapes | `tempo.js` | Un navigateur réveille un onglet caché une fois par minute |
| Gain minimal pour proposer un objet | 2 % | `comparaison.js` → `SEUIL_GAIN` | — |

## Décisions de conception

**La difficulté globale n'a pas été divisée.** Les monstres, le boss et ses 147 PV n'ont pas changé. Ce qui a changé : ce que le joueur peut s'offrir avant de les affronter, et ce que l'écran lui dit.

**Première mort épargnée, une fois.** La mission la permettait « si nécessaire ». Elle l'est : sans elle, la première mort d'un débutant lui prend toutes ses runes avant qu'il ait compris qu'on pouvait les perdre. Elle est explicite (ligne « Épargnées par la Grâce » et note dans le bilan), limitée à une fois par partie, absente des sauvegardes antérieures, et la Ferveur n'en bénéficie pas.

**Équipement automatique dans un emplacement libre.** Un objet trouvé va dans son emplacement s'il est vide — ou tenu par les seuls poings — et si la puissance y gagne. Un objet déjà choisi n'est jamais remplacé. Sans cela, un débutant affrontait le boss à mains nues avec une épée dans son sac : 6 tentatives de boss au lieu de 4.

**Déblocage par l'état, pas par des compteurs.** Un écran s'ouvre quand l'état de la partie le rend utile (des runes à dépenser, un objet dans le sac, une deuxième zone). Un joueur ne peut donc pas rester bloqué derrière un événement manqué.

**Le simulateur lit les règles du jeu.** Le profil « guidé » appelle `repliConseille` de `debut.js`, la fonction qui allume le bouton à l'écran. Ce qu'il mesure est ce que le jeu affiche.

**Rien d'épinglé sur l'écran de combat**, sauf la barre d'actions sur téléphone. L'ancienne mise en page empilait deux blocs collants dont la hauteur de l'un dépendait de l'autre ; chaque correctif précédent ajoutait une règle par-dessus. Les règles mortes ont été supprimées, pas masquées.

## Ce que je n'ai pas fait, et pourquoi

| Demande | Décision | Raison |
|---|---|---|
| Premier niveau < 60 s pour tous | Atteint seulement en suivant le conseil | Sinon il faut monter de niveau en expédition : un nouveau système |
| 1 à 3 tentatives de boss pour un débutant qui n'écoute rien | 4 (p50) | La première rencontre au niveau 0 est une défaite certaine ; l'éviter demanderait de retarder le boss, donc de toucher à la longueur de la zone |
| Nouveaux visuels | Aucun | Voir Lot 3 |
| Traduction | Reportée | Voir document 4 |
