# Prompts ChatGPT — fonds de combat, les huit familles restantes

Méthode, identique à celle qui a donné la plaine :

1. Une conversation ChatGPT **par famille**. Coller le bloc de la famille.
2. Écrire ensuite `calque 1`, puis `calque 2`, … jusqu'à `calque 6`.
3. Enregistrer les six images dans le dossier indiqué, nommées
   `ciel.png`, `fond.png`, `lointain.png`, `moyen.png`, `sol.png`, `avant.png`
   (calques 1 à 6, dans cet ordre).
4. La mise au format se fait ensuite avec
   `python tools/prepare_combat_backdrop.py tmp/assetgen/<famille> <famille>`.

Ordre conseillé : celui de la liste, qui suit la progression du joueur.
Les teintes viennent de `decors.js`. Le brief d'origine, avec la raison de
chaque contrainte, est dans `docs/brief-fonds-combat.md`.

## 1. Château — dossier `tmp/assetgen/chateau/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : remparts en ruine sous un ciel d'orage. Froid, minéral, écrasant. Lumière : lune voilée à gauche.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #151a26, #27303f, #4a5565, #7d8794. Nuages lourds en bancs. Lune pâle voilée #dfe6ee au quart gauche, à un quart de la hauteur. Pas de relief, pas de sol.
2. Relief très lointain : collines nues, teinte #5a6472 presque fondue dans le ciel. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : longue muraille crénelée et trois tours de hauteurs inégales, teinte #3a4352, arêtes éclairées côté gauche. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #242b37. Colonnes brisées, deux pans de mur effondrés, une arche. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. dalles de pierre disjointes #1a1f29, ligne claire #3b4453. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (blocs de pierre tombés, un bout de chaîne). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 2. Lac — dossier `tmp/assetgen/lac/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : rive brumeuse au clair de lune. Bleu, humide, silencieux. Lumière : pleine lune à droite.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #101c2e, #1f3a55, #3f6a86, #8fb6c4. Brume en nappes horizontales. Pleine lune #e8f4ff aux deux tiers à droite, à un quart de la hauteur. Pas de relief, pas de sol.
2. Relief très lointain : collines basses noyées de brume, teinte #5f8ea4. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : silhouette d'une cité lointaine aux flèches fines posée sur l'eau, teinte #345a70, reflets clairs à sa base. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #1e3a4c. Arbres morts aux branches nues, touffes de roseaux, un ponton de bois effondré. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. berge détrempée #142a38 avec flaques reflétant le ciel, ligne claire #3f7088. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (roseaux, une souche). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 3. Caelid — dossier `tmp/assetgen/caelid/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : terre malade sous un ciel rouge. Hostile, sec, rongé. Lumière : soleil rouge à gauche.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #2a0d10, #5a1a16, #9a3a22, #d0703a. Nuages effilochés. Soleil rouge-orangé #f0b070 au tiers gauche, à un tiers de la hauteur. Pas de relief, pas de sol.
2. Relief très lointain : crêtes érodées, teinte #8a4030 presque fondue dans le ciel. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : crêtes déchiquetées et aiguilles de roche, teinte #5c2420. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #3a1616. Arbres morts tordus, grandes excroissances fongiques en chapeau. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. terre craquelée et herbe rouille #260f10, ligne claire #6a2c22. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (racines noueuses, ossements). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 4. Souterrain — dossier `tmp/assetgen/souterrain/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : caverne immense sous un faux ciel étoilé. Violet, irréel, profond. Lumière : aucun astre : lueur de cristaux venant du bas.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #07060f, #12102a, #231d48, #3a2f66. Voûte semée de petits points lumineux comme des étoiles, sans nuage, sans astre. Pas de relief, pas de sol.
2. Relief très lointain : piliers de roche colossaux très lointains, teinte #2c2656. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : stalactites tombant du haut de l'image et piliers, teinte #1d1a3a. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #131128. Stalagmites, colonnes d'une cité engloutie, quelques cristaux luisants #3f3a7a. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. roche sombre #0c0a1c semée d'éclats de cristal, ligne claire #3f3a7a. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (cristaux, stalagmites basses). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 5. Volcan — dossier `tmp/assetgen/volcan/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : flanc de volcan. Noir et braise, air brûlant. Lumière : aucun astre : lueur de lave montant de l'horizon.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #120808, #2e0f0a, #6a2410, #c2531a. Fumées sombres en bancs, pas d'astre, l'horizon rougeoie. Pas de relief, pas de sol.
2. Relief très lointain : massif volcanique lointain, teinte #5a2416, un cratère rougeoyant. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : pics aigus et une coulée de lave orange #e0621c descendant un flanc, teinte #3a1710. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #200e0b. Aiguilles de roche, rochers noirs fendus de braise. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. cendre noire #140908 veinée de braise #e0621c, ligne claire #6a2410. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (roches fumantes, fissure incandescente). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 6. Neige — dossier `tmp/assetgen/neige/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : haut plateau enneigé. Pâle, immense, glacial. Lumière : petit soleil blanc à droite.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #1c2738, #3d5068, #8195ab, #d5dee8. Voile de nuages fins. Petit soleil blanc aux trois quarts à droite, à un quart de la hauteur. Pas de relief, pas de sol.
2. Relief très lointain : chaîne de sommets enneigés, teinte #b4c2d0 presque fondue dans le ciel. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : sommets enneigés plus proches, teinte #93a5b8, versants à l'ombre plus bleus. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte #4a5d72. Collines de neige, sapins sombres chargés de neige. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. neige tassée CLAIRE #aab8c6 avec traces et congères, ligne très claire #eef3f8. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (rochers gelés, branches mortes). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 7. Capitale — dossier `tmp/assetgen/capitale/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : cité royale à l'heure dorée. Majestueux, déclinant. Lumière : grand soleil au centre.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #2a2010, #5c4518, #a8842e, #ecd07a. Nuages dorés en bancs. Grand soleil #fff4c8 au centre, à un tiers de la hauteur. Pas de relief, pas de sol.
2. Relief très lointain : collines et remparts lointains, teinte #b09648 presque fondue dans le ciel. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : ville aux nombreuses tours et dômes, teinte #7a6126, arêtes dorées. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #4a3a18. Colonnades, arbres aux feuilles d'or, une statue sans tête. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. pavés réguliers #2e2410, ligne claire #8a7030. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (feuilles mortes en tas, un fût de colonne couché). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

## 8. Tempête — dossier `tmp/assetgen/tempete/`

```text
Je vais te demander 6 images, une par message : les calques d'un même décor de jeu en pixel art, superposés en parallaxe. Règles pour TOUTES :
- Format paysage 1536x1024.
- Pixel art dark fantasy, très gros pixels nets, aplats francs, dégradés par trame, 16 couleurs max, pas de flou.
- Décor : ruines suspendues dans l'orage. Ardoise et violet, vertige. Lumière : aucun astre : éclairs lointains dans les nuages.
- Sauf le ciel : fond TRANSPARENT partout où le calque ne dessine rien.
- Le bord gauche et le bord droit doivent se raccorder : même hauteur de relief, aucun élément à moins de 60 pixels d'un bord.
- Aucun personnage, créature, texte, cadre. Paysage générique et original, aucun lieu d'un jeu existant.

Les 6 calques :
1. Ciel. Image entièrement opaque, dégradé tramé du haut vers l'horizon : #0e0d18, #252238, #4a4460, #8a80a0. Nuages d'orage tourmentés, un éclair lointain, quelques étoiles dans une trouée. Pas de relief, pas de sol.
2. Relief très lointain : blocs de pierre en suspension dans le ciel, teinte #5a5378. Très peu de contraste. Crête vers les deux tiers de la hauteur, plein jusqu'en bas. Transparent au-dessus.
3. Relief lointain : tours penchées et pics, teinte #35314c. Plein jusqu'en bas. Transparent au-dessus.
4. Plan moyen, le plus détaillé : teinte sombre #201d30. Colonnes brisées, arches effondrées, dalles soulevées. Larges vides entre les éléments. Posé dans le tiers inférieur, plein jusqu'en bas. Transparent au-dessus.
5. Sol : bande basse occupant le bas de l'image sur toute la largeur, pleine et opaque, sans trou, bord supérieur parfaitement horizontal. dalles fracturées #15131f, ligne claire #5a5378. Quelques détails très bas. Tout le reste transparent.
6. Premier plan : seulement trois ou quatre petits éléments très sombres posés sur le bord bas (gravats, fragment de colonne). Très bas, très espacés, moins d'un tiers de la largeur. Tout le reste transparent.

Réponds juste « prêt ». Ensuite j'écrirai « calque 1 », « calque 2 », etc. : génère à chaque fois ce seul calque.
```

