# Propriété intellectuelle, identité, traduction

**Aucun renommage n'a été fait.** Ce document est un inventaire et une proposition, à valider.

Je ne suis pas juriste : ce qui suit décrit l'exposition, pas un avis de droit. À faire relire avant toute décision commerciale.

## Inventaire

| Élément | Volume | Origine | Exposition |
|---|---|---|---|
| Titre « Elden Chill », sous-titre « Fan game Elden Ring » | 1 | Dérivé de la marque *Elden Ring* (Bandai Namco / FromSoftware) | **Élevée** : marque dans le nom, le domaine et le manifeste |
| Noms de zones | 51, dont ~45 repris du jeu (Nécrolimbe, Liurnia, Caélid, Leyndell, Farum Azula…) | Traductions officielles | **Élevée** |
| Noms de boss | 53, dont ~40 repris (Margit, Godrick, Rennala, Radahn, Malenia, Placidusax…) | Personnages du jeu | **Élevée** |
| Vocabulaire | Runes, Sans-Éclat, Grâce, Cendres de guerre, Arbre-Monde | Termes du jeu | Moyenne à élevée |
| Objets | 170, mêlant génériques (Épée en Fer) et repris (Entraves de Margit, Sceau de Radagon) | Mixte | Moyenne |
| Cendres | 28, mêlant originales et reprises | Mixte | Moyenne |
| Zones et boss originaux | 4 Épreuves (Veilleur sans Nom, Jumeaux d'Ombre, Couronne Creuse, Premier Sans-Éclat) | Création | Faible, sauf « Sans-Éclat » |
| Sprites de monstres | ~1 200 fichiers | Générés par IA d'après `docs/brief-sprites-monstres.md`, plus packs itch.io | À vérifier : ressemblance de silhouettes avec des créatures identifiables |
| Packs graphiques itch.io | 545 fichiers, 89 Mo | Six packs tiers | **Bloquant** : `CREDITS.md` ne contient que des « ? » — auteur, licence et attribution inconnus |
| Musiques | 16 pistes, 96 Mo | Générées (d'après `CLAUDE.md`) | À vérifier : conditions d'usage de l'outil utilisé |
| Arbre doré de l'écran d'accueil | 1 | Création, évoque l'Arbre-Monde | Faible à moyenne |
| Polices | Cinzel Decorative, Spectral | Google Fonts, licence libre | Aucune |
| Images extraites d'Elden Ring | 0 trouvée | — | Conforme à la règle du dépôt |

Ce qui est défendable aujourd'hui : un projet de fan gratuit, sans publicité, qui s'annonce comme tel. Ce qui ne l'est pas : une monétisation, une publication sur une boutique, ou une communication qui laisse croire à un produit officiel.

## Proposition d'identité propre

**Garder** ce qui fait le jeu : la boucle risque / repli, la Ferveur, les contrats, les Épreuves, le ton sombre et calme.

**Remplacer** ce qui appartient à d'autres, en trois paliers réversibles :

| Palier | Contenu | Effort | Effet |
|---|---|---|---|
| 1 — Vocabulaire | Runes → Braises ; Sans-Éclat → Veilleur ; Grâce → Halte ; Cendres de guerre → Serments ; Arbre-Monde → le Grand Foyer | Faible : une table de libellés | L'univers cesse d'être reconnaissable mot pour mot |
| 2 — Lieux et boss | 45 zones et 40 boss renommés. Les 4 Épreuves donnent déjà le ton | Moyen : données seulement, les identifiants internes ne bougent pas | Plus aucun nom propre repris |
| 3 — Titre | Nouveau nom, nouveau domaine, redirection | Décision de marque | Le projet devient publiable |

Trois pistes de titre, à tester : **Braises** (court, le feu de camp est déjà l'image centrale), **Halte** (le repli comme cœur du jeu), **Veille Cendrée**.

**Transition sans casser les sauvegardes** : les sauvegardes stockent des identifiants (`limgrave_west`, `troll1_boss`), jamais des noms affichés. Renommer ne touche donc aucune partie en cours. Les clés de stockage (`eldenChillSave`) peuvent rester telles quelles : elles ne sont pas visibles du joueur.

**Ordre conseillé** : régler d'abord les licences des packs itch.io — c'est le seul point bloquant quel que soit le nom du jeu.

## Traduction FR + EN

**Reportée.** Le volume mesuré : environ 1 050 phrases dans le code JavaScript (58 000 caractères) et 150 textes dans la page, la plupart assemblés par concaténation au milieu de la logique.

Une bascule anglaise qui traduirait le bilan et la barre de combat mais pas les objets, les boss ni le journal serait pire qu'aucune bascule : un joueur anglophone verrait un jeu à moitié cassé. Je n'ai donc rien livré de partiel.

Plan, dans l'ordre :

1. Un module `i18n.js` : `t(cle, variables)`, langue lue du navigateur puis d'une préférence, repli sur le français.
2. Sortir les libellés des **données** (objets, monstres, zones, cendres) : ce sont des tables, le travail est mécanique et couvre la moitié du volume.
3. Sortir les textes de l'**interface** écran par écran, en commençant par ceux de la refonte (bilan, combat, onboarding), déjà isolés.
4. Le **journal de combat** en dernier : phrases assemblées, accords en genre et en nombre — c'est la partie difficile.
5. Un test qui échoue si une clé manque dans une langue.

À faire **après** le palier 2 du renommage : traduire des noms qu'on s'apprête à remplacer serait du travail perdu.
