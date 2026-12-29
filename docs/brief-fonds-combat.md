# Brief pour l'IA génératrice d'images — fonds de combat

Ce document est le prompt à donner tel quel à un agent capable de générer des
images. Il produit les fonds illustrés de la scène de combat : **9 familles de
décor × 6 calques = 54 images**. Une famille peut être livrée seule.

Tant qu'une famille n'est pas livrée, son décor est dessiné par le code
(`scene-combat.js`). Rien ne casse si une seule famille arrive.

Les contraintes ne sont pas des préférences : chacune correspond à une
hypothèse du code de rendu. `tools/validate_combat_backdrops.py` les vérifie
une par une.

## Pour brancher une famille livrée

1. Mettre les six images livrées (taille quelconque, nommées `ciel.png` … `avant.png`) dans un dossier de travail, puis `python tools/prepare_combat_backdrop.py <dossier> <famille>` : il recadre, réduit à 320 × 120, cale chaque calque sur sa ligne et raccorde les bords. Le résultat va dans `assets/sprites/scene/combat/<famille>/`.
2. `python tools/validate_combat_backdrops.py <famille>` — doit finir sur « Tout est conforme ».
3. Ajouter le nom de la famille à `FONDS_ILLUSTRES` dans `decors.js`.
4. `npm test`, puis regarder la zone en jeu.

Commencer par **plaine** : c'est la zone de départ, celle que tout le monde
voit et celle des vidéos. Juger le résultat en jeu avant de commander les
huit autres.

---

```text
CONTEXTE

Tu produis des fonds de décor pour la scène de combat d'un RPG en pixel art,
ambiance dark fantasy : sombre, mélancolique, monde en ruine, lumière basse.
Deux combattants en pixel art se font face au centre de l'image, debout sur le
sol. Le décor défile horizontalement quand le héros avance, en parallaxe :
chaque calque est une image séparée, qui bouge à sa propre vitesse.

Un fond réussi sert le duel : lisible, calme au centre, jamais plus contrasté
que les personnages posés dessus.

INTERDICTION ABSOLUE : ne copie aucun lieu, monument, créature ou élément de
décor reconnaissable d'Elden Ring ou de tout autre jeu commercial. En
particulier : pas d'arbre géant lumineux dominant l'horizon. Les paysages
doivent être génériques et originaux. C'est une contrainte légale, pas
stylistique.

CONTRAINTES TECHNIQUES - non négociables

- Une image PNG par calque. Six calques par décor. Jamais de planche qui en
  regroupe plusieurs.
- Canvas exactement 320 x 120 pixels. Ni plus grand, ni agrandi après coup.
- Vrai pixel art : grille de pixels nette, AUCUN anti-aliasing, AUCUN flou,
  AUCUNE transparence partielle. Un pixel est plein ou vide. Les dégradés se
  font par trame (dithering), pas par fondu.
- 16 couleurs maximum par calque.
- RÉPÉTITION HORIZONTALE SANS COUTURE (tous les calques sauf le ciel) :
  l'image est posée bout à bout avec elle-même. La colonne x=319 doit se
  prolonger exactement dans la colonne x=0 : même hauteur de relief, mêmes
  teintes. Aucun élément (arbre, tour, rocher) ne doit être coupé par un bord.
- Fond transparent partout où le calque ne dessine rien. Si tu ne peux pas
  produire de transparence, utilise un fond magenta uni #FF00FF, absolument
  uniforme, et signale-le.
- LIGNE DE SOL à y=100 (y=0 en haut). Les combattants ont les pieds dessus.
  C'est le point le plus important : tous les calques s'organisent autour.
- LUMIÈRE : une seule source, l'astre du ciel. Les arêtes tournées vers lui
  sont éclaircies d'un ou deux tons, le reste est dans l'ombre. Même direction
  sur les six calques d'un décor.
- Pas de personnage, pas de créature, pas de texte, pas de cadre, pas de
  bordure, pas d'interface.

LES SIX CALQUES, du plus lointain au plus proche

  ciel.png      OPAQUE, toute l'image. Dégradé tramé du haut (sombre) vers
                l'horizon (clair), nuages en bancs plats, l'astre et son halo.
                Seul calque qui ne défile pas et ne se répète pas.

  fond.png      Relief très lointain, presque fondu dans le ciel (teinte
                proche de celle de l'horizon, très peu de contraste). Sa crête
                court autour de y=66. Plein de la crête jusqu'en bas de
                l'image. Transparent au-dessus.

  lointain.png  Relief et grandes silhouettes (tours, pics, flèches). Crête
                autour de y=80, les silhouettes peuvent monter jusqu'à y=25.
                Plein de la crête jusqu'en bas. Transparent au-dessus.

  moyen.png     Plan le plus détaillé : arbres, colonnes, ruines, à hauteur
                des combattants. Base autour de y=93, les éléments montent
                jusqu'à y=45 au plus. Plein de la base jusqu'en bas.
                Transparent au-dessus. Teintes nettement plus sombres que le
                lointain. Laisser des respirations : pas de mur continu.

  sol.png       Le sol sur lequel on marche. PLEIN et opaque de y=100 jusqu'en
                bas (y=119), sans aucun trou. Arête supérieure éclairée d'une
                ligne claire à y=100. Fonce vers le bas de l'image. De petits
                détails (touffes, cailloux) peuvent dépasser, de 8 pixels au
                plus : rien au-dessus de y=92. Transparent au-dessus.

  avant.png     Premier plan, DEVANT les combattants. Quelques buissons,
                pierres ou débris, très sombres, posés sur le bord bas de
                l'image. 14 pixels de haut au plus (rien au-dessus de y=106).
                Clairsemé : présent sur moins de 30 % de la largeur.
                Transparent partout ailleurs. Il ne doit jamais cacher un
                personnage.

Les calques s'empilent : vérifie que les six superposés forment un seul
paysage cohérent, avec une profondeur lisible (chaque plan plus sombre et plus
contrasté que celui de derrière).

NOMMAGE DES FICHIERS

  <famille>/<calque>.png

  exemples : plaine/ciel.png, plaine/moyen.png, volcan/sol.png

LES NEUF FAMILLES

Pour chacune : l'ambiance, les teintes du ciel du haut vers l'horizon, la
position de l'astre (en fraction de la largeur et de la hauteur), puis ce que
montre chaque plan. Les teintes citées sont le point de départ de la palette :
reste dans leur gamme.

 1. plaine      Crépuscule sur une lande. Calme, doré, un peu triste.
                Ciel  #1d2a3a > #3a4a4e > #8a7a52 > #d2a85a
                Astre soleil bas, jaune pâle #f2dc9a, à 74 % / 34 %
                Fond et lointain : collines douces (#4d5a52)
                Moyen : collines, arbres feuillus isolés, un muret (#2f3b33)
                Sol : herbe rase (#1f2a22, arête #3d5238)
                Avant : touffes d'herbe haute, pierres moussues

 2. chateau     Remparts sous un ciel d'orage. Froid, minéral, écrasant.
                Ciel  #151a26 > #27303f > #4a5565 > #7d8794
                Astre lune voilée #dfe6ee, à 24 % / 26 %
                Fond : collines ; lointain : tours et courtines crénelées (#3a4352)
                Moyen : colonnes brisées, pans de mur effondrés (#242b37)
                Sol : dalles de pierre disjointes (#1a1f29, arête #3b4453)
                Avant : blocs de pierre tombés, chaîne, étendard déchiré

 3. lac         Rive brumeuse au clair de lune. Bleu, humide, silencieux.
                Ciel  #101c2e > #1f3a55 > #3f6a86 > #8fb6c4
                Astre pleine lune #e8f4ff, à 68 % / 24 %
                Fond : collines ; lointain : flèches fines d'une cité (#345a70)
                Moyen : arbres morts, roseaux, pontons pourris (#1e3a4c)
                Sol : berge détrempée, reflets d'eau (#142a38, arête #3f7088)
                Avant : roseaux, souches, nénuphars

 4. caelid      Terre malade sous un ciel rouge. Hostile, sec, rongé.
                Ciel  #2a0d10 > #5a1a16 > #9a3a22 > #d0703a
                Astre soleil rouge-orangé #f0b070, à 30 % / 30 %
                Fond et lointain : crêtes déchiquetées (#5c2420)
                Moyen : arbres morts tordus, excroissances fongiques (#3a1616)
                Sol : terre craquelée, herbe rouille (#260f10, arête #6a2c22)
                Avant : racines noueuses, ossements, champignons

 5. souterrain  Caverne immense au faux ciel étoilé. Violet, irréel, profond.
                Ciel  #07060f > #12102a > #231d48 > #3a2f66, semé d'étoiles
                Astre aucun : la lumière vient de cristaux, du bas
                Fond et lointain : stalactites tombant du haut, piliers (#1d1a3a)
                Moyen : stalagmites, colonnes d'une cité engloutie (#131128)
                Sol : roche sombre, cristaux luisants (#0c0a1c, éclats #3f3a7a)
                Avant : cristaux, stalagmites basses

 6. volcan      Flanc de volcan. Noir et braise, air brûlant.
                Ciel  #120808 > #2e0f0a > #6a2410 > #c2531a
                Astre aucun : la lueur monte de l'horizon
                Fond et lointain : pics aigus, coulée de lave lointaine (#3a1710)
                Moyen : pics, aiguilles de roche (#200e0b)
                Sol : cendre noire, veines de braise (#140908, braise #e0621c)
                Avant : roches fumantes, fissures incandescentes

 7. neige       Haut plateau enneigé. Pâle, immense, glacial.
                Ciel  #1c2738 > #3d5068 > #8195ab > #d5dee8
                Astre soleil blanc et petit #ffffff, à 76 % / 22 %
                Fond et lointain : sommets enneigés (#93a5b8)
                Moyen : collines, sapins chargés de neige (#4a5d72)
                Sol : neige tassée (#aab8c6, arête #eef3f8) — sol CLAIR
                Avant : congères, rochers gelés, branches mortes

 8. capitale    Cité royale à l'heure dorée. Majestueux, déclinant.
                Ciel  #2a2010 > #5c4518 > #a8842e > #ecd07a
                Astre grand soleil #fff4c8, à 50 % / 30 %
                Fond : collines ; lointain : tours et flèches d'une ville (#7a6126)
                Moyen : colonnades, arbres aux feuilles d'or (#4a3a18)
                Sol : pavés (#2e2410, arête #8a7030)
                Avant : statue brisée, feuilles mortes, marches

 9. tempete     Ruines suspendues dans l'orage. Ardoise et violet, vertige.
                Ciel  #0e0d18 > #252238 > #4a4460 > #8a80a0, quelques étoiles
                Astre aucun : éclairs lointains dans les nuages
                Fond et lointain : tours penchées, pics, blocs en suspension (#35314c)
                Moyen : colonnes brisées, arches effondrées (#201d30)
                Sol : dalles fracturées (#15131f, arête #5a5378)
                Avant : gravats, fragments de colonne

LIVRAISON

- 6 fichiers PNG par famille, 54 au total.
- Un récapitulatif texte listant, par famille : le nombre de couleurs de
  chaque calque, et la confirmation que la couture horizontale a été vérifiée.
- Signale explicitement tout fichier livré sur fond magenta.
- Si une contrainte ne peut pas être respectée, dis-le plutôt que de livrer une
  approximation silencieuse.
```

---

## Pourquoi ces contraintes

| Contrainte | Ce qui casse sinon |
|---|---|
| 320 × 120 exactement | La tuile est affichée agrandie environ trois fois, pixels nets. C'est la densité de pixels des monstres : un fond plus fin paraîtrait venir d'un autre jeu |
| Ligne de sol à y=100 | Les combattants sont posés à cette hauteur par le CSS. Un sol plus haut les enterre, plus bas ils flottent |
| Répétition sans couture | Le décor défile à chaque combat : une couture passe à l'écran toutes les dix secondes |
| Lointain et moyen touchent le sol | Un relief ou une ruine qui s'arrête au-dessus flotte, coupé net |
| Premier plan bas et clairsemé | Il passe devant les sprites |
| Pas de transparence partielle | Elle se transforme en halo gris une fois l'image agrandie |
| 16 couleurs par calque | Au-delà, ce n'est plus lisible comme du pixel art à cette taille |

Ce qui reste fait par le code, et qu'il ne faut donc **pas** dessiner : les
particules d'ambiance (lucioles, braises, neige), l'ombre des combattants, le
voile sombre sur les bords de la scène.

## Limites à connaître

- Un générateur d'images produit rarement du pixel art exact à 320 × 120 du
  premier coup : prévoir des allers-retours, le validateur dit quoi corriger.
- La couture horizontale est le défaut le plus fréquent. Le validateur compare
  les deux bords, mais seul l'œil juge un raccord : regarder la zone défiler
  en jeu.
- Vérifier les conditions d'usage de l'outil de génération avant toute
  diffusion commerciale des images.
