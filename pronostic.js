/*
 * Pronostic de combat : combien de coups chacun tient encore.
 *
 * POURQUOI : le combat est automatique, les deux decisions du joueur sont la
 * cendre et le repli. Pour les prendre il faut savoir ou va le combat, et les
 * barres de vie seules ne le disent pas — 200 points de vie face a un loup ou
 * face a un troll ne valent pas la meme chose. Le pronostic traduit l'etat du
 * combat en une phrase : « vous tenez 4 coups, il en tient 9 ».
 *
 * C'est une ESTIMATION, affichee comme telle (signe ≈) : critiques, esquives
 * et alterations d'etat ne sont pas comptes. Elle suit la formule de base de
 * combat.js — degats = attaque x 100 / armure.
 *
 * COUCHE : donnees pures, aucun import.
 */

/** Sous ce nombre de coups encaissables, la situation est signalee critique. */
export const COUPS_CRITIQUES = 3;
const ARMURE_DE_BASE = 100;

const degats = (attaque, armure) =>
  Math.max(
    1,
    (attaque * ARMURE_DE_BASE) / Math.max(1, armure || ARMURE_DE_BASE),
  );

/**
 * @param joueur  { pv, force, armure }
 * @param ennemis groupe en combat : { hp, atk, armor, attacksPerTurn }
 * @returns null s'il n'y a personne a combattre, sinon
 *          { coupsEncaissables, coupsAPorter, critique }
 */
export const pronostiquer = (joueur, ennemis) => {
  const vivants = (ennemis || []).filter((e) => e && e.hp > 0);
  if (!vivants.length || !(joueur?.pv > 0)) return null;

  // Tout le groupe frappe a chaque tour ; le joueur ne vise que le premier.
  const subisParTour = vivants.reduce(
    (total, e) =>
      total + degats(e.atk || 0, joueur.armure) * (e.attacksPerTurn || 1),
    0,
  );
  const cible = vivants[0];
  const infliges = degats(joueur.force || 0, cible.armor);

  const coupsEncaissables = Math.ceil(joueur.pv / subisParTour);
  return {
    coupsEncaissables,
    coupsAPorter: Math.ceil(cible.hp / infliges),
    critique: coupsEncaissables <= COUPS_CRITIQUES,
  };
};
