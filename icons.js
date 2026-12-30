// Icones d'objets, decoupees dans les atlas 16x16.
//
// Trois sources :
//   - armes      : pack "16x16 Weapons RPG Icons", une planche par metal
//   - armures    : pack "16x16 Assorted RPG Icons" (armours.png)
//   - cendres    : le meme pack (books.png), les tomes lisent bien comme des arts
//   - accessoires: assets/sprites/atlas/accessories.png, genere par
//                  tools/build_accessory_atlas.py — aucun des packs ne fournit
//                  de bijoux, alors que le jeu en compte 42.
//
// Les coordonnees sont [colonne, ligne], relevees a la main sur les planches.
// Pour en changer une, ouvrir la planche concernee et compter les cellules.

import { ITEM_TYPES } from "./constants.js";
import { ITEMS } from "./item.js";

export const ICON_CELL = 16;

/** Grille de chaque planche, en cellules. */
export const ATLASES = {
  weaponsBronze: {
    src: "assets/sprites/atlas/weapons-bronze.png",
    cols: 24,
    rows: 20,
  },
  weaponsIron: {
    src: "assets/sprites/atlas/weapons-iron.png",
    cols: 24,
    rows: 20,
  },
  weaponsSteel: {
    src: "assets/sprites/atlas/weapons-steel.png",
    cols: 24,
    rows: 20,
  },
  weaponsGold: {
    src: "assets/sprites/atlas/weapons-gold.png",
    cols: 24,
    rows: 20,
  },
  armours: { src: "assets/sprites/atlas/armours.png", cols: 9, rows: 19 },
  books: { src: "assets/sprites/atlas/books.png", cols: 14, rows: 12 },
  accessories: {
    src: "assets/sprites/atlas/accessories.png",
    cols: 8,
    rows: 9,
  },
  ui: { src: "assets/sprites/atlas/ui.png", cols: 6, rows: 3 },
  /*
   * Caracteristiques : deux planches du meme dessin, 16px et 32px
   * (tools/build_stat_icons.py). Une seule planche 32px reduite de moitie par
   * le navigateur perdrait un pixel sur deux ; getStatIcon choisit selon
   * l'echelle d'affichage.
   */
  stats16: { src: "assets/sprites/atlas/stats-16.png", cols: 4, rows: 1 },
  stats32: { src: "assets/sprites/atlas/stats-32.png", cols: 4, rows: 1 },
  // Effets de statut illustres (tools/build_status_icons.py), deux tailles
  // pour la meme raison que les caracteristiques.
  statuts16: {
    src: "assets/sprites/atlas/statuts-16.png",
    cols: 12,
    rows: 1,
  },
  statuts32: {
    src: "assets/sprites/atlas/statuts-32.png",
    cols: 12,
    rows: 1,
  },
  emblems: { src: "assets/sprites/atlas/emblems.png", cols: 6, rows: 2 },
  /*
   * Pieces d'armure que le pack ne couvre pas. Sa planche ne contient QUE
   * des torses : une couronne et un ecu s'y affichaient en plastron.
   * Generee par tools/build_armour_extras_atlas.py, dans le meme pipeline
   * pixel art que les accessoires — pas un SVG, qui serait la seule image
   * lisse au milieu de 164 icones.
   */
  armourExtras: {
    src: "assets/sprites/atlas/armour-extras.png",
    cols: 2,
    rows: 1,
  },
};

/**
 * Le niveau de l'objet choisit le metal de la planche d'armes : la progression
 * devient lisible d'un coup d'oeil, sans texte.
 */
const WEAPON_TIERS = [
  { maxLevel: 2, atlas: "weaponsBronze" },
  { maxLevel: 5, atlas: "weaponsIron" },
  { maxLevel: 8, atlas: "weaponsSteel" },
  { maxLevel: Number.POSITIVE_INFINITY, atlas: "weaponsGold" },
];

const weaponAtlasForLevel = (level) =>
  WEAPON_TIERS.find((tier) => (level || 1) <= tier.maxLevel).atlas;

/* ------------------------------------------------------------------ */
/* Armes — planche 24x20                                              */
/* ------------------------------------------------------------------ */

const WEAPON_CELLS = {
  /* Butin des contrats de zone. Le pavois n'a pas d'equivalent sur la planche
     d'armes, qui ne contient aucun bouclier : il vient des accessoires. */
  oath_blade: [5, 2],
  hunters_edge: [13, 1],
  writ_of_ruin: [19, 6],
  vigil_greatshield: [0, 8, "accessories"],
  verdict_fang: [6, 16],
  miser_blade: [3, 6],
  /* Contenu tardif. Cellule choisie dans la colonne de la famille : faux en 15-16,
     grandes epees en 7-8, hallebardes en 16, fouets en 20, marteaux en 22. */
  celebrant_sickle: [15, 13],
  bestial_sanction: [13, 4],
  briar_greatsword: [8, 3],
  magma_whip: [20, 12],
  godslayer_greatsword: [7, 4],
  gargoyle_halberd: [16, 4],
  warrior_jar_shard: [1, 6],
  eochaid_dancing_blade: [5, 6],
  zamor_ice_curved: [12, 5],
  blade_of_destined_death: [10, 6],
  dragon_halberd_ancient: [16, 5],
  ozz_grimoire: [17, 4],
  cleanrot_spear: [16, 7],
  radagon_hammer: [22, 12],
  iron_sword: [3, 2],
  keen_dagger: [6, 12],
  heavy_club: [3, 11],
  kama: [8, 18],
  bloodhound_fang: [12, 4],
  astronomer_staff: [18, 2],
  knight_greatsword: [6, 4],
  margit_hammer: [5, 13],
  burn_sword: [5, 8],
  zamor_curved_sword: [13, 6],
  queen_staff: [18, 4],
  grafted_blade_greatsword: [8, 8],
  twin_blade: [7, 15],
  godrick_axe: [0, 14],
  rotten_greataxe: [1, 18],
  marionette_scimitar: [13, 3],
  carian_glintstone_staff: [18, 6],
  icerind_hatchet: [0, 10],
  academy_glintstone_staff: [18, 8],
  marsh_great_hammer: [5, 12],
  carian_crusher: [4, 15],
  starscourge_greatsword: [8, 6],
  executioner_greataxe: [2, 19],
  golden_tree_halberd: [17, 6],
  loretta_glintstone_sickle: [9, 17],

  // Contenu des modules items/
  ainsel_shard_spear: [16, 3],
  rootbound_maul: [5, 16],
  rotbloom_blade: [4, 6],
  nokron_flame_dagger: [6, 14],
  ancient_bone_axe: [2, 12],
  altus_exec_blade: [7, 5],
  gelmir_dragon_fang: [14, 8],
  giant_breaker_maul: [5, 19],
  azula_black_censer: [4, 11],
  carrion_scythe: [15, 14],
};

/* ------------------------------------------------------------------ */
/* Armures — planche 9x19, les lignes vont par familles de couleur     */
/* ------------------------------------------------------------------ */

const ARMOUR_CELLS = {
  /* Butin des contrats de zone. */
  oathbound_plate: [4, 8],
  quarry_stalkers_garb: [5, 0],
  archivists_mantle: [4, 5],
  mourners_veil: [0, 2],
  plague_writ_shroud: [0, 18],
  miser_plate: [4, 16],
  /* Contenu tardif. Les lignes de la planche vont par paires de teinte : cuir 0-1,
     sombre 2-3, nuit 4-5, acier 8-10, terre cuite 11-12, givre 13-14, or 15-16,
     jade 17-18. */
  festival_garb: [3, 15],
  beast_hide_cloak: [2, 0],
  shaded_pauldron: [3, 2],
  serpent_scale_mail: [4, 17],
  serpent_king_crown: [0, 0, "armourExtras"],
  sealed_plate: [2, 8],
  jar_lid_shield: [3, 11],
  night_cloak: [3, 4],
  giant_crusher_plate: [0, 9],
  black_beast_mantle: [4, 2],
  ancient_dragon_scale: [4, 13],
  all_knowing_helm: [5, 15],
  haligtree_crest_shield: [1, 0, "armourExtras"],
  elden_remembrance_plate: [8, 15],
  leather_vest: [0, 0],
  hunter_cap: [4, 1],
  styptic_boluses: [6, 1],
  sage_caelid_robe: [6, 2],
  marionette_mask: [1, 3],
  carian_knight_armor: [2, 4],
  raya_lucaria_robe: [6, 4],
  night_cavalry_armor: [3, 5],
  alchimist_suit: [6, 6],
  executioner_hood: [0, 10],
  lobster_shell_plate: [2, 11],
  pumkin_helm: [4, 11],
  radahn_lion_armor: [7, 12],
  crystal_shell_mail: [2, 13],
  snail_slime_mantle: [6, 13],
  crystal_crust_armor: [3, 14],
  godrick_knight_armor: [2, 15],
  golden_sentinel_armor: [7, 15],
  briar_armor: [2, 17],

  // Contenu des modules items/
  ainsel_silk_robe: [6, 5],
  azula_black_veil: [1, 10],
  altus_exec_cloak: [4, 10],
  gelmir_dragon_hide: [5, 11],
  arena_colossus_plate: [1, 14],
  silver_tear_mask: [8, 13],
  mercury_breastplate: [5, 8],
  rootbound_plate: [3, 17],
  rotbloom_mail: [1, 18],
  gravewarden_cloak: [5, 17],
  plague_hide_armor: [6, 17],
};

/* ------------------------------------------------------------------ */
/* Accessoires — planche generee, 8x6                                 */
/* ------------------------------------------------------------------ */

const ACCESSORY_CELLS = {
  /* Contenu tardif de la version complete, planche etendue a 7 lignes. */
  madding_charm: [2, 5],
  deathroot_charm: [3, 5],
  briar_thorn_seal: [4, 5],
  manor_contract_seal: [5, 5],
  blasphemous_chalice: [6, 5],
  tower_seal_ring: [7, 5],
  jar_luck_charm: [0, 6],
  starlight_shard: [1, 6],
  zamor_ice_seal: [2, 6],
  destined_death_rune: [3, 6],
  lansseax_glaive_ring: [4, 6],
  ashen_capital_seal: [5, 6],
  scarlet_bloom_charm: [6, 6],
  golden_order_seal: [7, 6],
  plague_amulet: [0, 7],
  /* Butin des contrats de zone et sceau du Necromancien. */
  necromancer_seal: [1, 7],
  seal_of_the_pact: [2, 7],
  ledger_of_debts: [3, 7],
  unsigned_clause: [4, 7],
  widows_token: [5, 7],
  bailiffs_brand: [6, 7],
  leaded_purse: [7, 7],
  rune_fragment: [0, 0],
  crimson_amber: [1, 0],
  scholars_ring: [2, 0],
  leather_boots: [3, 0],
  margit_shackle: [4, 0],
  troll_necklace: [5, 0],
  burned_dragon_hearth: [6, 0],
  radagon_scarseal: [7, 0],
  forged_grip: [0, 1],
  godrick_great_rune: [1, 1],
  winged_sword_insignia: [2, 1],
  vermilion_seed: [3, 1],
  stormhawk_feather: [4, 1],
  moon_of_nokstella: [5, 1],
  black_knife_gauntlets: [6, 1],
  glintstone_dragon_heart: [7, 1],
  karolos_mask: [0, 2],
  heavy_crystal_gauntlets: [1, 2],
  bog_amulet: [2, 2],
  rotten_dragon_heart: [3, 2],
  guillotine_pendant: [4, 2],
  sentinel_greatshield_talisman: [5, 2],
  carian_troll_gauntlet: [6, 2],
  finger_stitcher_needle: [7, 2],
  lunar_resilience_talisman: [0, 3],

  // Contenu des modules items/
  ainsel_starmap: [1, 3],
  prince_bark_talisman: [2, 3],
  rotbloom_idol: [3, 3],
  celestial_dew_talisman: [4, 3],
  horn_bow_talisman: [5, 3],
  starlight_pendant: [6, 3],
  ancestral_spirit_horn: [7, 3],
  ancestral_renaissance_horn: [0, 4],
  altus_exec_sigil: [1, 4],
  gelmir_dragon_eye: [2, 4],
  arena_colossus_token: [3, 4],
  azula_black_idol: [4, 4],
  talisman_posture: [5, 4],
  talisman_execution: [6, 4],
  talisman_storm_dragon: [7, 4],
  talisman_blackrot: [0, 5],
  talisman_wayfarer: [1, 5],
};

/**
 * Les poings n'ont pas d'arme : on reutilise le gantelet de la planche
 * d'accessoires plutot que d'afficher un emplacement vide.
 */
const FISTS_ICON = { atlas: "accessories", cell: [0, 1] };

/* ------------------------------------------------------------------ */
/* Cendres de guerre — planche books.png 14x12                        */
/* ------------------------------------------------------------------ */

const ASH_CELLS = {
  /* Contenu tardif. La colonne donne la couleur de la gemme, la ligne la reliure. */
  madding_toll: [6, 9],
  briar_riposte: [3, 8],
  magma_eruption: [4, 10],
  sleep_pot: [11, 4],
  destined_cut: [1, 10],
  golden_vow: [6, 11],
  beginer_tarnished_heal: [8, 0],
  storm_stomp: [10, 2],
  bloody_slash: [3, 4],
  great_shield: [1, 6],
  hoarfrost_stomp: [10, 5],
  starcaller_cry: [11, 8],
  executioners_step: [0, 7],
  dragonstorm_howl: [9, 3],
  rotveil_litany: [7, 9],
  colossus_roar: [4, 8],
  astral_shatter: [12, 10],
  rootward_vow: [8, 11],

  /* Cendres de fin de partie. Cellules libres de la planche, verifiees par
     tools/audit-icones-doublons.mjs : aucune n'est reprise d'une autre. */
  order_decree: [2, 11],
  death_seal: [5, 9],
  broken_echo: [7, 7],
  miquella_tear: [9, 10],
  ashen_oath: [0, 11],
  beast_roar: [13, 9],
  blade_dance: [12, 6],
  comet_azur: [2, 7],
  elphael_sting: [5, 11],
  jar_vessel: [11, 10],
};

/* ------------------------------------------------------------------ */
/* Stats et effets de statut — planche ui.png 6x3                     */
/* ------------------------------------------------------------------ */
// Planche ui.png : generee par tools/build_ui_atlas.py, couleurs calees sur
// status.js. Les quatre caracteristiques n'en viennent plus (voir stats16 /
// stats32) ; leurs anciennes cellules y restent, inutilisees.

const STAT_CELLS = {
  vigor: [0, 0],
  strength: [1, 0],
  dexterity: [2, 0],
  intelligence: [3, 0],
};

// Ordre des planches fournies : voir PLANCHES dans build_status_icons.py.
const STATUS_CELLS = {
  POISON: [0, 0],
  THORNS: [1, 0],
  BLEED: [2, 0],
  STUN: [3, 0],
  SCARLET_ROT: [4, 0],
  BURN: [5, 0],
  FROSTBITE: [6, 0],
  TOXIN: [7, 0],
  MADNESS: [8, 0],
  DEATH_BLIGHT: [9, 0],
  SLEEP: [10, 0],
  DEW_PROTECTION: [11, 0],
};

const MISC_CELLS = {
  // Decalee par l'ajout des trois afflictions ; la valeur vient de la sortie
  // de tools/build_ui_atlas.py, ne pas la deviner.
  rune: [3, 2],
};

/* ------------------------------------------------------------------ */
/* Emblemes de monstres — planche emblems.png 6x2                     */
/* ------------------------------------------------------------------ */
// Generee par tools/build_emblem_atlas.py. L'ordre suit ENTRIES de ce script.

const EMBLEM_CELLS = {
  crown: [0, 0],
  spore: [1, 0],
  blood: [2, 0],
  crystal: [3, 0],
  flame: [4, 0],
  frost: [5, 0],
  eye: [0, 1],
  feather: [1, 1],
  moon: [2, 1],
  claw: [3, 1],
  chain: [4, 1],
  star: [5, 1],
};

/* ------------------------------------------------------------------ */
/* Resolution                                                         */
/* ------------------------------------------------------------------ */

/**
 * @returns {{ atlas: string, col: number, row: number } | null}
 */
export const getItemIcon = (itemId, level = 1) => {
  if (!itemId) return null;

  if (itemId === "fists") {
    return {
      atlas: FISTS_ICON.atlas,
      col: FISTS_ICON.cell[0],
      row: FISTS_ICON.cell[1],
    };
  }

  const item = ITEMS[itemId];
  if (!item) return null;

  if (item.type === ITEM_TYPES.WEAPON) {
    const cell = WEAPON_CELLS[itemId];
    if (!cell) return null;
    // Un troisieme element nomme une autre planche : elle n'a alors pas de
    // paliers de metal, le niveau ne change rien a l'image.
    return {
      atlas: cell[2] || weaponAtlasForLevel(level),
      col: cell[0],
      row: cell[1],
    };
  }

  if (item.type === ITEM_TYPES.ARMOR) {
    const cell = ARMOUR_CELLS[itemId];
    if (!cell) return null;
    // Un troisieme element nomme une autre planche que celle du pack.
    return { atlas: cell[2] || "armours", col: cell[0], row: cell[1] };
  }

  const cell = ACCESSORY_CELLS[itemId];
  if (!cell) return null;
  return { atlas: "accessories", col: cell[0], row: cell[1] };
};

/**
 * @param {string} statName
 * @param {number} [scale] echelle a laquelle l'icone sera affichee : a partir
 *   de 2 (32px) on sert la planche detaillee, en dessous celle de 16px.
 */
export const getStatIcon = (statName, scale = 1) => {
  const cell = STAT_CELLS[statName];
  if (!cell) return null;
  return {
    atlas: scale >= 2 ? "stats32" : "stats16",
    col: cell[0],
    row: cell[1],
  };
};

/** @param {number} [scale] comme getStatIcon : planche 32px a partir de 2. */
export const getStatusIcon = (effectId, scale = 1) => {
  const cell = STATUS_CELLS[effectId];
  if (!cell) return null;
  return {
    atlas: scale >= 2 ? "statuts32" : "statuts16",
    col: cell[0],
    row: cell[1],
  };
};

export const getMiscIcon = (name) => {
  const cell = MISC_CELLS[name];
  if (!cell) return null;
  return { atlas: "ui", col: cell[0], row: cell[1] };
};

export const getEmblemIcon = (name) => {
  const cell = EMBLEM_CELLS[name];
  if (!cell) return null;
  return { atlas: "emblems", col: cell[0], row: cell[1] };
};

export const getAshIcon = (ashId) => {
  const cell = ASH_CELLS[ashId];
  if (!cell) return null;
  return { atlas: "books", col: cell[0], row: cell[1] };
};

/* ------------------------------------------------------------------ */
/* Rendu                                                              */
/* ------------------------------------------------------------------ */

const escapeAttribute = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Balise prete a inserer dans un template, pour les rendus innerHTML.
 *
 * @param {object|null} icon resultat de getItemIcon / getAshIcon
 * @param {{ scale?: number, className?: string, label?: string, frame?: string }} options
 *   frame : si fourni, l'icone est enveloppee dans un <span> portant cette
 *   classe. Le cadre (fond, lueur, bordure, padding) doit toujours vivre sur un
 *   element SEPARE du decoupage : un padding ou un raccourci `background` sur
 *   l'element qui porte l'atlas fait reapparaitre les cellules voisines.
 */
export const iconMarkup = (
  icon,
  { scale = 2, className = "", label = "", frame = "" } = {},
) => {
  const size = ICON_CELL * scale;
  const a11y = label
    ? `role="img" aria-label="${escapeAttribute(label)}"`
    : 'aria-hidden="true"';

  let inner;

  if (!icon || !ATLASES[icon.atlas]) {
    inner =
      `<span class="pixel-icon pixel-icon--missing ${className}" ` +
      `style="width:${size}px;height:${size}px" aria-hidden="true"></span>`;
  } else {
    const atlas = ATLASES[icon.atlas];
    // Guillemets simples dans le url() : ce style part dans un attribut
    // style="..." et des doubles quotes fermeraient l'attribut au milieu.
    const style = [
      `width:${size}px`,
      `height:${size}px`,
      `background-image:url('${atlas.src}')`,
      `background-size:${atlas.cols * size}px ${atlas.rows * size}px`,
      `background-position:-${icon.col * size}px -${icon.row * size}px`,
      "background-repeat:no-repeat",
    ].join(";");
    inner = `<span class="pixel-icon ${className}" style="${style}" ${a11y}></span>`;
  }

  if (!frame) return inner;

  const empty = !icon || !ATLASES[icon.atlas] ? " is-empty" : "";
  return `<span class="${frame}${empty}">${inner}</span>`;
};

/* ------------------------------------------------------------------ */
/* Verification de couverture                                         */
/* ------------------------------------------------------------------ */

/**
 * Liste ce qui n'a pas encore d'icone, et les coordonnees qui sortent de leur
 * planche. Utile apres l'ajout de contenu : `import("./icons.js").then(m => m.auditIcons())`
 */
export const auditIcons = () => {
  const missing = [];
  const outOfBounds = [];

  Object.keys(ITEMS).forEach((itemId) => {
    const icon = getItemIcon(itemId, 1);
    if (!icon) {
      missing.push({ kind: "item", id: itemId, type: ITEMS[itemId]?.type });
      return;
    }
    const atlas = ATLASES[icon.atlas];
    if (icon.col >= atlas.cols || icon.row >= atlas.rows) {
      outOfBounds.push({
        id: itemId,
        ...icon,
        atlasSize: [atlas.cols, atlas.rows],
      });
    }
  });

  const checkBounds = (id, icon) => {
    if (!icon) {
      missing.push({ kind: "ui", id });
      return;
    }
    const atlas = ATLASES[icon.atlas];
    if (icon.col >= atlas.cols || icon.row >= atlas.rows) {
      outOfBounds.push({ id, ...icon, atlasSize: [atlas.cols, atlas.rows] });
    }
  };

  Object.keys(ASH_CELLS).forEach((id) => checkBounds(id, getAshIcon(id)));
  Object.keys(STAT_CELLS).forEach((id) => checkBounds(id, getStatIcon(id)));
  Object.keys(STATUS_CELLS).forEach((id) => checkBounds(id, getStatusIcon(id)));
  Object.keys(MISC_CELLS).forEach((id) => checkBounds(id, getMiscIcon(id)));
  Object.keys(EMBLEM_CELLS).forEach((id) => checkBounds(id, getEmblemIcon(id)));

  const report = {
    itemsTotal: Object.keys(ITEMS).length,
    missing,
    outOfBounds,
  };
  console.info("[icons] audit", report);
  return report;
};
