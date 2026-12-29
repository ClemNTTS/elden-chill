/*
 * Comparaison d'equipement : cet objet vaut-il mieux que celui que je porte ?
 *
 * Deux ecrans avaient besoin de la reponse — le bilan d'expedition, qui
 * conseille d'equiper ce qu'on vient de trouver, et le camp, qui le propose en
 * un geste. Plutot que de reconstruire les statistiques a la main (l'infobulle
 * le fait, et sa copie a deja diverge de l'original), on echange l'objet dans
 * l'emplacement, on appelle le VRAI getEffectiveStats(), et on remet en place.
 * L'operation est synchrone : rien ne peut lire l'etat entre les deux.
 *
 * COUCHE : donnees. Aucun affichage.
 */
import { ITEM_TYPES } from "./constants.js";
import { ITEMS } from "./item.js";
import { gameState, getEffectiveStats, getHealth } from "./state.js";

const EMPLACEMENT_PAR_TYPE = Object.freeze({
  [ITEM_TYPES.WEAPON]: "weapon",
  [ITEM_TYPES.ARMOR]: "armor",
  [ITEM_TYPES.ACCESSORY]: "accessory",
});

/** Gain minimum pour parler d'un « meilleur » objet : en dessous, c'est du bruit. */
export const SEUIL_GAIN = 0.02;
/** L'arme tenue quand on n'en a choisi aucune : un emplacement libre. */
export const ARME_PAR_DEFAUT = "fists";

export const emplacementDe = (itemId) =>
  EMPLACEMENT_PAR_TYPE[ITEMS[itemId]?.type] || null;

/** Statistiques effectives si `itemId` occupait son emplacement. */
export const statsAvec = (itemId) => {
  const emplacement = emplacementDe(itemId);
  if (!emplacement) return getEffectiveStats();
  const avant = gameState.equipped[emplacement];
  gameState.equipped[emplacement] = itemId;
  try {
    return getEffectiveStats();
  } finally {
    gameState.equipped[emplacement] = avant;
  }
};

/*
 * Puissance d'un build, en un nombre.
 *
 * Produit d'une offense (degats moyens par tour) et d'une defense (points de
 * vie ponderes par l'armure), parce que c'est ce produit qui decide d'un
 * combat : doubler l'un ou l'autre double le nombre d'ennemis qu'on abat avant
 * de tomber. Approximation assumee — elle ignore les afflictions et les
 * effets a l'impact — suffisante pour dire « mieux » ou « moins bien ».
 */
export const puissance = (stats) => {
  const critique =
    1 +
    Math.min(1, Math.max(0, stats.critChance || 0)) *
      Math.max(0, (stats.critDamage || 1) - 1);
  const attaques = (stats.attacksPerTurn || 1) + (stats.extraAttackChance || 0);
  const offense = Math.max(1, stats.strength || 0) * critique * attaques;
  const defense =
    getHealth(Math.max(0, stats.vigor || 0)) *
    (Math.max(1, stats.armor || 100) / 100);
  return offense * defense;
};

/** Ecarts lisibles par un joueur entre le build actuel et celui avec l'objet. */
export const ecartsAvec = (itemId) => {
  const actuel = getEffectiveStats();
  const projete = statsAvec(itemId);
  const pvActuel = getHealth(actuel.vigor);
  const pvProjete = getHealth(projete.vigor);
  return {
    force: Math.round(projete.strength - actuel.strength),
    pv: Math.round(pvProjete - pvActuel),
    armure: Math.round(projete.armor - actuel.armor),
    critique: Math.round(
      ((projete.critChance || 0) - (actuel.critChance || 0)) * 100,
    ),
    gain: puissance(projete) / puissance(actuel) - 1,
  };
};

/**
 * Objets possedes qui feraient mieux que ceux portes : un par emplacement, le
 * meilleur, classes du plus gros gain au plus petit.
 */
export const objetsMeilleurs = () => {
  const parEmplacement = new Map();
  for (const objet of gameState.inventory || []) {
    const emplacement = emplacementDe(objet.id);
    if (!emplacement || gameState.equipped[emplacement] === objet.id) continue;
    const ecarts = ecartsAvec(objet.id);
    if (!(ecarts.gain > SEUIL_GAIN)) continue;
    const meilleur = parEmplacement.get(emplacement);
    if (!meilleur || ecarts.gain > meilleur.ecarts.gain) {
      parEmplacement.set(emplacement, { id: objet.id, emplacement, ecarts });
    }
  }
  return [...parEmplacement.values()].sort(
    (a, b) => b.ecarts.gain - a.ecarts.gain,
  );
};
