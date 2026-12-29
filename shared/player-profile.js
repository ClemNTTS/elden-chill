export const PLAYER_PROFILE_VERSION = "3.0.0";
/*
 * Niveau maximum absolu, renaissance exclue.
 *
 * Il valait 220, et la progression du plafond (25 + 20 par boss principal)
 * atteignait ce chiffre des le onzieme boss sur dix-huit. Les sept derniers se
 * partageaient donc le MEME plafond pendant que leur difficulte, elle,
 * continuait de monter : la trame se fermait mecaniquement.
 *
 * 365 est exactement ce que 25 + 20 x 17 donne au dernier boss. Le plafond
 * accompagne desormais la trame jusqu'au bout au lieu de s'arreter aux deux
 * tiers, sans qu'aucune autre constante ne bouge.
 *
 * La renaissance ne pouvait pas servir de porte de sortie : elle s'ouvre en
 * abattant la Bete d'Elden, c'est-a-dire le dernier boss du tiers concerne.
 *
 * COUT : atteindre 365 demande environ 1,39 milliard de runes contre 251
 * millions pour 220, la courbe de cout etant quadratique en niveau. C'est le
 * prix a surveiller en jeu — voir les notes du PR.
 */
export const MAX_LEVEL = 365;
export const MAX_OFFLINE_TIME_BANK = 3600;

/*
 * Plafond de la faveur de contrat, repris de contracts.js.
 *
 * La valeur est dupliquee, et c'est voulu : ce module est la base que tout le
 * monde lit, contracts.js remonte jusqu'a escalation.js, et l'importer ici
 * creerait un cycle. Un test verifie que les deux valeurs restent egales.
 */
export const FAVEUR_CONTRAT_MAX = 39;

/** Ecrans du camp, dans l'ordre de la navigation. Source unique : la
 *  sauvegarde doit pouvoir valider ui.currentScreen sans dependre de ui.js. */
export const CAMP_SCREEN_IDS = [
  "hub",
  "map",
  "build",
  "inventory",
  "codex",
  "options",
  "artworks",
];

export const DEFAULT_PLAYER_PROFILE = {
  runes: {
    banked: 0,
    carried: 0,
  },
  stats: {
    level: 0,
    runesSpent: 0,
    vigor: 0,
    strength: 0,
    dexterity: 0,
    intelligence: 0,
    critChance: 0.05,
    critDamage: 1.5,
    // Points de competence critiques, un tous les 10 niveaux. Voir crit.js.
    critRanks: { chance: 0, damage: 0 },
    splashDamage: 0,
    armor: 100,
    flatDamagePenetration: 0,
    percentDamagePenetration: 0,
  },
  equipped: {
    weapon: "fists",
    armor: null,
    accessory: null,
  },
  inventory: [{ id: "fists", name: "poings", level: 10, count: 0 }],
  loadouts: [],
  /*
   * Contrats de zone. `actif` est le contrat en cours, `completed` le nombre
   * honore depuis la derniere renaissance — la Lame du Serment le lit.
   */
  contracts: { actif: null, completed: 0, total: 0, annonce: false, faveur: 0 },
  world: {
    currentBiome: "limgrave_west",
    unlockedBiomes: ["limgrave_west"],
    progress: 0,
    isExploring: false,
    checkpointReached: false,
    rareSpawnsCount: 0,
    activeBiomeHazards: [],
    activeTraits: [],
    lastEventProgress: -1,
    /*
     * Biomes dont le boss est tombe. Sert de cle au plafond de niveau : sans
     * lui, on pouvait laisser tourner le jeu dans la premiere zone et arriver
     * au niveau 220 sans jamais avoir reflechi a un build.
     */
    defeatedBosses: [],
    // Zero pour une partie neuve : seules les sauvegardes d'avant le plafond
    // en heritent une valeur, pour ne pas afficher un niveau au-dessus du cap.
    legacyLevelFloor: 0,
  },
  playerEffects: [],
  ennemyEffects: [],
  ashesOfWaruses: {},
  /*
   * Une partie neuve part avec le Soin du Sans-Eclat, equipe.
   *
   * La cendre ne tombait que de l'elite de la premiere zone : jusque-la, le
   * seul geste possible en combat etait de fuir. Identifiant repris de
   * debut.js (CENDRE_DE_DEPART) — ce module reste sans import, un test verifie
   * que les deux valeurs concordent.
   */
  ashesOfWarOwned: ["beginer_tarnished_heal"],
  equippedAsh: "beginer_tarnished_heal",
  ui: {
    currentScreen: "hub",
    selectedBiomeId: "limgrave_west",
  },
  preparation: {
    /*
     * Aucune benediction au depart.
     *
     * La Benediction des Runes etait donnee d'emblee, alors que ses +18% de
     * gains sont le plus gros bonus economique du jeu. La premiere se gagne
     * maintenant au Lac de Limgrave, et celle des Runes au Palais de Mohgwyn.
     */
    selectedBlessingId: null,
    /*
     * Aucun atout au depart.
     *
     * La Fiole du pisteur etait possedee ET preselectionnee : elle multiplie
     * par 1,8 la chance d'elite, c'est-a-dire qu'elle tuait les debutants sans
     * qu'ils l'aient choisie. Elle se gagne maintenant en abattant le premier
     * boss (PREPARATION_UNLOCKS), et reste un choix. Les sauvegardes
     * existantes gardent ce qu'elles avaient.
     */
    selectedConsumableId: null,
    activeRunBuffs: [],
    unlockedBlessings: [],
    unlockedConsumables: [],
  },
  journal: {
    filter: "all",
    biomeFilter: "all",
    entries: [],
    // Resume de la derniere expedition close (voir cloreBilan) : le camp le
    // rappelle au retour, y compris apres avoir ferme le jeu.
    derniere: null,
  },
  // Automatisation d'expedition. Purement du confort : rien ici ne change les
  // regles, seulement qui appuie sur le bouton.
  automation: {
    autoRestart: false,
    stopAfterCycle: 0,
  },
  // Progression au-dessus de la partie : survit a chaque renaissance.
  rebirth: {
    count: 0,
    finalCleared: false,
    trialsCleared: {},
  },
  codex: {
    monstersSeen: {},
    bossesSeen: {},
    setsSeen: {},
    biomesCleared: {},
    eventsSeen: {},
  },
  save: {
    version: PLAYER_PROFILE_VERSION,
    maxLevel: MAX_LEVEL,
    offlineTimeBank: 0,
    useOfflineTime: false,
    lastSavedAt: 0,
    sfxVolume: 0.5,
    profileId: null,
    saveSequence: 0,
  },
  order: [],
  /*
   * Jalons de parcours franchis (voir telemetrie.js). Un TABLEAU, et pas un
   * objet : setGameState fusionne les objets au lieu de les remplacer, et un
   * jalon de la partie precedente aurait survecu a une remise a zero.
   */
  jalons: [],
  // Compteurs de parcours : date de debut, morts, tentatives de boss.
  suivi: {
    premierLancement: 0,
    morts: 0,
    expeditions: 0,
    tentativesBoss: 0,
    debitRunes: 0,
  },
};

export const LOCAL_PREFS_KEY = "eldenChillClientPrefs";
const clone = (value) => JSON.parse(JSON.stringify(value));

const toObject = (value, fallback = {}) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value
    : fallback;

const toArray = (value, fallback = []) =>
  Array.isArray(value) ? value : fallback;

/*
 * Assainissement des donnees de sauvegarde.
 *
 * Une sauvegarde n'est PAS une entree de confiance. Le sceau HMAC de
 * save-crypto.js empeche l'edition triviale, mais sa clef est livree avec le
 * bundle — le README le dit lui-meme — et le code de transfert est fait pour
 * circuler entre joueurs. Quelqu'un peut donc forger un code valide.
 *
 * Le risque etait concret : `item.name` sortait d'ici tel quel et finissait
 * dans `innerHTML` (renderSlotContent et les cartes d'inventaire). Un nom
 * valant `<img src=x onerror=...>` s'executait a l'ouverture de l'inventaire,
 * chez qui collait le code.
 *
 * On borne donc ce qui vient de la sauvegarde, plutot que de compter sur
 * l'echappement de chaque point d'affichage : il y a quarante-quatre
 * `innerHTML` dans ui.js, et il suffit d'en oublier un.
 */

/** Identifiants : lettres, chiffres, tiret bas et tiret. Rien d'autre. */
const ID_VALIDE = /^[A-Za-z0-9_-]{1,64}$/;

const idPropre = (valeur, repli = null) =>
  typeof valeur === "string" && ID_VALIDE.test(valeur) ? valeur : repli;

/*
 * Texte libre : on retire tout ce qui pourrait ouvrir une balise ou une
 * entite, et on borne la longueur. Un nom d'objet legitime n'a besoin ni de
 * chevrons, ni d'esperluette, ni de guillemets.
 */
const textePropre = (valeur, repli = "") => {
  if (typeof valeur !== "string") return repli;
  const nettoye = valeur
    .replace(/[<>&"'`\\]/g, "")
    .trim()
    .slice(0, 80);
  return nettoye || repli;
};

const entierBorne = (
  valeur,
  repli = 0,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
) => {
  const n = Math.floor(Number(valeur));
  if (!Number.isFinite(n)) return repli;
  return Math.min(max, Math.max(min, n));
};

/**
 * Normalise une entree d'inventaire venue d'une sauvegarde.
 * Renvoie null si l'entree n'a pas d'identifiant exploitable : mieux vaut
 * perdre une ligne douteuse que la laisser atteindre l'affichage.
 */
const entreeInventairePropre = (brut) => {
  const source = toObject(brut, null);
  if (!source) return null;

  const id = idPropre(source.id);
  if (!id) return null;

  return {
    ...source,
    id,
    name: textePropre(source.name, id),
    level: entierBorne(source.level, 1, 0, 1000),
    count: entierBorne(source.count, 0, 0, 1e9),
  };
};

/** Applique l'assainissement a toute une liste d'inventaire. */
export const assainirInventaire = (liste) =>
  toArray(liste, []).map(entreeInventairePropre).filter(Boolean);

/** Identifiant d'objet equipe, ou null s'il est illisible. */
export const assainirIdEquipe = (valeur) =>
  valeur === null || valeur === undefined ? null : idPropre(valeur, null);

export const createProfileId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `profile_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

export const getVersionLine = (version) => {
  if (!version) return "";
  return String(version).split(".").slice(0, 2).join(".");
};

/** Decoupe "2.4.1" en [2, 4, 1], en comblant les segments manquants par 0. */
const numeroDeVersion = (version) => {
  const parts = String(version || "")
    .split(".")
    .map((part) => Number.parseInt(part, 10));
  return [0, 1, 2].map((i) => (Number.isFinite(parts[i]) ? parts[i] : 0));
};

/**
 * Compare deux versions. Renvoie -1, 0 ou 1.
 */
export const comparerVersions = (a, b) => {
  const gauche = numeroDeVersion(a);
  const droite = numeroDeVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if (gauche[i] !== droite[i]) return gauche[i] < droite[i] ? -1 : 1;
  }
  return 0;
};

/*
 * Compatibilite d'une sauvegarde.
 *
 * ANCIENNE REGLE, ET POURQUOI ELLE ETAIT FAUSSE : on exigeait la meme ligne
 * `major.minor`. Chaque montee de version du jeu — 2.4 vers 2.5, par exemple —
 * rendait donc TOUTES les sauvegardes existantes "incompatibles". Elles etaient
 * mises en quarantaine et le joueur repartait niveau 0, sur chacun de ses
 * appareils, sans avoir rien efface. C'est exactement ce qui s'est produit.
 *
 * REGLE ACTUELLE : une sauvegarde plus ancienne ou egale est acceptee, puis
 * remise a niveau. C'est sans risque : normalizePlayerProfile() reconstruit le
 * profil champ par champ sur les valeurs par defaut et assainit tout ce qui
 * vient de la sauvegarde — un champ absent d'une vieille save prend sa valeur
 * par defaut, il ne casse rien.
 *
 * Une sauvegarde PLUS RECENTE que le code reste refusee : elle peut contenir
 * une progression que cette version ne sait pas representer, et l'ouvrir la
 * tronquerait silencieusement. Ce cas arrive quand un navigateur garde un
 * bundle en cache apres un deploiement.
 *
 * Une rupture de format volontaire, si elle arrive un jour, se declare en
 * relevant MIN_SUPPORTED_SAVE_VERSION — jamais en bougeant le numero du jeu.
 */
export const MIN_SUPPORTED_SAVE_VERSION = "2.0.0";

export const isCompatibleSaveVersion = (version) => {
  if (!version) return false;
  if (comparerVersions(version, MIN_SUPPORTED_SAVE_VERSION) < 0) return false;
  return comparerVersions(version, PLAYER_PROFILE_VERSION) <= 0;
};

export const ensureSaveIdentity = (data, fallbackProfileId = null) => {
  if (!data.save) data.save = {};
  if (!data.save.profileId) {
    data.save.profileId = fallbackProfileId || createProfileId();
  }
  if (!Number.isFinite(data.save.saveSequence)) {
    data.save.saveSequence = 0;
  }
  return data;
};

export const normalizePlayerProfile = (source = {}, options = {}) => {
  const base = clone(DEFAULT_PLAYER_PROFILE);
  const data = toObject(source);

  base.runes = { ...base.runes, ...toObject(data.runes) };
  base.stats = { ...base.stats, ...toObject(data.stats) };
  base.equipped = { ...base.equipped, ...toObject(data.equipped) };
  for (const emplacement of Object.keys(base.equipped)) {
    base.equipped[emplacement] = assainirIdEquipe(base.equipped[emplacement]);
  }
  base.inventory = assainirInventaire(data.inventory);
  if (!base.inventory.length) {
    base.inventory = clone(DEFAULT_PLAYER_PROFILE.inventory);
  }
  base.world = { ...base.world, ...toObject(data.world) };
  base.playerEffects = toArray(data.playerEffects, []);
  base.ennemyEffects = toArray(data.ennemyEffects, []);
  base.ashesOfWaruses = {
    ...base.ashesOfWaruses,
    ...toObject(data.ashesOfWaruses),
  };
  /*
   * La cendre de depart ne vaut que pour une partie NEUVE. Une sauvegarde qui
   * porte ces cles — toutes celles qui ont deja ete ecrites — garde les
   * siennes, y compris « aucune cendre equipee ».
   */
  base.ashesOfWarOwned = toArray(
    data.ashesOfWarOwned,
    clone(DEFAULT_PLAYER_PROFILE.ashesOfWarOwned),
  )
    .map((id) => assainirIdEquipe(id))
    .filter(Boolean);
  base.equippedAsh =
    "equippedAsh" in data
      ? assainirIdEquipe(data.equippedAsh)
      : DEFAULT_PLAYER_PROFILE.equippedAsh;
  base.ui = { ...base.ui, ...toObject(data.ui) };
  base.preparation = { ...base.preparation, ...toObject(data.preparation) };
  base.preparation.activeRunBuffs = toArray(
    base.preparation.activeRunBuffs,
    [],
  );
  base.preparation.unlockedBlessings = toArray(
    base.preparation.unlockedBlessings,
    clone(DEFAULT_PLAYER_PROFILE.preparation.unlockedBlessings),
  );
  base.preparation.unlockedConsumables = toArray(
    base.preparation.unlockedConsumables,
    clone(DEFAULT_PLAYER_PROFILE.preparation.unlockedConsumables),
  );
  base.journal = { ...base.journal, ...toObject(data.journal) };
  base.journal.entries = toArray(base.journal.entries, []);
  base.journal.derniere =
    base.journal.derniere &&
    typeof base.journal.derniere === "object" &&
    typeof base.journal.derniere.biome === "string"
      ? base.journal.derniere
      : null;
  base.codex = { ...base.codex, ...toObject(data.codex) };
  base.save = { ...base.save, ...toObject(data.save) };
  base.order = toArray(data.order, []);
  /*
   * Une sauvegarde d'avant la telemetrie n'a pas de liste de jalons. Si elle
   * porte deja une progression, on la marque « heritee » : sans cela, un
   * veteran emettrait son « premier niveau » au prochain achat, des mois apres
   * l'avoir vraiment passe, et fausserait l'entonnoir des nouveaux joueurs.
   */
  const aDejaJoue =
    Math.floor(Number(base.stats.level) || 0) > 0 ||
    toArray(base.world.defeatedBosses, []).length > 0 ||
    base.inventory.length > 1;
  base.jalons = Array.isArray(data.jalons)
    ? data.jalons
        .map((nom) => idPropre(nom))
        .filter(Boolean)
        .slice(0, 64)
    : aDejaJoue
      ? ["herite"]
      : [];
  const suiviBrut = toObject(data.suivi);
  base.suivi = {
    premierLancement: Math.max(0, Number(suiviBrut.premierLancement) || 0),
    morts: entierBorne(suiviBrut.morts, 0, 0, 1e9),
    expeditions: entierBorne(suiviBrut.expeditions, 0, 0, 1e9),
    tentativesBoss: entierBorne(suiviBrut.tentativesBoss, 0, 0, 1e9),
    // Runes par seconde de la derniere expedition : base du gain hors-ligne.
    debitRunes: Math.max(0, Number(suiviBrut.debitRunes) || 0),
  };
  /*
   * Panoplies enregistrees. La normalisation fine vit dans loadouts.js — ce
   * module doit rester sans dependance — on se contente ici de garantir un
   * tableau.
   */
  base.loadouts = toArray(data.loadouts, []);
  base.contracts = { ...base.contracts, ...toObject(data.contracts) };
  base.contracts.completed = Math.max(
    0,
    Math.floor(Number(base.contracts.completed) || 0),
  );
  base.contracts.total = Math.max(
    0,
    Math.floor(Number(base.contracts.total) || 0),
  );
  // Drapeau d'annonce du deblocage : un booleen, pas une progression.
  base.contracts.annonce = !!base.contracts.annonce;
  /*
   * La faveur est bornee ici aussi, et pas seulement a la lecture dans
   * actions.js : c'est ce module qui decide de ce qu'une sauvegarde a le droit
   * de contenir. Une faveur forgee a 10 000 rendrait le legendaire certain.
   */
  base.contracts.faveur = Math.max(
    0,
    Math.min(
      FAVEUR_CONTRAT_MAX,
      Math.floor(Number(base.contracts.faveur) || 0),
    ),
  );
  // Le contrat lui-meme est normalise par contracts.js, que ce module ne peut
  // pas importer sans se donner une dependance. On garantit juste un objet.
  if (base.contracts.actif && typeof base.contracts.actif !== "object") {
    base.contracts.actif = null;
  }

  base.world.unlockedBiomes = toArray(
    base.world.unlockedBiomes,
    clone(DEFAULT_PLAYER_PROFILE.world.unlockedBiomes),
  );
  if (!base.world.unlockedBiomes.length) {
    base.world.unlockedBiomes = clone(
      DEFAULT_PLAYER_PROFILE.world.unlockedBiomes,
    );
  }

  base.runes.banked = Math.max(0, Math.floor(Number(base.runes.banked) || 0));
  base.runes.carried = Math.max(0, Math.floor(Number(base.runes.carried) || 0));
  base.stats.level = Math.max(0, Math.floor(Number(base.stats.level) || 0));
  base.stats.runesSpent = Math.max(
    0,
    Math.floor(Number(base.stats.runesSpent) || 0),
  );
  /*
   * Le plafond de niveau n'est PAS calcule ici.
   *
   * Il depend du compteur de renaissances *et* du noeud Volonte de l'arbre, que
   * ce module ne peut pas connaitre sans importer rebirth.js — qui importe
   * MAX_LEVEL d'ici, donc cycle. La valeur ci-dessous n'est qu'un repli
   * coherent ; hydrate() la remplace par getMaxLevel() au chargement, et c'est
   * getMaxLevel() que lisent les consommateurs.
   *
   * Avoir laisse les deux formules diverger avait un cout concret : apres un
   * rechargement, les 25 niveaux du noeud Volonte disparaissaient du plafond.
   */
  base.automation = {
    ...DEFAULT_PLAYER_PROFILE.automation,
    ...toObject(data.automation),
  };
  base.automation.autoRestart = !!base.automation.autoRestart;
  base.automation.stopAfterCycle = Math.max(
    0,
    Math.min(999, Math.floor(Number(base.automation.stopAfterCycle) || 0)),
  );
  base.rebirth = {
    ...DEFAULT_PLAYER_PROFILE.rebirth,
    ...toObject(data.rebirth),
  };
  base.rebirth.count = Math.max(0, Math.floor(Number(base.rebirth.count) || 0));
  base.rebirth.finalCleared = !!base.rebirth.finalCleared;
  // Copie, pas reference : toObject rend l'objet recu tel quel, et le profil
  // par defaut aurait partage le sien avec chaque partie neuve.
  base.rebirth.trialsCleared = { ...toObject(base.rebirth.trialsCleared) };
  /*
   * L'arbre est TOUJOURS pose, meme vide.
   *
   * setGameState fusionne `rebirth` au lieu de le remplacer : sans cle `tree`
   * dans le profil charge, l'arbre de la partie precedente survivait. Une
   * remise a zero repartait avec 0 renaissance mais gardait tous les bonus de
   * l'arbre. Les rangs sont bornes ici au format ; rebirth.js les ramene
   * ensuite sous le maximum de chaque noeud.
   */
  base.rebirth.tree = Object.fromEntries(
    Object.entries(toObject(base.rebirth.tree))
      .filter(([cle]) => /^[a-z_]{1,32}$/.test(cle))
      .map(([cle, rang]) => [
        cle,
        Math.max(0, Math.min(99, Math.floor(Number(rang) || 0))),
      ]),
  );
  base.save.maxLevel = MAX_LEVEL + 10 * base.rebirth.count;
  base.save.version = PLAYER_PROFILE_VERSION;
  base.save.offlineTimeBank = Math.max(
    0,
    Math.min(
      MAX_OFFLINE_TIME_BANK,
      Math.floor(Number(base.save.offlineTimeBank) || 0),
    ),
  );
  base.save.useOfflineTime = !!base.save.useOfflineTime;
  base.save.sfxVolume = Math.max(
    0,
    Math.min(1, Number(base.save.sfxVolume ?? 0.5) || 0),
  );
  base.save.lastSavedAt = Math.max(0, Number(base.save.lastSavedAt) || 0);

  ensureSaveIdentity(base, options.fallbackProfileId || null);

  return base;
};

export const applyOfflineTimeProgress = (source, now = Date.now()) => {
  const profile = normalizePlayerProfile(source);
  const last = profile.save.lastSavedAt || 0;

  if (last && now > last) {
    const gapSec = Math.floor((now - last) / 1000);
    if (gapSec > 5) {
      profile.save.offlineTimeBank = Math.min(
        MAX_OFFLINE_TIME_BANK,
        (profile.save.offlineTimeBank || 0) + gapSec,
      );
    }
  }

  profile.save.lastSavedAt = now;
  return profile;
};
