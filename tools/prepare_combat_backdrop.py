"""Ramene six calques illustres (grands, livres par un generateur d'images)
au format de la scene de combat : 320 x 120, pixels pleins ou vides, 16
couleurs, raccord horizontal.

    python tools/prepare_combat_backdrop.py <dossier_source> <famille>

Le dossier source contient ciel.png, fond.png, lointain.png, moyen.png,
sol.png, avant.png, de taille quelconque. Le resultat va dans
assets/sprites/scene/combat/<famille>/, puis se controle avec
tools/validate_combat_backdrops.py.

Un generateur ne place pas ses reliefs a la bonne hauteur et ne raccorde pas
ses bords : c'est ce script qui cale chaque calque sur la ligne attendue par
scene-combat.js, a partir du haut de ce qui est dessine.
"""

import sys
from pathlib import Path

from PIL import Image, ImageEnhance

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "assets" / "sprites" / "scene" / "combat"

L, H = 320, 120
COULEURS = 16
MAGENTA = (255, 0, 255)

# Ligne (y) ou doit tomber le HAUT du dessin de chaque calque, et echelle
# propre au calque. Le premier plan est reduit davantage : il passe devant
# les combattants et doit rester bas et rare.
HAUT = {"fond": 62, "lointain": 72, "moyen": 46, "sol": 100, "avant": 106}
ECHELLE = {"avant": 0.62}
# Part de la hauteur du ciel ou doit tomber l'astre (juste au-dessus du relief).
ASTRE_Y = 0.42

# Retouches de ton par (famille, calque) : (luminosite, saturation).
# La capitale est livree tout en or vif ; les monstres a teinte doree s'y
# fondaient. Les plans situes a hauteur des combattants sont assombris et
# eteints pour que les sprites restent ce qu'il y a de plus clair a l'ecran.
TONS = {
    ("capitale", "moyen"): (0.52, 0.7),
    ("capitale", "lointain"): (0.72, 0.75),
    ("capitale", "fond"): (0.8, 0.8),
    # Lac : la brume claire et bleue avalait les monstres bleu sombre.
    ("lac", "fond"): (0.66, 0.7),
    ("lac", "lointain"): (0.7, 0.7),
    # Volcan : lave et ciel rouge vif derriere des monstres brun-rouge.
    ("volcan", "ciel"): (0.8, 0.8),
    ("volcan", "fond"): (0.62, 0.65),
    ("volcan", "lointain"): (0.62, 0.65),
    ("volcan", "moyen"): (0.8, 0.75),
}


def retoucher(image, famille, nom):
    if (famille, nom) not in TONS:
        return image
    lum, sat = TONS[(famille, nom)]
    alpha = image.getchannel("A")
    rvb = ImageEnhance.Color(image.convert("RGB")).enhance(sat)
    rvb = ImageEnhance.Brightness(rvb).enhance(lum)
    rvb.putalpha(alpha)
    return rvb
# Pied des objets poses : quelques lignes sous la ligne de sol.
ENFOUI = 2
COUTURE_MAX = 28  # meme seuil que le validateur


def charger(chemin):
    image = Image.open(chemin).convert("RGBA")
    px = image.load()
    # Fond magenta livre a la place de la transparence.
    if px[0, 0][3] and sum(abs(px[0, 0][c] - MAGENTA[c]) for c in range(3)) < 60:
        for x in range(image.width):
            for y in range(image.height):
                r, g, b, _ = px[x, y]
                if abs(r - 255) + g + abs(b - 255) < 90:
                    px[x, y] = (0, 0, 0, 0)
    return image


def durcir(image):
    """Pixels pleins ou vides, 16 couleurs au plus."""
    alpha = image.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    reduit = (
        image.convert("RGB")
        .quantize(COULEURS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        .convert("RGB")
    )
    reduit.putalpha(alpha)
    px = reduit.load()
    for x in range(reduit.width):
        for y in range(reduit.height):
            if not px[x, y][3]:
                px[x, y] = (0, 0, 0, 0)
    return reduit


def ciel(image):
    """Recadre en 8:3 autour de l'astre (le point le plus clair)."""
    gris = image.convert("L").resize((image.width // 8, image.height // 8), Image.BOX)
    clair = max(
        ((gris.getpixel((x, y)), x, y) for x in range(gris.width) for y in range(gris.height))
    )
    ay = clair[2] * 8
    h = min(image.height, image.width * 3 // 8)
    haut = max(0, min(image.height - h, round(ay - ASTRE_Y * h)))
    bande = image.crop((0, haut, h * 8 // 3, haut + h))
    petit = bande.convert("RGB").resize((L, H), Image.BOX)
    petit = petit.quantize(COULEURS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    return petit.convert("RGBA")


def sommet(px, x, hauteur):
    for y in range(hauteur):
        if px[x, y][3] >= 128:
            return y
    return hauteur


def calque(image, nom):
    facteur = L / image.width
    if nom in ECHELLE:
        # Calque reduit : on recadre la source pour garder la largeur pleine.
        e = ECHELLE[nom]
        petit = image.resize((round(L * e), round(image.height * facteur * e)), Image.BOX)
        large = Image.new("RGBA", (L, petit.height), (0, 0, 0, 0))
        large.alpha_composite(petit, ((L - petit.width) // 2, 0))
        petit = large
    else:
        petit = image.resize((L, round(image.height * facteur)), Image.BOX)
    boite = petit.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox()
    if not boite:
        raise SystemExit(f"{nom} : calque vide")
    px = petit.load()

    # Raccord : on decale chaque colonne verticalement pour que le relief ait
    # la meme hauteur aux deux bords. Glissement entier, aucun pixel melange.
    gauche = sommet(px, 0, petit.height)
    droite = sommet(px, L - 1, petit.height)
    ecart = droite - gauche if nom not in ("avant", "sol") else 0

    resultat = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    sortie = resultat.load()
    decalage = HAUT[nom] - boite[1]
    # Calque fait d'objets poses (ruines, arbres) et non d'un relief plein :
    # c'est leur PIED qui compte. On le pose juste sous la ligne de sol,
    # sinon ils flottent ou s'enfoncent selon leur hauteur.
    plein = boite[3] >= petit.height - 1
    if nom in ("lointain", "moyen") and not plein:
        decalage = HAUT["sol"] + ENFOUI - boite[3]
    for x in range(L):
        glisse = decalage - round(ecart * (x / (L - 1) - 0.5))
        dernier = None
        for y in range(H):
            source = y - glisse
            if 0 <= source < petit.height and px[x, source][3] >= 128:
                sortie[x, y] = px[x, source]
                dernier = px[x, source]
            elif dernier and plein and nom != "avant" and source >= petit.height:
                # Relief plein : on le prolonge jusqu'en bas, avec la teinte
                # d'un peu plus haut (la derniere ligne est souvent un lisere).
                sortie[x, y] = px[x, max(0, petit.height - 4)]
    if nom == "sol":
        # Aucun trou sous la ligne de sol, quoi qu'ait livre le generateur.
        for x in range(L):
            for y in range(HAUT["sol"], H):
                if not sortie[x, y][3]:
                    haut = sortie[x, max(HAUT["sol"], y - 4)]
                    sortie[x, y] = haut if haut[3] else sortie[max(0, x - 1), y]
    resultat = durcir(resultat)
    if nom == "moyen" and couture(resultat) > COUTURE_MAX:
        # Bords irreconciliables (un batiment coupe par le bord) : on livre la
        # tuile suivie de son miroir. Deux fois plus large, raccord parfait.
        double = Image.new("RGBA", (L * 2, H), (0, 0, 0, 0))
        double.paste(resultat, (0, 0))
        double.paste(resultat.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (L, 0))
        print(f"       {nom} : bords non raccordables, tuile doublee en miroir")
        return double
    return resultat


def couture(image):
    """Ecart moyen entre les deux bords, comme le mesure le validateur."""
    px = image.load()
    total = 0
    for y in range(image.height):
        g, d = px[0, y], px[image.width - 1, y]
        if (g[3] > 0) != (d[3] > 0):
            total += 255
        elif g[3]:
            total += sum(abs(g[c] - d[c]) for c in range(3)) / 3
    return total / image.height


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 1
    source, famille = Path(sys.argv[1]), sys.argv[2]
    cible = SORTIE / famille
    cible.mkdir(parents=True, exist_ok=True)
    for nom in ("ciel", "fond", "lointain", "moyen", "sol", "avant"):
        image = charger(source / f"{nom}.png")
        image = retoucher(image, famille, nom)
        resultat = ciel(image) if nom == "ciel" else calque(image, nom)
        resultat.save(cible / f"{nom}.png")
        print(f"ecrit  {famille}/{nom}.png")
    print(f"\nControle : python tools/validate_combat_backdrops.py {famille}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
