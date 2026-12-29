"""Planches des icones de caracteristiques, a partir d'images illustrees.

Les quatre icones (vigueur, force, dexterite, intelligence) etaient dessinees
par code en 16x16 dans build_ui_atlas.py : trois aplats, lisibles mais pauvres.
Elles viennent maintenant d'images fournies (1254x1254, fond blanc), ramenees
ici au pixel art du jeu.

Deux planches, parce que les icones s'affichent a deux tailles et qu'une
planche 32px reduite de moitie par le navigateur perd un pixel sur deux :

    assets/sprites/atlas/stats-32.png   4 cellules de 32px
    assets/sprites/atlas/stats-16.png   4 cellules de 16px

Usage :  python tools/build_stat_icons.py [dossier_source]
Le dossier source (tmp/assetgen/stats par defaut) n'est pas versionne.
"""

import sys
from collections import deque
from pathlib import Path

from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "assets" / "sprites" / "atlas"

# Ordre des cellules : celui de STAT_CELLS dans icons.js.
ICONES = ["vigueur", "force", "dexterite", "intelligence"]

# Ecart au blanc en dessous duquel un pixel du bord est du fond.
TOLERANCE_FOND = 28
# Marge laissee au contour : le sujet tient dans cellule - 2.
MARGE = 1
COULEURS = 14
CONTOUR = (22, 16, 12, 255)


def detourer(image):
    """Rend transparent le fond blanc RELIE aux bords.

    Un remplissage depuis les bords, pas un seuil global : le blanc d'un
    reflet a l'interieur du sujet doit rester.
    """
    image = image.convert("RGBA")
    largeur, hauteur = image.size
    pixels = image.load()

    def est_fond(x, y):
        r, g, b, _ = pixels[x, y]
        return min(r, g, b) >= 255 - TOLERANCE_FOND

    vus = bytearray(largeur * hauteur)
    file = deque()
    for x in range(largeur):
        file.extend(((x, 0), (x, hauteur - 1)))
    for y in range(hauteur):
        file.extend(((0, y), (largeur - 1, y)))
    while file:
        x, y = file.popleft()
        if not (0 <= x < largeur and 0 <= y < hauteur):
            continue
        indice = y * largeur + x
        if vus[indice] or not est_fond(x, y):
            continue
        vus[indice] = 1
        pixels[x, y] = (0, 0, 0, 0)
        file.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return image.crop(image.getbbox())


def reduire(sujet, cellule):
    """Sujet ramene dans une cellule, palette reduite, contour d'un pixel."""
    cote = cellule - 2 * MARGE
    echelle = cote / max(sujet.size)
    taille = (
        max(1, round(sujet.width * echelle)),
        max(1, round(sujet.height * echelle)),
    )
    # Vote majoritaire, pas une moyenne : moyenner dix pixels d'un trait
    # sombre et d'un aplat clair donne une bouillie intermediaire, et le
    # coeur enlace de ronces ressortait en buisson. On reduit d'abord la
    # palette de la source, puis chaque pixel final prend la couleur la plus
    # frequente de son bloc — les traits survivent ou disparaissent, nets.
    opaque = sujet.getchannel("A")
    palette = sujet.convert("RGB").quantize(
        COULEURS, method=Image.MEDIANCUT, dither=Image.NONE
    )
    couleurs_palette = palette.getpalette()
    indices = palette.load()
    masque = opaque.load()
    net = Image.new("RGBA", taille, (0, 0, 0, 0))
    sortie = net.load()
    for y in range(taille[1]):
        y0 = int(y / echelle)
        y1 = max(y0 + 1, int((y + 1) / echelle))
        for x in range(taille[0]):
            x0 = int(x / echelle)
            x1 = max(x0 + 1, int((x + 1) / echelle))
            votes = {}
            pleins = 0
            total = 0
            for sy in range(y0, min(y1, sujet.height)):
                for sx in range(x0, min(x1, sujet.width)):
                    total += 1
                    if masque[sx, sy] < 128:
                        continue
                    pleins += 1
                    indice = indices[sx, sy]
                    votes[indice] = votes.get(indice, 0) + 1
            if total and pleins * 2 >= total:
                gagnant = max(votes, key=votes.get)
                sortie[x, y] = (
                    *couleurs_palette[gagnant * 3 : gagnant * 3 + 3],
                    255,
                )

    case = Image.new("RGBA", (cellule, cellule), (0, 0, 0, 0))
    case.alpha_composite(
        net, ((cellule - taille[0]) // 2, (cellule - taille[1]) // 2)
    )
    source = case.load()
    contour = case.copy()
    cible = contour.load()
    for y in range(cellule):
        for x in range(cellule):
            if source[x, y][3]:
                continue
            voisins = ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
            if any(
                0 <= vx < cellule and 0 <= vy < cellule and source[vx, vy][3]
                for vx, vy in voisins
            ):
                cible[x, y] = CONTOUR
    return contour


def main():
    dossier = Path(sys.argv[1]) if len(sys.argv) > 1 else RACINE / "tmp" / "assetgen" / "stats"
    sujets = []
    for nom in ICONES:
        chemin = dossier / f"{nom}.png"
        if not chemin.exists():
            sys.exit(f"Image manquante : {chemin}")
        sujets.append(detourer(Image.open(chemin)))
    for cellule in (32, 16):
        planche = Image.new("RGBA", (cellule * len(sujets), cellule), (0, 0, 0, 0))
        for rang, sujet in enumerate(sujets):
            planche.alpha_composite(reduire(sujet, cellule), (rang * cellule, 0))
        cible = SORTIE / f"stats-{cellule}.png"
        planche.save(cible)
        print(f"{cible.relative_to(RACINE)} : {planche.size[0]}x{planche.size[1]}")


if __name__ == "__main__":
    main()
