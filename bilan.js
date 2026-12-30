/*
 * Bilan d'expedition : ce qui s'est passe entre le depart et le retour.
 *
 * POURQUOI : une mort renvoyait au camp sans un mot. Le joueur voyait ses
 * runes portees retomber a zero et rien ne lui disait pourquoi, combien, ni
 * quoi faire ensuite. Le repli, lui, n'affichait qu'un total.
 *
 * Ce module tient le registre de l'expedition en cours et en tire, a la fin,
 * un instantane que l'interface affiche tel quel. Tout y vient de l'etat reel
 * du jeu : les montants sont notes au moment ou core.js les deplace, jamais
 * recalcules apres coup.
 *
 * REGLE DE COMPTE, pour que les lignes s'additionnent toujours :
 *
 *   runes obtenues = mises a l'abri + perdues + epargnees
 *
 * « Mises a l'abri » cumule tout ce qui est passe au coffre pendant la sortie
 * (site de grace, boss vaincu, repli, Ferveur encaissee). « Perdues » est ce
 * que le joueur portait a sa mort, Ferveur comprise. « Epargnees » ne vaut que
 * pour la toute premiere mort d'une partie (voir PREMIERE_MORT).
 *
 * COUCHE : donnees. N'importe que state.js ; aucun affichage.
 */
import { noterDebit } from "./hors-ligne.js";
import { gameState, runtimeState } from "./state.js";

/** Marque de parcours : la premiere mort a deja ete epargnee. */
export const MARQUE_PREMIERE_MORT = "premiere_mort_epargnee";

/** Issues possibles d'une expedition. */
export const ISSUES = Object.freeze({
  MORT: "mort",
  REPLI: "repli",
  OBJECTIF: "objectif",
});

const registreVide = (biomeId, maintenant) => ({
  biome: biomeId,
  debut: maintenant,
  ennemis: 0,
  elites: 0,
  boss: 0,
  cycles: 0,
  runesAbri: 0,
  objets: [],
  cendres: [],
  cendresUtilisees: 0,
  niveauAuDepart: Math.floor(Number(gameState.stats?.level) || 0),
});

/** A appeler au depart d'une expedition. Efface le registre precedent. */
export const ouvrirBilan = (biomeId, maintenant = Date.now()) => {
  runtimeState.bilan = registreVide(biomeId, maintenant);
  return runtimeState.bilan;
};

const registre = () => runtimeState.bilan || null;

/** Un ennemi est tombe. */
export const noterEnnemi = (ennemi) => {
  const r = registre();
  if (!r) return;
  r.ennemis += 1;
  if (ennemi?.isRare) r.elites += 1;
  if (ennemi?.isBoss) r.boss += 1;
};

/** Des runes viennent de passer au coffre pendant la sortie. */
export const noterMiseALAbri = (montant) => {
  const r = registre();
  const n = Math.floor(Number(montant) || 0);
  if (!r || n <= 0) return;
  r.runesAbri += n;
};

/**
 * Un objet est tombe.
 * @param {"nouveau"|"niveau"|"copie"|"max"} statut
 */
export const noterObjet = (id, statut, niveau = 1) => {
  const r = registre();
  if (!r || !id) return;
  r.objets.push({ id, statut, niveau });
};

export const noterCendreObtenue = (id) => {
  const r = registre();
  if (r && id) r.cendres.push(id);
};

export const noterCendreUtilisee = () => {
  const r = registre();
  if (r) r.cendresUtilisees += 1;
};

export const noterCycle = () => {
  const r = registre();
  if (r) r.cycles += 1;
};

/**
 * La premiere mort d'une partie est-elle encore a epargner ?
 *
 * Une seule fois par partie, la mort ne coute rien : les runes portees vont au
 * coffre. Le but n'est pas d'adoucir le jeu mais de laisser le joueur LIRE la
 * regle — runes portees, runes coffrees, repli — avant de la payer. La marque
 * vit dans la sauvegarde ; une partie anterieure a ce systeme n'y a pas droit.
 *
 * Consomme la marque : n'appeler qu'au moment de la mort.
 */
export const consommerPremiereMort = () => {
  if (!Array.isArray(gameState.jalons)) gameState.jalons = [];
  if (gameState.jalons.includes("herite")) return false;
  if (gameState.jalons.includes(MARQUE_PREMIERE_MORT)) return false;
  gameState.jalons.push(MARQUE_PREMIERE_MORT);
  return true;
};

/**
 * Ferme le registre et renvoie l'instantane affiche au joueur.
 *
 * @param {object} fin
 * @param {"mort"|"repli"|"objectif"} fin.issue
 * @param {object|null} fin.bourreau       ennemi en face au moment de la mort
 * @param {number} fin.runesPerdues        portees a la mort, Ferveur comprise
 * @param {number} fin.runesEpargnees      portees a la premiere mort
 * @param {number} fin.ferveurPerdue       part de Ferveur dans runesPerdues
 */
export const cloreBilan = ({
  issue,
  bourreau = null,
  runesPerdues = 0,
  runesEpargnees = 0,
  ferveurPerdue = 0,
  maintenant = Date.now(),
} = {}) => {
  const r =
    registre() || registreVide(gameState.world?.currentBiome, maintenant);
  const perdues = Math.max(0, Math.floor(runesPerdues));
  const epargnees = Math.max(0, Math.floor(runesEpargnees));

  const instantane = {
    issue,
    biome: r.biome,
    dureeMs: Math.max(0, maintenant - r.debut),
    ennemis: r.ennemis,
    elites: r.elites,
    boss: r.boss,
    cycles: r.cycles,
    runesObtenues: r.runesAbri + perdues,
    runesAbri: r.runesAbri,
    runesPerdues: perdues,
    runesEpargnees: epargnees,
    ferveurPerdue: Math.max(0, Math.floor(ferveurPerdue)),
    runesCoffre: Math.floor(Number(gameState.runes?.banked) || 0),
    objets: r.objets.map((o) => ({ ...o })),
    cendres: [...r.cendres],
    cendresUtilisees: r.cendresUtilisees,
    progression: Math.floor(Number(gameState.world?.progress) || 0),
    bourreau: bourreau
      ? {
          id: bourreau.id || null,
          nom: String(bourreau.name || "Un ennemi"),
          elite: Boolean(bourreau.isRare),
          boss: Boolean(bourreau.isBoss),
          attaque: Math.floor(Number(bourreau.atk) || 0),
          pvRestants: Math.max(0, Math.floor(Number(bourreau.hp) || 0)),
          pvMax: Math.max(0, Math.floor(Number(bourreau.maxHp) || 0)),
        }
      : null,
  };

  runtimeState.bilan = null;
  runtimeState.bilanEnAttente = instantane;
  // Ce que le camp rappellera : quelques chiffres, pas le bilan entier (la
  // sauvegarde n'a pas a porter la liste des objets de chaque sortie).
  if (gameState.journal) {
    gameState.journal.derniere = {
      biome: instantane.biome,
      issue: instantane.issue,
      ennemis: instantane.ennemis,
      boss: Boolean(instantane.boss),
      runesAbri: instantane.runesAbri,
      runesPerdues: instantane.runesPerdues,
      dureeMs: instantane.dureeMs,
    };
  }
  // Le rythme de cette expedition servira de base au gain hors-ligne.
  noterDebit(instantane);
  return instantane;
};

/** Rend le bilan en attente d'affichage, et le retire de la file. */
export const prendreBilanEnAttente = () => {
  const bilan = runtimeState.bilanEnAttente || null;
  runtimeState.bilanEnAttente = null;
  return bilan;
};

/* ------------------------------------------------------------------ */
/* Conseils                                                            */
/* ------------------------------------------------------------------ */

/** Nombre maximum de conseils affiches : au-dela, plus personne ne lit. */
export const CONSEILS_MAX = 2;

/**
 * Conseils tires du bilan. Fonction pure : tout ce qu'elle lit lui est passe.
 *
 * @param {object} bilan      instantane rendu par cloreBilan
 * @param {object} contexte
 * @param {number} contexte.coutNiveau        cout du prochain niveau
 * @param {boolean} contexte.niveauPlafonne   plafond de niveau atteint
 * @param {boolean} contexte.cendreEquipee
 * @param {number} contexte.soinCendre        PV rendus par la cendre, 0 si ce
 *                                            n'est pas un soin
 * @param {string[]} contexte.objetsAEquiper  objets possedes, meilleurs que
 *                                            ceux portes
 * @param {number} contexte.tailleZone        nombre de rencontres avant le boss
 * @returns {{cle: string, texte: string, action: string|null}[]}
 */
export const conseilsPourBilan = (bilan, contexte = {}) => {
  if (!bilan) return [];
  const {
    coutNiveau = Number.POSITIVE_INFINITY,
    niveauPlafonne = false,
    cendreEquipee = false,
    soinCendre = 0,
    objetsAEquiper = [],
    tailleZone = 10,
  } = contexte;
  const conseils = [];
  const mort = bilan.issue === ISSUES.MORT;

  // En tete : avec deux conseils au plus, c'est celui qui ne doit pas sauter.
  if (bilan.relanceCoupee > 0) {
    conseils.push({
      cle: "relance",
      texte: `La relance automatique s'est coupée : ${bilan.relanceCoupee} morts de suite sans terminer un cycle. Renforcez-vous ou changez de zone, puis réactivez-la au camp.`,
      action: null,
    });
  }

  if (objetsAEquiper.length > 0) {
    conseils.push({
      cle: "equiper",
      texte:
        objetsAEquiper.length === 1
          ? "Un objet de votre inventaire est meilleur que celui que vous portez : équipez-le avant de repartir."
          : `${objetsAEquiper.length} objets de votre inventaire sont meilleurs que ceux que vous portez : équipez-les avant de repartir.`,
      action: "inventaire",
    });
  }

  if (!niveauPlafonne && bilan.runesCoffre >= coutNiveau) {
    conseils.push({
      cle: "niveau",
      texte: `Vous avez de quoi monter de niveau (${coutNiveau} runes) : chaque point de Force ajoute des dégâts, chaque point de Vigueur 45 PV.`,
      action: "build",
    });
  }

  if (mort && bilan.bourreau?.boss) {
    conseils.push({
      cle: "boss",
      texte:
        "Un boss redouble de violence sous la moitié de ses PV. Arrivez devant lui avec vos PV hauts, et gardez votre cendre pour ce moment.",
      action: null,
    });
  } else if (mort && bilan.bourreau?.elite) {
    conseils.push({
      cle: "elite",
      texte:
        "Les élites (★) frappent bien plus fort qu'un ennemi ordinaire. Si vos PV sont entamés quand l'une apparaît, repliez-vous : vos runes seront à l'abri.",
      action: null,
    });
  }

  if (mort && cendreEquipee && soinCendre > 0 && bilan.cendresUtilisees === 0) {
    conseils.push({
      cle: "cendre",
      texte: `Votre cendre de soin n'a pas servi. Le bouton Cendre rend ${soinCendre} PV : utilisez-le quand votre barre de vie passe sous la moitié.`,
      action: null,
    });
  }

  if (mort && bilan.runesPerdues > 0) {
    const mi = Math.floor(tailleZone / 2);
    conseils.push({
      cle: "repli",
      texte: `Les runes portées sont perdues à la mort. « Se replier » les met au coffre à tout moment, et le site de grâce le fait tout seul après ${mi} rencontres.`,
      action: null,
    });
  }

  if (!mort && conseils.length === 0 && !niveauPlafonne) {
    const manque = Math.max(0, coutNiveau - bilan.runesCoffre);
    if (Number.isFinite(manque) && manque > 0) {
      conseils.push({
        cle: "encore",
        texte: `Encore ${manque} runes pour le prochain niveau.`,
        action: null,
      });
    }
  }

  return conseils.slice(0, CONSEILS_MAX);
};
