"""Verifie les fonds de combat illustres avant de les brancher.

    python tools/validate_combat_backdrops.py            # toutes les familles presentes
    python tools/validate_combat_backdrops.py plaine     # une seule

Chaque controle correspond a une hypothese de scene-combat.js : la taille de la
tuile, la ligne de sol sur laquelle les combattants posent les pieds, la
repetition horizontale sans couture. Voir docs/brief-fonds-combat.md.

Code de sortie 1 si un fichier manque ou ne respecte pas le brief.
"""

import sys
from pathlib import Path

from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "assets" / "sprites" / "scene" / "combat"

LARGEUR, HAUTEUR = 320, 120
SOL = 100  # ligne de sol : meme valeur que SOL dans scene-combat.js
CALQUES = ["ciel", "fond", "lointain", "moyen", "sol", "avant"]
COULEURS_MAX = 16
# Le premier plan passe DEVANT les combattants : il doit rester bas et rare.
AVANT_HAUT_MAX = 14
AVANT_COUVERTURE_MAX = 0.30
# Un detail (touffe, pierre) peut depasser du sol, pas un relief.
SOL_DEPASSEMENT_MAX = 8
ECART_COUTURE_MAX = 28  # ecart moyen par canal entre les deux bords


def opaque(px, x, y):
    return px[x, y][3] > 0


def controler(famille, calque, chemin):
    """Renvoie la liste des defauts d'un fichier (vide = conforme)."""
    defauts = []
    image = Image.open(chemin)
    # Une tuile peut etre doublee (640) quand elle est livree avec son miroir.
    if image.size not in ((LARGEUR, HAUTEUR), (LARGEUR * 2, HAUTEUR)):
        return [f"taille {image.size[0]}x{image.size[1]}, attendu {LARGEUR}x{HAUTEUR}"]
    image = image.convert("RGBA")
    px = image.load()
    LARGEUR_IMAGE = image.size[0]

    alphas = {px[x, y][3] for x in range(LARGEUR_IMAGE) for y in range(HAUTEUR)}
    if alphas - {0, 255}:
        defauts.append("transparence partielle : chaque pixel doit etre plein ou vide")

    couleurs = {px[x, y][:3] for x in range(LARGEUR_IMAGE) for y in range(HAUTEUR) if px[x, y][3]}
    if len(couleurs) > COULEURS_MAX:
        defauts.append(f"{len(couleurs)} couleurs, maximum {COULEURS_MAX}")

    if calque == "ciel":
        if 0 in alphas:
            defauts.append("le ciel doit etre entierement opaque")
        return defauts

    if 0 not in alphas:
        defauts.append("aucun pixel transparent : le calque cacherait ceux de derriere")

    # Couture : la colonne de droite doit se prolonger dans celle de gauche.
    ecart, compte = 0, 0
    for y in range(HAUTEUR):
        g, d = px[0, y], px[LARGEUR_IMAGE - 1, y]
        if (g[3] > 0) != (d[3] > 0):
            ecart += 255
        elif g[3]:
            ecart += sum(abs(g[c] - d[c]) for c in range(3)) / 3
        compte += 1
    if ecart / compte > ECART_COUTURE_MAX:
        defauts.append("couture visible : le bord droit ne se raccorde pas au bord gauche")

    if calque in ("lointain", "moyen"):
        # Le calque doit toucher le sol : un relief ou des ruines qui
        # s'arretent au-dessus flottent, coupes net. (Il n'a pas a etre plein
        # sur toute la largeur : des ruines isolees laissent voir le plan de
        # derriere, c'est voulu. Le fond, lui, peut porter des blocs en l'air.)
        bas = max(
            (y for y in range(HAUTEUR) for x in range(LARGEUR_IMAGE) if opaque(px, x, y)),
            default=0,
        )
        if bas < SOL:
            defauts.append(f"le calque s'arrete a y={bas}, au-dessus du sol (y={SOL}) : il flotte")

    if calque == "sol":
        vides = sum(
            1 for x in range(LARGEUR_IMAGE) for y in range(SOL, HAUTEUR) if not opaque(px, x, y)
        )
        if vides:
            defauts.append(f"{vides} pixels vides sous la ligne de sol (y={SOL})")
        haut = min(
            (y for y in range(HAUTEUR) for x in range(LARGEUR_IMAGE) if opaque(px, x, y)),
            default=SOL,
        )
        if SOL - haut > SOL_DEPASSEMENT_MAX:
            defauts.append(
                f"le sol monte jusqu'a y={haut} : rien au-dessus de y={SOL - SOL_DEPASSEMENT_MAX}"
            )

    if calque == "avant":
        haut = min(
            (y for y in range(HAUTEUR) for x in range(LARGEUR_IMAGE) if opaque(px, x, y)),
            default=HAUTEUR,
        )
        if HAUTEUR - haut > AVANT_HAUT_MAX:
            defauts.append(
                f"premier plan haut de {HAUTEUR - haut} px, maximum {AVANT_HAUT_MAX} : il cacherait les combattants"
            )
        colonnes = sum(
            1 for x in range(LARGEUR_IMAGE) if any(opaque(px, x, y) for y in range(HAUTEUR))
        )
        if colonnes / LARGEUR_IMAGE > AVANT_COUVERTURE_MAX:
            defauts.append(
                f"premier plan present sur {colonnes * 100 // LARGEUR_IMAGE} % de la largeur, maximum {int(AVANT_COUVERTURE_MAX * 100)} %"
            )
    return defauts


def main():
    if not DOSSIER.exists():
        print(f"Aucun fond livre : {DOSSIER.relative_to(RACINE)} n'existe pas.")
        return 0
    demandees = sys.argv[1:] or sorted(p.name for p in DOSSIER.iterdir() if p.is_dir())
    erreurs = 0
    for famille in demandees:
        for calque in CALQUES:
            chemin = DOSSIER / famille / f"{calque}.png"
            if not chemin.exists():
                print(f"MANQUE   {famille}/{calque}.png")
                erreurs += 1
                continue
            defauts = controler(famille, calque, chemin)
            for defaut in defauts:
                print(f"DEFAUT   {famille}/{calque}.png : {defaut}")
            erreurs += len(defauts)
            if not defauts:
                print(f"ok       {famille}/{calque}.png")
    print(f"\n{erreurs} defaut(s)." if erreurs else "\nTout est conforme.")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
