/*
 * Jalons de parcours.
 *
 * Ce module ne parle a AUCUN service externe : rien ne quitte le navigateur.
 * Google Analytics a ete retire, il ne servait pas.
 *
 * Il reste parce que le JEU s'appuie sur les jalons, portes par la sauvegarde :
 * premiere mort epargnee, arme du premier ennemi, ouverture progressive des
 * ecrans. Les derniers evenements sont gardes en memoire pour le diagnostic
 * (`telemetrie.derniers()` dans la console) et pour les tests.
 *
 * COUCHE : module de donnees. Il n'importe que state.js et ne touche jamais a
 * l'affichage (voir tests/architecture.test.mjs).
 */
import { gameState } from "./state.js";

/** Marque posee sur une sauvegarde anterieure a la telemetrie. */
export const JALON_HERITE = "herite";

/**
 * Jalons uniques. La liste est fermee : un nom absent d'ici est ignore,
 * ce qui evite qu'une faute de frappe cree un jalon fantome.
 */
export const JALONS = Object.freeze([
  "game_started",
  "first_expedition_started",
  "first_enemy_defeated",
  "first_item_equipped",
  "first_ash_used",
  "first_retreat",
  "first_death",
  "first_level_up",
  "first_boss_attempt",
  "first_boss_defeated",
]);

/** Evenements repetables. Meme principe de liste fermee. */
export const EVENEMENTS = Object.freeze([
  "feature_unlocked",
  "offline_progress_claimed",
  "save_migration_failed",
]);

/** Contexte commun, borne a des valeurs de progression. */
export const contexteDeProgression = (maintenant = Date.now()) => {
  const debut = Number(gameState.suivi?.premierLancement) || 0;
  return {
    level: Math.floor(Number(gameState.stats?.level) || 0),
    zone: String(gameState.world?.currentBiome || ""),
    runes_banked: Math.floor(Number(gameState.runes?.banked) || 0),
    play_seconds:
      debut > 0 ? Math.max(0, Math.round((maintenant - debut) / 1000)) : 0,
    rebirths: Math.floor(Number(gameState.rebirth?.count) || 0),
  };
};

/** Ne garde que des nombres finis et des chaines courtes sans espace. */
const parametresPropres = (params = {}) => {
  const propres = {};
  for (const [cle, valeur] of Object.entries(params)) {
    if (typeof valeur === "number" && Number.isFinite(valeur)) {
      propres[cle] = Math.round(valeur * 100) / 100;
    } else if (
      typeof valeur === "string" &&
      /^[A-Za-z0-9_.-]{1,48}$/.test(valeur)
    ) {
      propres[cle] = valeur;
    } else if (typeof valeur === "boolean") {
      propres[cle] = valeur ? 1 : 0;
    }
  }
  return propres;
};

/*
 * Derniers evenements emis, pour le diagnostic et les tests. Borne : ce n'est
 * pas un journal, juste de quoi verifier dans la console que le parcours part.
 */
const TAMPON_MAX = 50;
const tampon = [];
export const derniersEvenements = () => [...tampon];
export const viderTampon = () => {
  tampon.length = 0;
};

const emettre = (nom, params) => {
  const charge = { ...contexteDeProgression(), ...parametresPropres(params) };
  tampon.push({ nom, params: charge });
  if (tampon.length > TAMPON_MAX) tampon.shift();
  return true;
};

/** Evenement repetable. Renvoie false si le nom n'est pas declare. */
export const suivre = (nom, params = {}) => {
  if (!EVENEMENTS.includes(nom)) return false;
  emettre(nom, params);
  return true;
};

/**
 * Jalon unique : emis une seule fois par partie, la marque etant portee par la
 * sauvegarde. Une partie anterieure a la telemetrie est marquee JALON_HERITE
 * et n'emet aucun « premier » : son premier niveau date d'il y a des mois.
 *
 * @returns {boolean} true si le jalon vient d'etre franchi.
 */
export const jalon = (nom, params = {}) => {
  if (!JALONS.includes(nom)) return false;
  if (!Array.isArray(gameState.jalons)) gameState.jalons = [];
  if (gameState.jalons.includes(JALON_HERITE)) return false;
  if (gameState.jalons.includes(nom)) return false;
  gameState.jalons.push(nom);
  emettre(nom, params);
  return true;
};

export const jalonFranchi = (nom) =>
  Array.isArray(gameState.jalons) && gameState.jalons.includes(nom);

/** Compteurs de parcours, lus par les evenements et par l'ecran de fin. */
export const compter = (cle, increment = 1) => {
  if (!gameState.suivi) return 0;
  const suivant =
    Math.max(0, Math.floor(Number(gameState.suivi[cle]) || 0)) + increment;
  gameState.suivi[cle] = suivant;
  return suivant;
};

/** A appeler une fois le profil charge : date de debut et jalon d'ouverture. */
export const demarrerSuivi = (maintenant = Date.now()) => {
  if (!gameState.suivi) return;
  if (!(Number(gameState.suivi.premierLancement) > 0)) {
    gameState.suivi.premierLancement = maintenant;
  }
  jalon("game_started");
};
