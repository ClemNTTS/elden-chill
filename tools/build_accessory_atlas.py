"""Genere assets/sprites/atlas/accessories.png.

Les packs itch.io fournis ne contiennent aucune icone de bijou. Les 25 formes
(anneau, amulette, gantelet...) sont des dessins fournis, en niveaux de gris,
dans tools/sources/accessoires-1.png a -3.png : des planches de 3x3 cellules
de 16px. Ce script les decoupe et les reteinte par palette.

Elles etaient auparavant tracees par code en aplats geometriques : a cote des
armes et des armures du pack, ombrees a la main, elles juraient.

Une entree ITEMS associe un identifiant d'objet a une forme et une palette.
L'ordre de ITEMS fixe les cellules : ACCESSORY_CELLS (icons.js) en depend.

Relancer avec :  python tools/build_accessory_atlas.py
"""

import os

from PIL import Image

from pixelart import CELL, CLEAR, OUTLINE, PALETTES, hexrgb

COLS = 8
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RACINE, "assets", "sprites", "atlas", "accessories.png")
SOURCES = os.path.join(RACINE, "tools", "sources")

# Les formes de chaque planche, ligne par ligne. None = cellule vide.
PLANCHES = {
    "accessoires-1.png": [
        # Le medaillon de cette planche se lisait comme une bourse : il est
        # remplace par celui de la planche 3.
        "ring", None, "amulet",
        "heart", "feather", "seed",
        "gauntlet", "mask", "boot",
    ],
    "accessoires-2.png": [
        "shackle", "wings", "shard",
        "moon", "needle", "shield",
        "horn", "eye", None,
    ],
    "accessoires-3.png": [
        "book", "scroll", "purse",
        "chalice", "jar", "seal",
        "coin", "medallion", "pavise",
    ],
}
COTE_PLANCHE = 3

# Les dessins comptent cinq niveaux : trait, trois gris, blanc. Les seuils
# tombent entre deux niveaux (26, 88, 155, 216, 255).
SEUIL_TRAIT = 57
SEUIL_SOMBRE = 121
SEUIL_MOYEN = 185
SEUIL_CLAIR = 235

# Un blanc enferme par le trait est un reflet, sauf sur ces formes ou c'est un
# trou. La liste est explicite : un seuil d'aire prenait la croix blanche du
# medaillon (18 pixels) pour un trou.
FORMES_TROUEES = {"ring", "shackle"}

VOISINS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def _regions(cases):
    """Decoupe un ensemble de cases en composantes 4-connexes."""
    restantes = set(cases)
    while restantes:
        depart = restantes.pop()
        region, pile = {depart}, [depart]
        while pile:
            x, y = pile.pop()
            for dx, dy in VOISINS:
                voisin = (x + dx, y + dy)
                if voisin in restantes:
                    restantes.remove(voisin)
                    region.add(voisin)
                    pile.append(voisin)
        yield region


def _transparent(gris, trouee):
    """Les cases a vider : le fond, son lisere, et les trous.

    Le fond est le blanc qu'on atteint depuis le bord de la cellule. On ne
    traverse QUE du blanc : le trait des dessins a des ouvertures (la boucle
    du medaillon, la pointe de la plume), et traverser les gris vidait
    l'interieur de cinq formes.

    Le lisere est le gris que le dessin laisse a l'exterieur des angles du
    trait : il touche le fond, et aucun gris qui soit lui-meme a l'abri du
    fond. Sur fond sombre il ferait un halo.
    """
    blancs = {
        (x, y)
        for y in range(CELL)
        for x in range(CELL)
        if gris[x, y] > SEUIL_CLAIR
    }
    vide = set()
    for region in _regions(blancs):
        au_bord = any(x in (0, CELL - 1) or y in (0, CELL - 1) for x, y in region)
        if au_bord or trouee:
            vide |= region

    def voisins(case):
        return [(case[0] + dx, case[1] + dy) for dx, dy in VOISINS]

    def hors_cellule(case):
        return not (0 <= case[0] < CELL and 0 <= case[1] < CELL)

    matiere = {
        (x, y)
        for y in range(CELL)
        for x in range(CELL)
        if SEUIL_TRAIT < gris[x, y] <= SEUIL_CLAIR
    }
    exposee = {
        c for c in matiere if any(v in vide or hors_cellule(v) for v in voisins(c))
    }
    abritee = matiere - exposee
    lisere = {c for c in exposee if not any(v in abritee for v in voisins(c))}
    return vide | lisere


def charger_formes():
    """Retourne {nom: image 16x16 en niveaux de gris}."""
    formes = {}
    for fichier, noms in PLANCHES.items():
        planche = Image.open(os.path.join(SOURCES, fichier)).convert("L")
        attendu = COTE_PLANCHE * CELL
        if planche.size != (attendu, attendu):
            raise SystemExit(f"{fichier} : {planche.size}, attendu {attendu}x{attendu}")
        for index, nom in enumerate(noms):
            if nom is None:
                continue
            x, y = (index % COTE_PLANCHE) * CELL, (index // COTE_PLANCHE) * CELL
            formes[nom] = planche.crop((x, y, x + CELL, y + CELL))
    return formes


def rendre(forme, palette_name, trouee=False):
    """Reteinte une forme : chaque niveau de gris prend un cran de la palette."""
    sombre, moyen, clair, _accent_sombre, reflet = (
        hexrgb(c) for c in PALETTES[palette_name]
    )
    gris = forme.load()
    vide = _transparent(gris, trouee)
    cellule = Image.new("RGBA", (CELL, CELL), CLEAR)
    sortie = cellule.load()
    for y in range(CELL):
        for x in range(CELL):
            if (x, y) in vide:
                continue
            niveau = gris[x, y]
            if niveau <= SEUIL_TRAIT:
                sortie[x, y] = OUTLINE
            elif niveau <= SEUIL_SOMBRE:
                sortie[x, y] = sombre
            elif niveau <= SEUIL_MOYEN:
                sortie[x, y] = moyen
            elif niveau <= SEUIL_CLAIR:
                sortie[x, y] = clair
            else:
                sortie[x, y] = reflet
    return cellule


# --------------------------------------------------------------------------
# Les 25 accessoires, dans l'ordre de l'atlas (8 par ligne).
# --------------------------------------------------------------------------

ITEMS = [
    ("rune_fragment",                 "shard",     "gold"),
    ("crimson_amber",                 "medallion", "amber"),
    ("scholars_ring",                 "ring",      "glint"),
    ("leather_boots",                 "boot",      "leather"),
    ("margit_shackle",                "shackle",   "iron"),
    ("troll_necklace",                "amulet",    "bone"),
    ("burned_dragon_hearth",          "heart",     "amber"),
    ("radagon_scarseal",              "seal", "blood"),

    ("forged_grip",                   "gauntlet",  "iron"),
    ("godrick_great_rune",            "medallion", "gold"),
    ("winged_sword_insignia",         "wings",     "steel"),
    ("vermilion_seed",                "seed",      "blood"),
    ("stormhawk_feather",             "feather",   "steel"),
    ("moon_of_nokstella",             "moon",      "moonlit"),
    ("black_knife_gauntlets",         "gauntlet",  "obsidian"),
    ("glintstone_dragon_heart",       "heart",     "glint"),

    ("karolos_mask",                  "mask",      "glint"),
    ("heavy_crystal_gauntlets",       "gauntlet",  "crystal"),
    ("bog_amulet",                    "amulet",    "bog"),
    ("rotten_dragon_heart",           "heart",     "rot"),
    ("guillotine_pendant",            "amulet",    "iron"),
    ("sentinel_greatshield_talisman", "shield",    "gold"),
    ("carian_troll_gauntlet",         "gauntlet",  "moonlit"),
    ("finger_stitcher_needle",        "needle",    "bone"),

    ("lunar_resilience_talisman",     "moon",      "crystal"),
    ("ainsel_starmap",                "scroll", "moonlit"),
    ("prince_bark_talisman",          "medallion", "bog"),
    ("rotbloom_idol",                 "mask",      "rot"),
    ("celestial_dew_talisman",        "amulet",    "crystal"),
    ("horn_bow_talisman",             "horn",      "leather"),
    ("starlight_pendant",             "amulet",    "moonlit"),
    ("ancestral_spirit_horn",         "horn",      "bone"),

    ("ancestral_renaissance_horn",    "horn",      "gold"),
    ("altus_exec_sigil",              "medallion", "obsidian"),
    ("gelmir_dragon_eye",             "eye",       "blood"),
    ("arena_colossus_token",          "coin", "steel"),
    ("azula_black_idol",              "mask",      "obsidian"),
    ("talisman_posture",              "shield",    "steel"),
    ("talisman_execution",            "shield",    "blood"),
    ("talisman_storm_dragon",         "wings",     "glint"),

    ("talisman_blackrot",             "seed",      "rot"),
    ("talisman_wayfarer",             "ring",      "leather"),

    # Version complete : quatorze accessoires livres avec le contenu tardif
    # n'avaient aucune icone et s'affichaient en carre hachure.
    #
    # Chaque couple forme/palette doit etre UNIQUE : le rendu ne depend que de
    # ces deux valeurs, donc deux bijoux qui les partagent donnent exactement
    # la meme image. Cinq collisions au premier essai.
    ("madding_charm",                    "eye",         "spark"),
    ("deathroot_charm",                  "seed",        "putrid"),
    ("briar_thorn_seal",                 "seal",   "bramble"),
    ("manor_contract_seal",              "seal",   "ember"),
    ("blasphemous_chalice",              "chalice",       "blood"),
    ("tower_seal_ring",                  "shield",      "glint"),
    ("jar_luck_charm",                   "jar",        "amber"),
    ("starlight_shard",                  "shard",       "moonlit"),
    ("zamor_ice_seal",                   "seal",   "hoarfrost"),
    ("destined_death_rune",              "shard",       "obsidian"),
    ("lansseax_glaive_ring",             "ring",        "spark"),
    ("ashen_capital_seal",               "seal",      "obsidian"),
    ("scarlet_bloom_charm",              "feather",     "rot"),
    ("golden_order_seal",                "seal",        "gold"),

    # Marais de la Charogne (panoplie CHAROGNARD), ajoutee apres coup et donc
    # en fin de liste : deplacer une entree decalerait tous les index suivants
    # et desynchroniserait ACCESSORY_CELLS dans icons.js.
    ("plague_amulet",                    "amulet",      "rot"),

    # Butin des contrats de zone et sceau du Necromancien : livres sans
    # cellule, ils s'affichaient en carre hachure.
    ("necromancer_seal",                 "seal",   "putrid"),
    ("seal_of_the_pact",                 "seal",   "iron"),
    ("ledger_of_debts",                  "book",      "leather"),
    ("unsigned_clause",                  "scroll",     "bone"),
    ("widows_token",                     "coin",        "obsidian"),
    ("bailiffs_brand",                   "shackle",     "ember"),
    ("leaded_purse",                     "purse",   "leather"),
    # Une ARME : la planche d'armes du pack n'a aucun bouclier.
    ("vigil_greatshield",                "pavise",      "iron"),
]

# --------------------------------------------------------------------------
# Assemblage
# --------------------------------------------------------------------------

def main():
    formes = charger_formes()
    rows = (len(ITEMS) + COLS - 1) // COLS
    atlas = Image.new("RGBA", (COLS * CELL, rows * CELL), CLEAR)
    vus = {}
    print("Correspondance a reporter dans icons.js :")
    for index, (entry_id, shape, palette) in enumerate(ITEMS):
        if shape not in formes:
            raise SystemExit(f"forme inconnue pour {entry_id} : {shape}")
        if palette not in PALETTES:
            raise SystemExit(f"palette inconnue pour {entry_id} : {palette}")
        if (shape, palette) in vus:
            raise SystemExit(
                f"{entry_id} et {vus[(shape, palette)]} partagent {shape}/{palette} : "
                "ils auraient la meme image"
            )
        vus[(shape, palette)] = entry_id
        col, row = index % COLS, index // COLS
        cellule = rendre(formes[shape], palette, shape in FORMES_TROUEES)
        atlas.alpha_composite(cellule, (col * CELL, row * CELL))
        print(f"  {entry_id:32s} col={col} row={row}   ({shape}/{palette})")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    atlas.save(OUT)
    print()
    print(f"{OUT}  {atlas.size[0]}x{atlas.size[1]}  {len(ITEMS)} accessoires, {COLS}x{rows} cellules")


if __name__ == "__main__":
    main()
