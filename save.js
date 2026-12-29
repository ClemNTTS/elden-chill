import { BIOMES } from "./biome.js";
import { encaisserRunes } from "./shared/runes.js";
import { CRIT_BASE, syncCritStats } from "./crit.js";
import { getMaxLevel } from "./rebirth.js";
import { decodeLegacySave, openSave, sealSave } from "./save-crypto.js";
import { reclamerHorsLigne } from "./hors-ligne.js";
import {
  CAMP_SCREEN_IDS,
  LOCAL_PREFS_KEY,
  applyOfflineTimeProgress,
  ensureSaveIdentity,
  isCompatibleSaveVersion,
  normalizePlayerProfile,
} from "./shared/player-profile.js";
import { DEFAULT_GAME_STATE, gameState, setGameState } from "./state.js";

export const SAVE_NAME = "eldenChillSave";
export const SAVE_BACKUP_NAME = "eldenChillSaveBackup";
export const SAVE_META_NAME = "eldenChillSaveMeta";
export const SAVE_QUARANTINE_NAME = "eldenChillSaveRejected";

// Preferences qui restent propres au navigateur et ne voyagent pas avec le
// profil : elles sont stockees en clair, elles n'ont aucun impact sur le jeu.
const CLIENT_PREF_KEYS = ["ui", "save.audioVolume", "save.useOfflineTime"];

/**
 * Resultat du dernier loadGame(), pour que l'UI puisse prevenir le joueur
 * quand une sauvegarde a ete refusee ou restauree depuis la copie de secours.
 * status : "fresh" | "loaded" | "restored-backup" | "migrated-legacy"
 *       | "recovered-quarantine" | "rejected"
 */
export const lastLoadReport = {
  status: "fresh",
  reason: null,
  usedBackup: false,
};

const getByPath = (source, path) =>
  path
    .split(".")
    .reduce((acc, key) => (acc == null ? undefined : acc[key]), source);

const setByPath = (target, path, value) => {
  const parts = path.split(".");
  let cursor = target;

  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i];
    if (!cursor[key] || typeof cursor[key] !== "object") {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }

  cursor[parts[parts.length - 1]] = value;
};

const readJson = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn(`Impossible de lire ${key} :`, err);
    return null;
  }
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Impossible d'ecrire ${key} :`, err);
  }
};

export const getSaveMeta = () => readJson(SAVE_META_NAME);
export const setSaveMeta = (meta) => writeJson(SAVE_META_NAME, meta);

/* ------------------------------------------------------------------ */
/* Preferences locales                                                */
/* ------------------------------------------------------------------ */

export const getLocalPreferences = () => readJson(LOCAL_PREFS_KEY) || {};

export const saveLocalPreferences = () => {
  const prefs = {};
  CLIENT_PREF_KEYS.forEach((path) => {
    const value = getByPath(gameState, path);
    if (value !== undefined) {
      setByPath(prefs, path, value);
    }
  });
  writeJson(LOCAL_PREFS_KEY, prefs);
};

const applyLocalPreferences = () => {
  const prefs = getLocalPreferences();

  if (prefs.ui) {
    gameState.ui = {
      ...DEFAULT_GAME_STATE.ui,
      ...(gameState.ui || {}),
      ...(prefs.ui || {}),
    };
  }

  if (!gameState.save) gameState.save = {};

  if (prefs.save?.audioVolume != null) {
    gameState.save.audioVolume = prefs.save.audioVolume;
  }

  if (prefs.save?.useOfflineTime != null) {
    gameState.save.useOfflineTime = !!prefs.save.useOfflineTime;
  }
};

/* ------------------------------------------------------------------ */
/* Lecture                                                            */
/* ------------------------------------------------------------------ */

/**
 * Tente de lire une enveloppe scellee a une cle donnee.
 * @returns {{ profile: object } | { error: string } | null}
 */
const readSealedSlot = (key) => {
  const raw = localStorage.getItem(key);
  if (!raw) return null;

  const opened = openSave(raw);
  if (!opened.ok) return { error: opened.reason };

  if (!isCompatibleSaveVersion(opened.data?.save?.version)) {
    return { error: "INCOMPATIBLE_VERSION" };
  }

  return { profile: normalizePlayerProfile(opened.data) };
};

/** Ancienne sauvegarde en base64 inverse, d'avant l'enveloppe scellee. */
const readLegacySlot = () => {
  const raw = localStorage.getItem(SAVE_NAME);
  if (!raw) return null;

  const decoded = decodeLegacySave(raw);
  if (!decoded) return null;
  if (!isCompatibleSaveVersion(decoded?.save?.version)) return null;

  return { profile: normalizePlayerProfile(decoded) };
};

/**
 * Charge la sauvegarde locale dans gameState.
 * Ordre d'essai : enveloppe principale, copie de secours, format legacy,
 * puis etat neuf. Une sauvegarde refusee est mise de cote plutot qu'ecrasee,
 * pour qu'une progression ne disparaisse jamais silencieusement.
 */
export const loadGame = () => {
  lastLoadReport.status = "fresh";
  lastLoadReport.reason = null;
  lastLoadReport.usedBackup = false;

  const primary = readSealedSlot(SAVE_NAME);

  if (primary?.profile) {
    /*
     * Cas du joueur deja touche par le bug de version.
     *
     * Son ancienne progression dort en quarantaine et l'emplacement principal
     * contient la partie neuve creee par le demarrage rate. Le chargement
     * reussit donc, et sans ce test le repechage plus bas ne serait jamais
     * atteint. On ne substitue que si la partie en place est vierge : dans ce
     * cas il n'y a rigoureusement rien a perdre.
     */
    if (estPartieVierge(primary.profile)) {
      // La quarantaine d'abord : c'est la copie posee par le refus lui-meme.
      // La copie de secours ensuite, au cas ou la rotation l'ait epargnee.
      const repechee = [
        repecherQuarantaine(),
        readSealedSlot(SAVE_BACKUP_NAME)?.profile || null,
      ].find((candidat) => candidat && !estPartieVierge(candidat));

      if (repechee) {
        hydrate(repechee);
        clearQuarantinedSave();
        saveGame("repechage-quarantaine");
        lastLoadReport.status = "recovered-quarantine";
        console.info(
          "[save] partie vierge par-dessus une sauvegarde en quarantaine : progression rendue",
        );
        return lastLoadReport;
      }
    }

    hydrate(primary.profile);
    lastLoadReport.status = "loaded";
    return lastLoadReport;
  }

  /*
   * Sauvegarde AUTHENTIQUE mais d'une version que ce code ne sait pas lire.
   *
   * Le cas courant : le jeu a ete mis a jour, et cette page tourne encore sur
   * l'ancienne version (onglet reste ouvert, module sorti d'un cache). La
   * sauvegarde n'a rien d'abime — c'est nous qui sommes en retard. L'ancienne
   * logique la mettait de cote, demarrait une partie neuve et l'enregistrait
   * par-dessus a la premiere sauvegarde periodique.
   *
   * On ne touche donc a rien : ni quarantaine, ni restauration de la copie de
   * secours, ni ecriture. La page tourne sur un etat neuf EN MEMOIRE, toute
   * sauvegarde suspendue, et game.js demande au joueur de recharger.
   */
  if (primary?.error === "INCOMPATIBLE_VERSION") {
    suspendreSauvegarde();
    hydrate(normalizePlayerProfile({}), { absenceComptee: false });
    lastLoadReport.status = "blocked-version";
    lastLoadReport.reason = primary.error;
    console.warn(
      "[save] sauvegarde d'une autre version : laissée intacte, ecriture suspendue",
    );
    return lastLoadReport;
  }

  // L'enveloppe principale est illisible : on regarde la copie de secours
  // avant de conclure quoi que ce soit.
  const backup = readSealedSlot(SAVE_BACKUP_NAME);

  if (backup?.profile) {
    quarantine(primary?.error || "MISSING");
    hydrate(backup.profile);
    // On rescelle immediatement, sinon la mauvaise enveloppe resterait en
    // place et on repasserait par la restauration a chaque chargement.
    saveGame("restauration-backup");
    lastLoadReport.status = "restored-backup";
    lastLoadReport.reason = primary?.error || null;
    lastLoadReport.usedBackup = true;
    console.warn(
      "[save] enveloppe principale refusée, restauration depuis la copie de secours",
      primary?.error,
    );
    return lastLoadReport;
  }

  // Ni l'une ni l'autre : peut-etre une sauvegarde de l'ancien format.
  const legacy = readLegacySlot();

  if (legacy?.profile) {
    hydrate(legacy.profile);
    saveGame("migration-legacy");
    lastLoadReport.status = "migrated-legacy";
    console.info("[save] sauvegarde legacy migrée vers l'enveloppe scellée");
    return lastLoadReport;
  }

  if (primary?.error) {
    quarantine(primary.error);
    lastLoadReport.status = "rejected";
    lastLoadReport.reason = primary.error;
    console.warn("[save] sauvegarde refusee et mise de cote :", primary.error);
  }

  /*
   * Repechage de la quarantaine.
   *
   * Les versions 2.4 et 2.5 refusaient toute sauvegarde d'une autre ligne
   * `major.minor` : une simple montee de version mettait la progression de
   * chaque joueur en quarantaine et le renvoyait au niveau 0. La regle est
   * corrigee dans player-profile.js, mais les sauvegardes deja mises de cote
   * dorment toujours dans le stockage local. On les relit ici avec la regle
   * actuelle, et si elles s'ouvrent, on rend la progression.
   *
   * Ce repechage n'a lieu QUE quand il n'y a rien d'autre a charger : il ne
   * peut donc jamais ecraser une partie en cours.
   */
  const repechee = repecherQuarantaine();
  if (repechee) {
    hydrate(repechee);
    clearQuarantinedSave();
    saveGame("repechage-quarantaine");
    lastLoadReport.status = "recovered-quarantine";
    lastLoadReport.reason = primary?.error || null;
    console.info(
      "[save] sauvegarde mise en quarantaine par une ancienne version, repechée",
    );
    return lastLoadReport;
  }

  // Etat neuf.
  hydrate(normalizePlayerProfile({}));
  return lastLoadReport;
};

/**
 * Une partie qu'on peut ecraser sans rien perdre : aucun niveau, aucune rune,
 * aucun boss tombe.
 */
const estPartieVierge = (profile) =>
  (profile?.stats?.level || 0) === 0 &&
  (profile?.runes?.banked || 0) === 0 &&
  (profile?.runes?.carried || 0) === 0 &&
  (profile?.world?.defeatedBosses?.length || 0) === 0;

/**
 * Relit la sauvegarde mise en quarantaine avec les regles de compatibilite
 * actuelles.
 * @returns {object | null} le profil normalise, ou null si rien de lisible.
 */
const repecherQuarantaine = () => {
  const mise = readJson(SAVE_QUARANTINE_NAME);
  const raw = mise?.payload;
  if (typeof raw !== "string" || !raw) return null;

  const opened = openSave(raw);
  if (!opened.ok) return null;
  if (!isCompatibleSaveVersion(opened.data?.save?.version)) return null;

  return normalizePlayerProfile(opened.data);
};

/*
 * Migration des sauvegardes anterieures au systeme de points critiques.
 *
 * Avant, chaque amelioration de critique consommait un niveau du budget global
 * et coutait des runes. Ces niveaux ne servent plus a rien : on les rend, avec
 * la part correspondante des runes depensees, et le critique repart de sa base
 * — le joueur le reconstruit avec ses points, gratuits.
 *
 * Le remboursement en runes est proportionnel : le cout exact d'un niveau
 * donne depend de l'ordre d'achat, que la sauvegarde ne conserve pas. Une part
 * au prorata ne peut jamais s'ecarter beaucoup du vrai montant, et elle a le
 * merite d'etre neutre plutot que systematiquement genereuse ou avare.
 */
const migrateCritToSkillPoints = (profile) => {
  const stats = profile?.stats;
  if (!stats || stats.critRanks) return profile;

  const chanceLevels = Math.max(
    0,
    Math.round(
      ((stats.critChance ?? CRIT_BASE.chance) - CRIT_BASE.chance) / 0.01,
    ),
  );
  const damageLevels = Math.max(
    0,
    Math.round(
      ((stats.critDamage ?? CRIT_BASE.damage) - CRIT_BASE.damage) / 0.1,
    ),
  );
  const spent = chanceLevels + damageLevels;

  stats.critRanks = { chance: 0, damage: 0 };
  stats.critChance = CRIT_BASE.chance;
  stats.critDamage = CRIT_BASE.damage;
  if (spent <= 0) return profile;

  const level = stats.level || 0;
  if (level > 0 && stats.runesSpent > 0) {
    const share = Math.min(1, spent / level);
    const refund = Math.floor(stats.runesSpent * share);
    profile.runes = profile.runes || { banked: 0, carried: 0 };
    profile.runes.banked = Math.floor((profile.runes.banked || 0) + refund);
    stats.runesSpent = Math.max(0, Math.floor(stats.runesSpent - refund));
  }
  stats.level = Math.max(0, level - spent);

  console.info(
    `[save] migration critique : ${spent} niveau(x) rendu(s), critique remis à sa base`,
  );
  return profile;
};

/*
 * Sauvegardes d'avant le plafond de progression.
 *
 * Elles n'ont pas de world.defeatedBosses. Sans reconstruction, un joueur
 * niveau 180 se retrouverait sous un plafond de 20 : il ne PERDRAIT pas ses
 * niveaux, mais ne pourrait plus jamais en gagner, ce qui est pire qu'une
 * remise a zero parce que rien ne l'explique.
 *
 * On reconstruit depuis les zones debloquees : un biome dont au moins un
 * `unlocks` est ouvert a forcement vu son boss tomber, puisque c'est la
 * victoire qui debloque la suite. La derniere zone atteinte n'est pas comptee,
 * ce qui est le bon sens : son boss est peut-etre encore debout.
 */
const reconstruireBossVaincus = (profile) => {
  if (Array.isArray(profile?.world?.defeatedBosses)) return profile;
  const ouverts = new Set(profile?.world?.unlockedBiomes || []);
  const vaincus = [];
  for (const id of ouverts) {
    const suite = BIOMES[id]?.unlocks || [];
    if (suite.some((suivant) => ouverts.has(suivant))) vaincus.push(id);
  }
  profile.world = profile.world || {};
  profile.world.defeatedBosses = vaincus;
  /*
   * On ne redescend jamais un personnage sous son niveau acquis.
   *
   * Un joueur qui avait farme jusqu'au niveau 200 dans les premieres zones ne
   * perdrait pas ses niveaux — le plafond n'empeche que d'en GAGNER — mais il
   * lirait "Niveau 200/105", ce qui n'a aucun sens. Son niveau du jour devient
   * donc son plancher. La regle ne s'applique qu'aux sauvegardes d'avant : une
   * partie neuve part de 25.
   */
  profile.world.legacyLevelFloor = profile.stats?.level || 0;
  console.info(
    `[save] plafond de progression reconstruit : ${vaincus.length} boss deduits des zones debloquees`,
  );
  return profile;
};

/*
 * `absenceComptee` vaut faux pour un import : une sauvegarde exportee il y a
 * une semaine n'est pas une semaine d'absence, et la reimporter en boucle
 * verserait le gain hors-ligne a chaque fois.
 */
const hydrate = (profile, { absenceComptee = true } = {}) => {
  // Mesuree AVANT applyOfflineTimeProgress, qui avance l'horodatage.
  const dernier = Number(profile?.save?.lastSavedAt) || 0;
  const absenceS =
    absenceComptee && dernier > 0
      ? Math.max(0, (Date.now() - dernier) / 1000)
      : 0;
  const withOfflineTime = applyOfflineTimeProgress(
    reconstruireBossVaincus(migrateCritToSkillPoints(profile)),
  );
  ensureSaveIdentity(withOfflineTime);

  // Une sauvegarde prise en pleine expedition restaure isExploring a true,
  // mais la boucle de combat n'est pas relancee au chargement : le joueur
  // arrivait sur un ecran de combat vide et bloque. On le ramene au camp.
  //
  // Ce retour securise aussi le butin : au camp, aucune rune ne reste portee.
  if (withOfflineTime.world?.isExploring) {
    withOfflineTime.world.isExploring = false;
    withOfflineTime.playerEffects = [];
    withOfflineTime.ennemyEffects = [];
    withOfflineTime.ashesOfWaruses = {};
    console.info(
      "[save] expédition interrompue par un rechargement, retour au camp",
    );
  }

  setGameState(withOfflineTime);
  const runesEncaissees = encaisserRunes(gameState);
  // L'horodatage vient d'etre avance : une seconde hydratation, ou un second
  // onglet, mesurera une absence nulle et ne versera rien.
  reclamerHorsLigne(absenceS);
  // Les rangs font foi : ils reconstruisent critChance et critDamage, y compris
  // si la sauvegarde portait des valeurs incoherentes.
  syncCritStats();
  // Source de verite unique du plafond de niveau : voir player-profile.js.
  gameState.save.maxLevel = getMaxLevel();
  applyLocalPreferences();

  // Meme probleme cote interface : ui.currentScreen peut valoir "combat", qui
  // n'a pas de section au camp, et l'ecran restaure restait vide.
  //
  // La verification vient apres applyLocalPreferences, pas avant : les
  // preferences locales reecrivent gameState.ui en entier et remettraient la
  // valeur invalide en place.
  if (!CAMP_SCREEN_IDS.includes(gameState.ui?.currentScreen)) {
    if (!gameState.ui) gameState.ui = {};
    gameState.ui.currentScreen = "hub";
  }
  if (runesEncaissees > 0) saveGame("retour-au-camp-chargement");
};

/**
 * Deplace une sauvegarde refusee vers une cle de quarantaine, brute, pour
 * qu'elle reste inspectable au lieu d'etre perdue.
 */
const quarantine = (reason) => {
  const raw = localStorage.getItem(SAVE_NAME);
  if (!raw) return;

  /*
   * Un seul emplacement de quarantaine : ce qu'on y met chasse ce qui s'y
   * trouvait. Une progression authentique deja mise de cote — celle qu'un
   * repechage pourra rendre — ne doit pas ceder la place a des octets
   * illisibles, dont on ne tirera jamais rien.
   */
  const enPlace = readJson(SAVE_QUARANTINE_NAME)?.payload;
  if (
    typeof enPlace === "string" &&
    openSave(enPlace).ok &&
    !openSave(raw).ok
  ) {
    console.warn(
      "[save] quarantaine conservee : elle contient une sauvegarde authentique",
    );
    return;
  }

  try {
    localStorage.setItem(
      SAVE_QUARANTINE_NAME,
      JSON.stringify({ reason, at: Date.now(), payload: raw }),
    );
  } catch (err) {
    console.warn("Impossible de mettre la sauvegarde en quarantaine :", err);
  }
};

export const getQuarantinedSave = () => readJson(SAVE_QUARANTINE_NAME);
export const clearQuarantinedSave = () =>
  localStorage.removeItem(SAVE_QUARANTINE_NAME);

/* ------------------------------------------------------------------ */
/* Ecriture                                                           */
/* ------------------------------------------------------------------ */

/*
 * Verrou de sauvegarde.
 *
 * La reinitialisation effacait bien le stockage, puis appelait
 * location.reload() — qui declenche beforeunload, lequel appelle saveGame() et
 * reecrit l'etat encore en memoire. La sauvegarde revenait donc intacte : le
 * bouton n'effacait rien du tout. L'intervalle de 30 secondes pouvait faire la
 * meme chose.
 *
 * Un drapeau unique vaut mieux que retirer le gestionnaire beforeunload : il
 * bloque TOUS les chemins d'ecriture, y compris ceux qu'on ajouterait plus
 * tard sans y penser.
 */
let sauvegardeSuspendue = false;

/** Reserve aux tests : une page reelle ne reprend l'ecriture qu'en se rechargeant. */
export const reprendreSauvegardePourTest = () => {
  sauvegardeSuspendue = false;
};

export const sauvegardeEstSuspendue = () => sauvegardeSuspendue;

/*
 * Un autre onglet vient d'ecrire la sauvegarde.
 *
 * Deux onglets ouverts enregistraient chacun leur etat toutes les trente
 * secondes : le dernier a ecrire gagnait, et un onglet oublie au camp effacait
 * ainsi la progression faite dans l'autre. Des qu'on voit passer l'ecriture
 * d'un autre onglet, celui-ci cesse d'ecrire. Le navigateur ne signale jamais
 * a un onglet ses propres ecritures : il n'y a donc pas de faux positif.
 *
 * @returns vrai si cette page vient d'etre mise en pause.
 */
export const signalerEcritureExterne = (cle, nouvelleValeur) => {
  if (cle !== SAVE_NAME || nouvelleValeur == null) return false;
  if (sauvegardeSuspendue) return false;
  suspendreSauvegarde();
  return true;
};

/** Interdit toute ecriture jusqu'au rechargement de la page. */
export const suspendreSauvegarde = () => {
  sauvegardeSuspendue = true;
};

export const saveGame = (reason = "autosave") => {
  if (sauvegardeSuspendue) return false;
  try {
    if (!gameState.save) gameState.save = {};
    ensureSaveIdentity(gameState);
    gameState.save.saveSequence = Number(gameState.save.saveSequence || 0) + 1;
    gameState.save.lastSavedAt = Date.now();

    const sealed = sealSave(gameState);

    /*
     * Rotation : l'enveloppe courante devient la copie de secours seulement
     * apres qu'on a produit la nouvelle, jamais avant.
     *
     * On ne fait tourner qu'une enveloppe qu'on sait relire. Sinon, apres un
     * demarrage sur sauvegarde refusee, les deux emplacements finissaient
     * occupes par de l'etat neuf en moins d'une minute : la copie de secours
     * perdait la seule version encore valable qu'elle detenait.
     */
    const previous = localStorage.getItem(SAVE_NAME);
    localStorage.setItem(SAVE_NAME, sealed);
    if (previous && openSave(previous).ok) {
      localStorage.setItem(SAVE_BACKUP_NAME, previous);
    }

    setSaveMeta({
      reason,
      at: gameState.save.lastSavedAt,
      sequence: gameState.save.saveSequence,
      version: gameState.save.version,
      profileId: gameState.save.profileId,
    });

    saveLocalPreferences();
    return true;
  } catch (err) {
    console.error("Impossible d'enregistrer la sauvegarde locale :", err);
    return false;
  }
};

/* ------------------------------------------------------------------ */
/* Import / export manuel                                            */
/* ------------------------------------------------------------------ */

/** Chaine scellee que le joueur peut copier ailleurs (backup manuel). */
export const exportSaveString = () => sealSave(gameState);

/**
 * Reinjecte une chaine scellee produite par exportSaveString().
 * @returns {{ ok: true } | { ok: false, reason: string }}
 */
export const importSaveString = (encoded) => {
  const opened = openSave(String(encoded || "").trim());
  if (!opened.ok) return { ok: false, reason: opened.reason };

  if (!isCompatibleSaveVersion(opened.data?.save?.version)) {
    return { ok: false, reason: "INCOMPATIBLE_VERSION" };
  }

  hydrate(normalizePlayerProfile(opened.data), { absenceComptee: false });
  saveGame("import");
  return { ok: true };
};

/* ------------------------------------------------------------------ */
/* Remise a zero                                                      */
/* ------------------------------------------------------------------ */

export const resetGameState = () => {
  setGameState(normalizePlayerProfile({}));
  saveLocalPreferences();
};

export const clearSaveStorage = () => {
  [
    SAVE_NAME,
    SAVE_BACKUP_NAME,
    SAVE_META_NAME,
    SAVE_QUARANTINE_NAME,
    LOCAL_PREFS_KEY,
  ].forEach((key) => localStorage.removeItem(key));
};
