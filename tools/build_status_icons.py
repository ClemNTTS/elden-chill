"""Planches des icones d'effets de statut, a partir d'images illustrees.

Les douze icones etaient dessinees par code en 16x16 dans build_ui_atlas.py.
Elles viennent maintenant de trois planches fournies (1254x1254, fond blanc,
quatre sujets en grille 2x2), decoupees puis ramenees au pixel art du jeu par
les memes fonctions que les icones de caracteristiques.

    assets/sprites/atlas/statuts-32.png   12 cellules de 32px
    assets/sprites/atlas/statuts-16.png   12 cellules de 16px

Usage :  python tools/build_status_icons.py [dossier_source]
Le dossier source (tmp/assetgen/statuts par defaut) n'est pas versionne.
"""

import sys
from pathlib import Path

from PIL import Image

from build_stat_icons import RACINE, SORTIE, TOLERANCE_FOND, detourer, reduire

# Une ligne par planche, dans l'ordre haut-gauche, haut-droite, bas-gauche,
# bas-droite. L'ordre a plat est celui de STATUS_CELLS dans icons.js.
PLANCHES = [
    ["POISON", "THORNS", "BLEED", "STUN"],
    ["SCARLET_ROT", "BURN", "FROSTBITE", "TOXIN"],
    ["MADNESS", "DEATH_BLIGHT", "SLEEP", "DEW_PROTECTION"],
]

# Sujets dont le blanc ENFERME est un trou et non un reflet : le coeur de la
# couronne d'epines. Ailleurs (crane, fiole) le blanc interieur est du dessin.
TROUES = {"THORNS"}


def percer(sujet):
    """Rend transparent le blanc restant a l'interieur du sujet."""
    pixels = sujet.load()
    for y in range(sujet.height):
        for x in range(sujet.width):
            r, g, b, a = pixels[x, y]
            if a and min(r, g, b) >= 255 - TOLERANCE_FOND:
                pixels[x, y] = (0, 0, 0, 0)
    return sujet


def main():
    dossier = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else RACINE / "tmp" / "assetgen" / "statuts"
    )
    sujets = []
    for rang, noms in enumerate(PLANCHES, start=1):
        chemin = dossier / f"statuts-{rang}.png"
        if not chemin.exists():
            sys.exit(f"Planche manquante : {chemin}")
        planche = Image.open(chemin).convert("RGBA")
        demi_l, demi_h = planche.width // 2, planche.height // 2
        for case, nom in enumerate(noms):
            x, y = (case % 2) * demi_l, (case // 2) * demi_h
            sujet = detourer(planche.crop((x, y, x + demi_l, y + demi_h)))
            sujets.append(percer(sujet) if nom in TROUES else sujet)
    for cellule in (32, 16):
        sortie = Image.new("RGBA", (cellule * len(sujets), cellule), (0, 0, 0, 0))
        for rang, sujet in enumerate(sujets):
            sortie.alpha_composite(reduire(sujet, cellule), (rang * cellule, 0))
        cible = SORTIE / f"statuts-{cellule}.png"
        sortie.save(cible)
        print(f"{cible.relative_to(RACINE)} : {sortie.size[0]}x{sortie.size[1]}")


if __name__ == "__main__":
    main()
