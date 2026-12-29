/*
 * Reglages des premieres minutes, en un seul endroit.
 *
 * POURQUOI CE MODULE : mesure sur 200 parties par profil (tools/sim-debut.mjs,
 * docs/improvements/), un debutant mettait treize minutes a acheter son
 * premier niveau, mourait une vingtaine de fois et tombait le premier boss en
 * trente-six minutes — quand il y arrivait. Les causes etaient dispersees :
 * un premier niveau plus cher que ce qu'une sortie rapporte, une elite
 * possible des la deuxieme rencontre, un soin qui rendait zero point de vie,
 * une premiere arme identique aux poings.
 *
 * Tout ce qui regle le debut de partie vit ici, pour pouvoir etre relu et
 * retouche d'un bloc. Rien ici ne s'applique au-dela du niveau indique : la
 * courbe de cout rejoint exactement l'ancienne, les zones suivantes ne bougent
 * pas.
 *
 * COUCHE : donnees pures, aucun import. Tout est deterministe et teste dans
 * tests/debut.test.mjs.
 */

export const DEBUT = Object.freeze({
  /*
   * Rampe de cout des premiers niveaux.
   *
   * Le cout d'un niveau est celui de l'ancienne courbe multiplie par un
   * facteur qui part de `plancher` au niveau 0 et atteint 1 au niveau
   * `niveaux`. Au-dela, plus rien ne change. Le niveau 0 passe ainsi de 657 a
   * 98 runes — ce que rapportent les deux premiers ennemis — et le cumul
   * jusqu'au niveau 12 d'environ 9 000 a 5 000.
   *
   * L'exposant a ete essaye a 1,4 puis ramene a 1 : a 1,4 le premier boss
   * tombait en 4,9 minutes (p50) et des 3,1 minutes pour un joueur sur dix,
   * sous la cible de 5 a 10 minutes. A 1, la mediane est entre 5 et 7 minutes
   * selon le profil.
   */
  RAMPE_COUT: Object.freeze({ niveaux: 12, plancher: 0.15, exposant: 1.0 }),

  /*
   * Niveau a partir duquel une elite peut apparaitre.
   *
   * L'elite de la premiere zone inflige 16 par tour pendant une quinzaine de
   * tours : contre 300 points de vie et 5 de degats, c'est une mort certaine
   * que le joueur n'a aucun moyen de lire ni d'eviter. A trois niveaux, il a
   * une arme, un soin, et il a deja vu le bouton de repli.
   */
  NIVEAU_MIN_ELITES: 3,

  /* Soin du Sans-Eclat : utile des le niveau 0, plafonne comme avant. */
  SOIN_CENDRE: Object.freeze({ base: 60, parNiveau: 5, max: 250 }),

  /* Cendre possedee et equipee par une partie neuve. */
  CENDRE_DE_DEPART: "beginer_tarnished_heal",

  /* Objet garanti au premier ennemi vaincu d'une partie. */
  BUTIN_PREMIERE_VICTOIRE: "iron_sword",

  /*
   * Zone de depart, et bande de niveau AFFICHEE pour elle.
   *
   * La bande calculee vaut 20-25 : c'est le plafond d'avant le premier boss,
   * pas le niveau qu'il faut pour y entrer. Un joueur de niveau 0 lisait donc
   * « Puissance Niv. 20-25 · Danger Suicidaire » sur la seule zone ouverte.
   * La bande calculee n'est pas touchee — elle sert de point d'appui aux
   * zones suivantes et a toute la calibration ; seule sa lecture change.
   * Mesure au simulateur, le boss de la zone tombe entre les niveaux 6 et 10.
   */
  ZONE_DE_DEPART: "limgrave_west",
  BANDE_DEPART: Object.freeze([0, 10]),
});

/** Marque de parcours : le butin de premiere victoire a ete remis. */
export const MARQUE_PREMIER_BUTIN = "premier_butin_remis";

/** Facteur applique au cout d'un niveau. Vaut 1 des `niveaux` atteint. */
export const facteurCoutDebut = (niveau) => {
  const { niveaux, plancher, exposant } = DEBUT.RAMPE_COUT;
  const n = Math.max(0, Number(niveau) || 0);
  if (n >= niveaux) return 1;
  return plancher + (1 - plancher) * (n / niveaux) ** exposant;
};

/** Une elite peut-elle apparaitre devant un personnage de ce niveau ? */
export const elitesAutorisees = (niveau) =>
  (Number(niveau) || 0) >= DEBUT.NIVEAU_MIN_ELITES;

/** Soin nominal du Sans-Eclat, avant plafond des PV et modificateurs. */
export const soinDuSansEclat = (niveau) => {
  const { base, parNiveau, max } = DEBUT.SOIN_CENDRE;
  return Math.min(max, base + parNiveau * Math.max(0, Number(niveau) || 0));
};
