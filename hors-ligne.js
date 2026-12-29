/*
 * Progression pendant l'absence.
 *
 * POURQUOI : le jeu se presente comme un jeu « chill », mais rien ne s'y
 * passait une fois l'onglet ferme. Au retour, le joueur ne trouvait qu'une
 * reserve de vitesse a depenser en restant devant l'ecran — l'inverse de ce
 * qu'on attend d'un jeu qu'on laisse tourner.
 *
 * LA REGLE, volontairement simple pour pouvoir etre expliquee au joueur :
 *
 *   runes = duree d'absence (plafonnee) x debit de la derniere expedition
 *           x rendement
 *
 * - Le DEBIT est ce que le joueur a reellement gagne par seconde lors de sa
 *   derniere expedition assez longue pour etre representative. Il suit donc
 *   son build et sa zone, sans table d'equilibrage a maintenir.
 * - Le RENDEMENT est nettement inferieur a 1 : jouer rapporte toujours plus
 *   qu'attendre.
 * - Le PLAFOND borne ce qu'une longue absence — ou une horloge avancee a la
 *   main — peut rapporter.
 *
 * IDEMPOTENCE : le gain est une fonction pure de l'horodatage de la derniere
 * sauvegarde et de l'heure courante. Le reclamer avance cet horodatage dans la
 * meme ecriture ; recharger la page, ou ouvrir un second onglet, retrouve donc
 * une absence nulle. Aucun compteur « deja reclame » a tenir.
 *
 * La reserve de vitesse existante (tempo.js) n'est pas touchee.
 *
 * COUCHE : donnees.
 */

import { gameState, runtimeState } from "./state.js";
import { suivre } from "./telemetrie.js";

export const HORS_LIGNE = Object.freeze({
  /** En dessous, ce n'est pas une absence : un rechargement, une pause. */
  ABSENCE_MIN_S: 5 * 60,
  /** Au-dela, le temps ne rapporte plus. */
  PLAFOND_S: 8 * 3600,
  /*
   * Part du debit d'expedition gagnee en etant absent.
   *
   * Dix pour cent : une nuit de huit heures vaut environ cinquante minutes
   * de jeu. A 25 %, mesure en jeu, trois heures d'absence au niveau 0
   * rapportaient 29 700 runes — de quoi sauter toute la premiere zone sans
   * la jouer.
   */
  RENDEMENT: 0.1,
  /** Une expedition plus courte ne dit rien du rythme du joueur. */
  EXPEDITION_MIN_MS: 60 * 1000,
});

/** Runes gagnees pour `absenceS` secondes d'absence. Pure. */
export const gainHorsLigne = (absenceS, debit) => {
  if (!(absenceS >= HORS_LIGNE.ABSENCE_MIN_S) || !(debit > 0)) return 0;
  const comptees = Math.min(absenceS, HORS_LIGNE.PLAFOND_S);
  return Math.floor(comptees * debit * HORS_LIGNE.RENDEMENT);
};

/** Retient le rythme d'une expedition terminee, pour la prochaine absence. */
export const noterDebit = (bilan, etat = gameState) => {
  if (!bilan || bilan.dureeMs < HORS_LIGNE.EXPEDITION_MIN_MS) return;
  const obtenues = (bilan.runesObtenues || 0) + (bilan.runesEpargnees || 0);
  if (!etat.suivi) etat.suivi = {};
  etat.suivi.debitRunes = obtenues / (bilan.dureeMs / 1000);
};

/**
 * Verse le gain d'une absence au coffre et le laisse a disposition de
 * l'affichage. A appeler une fois, au chargement, avec l'absence mesuree.
 */
export const reclamerHorsLigne = (absenceS, etat = gameState) => {
  const runes = gainHorsLigne(absenceS, etat.suivi?.debitRunes || 0);
  if (runes <= 0) return null;
  etat.runes.banked += runes;
  const retour = {
    absenceS: Math.floor(absenceS),
    plafonnee: absenceS > HORS_LIGNE.PLAFOND_S,
    runes,
    coffre: etat.runes.banked,
  };
  runtimeState.retourHorsLigne = retour;
  suivre("offline_progress_claimed", {
    away_seconds: retour.absenceS,
    runes,
    capped: retour.plafonnee,
  });
  return retour;
};

/** Rend le retour une seule fois : l'ecran ne s'affiche pas deux fois. */
export const prendreRetourHorsLigne = () => {
  const retour = runtimeState.retourHorsLigne || null;
  runtimeState.retourHorsLigne = null;
  return retour;
};
