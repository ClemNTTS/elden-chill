/*
 * Deblocage progressif des ecrans du camp.
 *
 * POURQUOI : une partie neuve ouvrait sur six onglets, deux monnaies, des
 * panoplies, un codex et une carte d'une seule zone. Rien de tout cela ne sert
 * avant la premiere expedition, et le joueur ne savait pas ou regarder. Chaque
 * ecran apparait maintenant au moment ou il devient utile.
 *
 * GARANTIES :
 *   - une sauvegarde anterieure a ce systeme (jalon « herite ») garde tout ;
 *   - un acces obtenu ne se reperd jamais : il est inscrit dans la liste des
 *     jalons, donc dans la sauvegarde ;
 *   - le Hub et les Options, ou vivent la sauvegarde et les reglages, sont
 *     toujours la.
 *
 * COUCHE : donnees. Aucun acces au DOM ; l'affichage lit `ecransAccessibles`.
 */

import { gameState } from "./state.js";
import { JALON_HERITE, suivre } from "./telemetrie.js";

const PREFIXE = "acces_";

/*
 * Un ecran s'ouvre des que sa condition est vraie une fois. Les conditions
 * lisent l'etat de la partie, pas un compteur dedie : un joueur ne peut pas
 * rester bloque derriere un evenement qu'il aurait manque.
 */
export const REGLES_D_ACCES = Object.freeze({
  // De quoi depenser, ou une premiere mort qui pose la question « comment
  // devenir plus fort ? ».
  build: (etat) =>
    etat.stats.level > 0 ||
    etat.runes.banked > 0 ||
    (etat.suivi?.morts || 0) > 0,
  // Autre chose que les poings dans le sac.
  inventory: (etat) => etat.inventory.length > 1 || etat.stats.level > 0,
  // Une carte d'une seule zone n'aide personne : le Hub suffit a y partir.
  map: (etat) => (etat.world.unlockedBiomes || []).length > 1,
  // Le codex se remplit au premier boss croise.
  codex: (etat) =>
    (etat.suivi?.tentativesBoss || 0) > 0 ||
    (etat.world.unlockedBiomes || []).length > 1,
});

export const ECRANS_TOUJOURS_OUVERTS = Object.freeze(["hub", "options"]);

const herite = (etat) => (etat.jalons || []).includes(JALON_HERITE);

/** L'ecran est-il ouvert pour cette partie ? */
export const ecranAccessible = (ecran, etat = gameState) =>
  ECRANS_TOUJOURS_OUVERTS.includes(ecran) ||
  !(ecran in REGLES_D_ACCES) ||
  herite(etat) ||
  (etat.jalons || []).includes(PREFIXE + ecran);

/**
 * Ouvre les ecrans dont la condition vient d'etre remplie. Renvoie la liste
 * des ecrans nouvellement ouverts, pour que l'affichage puisse les signaler.
 */
export const actualiserAcces = (etat = gameState) => {
  if (herite(etat)) return [];
  if (!Array.isArray(etat.jalons)) etat.jalons = [];
  const nouveaux = [];
  for (const [ecran, condition] of Object.entries(REGLES_D_ACCES)) {
    const marque = PREFIXE + ecran;
    if (etat.jalons.includes(marque) || !condition(etat)) continue;
    etat.jalons.push(marque);
    nouveaux.push(ecran);
    suivre("feature_unlocked", { feature: ecran });
  }
  return nouveaux;
};
