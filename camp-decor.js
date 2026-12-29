/*
 * Le camp change avec l'aventure.
 *
 * Le decor du camp etait le meme du premier loup a la Bete d'Elden : rien, a
 * l'ecran ou l'on revient le plus souvent, ne disait qu'on avait avance. Les
 * trois calques dessines restent les memes ; ce module choisit un ACTE, et la
 * feuille de style regle sur lui la teinte du ciel, la lueur de l'Arbre et la
 * couleur des braises.
 *
 * L'acte suit les boss PRINCIPAUX vaincus (les 18 de MAIN_BOSS_BIOMES), pas
 * le niveau : c'est la meme mesure que le plafond de niveau, et on ne peut pas
 * la faire monter en laissant tourner le jeu dans la premiere zone.
 *
 * Une renaissance remet les boss a zero, donc le decor repart de l'aube : un
 * nouveau cycle commence vraiment. Ce qui reste, c'est la marque des
 * renaissances elle-meme, un voile dans le haut du ciel.
 */

import { getMainBossesDefeated } from "./rebirth.js";
import { gameState } from "./state.js";

/**
 * Les actes, du premier au dernier. `seuil` = boss principaux vaincus.
 * Chaque seuil tombe sur un tournant de l'histoire, pas sur un chiffre rond.
 */
export const ACTES = Object.freeze([
  { cle: "aube", seuil: 0, nom: "L'aube des Sans-Éclat" },
  // Godrick est tombé : la route des lacs s'ouvre.
  { cle: "lune", seuil: 4, nom: "La nuit des lacs" },
  // Rennala est tombée : le plateau, puis le volcan.
  { cle: "braise", seuil: 7, nom: "Le crépuscule des braises" },
  // Les cimes sont franchies : l'Arbre brûle.
  { cle: "cendre", seuil: 14, nom: "Le temps des cendres" },
]);

/** Au-delà, une renaissance de plus ne change plus rien à l'image. */
export const RENAISSANCES_VISIBLES = 3;

/** L'acte atteint avec ce nombre de boss principaux vaincus. */
export const acteDuCamp = (bossVaincus = 0) => {
  const n = Math.max(0, Math.floor(Number(bossVaincus) || 0));
  let acte = ACTES[0];
  for (const candidat of ACTES) {
    if (n >= candidat.seuil) acte = candidat;
  }
  return acte;
};

/** L'acte de la partie en cours. */
export const acteCourant = () => acteDuCamp(getMainBossesDefeated());

/**
 * Pose l'acte et la marque des renaissances sur la scène et sur les braises.
 * Appelé à chaque rafraîchissement : n'écrit que si la valeur change.
 */
export const appliquerDecorCamp = () => {
  const acte = acteCourant().cle;
  const renaissances = String(
    Math.min(RENAISSANCES_VISIBLES, gameState.rebirth?.count || 0),
  );
  for (const id of ["camp-scene", "fire-particles"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.dataset.acte !== acte) el.dataset.acte = acte;
    if (el.dataset.renaissances !== renaissances)
      el.dataset.renaissances = renaissances;
  }
};
