"""Remet les accents sur les textes francais affiches par le jeu.

Les textes ecrits dans le code l'ont ete sans accents ; ceux des tables de
donnees en portent. A l'ecran les deux se cotoient : « Dexterite » a cote de
« Médaillon d'Ambre ». Ce script applique UNE fonction mot a mot, la meme,
aux litteraux du code, aux textes d'index.html et aux cles de
locales/en-code.json (dont la cle EST le texte francais).

Ne sont accentues que les mots sans ambiguite. « equipe » peut etre « équipe »
ou « équipé » : ces cas passent par CONTEXTES, des expressions entieres.

    python tools/accentue.py            compte et montre, sans rien ecrire
    python tools/accentue.py --ecrire   applique
"""

import glob
import json
import re
import sys

MOTS = """
abime abîme|academie académie|acceder accéder|accelere accélère|accelerent accélèrent
affame affamé|amelioration amélioration|ameliorations améliorations|apotre apôtre
apres après|arenes arènes|arrete arrête|arretent arrêtent|arreter arrêter
arriere arrière|attenues atténués|avidite avidité|benediction bénédiction
benedictions bénédictions|bete bête|blasphematoire blasphématoire|blaspheme blasphème
brulants brûlants|brulent brûlent|brulez brûlez|brulure brûlure|cede cède|cedent cèdent
celebrant célébrant|ceramique céramique|chaine chaîne|chateau château|cle clé
comete comète|competence compétence|conquerant conquérant|connait connaît
constament constamment|controle contrôle|creatures créatures|deblocages déblocages
debloquez débloquez|debut début|declenchement déclenchement|declenchent déclenchent
decoction décoction|decouvert découvert|decouvertes découvertes|decret décret
dedouble dédouble|dedoublent dédoublent|defensif défensif|defi défi
definitif définitif|definitifs définitifs|definitivement définitivement
degaine dégaine|degats dégâts|degressifs dégressifs|deja déjà|dela delà|delai délai
depart départ|depasserait dépasserait|depecage dépeçage|deplier déplier
deploie déploie|depouille dépouille|derive dérive|derniere dernière|deroule déroule
derriere derrière|detache détache|detour détour|devore dévore|dexterite dextérité
dezoomer dézoomer|differents différents|disparait disparaît|ecaille écaille
ecailles écailles|ecarlate écarlate|ecarlates écarlates|echange échange|echo écho
echos échos|eclaircir éclaircir|eclairs éclairs|eclat éclat|ecorce écorce
ecouter écouter|ecrase écrase|ecraser écraser|ecrira écrira|egal égal|egaux égaux
elan élan|elite élite|elites élites|eloigne éloigne|enchaine enchaîne
enchainent enchaînent|enchainer enchaîner|endeuilles endeuillés
entierement entièrement|epaisse épaisse|epargne épargne|epeiste épéiste
epines épines|epreuve épreuve|epreuves épreuves|equipement équipement
equiper équiper|erudit érudit|eruption éruption|etait était|etape étape|ete été
eteinte éteinte|eternelle éternelle|etes êtes|etire étire|etouffe étouffe
etourdissent étourdissent|etre être|evanouissent évanouissent|evenement événement
evenements événements|executeur exécuteur|execution exécution|executions exécutions
executoire exécutoire|extreme extrême|facon façon|fete fête|fidele fidèle
fleau fléau|frenesie frénésie|frontiere frontière|geant géant|geants géants
grace grâce|guerriere guerrière|heritage héritage|heros héros|immunite immunité
juvenile juvénile|lache lâche|lanciere lancière|legendaire légendaire
legendaires légendaires|legerement légèrement|leve lève|libere libère
lucidite lucidité|lumiere lumière|malediction malédiction|meme même|moitie moitié
necrolimbe nécrolimbe|penetration pénétration|perpetuel perpétuel
perpetuelle perpétuelle|pese pèse|piece pièce|pieges pièges|possedes possédés
precedent précédent|precedente précédente|precise précise|precoce précoce
predateurs prédateurs|premiere première|preparation préparation|pretre prêtre
probabilite probabilité|profondement profondément|protegent protègent
putrefaction putréfaction|rachete rachète|reapparait réapparaît|recoit reçoit
recolte récolte|recolter récolter|recompense récompense|recuperer récupérer
recus reçus|reduction réduction|reduire réduire|reduit réduit|reduite réduite
reduits réduits|reel réel|regeneration régénération|region région|regle règle
reinitialise réinitialise|reinitialiser réinitialiser|releve relève|reparti réparti
repere repère|repond répond|reponse réponse|represailles représailles
resistance résistance|resistances résistances|resonne résonne|resonner résonner
reveille réveille|rodeur rôdeur|sacrileges sacrilèges|selection sélection
selectionnez sélectionnez|separent séparent|sepultures sépultures
serieuse sérieuse|sortilege sortilège|souleve soulève|special spécial
supplementaire supplémentaire|supplementaires supplémentaires
telecharge télécharge|telecharger télécharger|teleporte téléporte
tempete tempête|tempetes tempêtes|tete tête|tetes têtes|trebuche trébuche
tres très|trone trône|verifiez vérifiez|volonte volonté|voute voûte|zero zéro
renaitre renaître|repait repaît|numero numéro|sacre sacré|envoye envoyé
dore doré|noye noyé|modere modéré|desactivee désactivée|activee activée
eleve élevé|eleves élevés|debloque débloqué|equipe équipé|equipes équipés
complete complète|cote côté|cotes côtés|ca ça|appliques appliqués|croises croisés
expedition expédition|expeditions expéditions
"""
MOTS = dict(p.split() for ligne in MOTS.strip().splitlines() for p in ligne.split("|"))

# Radicaux des participes feminins en -ee(s) : la finale est traitee a part.
RADICAUX = {
    "debloqu": "débloqu", "demarr": "démarr", "depens": "dépens", "destin": "destin",
    "epargn": "épargn", "ep": "ép", "equip": "équip", "etoil": "étoil",
    "identifi": "identifi", "mar": "mar", "nu": "nu", "posed": "posed",
    "possed": "posséd", "reper": "repér", "repertori": "répertori",
    "securis": "sécuris", "selectionn": "sélectionn", "restaur": "restaur",
    "nettoy": "nettoy", "desactiv": "désactiv",
}

# Expressions entieres, pour les mots qui ont deux lectures.
CONTEXTES = [
    (r"\bjusqu'a\b", "jusqu'à"),
    (r"\bJusqu'a\b", "Jusqu'à"),
    # « a » : la preposition, sauf la ou c'est le verbe avoir (il n'a, il y a,
    # qui a, a ete, chaque coup a 25% de chance).
    (
        r"(?<!n')(?<!\by )(?<!\bqui )(?<!\bQui )\ba (?!(?:ete|été|un prix|plus|pas|refuse|tente|vaincu)\b)(?!\{?\d[^.]{0,24}de chance)",
        "à ",
    ),
    (r"\bA (?=[a-zéèA-ZÉ]{2})", "À "),
    (r"\ba (refus|tent)e\b", r"a \1é"),
    (r"\bmaximum porte a\b", "maximum porté a"),
    (r"\b(sont) ajoutes\b", r"\1 ajoutés"),
    (r"\best (empoisonn|ferm)e\b", r"est \1é"),
    (r"\b(deja|déjà) notes\b", r"\1 notés"),
    (r"\b(etre|être) relance\b", r"\1 relancé"),
    (r"\b(etes|êtes) soigne\b", r"\1 soigné"),
    (r"\bavez termine\b", "avez terminé"),
    (r"\b(ete|été) modifie\b", r"\1 modifié"),
    (r"\bobjet porte\b", "objet porté"),
    (r"\b(degats|dégâts) infliges\b", r"\1 infligés"),
    (r"\blaisse vide\b", "laissé vide"),
    (r"\bou (l'on|vous êtes|vous etes)\b", r"où \1"),
    (
        r"\b(Equipe|equipe)\b(?= (le|la|les|l'|votre|vos|un|une)\b)",
        lambda m: ("É" if m.group(1)[0] == "E" else "é") + m.group(1)[1:],
    ),
]

LETTRE = "A-Za-zÀ-ÿ"
MOT = re.compile(rf"(?<![{LETTRE}0-9_#.$/\\-])([{LETTRE}]+)(?![{LETTRE}0-9_-])(?!\((?!s\)))")
CHAINE = re.compile(rf"[{LETTRE}]+(?:-[{LETTRE}]+)+")


def casse(source, cible):
    """Rend `cible` avec la casse de `source` (EPEE, Epee, epee)."""
    if source.isupper() and len(source) > 1:
        return cible.upper()
    if source[0].isupper():
        return cible[0].upper() + cible[1:]
    return cible


def un_mot(mot):
    bas = mot.lower()
    if bas in MOTS:
        return casse(mot, MOTS[bas])
    for fin in ("ees", "ee"):
        if bas.endswith(fin) and len(bas) > len(fin) + 1:
            radical = bas[: -len(fin)]
            radical = RADICAUX.get(radical, MOTS.get(radical + "e", radical + "e")[:-1])
            return casse(mot, radical + "é" + fin[1:])
    return mot


def accentue(texte):
    """La fonction unique : appliquee au code, au HTML et aux cles."""
    for motif, remplacement in CONTEXTES:
        texte = re.sub(motif, remplacement, texte)
    # Mots composes (Sans-Eclat, lui-meme) : chaque partie est un mot. Une
    # classe CSS (rarity-legendaire) n'arrive pas ici : litteral() ecarte les
    # litteraux qui ne sont qu'une liste de classes ou un selecteur.
    def compose(m):
        return "-".join(un_mot(p) for p in m.group(0).split("-"))

    morceaux = []
    fin = 0
    for m in CHAINE.finditer(texte):
        morceaux.append(MOT.sub(lambda x: un_mot(x.group(1)), texte[fin : m.start()]))
        avant = texte[m.start() - 1] if m.start() else " "
        morceaux.append(m.group(0) if avant in "#._-/" else compose(m))
        fin = m.end()
    morceaux.append(MOT.sub(lambda x: un_mot(x.group(1)), texte[fin:]))
    return "".join(morceaux)


def hors_balises(texte, dans_balise=False):
    """Applique `accentue` au texte, jamais a l'interieur d'une balise."""
    sortie, tampon = [], []
    # Un `>` avant tout `<` ferme une balise ouverte dans un litteral voisin.
    premier_ferme, premier_ouvre = texte.find(">"), texte.find("<")
    if premier_ferme >= 0 and (premier_ouvre < 0 or premier_ferme < premier_ouvre):
        dans_balise = True
    for i, c in enumerate(texte):
        if dans_balise:
            sortie.append(c)
            if c == ">":
                dans_balise = False
        elif c == "<" and i + 1 < len(texte) and (texte[i + 1].isalpha() or texte[i + 1] in "/!"):
            sortie.append(accentue("".join(tampon)))
            tampon = []
            sortie.append(c)
            dans_balise = True
        else:
            tampon.append(c)
    sortie.append(accentue("".join(tampon)))
    return "".join(sortie)


def sans_accents(texte):
    """Forme de controle : une source accentuee doit s'y reduire a l'originale."""
    import unicodedata

    plat = "".join(c for c in unicodedata.normalize("NFD", texte) if unicodedata.category(c) != "Mn")
    return re.sub(r"[a-zA-Z]+", "x", plat)


AVANT_REGEX = set("(,=:[!&|?{};\n")


def traite_js(src, affiches):
    """Rend la source avec ses litteraux AFFICHES accentues, et la liste des changements.

    Chaque fonction REND le texte qu'elle a lu : rien n'est ecrit dans un
    tampon partage. Une premiere version le faisait et sortait les litteraux
    imbriques (`${a ? "x" : "y"}`) avant le gabarit qui les contient.
    """
    changements = []
    i, n = 0, len(src)

    def litteral(texte):
        # Un litteral est un texte s'il est connu de l'inventaire des textes
        # affiches (entier, ou comme morceau entre deux trous d'un gabarit ou
        # d'une concatenation), ou s'il a l'allure d'une phrase.
        connu = any(p.strip() in affiches for p in re.split(r"<[^>]*>", texte) if p.strip())
        if not connu:
            if not re.search(r"\s", texte.strip(" \n\t>")):
                return texte
            # Selecteurs, chemins, listes de classes : rien d'un texte. Une
            # virgule suivie d'une espace ou une apostrophe, c'est une phrase.
            if re.fullmatch(r"[a-z0-9_ .#>\[\]=\"*:()/-]*", texte):
                return texte
        neuf = hors_balises(texte)
        if neuf != texte:
            changements.append((texte, neuf))
        return neuf

    def chaine(guillemet):
        nonlocal i
        debut = i
        i += 1
        tampon, morceaux = [], [guillemet]
        while i < n and src[i] != guillemet:
            if src[i] == "\\":
                tampon.append(src[i : i + 2])
                i += 2
            elif guillemet == "`" and src.startswith("${", i):
                morceaux.append(litteral("".join(tampon)))
                tampon = []
                i += 2
                morceaux.append("${" + code("}") + "}")
            elif guillemet != "`" and src[i] == "\n":
                # Chaine non fermee : ce n'en etait pas une. On rend tel quel.
                return src[debut:i]
            else:
                tampon.append(src[i])
                i += 1
        morceaux.append(litteral("".join(tampon)))
        i += 1
        return "".join(morceaux) + guillemet

    def code(fin):
        nonlocal i
        local = []
        profondeur = 0

        def precedent():
            for bloc in reversed(local):
                nu = bloc.rstrip(" \t")
                if nu:
                    return nu
            return "\n"

        while i < n:
            c = src[i]
            if src.startswith("//", i):
                j = src.find("\n", i)
                j = n if j < 0 else j
                local.append(src[i:j])
                i = j
            elif src.startswith("/*", i):
                j = src.find("*/", i + 2)
                j = n if j < 0 else j + 2
                local.append(src[i:j])
                i = j
            elif c in "\"'`":
                local.append(chaine(c))
            elif c == "/" and (precedent()[-1] in AVANT_REGEX or precedent().endswith("return")):
                j, classe = i + 1, False
                while j < n and (src[j] != "/" or classe) and src[j] != "\n":
                    if src[j] == "\\":
                        j += 1
                    elif src[j] == "[":
                        classe = True
                    elif src[j] == "]":
                        classe = False
                    j += 1
                local.append(src[i : j + 1])
                i = j + 1
            elif fin and c == "{":
                profondeur += 1
                local.append(c)
                i += 1
            elif fin and c == "}":
                if profondeur == 0:
                    i += 1
                    return "".join(local)
                profondeur -= 1
                local.append(c)
                i += 1
            else:
                local.append(c)
                i += 1
        return "".join(local)

    return code(None), changements


def traite_html(src):
    changements = []

    def texte(m):
        neuf = accentue(m.group(2))
        if neuf != m.group(2):
            changements.append((m.group(2).strip(), neuf.strip()))
        return m.group(1) + neuf

    def attribut(m):
        neuf = accentue(m.group(2))
        if neuf != m.group(2):
            changements.append((m.group(2), neuf))
        return m.group(1) + neuf + '"'

    tete, corps = src.split("<body", 1)
    corps = re.sub(r"(>)([^<>]+)(?=<)", texte, corps)
    corps = re.sub(r'((?:title|aria-label|placeholder|alt)=")([^"]*)"', attribut, corps)
    return tete + "<body" + corps, changements


def main():
    ecrire = "--ecrire" in sys.argv
    code_fr = json.load(open("locales/code-fr.json", encoding="utf-8"))
    affiches = set(code_fr if isinstance(code_fr, list) else code_fr.keys())
    affiches |= {str(v) for v in json.load(open("locales/fr.json", encoding="utf-8")).values()}
    # Les morceaux entre deux trous : `"Eclaircir " + nom` ne donne au lexeur
    # que « Eclaircir », alors que l'inventaire connait « Eclaircir {1} ».
    for fragment in list(affiches):
        for morceau in re.split(r"\{\d+\}|<[^>]*>", fragment):
            if len(morceau.strip()) > 2:
                affiches.add(morceau.strip())

    fichiers = [f for f in glob.glob("*.js") if not f.startswith("biome.config")]
    for dossier in ("items", "monsters", "shared"):
        fichiers += glob.glob(f"{dossier}/*.js")
    total = []
    for f in sorted(fichiers):
        src = open(f, encoding="utf-8", newline="").read()
        neuf, changements = traite_js(src, affiches)
        total += [(f, a, b) for a, b in changements]
        assert sans_accents(neuf) == sans_accents(src), f"{f} : le code a bouge"
        if ecrire and neuf != src:
            open(f, "w", encoding="utf-8", newline="").write(neuf)
    src = open("index.html", encoding="utf-8", newline="").read()
    neuf, changements = traite_html(src)
    total += [("index.html", a, b) for a, b in changements]
    if ecrire and neuf != src:
        open("index.html", "w", encoding="utf-8", newline="").write(neuf)

    chemin = "locales/en-code.json"
    en = json.load(open(chemin, encoding="utf-8"))
    # Une cle deja accentuee l'emporte sur sa jumelle sans accent.
    cles = {accentue(k): v for k, v in en.items()}
    cles.update({k: v for k, v in en.items() if accentue(k) == k})
    for k in en:
        if accentue(k) != k and accentue(k) in en:
            print("  fusion :", k)
    if ecrire:
        open(chemin, "w", encoding="utf-8", newline="").write(
            json.dumps(cles, ensure_ascii=False, indent=2) + "\n"
        )

    json.dump(total, open(sys.argv[-1], "w", encoding="utf-8"), ensure_ascii=False, indent=0) if sys.argv[-1].endswith(".json") else None
    print(f"{len(total)} litteraux changes dans {len({f for f, _, _ in total})} fichiers")
    print(f"{sum(1 for k in en if accentue(k) != k)} cles de traduction renommees")


if __name__ == "__main__":
    main()
