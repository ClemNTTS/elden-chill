/*
 * Decors de combat : quelle ambiance pour quelle zone.
 *
 * Aucune image : scene-combat.js DESSINE le decor a partir de ces recettes,
 * en pixel art, au premier affichage d'une zone. Cinquante et une zones
 * auraient demande cinquante et une illustrations, a produire, a licencier et
 * a telecharger ; neuf familles et un tirage propre a chaque zone donnent un
 * paysage different partout pour zero octet.
 *
 * COUCHE : donnees pures. Ni DOM ni import d'affichage.
 */

/**
 * Une famille = une palette et trois recettes de calques.
 *
 * Les formes citees ici (collines, tours, arbres...) sont les primitives de
 * scene-combat.js. Du plus lointain au plus proche, les teintes foncent : c'est
 * ce degrade qui donne la profondeur, pas le detail.
 */
export const FAMILLES = Object.freeze({
  plaine: {
    ambiance: "lucioles",
    ciel: ["#1d2a3a", "#3a4a4e", "#8a7a52", "#d2a85a"],
    astre: { couleur: "#f2dc9a", halo: "#d2a85a", x: 0.74, y: 0.34, rayon: 11 },
    lointain: { couleur: "#4d5a52", formes: ["collines"] },
    moyen: { couleur: "#2f3b33", formes: ["collines", "arbres"] },
    sol: { couleur: "#1f2a22", clair: "#3d5238", detail: "herbe" },
  },
  chateau: {
    ambiance: "poussiere",
    ciel: ["#151a26", "#27303f", "#4a5565", "#7d8794"],
    astre: { couleur: "#dfe6ee", halo: "#7d8794", x: 0.24, y: 0.26, rayon: 8 },
    lointain: { couleur: "#3a4352", formes: ["collines", "tours"] },
    moyen: { couleur: "#242b37", formes: ["colonnes", "murs"] },
    sol: { couleur: "#1a1f29", clair: "#3b4453", detail: "paves" },
  },
  lac: {
    ambiance: "lucioles",
    ciel: ["#101c2e", "#1f3a55", "#3f6a86", "#8fb6c4"],
    astre: { couleur: "#e8f4ff", halo: "#8fb6c4", x: 0.68, y: 0.24, rayon: 12 },
    lointain: { couleur: "#345a70", formes: ["collines", "fleches"] },
    moyen: { couleur: "#1e3a4c", formes: ["arbresMorts", "roseaux"] },
    sol: { couleur: "#142a38", clair: "#3f7088", detail: "eau" },
  },
  caelid: {
    ambiance: "braises",
    ciel: ["#2a0d10", "#5a1a16", "#9a3a22", "#d0703a"],
    astre: { couleur: "#f0b070", halo: "#d0703a", x: 0.3, y: 0.3, rayon: 13 },
    lointain: { couleur: "#5c2420", formes: ["pics"] },
    moyen: { couleur: "#3a1616", formes: ["collines", "arbresMorts"] },
    sol: { couleur: "#260f10", clair: "#6a2c22", detail: "herbe" },
  },
  souterrain: {
    ambiance: "poussiere",
    ciel: ["#07060f", "#12102a", "#231d48", "#3a2f66"],
    etoiles: 70,
    lointain: { couleur: "#1d1a3a", formes: ["stalactites", "colonnes"] },
    moyen: { couleur: "#131128", formes: ["stalagmites", "colonnes"] },
    sol: { couleur: "#0c0a1c", clair: "#3f3a7a", detail: "cristaux" },
  },
  volcan: {
    ambiance: "braises",
    ciel: ["#120808", "#2e0f0a", "#6a2410", "#c2531a"],
    lointain: { couleur: "#3a1710", formes: ["pics"] },
    moyen: { couleur: "#200e0b", formes: ["pics", "stalagmites"] },
    sol: { couleur: "#140908", clair: "#e0621c", detail: "braises" },
  },
  neige: {
    ambiance: "neige",
    ciel: ["#1c2738", "#3d5068", "#8195ab", "#d5dee8"],
    astre: { couleur: "#ffffff", halo: "#d5dee8", x: 0.76, y: 0.22, rayon: 7 },
    lointain: { couleur: "#93a5b8", formes: ["pics"] },
    moyen: { couleur: "#4a5d72", formes: ["collines", "sapins"] },
    sol: { couleur: "#aab8c6", clair: "#eef3f8", detail: "neige" },
  },
  capitale: {
    ambiance: "lucioles",
    ciel: ["#2a2010", "#5c4518", "#a8842e", "#ecd07a"],
    astre: { couleur: "#fff4c8", halo: "#ecd07a", x: 0.5, y: 0.3, rayon: 15 },
    lointain: { couleur: "#7a6126", formes: ["tours", "fleches"] },
    moyen: { couleur: "#4a3a18", formes: ["colonnes", "arbres"] },
    sol: { couleur: "#2e2410", clair: "#8a7030", detail: "paves" },
  },
  tempete: {
    ambiance: "poussiere",
    ciel: ["#0e0d18", "#252238", "#4a4460", "#8a80a0"],
    etoiles: 24,
    lointain: { couleur: "#35314c", formes: ["tours", "pics"] },
    moyen: { couleur: "#201d30", formes: ["colonnes", "murs"] },
    sol: { couleur: "#15131f", clair: "#5a5378", detail: "paves" },
  },
});

/** Formes que scene-combat.js sait dessiner. Un test tient les deux alignes. */
export const FORMES_CONNUES = Object.freeze([
  "collines",
  "pics",
  "tours",
  "fleches",
  "colonnes",
  "murs",
  "arbres",
  "arbresMorts",
  "sapins",
  "roseaux",
  "stalagmites",
  "stalactites",
]);

/** Calques d'un decor, du plus lointain au plus proche. */
export const CALQUES = Object.freeze([
  "ciel",
  "fond",
  "lointain",
  "moyen",
  "sol",
  "avant",
]);

/*
 * Familles dont les fonds ILLUSTRES sont livres.
 *
 * Tant qu'une famille n'est pas ici, son decor est dessine par le code. Pour
 * en brancher une : deposer ses six fichiers (docs/brief-fonds-combat.md),
 * passer tools/validate_combat_backdrops.py, puis ajouter son nom a la liste.
 * Une liste, et non une detection : on ne demande pas au navigateur des
 * fichiers qui n'existent pas.
 */
export const FONDS_ILLUSTRES = Object.freeze([
  "plaine",
  "chateau",
  "lac",
  "caelid",
  "souterrain",
  "volcan",
  "neige",
  "capitale",
  "tempete",
]);

export const DOSSIER_FONDS = "assets/sprites/scene/combat";

/** Fichier d'un calque illustre, ou null si la famille est encore dessinee. */
export const fichierDeFond = (famille, calque) =>
  FONDS_ILLUSTRES.includes(famille) && CALQUES.includes(calque)
    ? `${DOSSIER_FONDS}/${famille}/${calque}.png`
    : null;

export const FAMILLE_PAR_DEFAUT = "plaine";

/** Zones rattachees a une famille. Une zone absente prend la plaine. */
const ZONES = {
  chateau: [
    "morne_castle",
    "enter_stormwind_castle",
    "stormwind_castle",
    "redmane_castle",
    "shaded_castle",
    "castle_sol",
    "caria_mansion",
    "divine_tower",
    "evergaol_champions",
  ],
  lac: [
    "limgrave_lake",
    "liurnia_south",
    "liurnia_marsh",
    "liurnia_east",
    "liurnia_west",
    "raya_lucaria_academy",
    "carrion_marsh",
  ],
  caelid: [
    "caelid_west",
    "caelid_south",
    "caelid_dragonbarrow",
    "rotlake",
    "bestial_sanctum",
  ],
  souterrain: [
    "siofra_river",
    "nokron",
    "ainsel_river",
    "deeproot_depths",
    "giants_catacombs",
    "mohgwyn_palace",
  ],
  volcan: ["mount_gelmir", "volcano_manor", "rykard_lair"],
  neige: [
    "forbidden_land",
    "mountaintops",
    "consecrated_snowfield",
    "miquella_haligtree",
    "elphael",
  ],
  capitale: [
    "altus_plateau",
    "leyndell_royal",
    "leyndell_ash",
    "erdtree_throne",
  ],
  tempete: [
    "crumbling_farum_azula",
    "farum_azula_deep",
    "trial_watcher",
    "trial_twin",
    "trial_hollow",
    "trial_first",
  ],
};

const FAMILLE_DE_ZONE = new Map(
  Object.entries(ZONES).flatMap(([famille, zones]) =>
    zones.map((zone) => [zone, famille]),
  ),
);

export const familleDeZone = (zoneId) =>
  FAMILLE_DE_ZONE.get(zoneId) || FAMILLE_PAR_DEFAUT;

/**
 * Graine du tirage d'une zone : deux zones de la meme famille partagent leurs
 * couleurs, pas leur relief. Stable d'une session a l'autre.
 */
export const graineDeZone = (zoneId) => {
  let h = 2166136261;
  for (const c of String(zoneId || "")) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Generateur pseudo-aleatoire a graine (mulberry32). */
export const tirage = (graine) => {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Recette complete du decor d'une zone. */
export const decorDeZone = (zoneId) => {
  const famille = familleDeZone(zoneId);
  return { famille, graine: graineDeZone(zoneId), ...FAMILLES[famille] };
};
