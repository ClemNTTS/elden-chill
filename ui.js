// ui.js
const wikiBtn = document.getElementById("btn-wiki");

if (wikiBtn) {
  wikiBtn.addEventListener("click", () => {
    // Ouvre ton wiki dans un nouvel onglet pour ne pas couper la session de jeu
    window.open("https://clemntts.github.io/wiki-elden-chill/", "_blank");
  });
}

// Audio management
const campSongs = [
  "./assets/music/camp_song_1.mp3",
  "./assets/music/camp_song_2.mp3",
  "./assets/music/camp_song_3.mp3",
  "./assets/music/camp_song_4.mp3",
  "./assets/music/camp_song_5.mp3",
  "./assets/music/camp_song_6.mp3",
  "./assets/music/camp_song_7.mp3",
];
const dungeonSongs = [
  "./assets/music/dungeon_song_1.mp3",
  "./assets/music/dungeon_song_2.mp3",
  "./assets/music/dungeon_song_3.mp3",
  "./assets/music/dungeon_song_4.mp3",
  "./assets/music/dungeon_song_5.mp3",
  "./assets/music/dungeon_song_6.mp3",
  "./assets/music/dungeon_song_7.mp3",
];

const NARRATOR_TRACK = "./assets/music/narrator-song.mp3";
const TRAILER_TRACK = "./assets/music/trailer-song.mp3";

/*
 * Gain par piste, pour egaliser le volume percu.
 *
 * Les morceaux generes sortent a des niveaux qui varient de 5 dB : passer de
 * dungeon_song_4 a camp_song_7 faisait un bond audible, le curseur appliquant
 * la meme valeur aux deux elements Audio.
 *
 * Mesure au Web Audio sur les 90 premieres secondes de chaque piste (voir
 * tools/mesure-volume.js), cible -16 dBFS RMS.
 *
 * La valeur est BORNEE A 1 : HTMLMediaElement.volume refuse tout ce qui
 * depasse, on ne peut donc qu'attenuer. Les pistes deja plus basses que la
 * cible gardent 1 et restent au plus 2 dB en dessous, ce qui ne s'entend
 * pas. L'alternative — aligner tout sur la piste la plus faible — corrigeait
 * l'ecart en entier mais coutait 5 dB de marge sur l'ensemble du jeu.
 *
 * Une piste absente de la table joue a plein gain : ajouter un morceau sans
 * le mesurer reste sans risque.
 */
const TRACK_GAIN = {
  "camp_song_1.mp3": 1,
  "camp_song_2.mp3": 0.89,
  "camp_song_3.mp3": 0.94,
  "camp_song_4.mp3": 1,
  "camp_song_5.mp3": 0.85,
  "camp_song_6.mp3": 0.9,
  "camp_song_7.mp3": 0.7,
  "dungeon_song_1.mp3": 1,
  "dungeon_song_2.mp3": 1,
  "dungeon_song_3.mp3": 1,
  "dungeon_song_4.mp3": 1,
  "dungeon_song_5.mp3": 0.87,
  "dungeon_song_6.mp3": 1,
  "dungeon_song_7.mp3": 0.93,
  "narrator-song.mp3": 1,
  "trailer-song.mp3": 1,
};

/*
 * Le volume est relu dans gameState a chaque fois, plutot que garde dans une
 * variable de module : playCampMusic() part au chargement, avant que le
 * curseur des options ne soit initialise, et deux sources de verite finissent
 * toujours par se desynchroniser.
 */
const getMusicVolume = () => gameState.save?.audioVolume ?? 0.3;

/** Applique volume maitre x gain de la piste chargee dans l'element. */
const applyTrackVolume = (audio) => {
  const file = (audio.src || "").split("/").pop();
  audio.volume = Math.min(1, getMusicVolume() * (TRACK_GAIN[file] ?? 1));
};

/*
 * Sac melange, plutot qu'un tirage independant a chaque fois.
 *
 * Un tirage pur rejoue souvent le meme morceau et en oublie d'autres pendant
 * longtemps. Le sac garantit que TOUS les morceaux passent avant qu'un seul
 * revienne. On evite seulement que le dernier joue ne ressorte en tete du sac
 * suivant, ce qui donnerait deux fois le meme d'affilee.
 *
 * Pour ajouter un morceau : deposer le fichier dans assets/ et ajouter une
 * ligne dans campSongs ou dungeonSongs. Rien d'autre a toucher.
 */
const makePlaylist = (files) => {
  let bag = [];
  let last = null;
  const refill = () => {
    bag = files.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[0] === last) bag.push(bag.shift());
  };
  return () => {
    if (!bag.length) refill();
    last = bag.shift();
    return last;
  };
};

const nextCampSong = makePlaylist(campSongs);
const nextDungeonSong = makePlaylist(dungeonSongs);

const campAudio = new Audio();
const dungeonAudio = new Audio();

/*
 * Section en cours, "camp" ou "dungeon".
 *
 * L'ancien code ne changeait de morceau que sur l'evenement `ended`. Comme une
 * expedition dure bien moins longtemps qu'un morceau, `ended` ne se declenchait
 * pratiquement jamais : on reentendait indefiniment le meme. Et l'index du
 * donjon partait de 0 en dur, donc toute exploration commencait sur
 * dungeon_song_1.
 *
 * On tire desormais un nouveau morceau a chaque ENTREE dans une section. Pas a
 * chaque appel : playCampMusic() est rappelee a chaque changement d'onglet, et
 * relancer la musique a ce moment-la la couperait sans arret.
 */
let currentSection = null;

function playNextCampSong() {
  campAudio.src = nextCampSong();
  applyTrackVolume(campAudio);
  campAudio.play().catch(() => {});
}

function playNextDungeonSong() {
  dungeonAudio.src = nextDungeonSong();
  applyTrackVolume(dungeonAudio);
  dungeonAudio.play().catch(() => {});
}

campAudio.addEventListener("ended", playNextCampSong);
dungeonAudio.addEventListener("ended", playNextDungeonSong);

export function playCampMusic() {
  dungeonAudio.pause();
  if (currentSection !== "camp" || !campAudio.src) {
    currentSection = "camp";
    campAudio.src = nextCampSong();
  }
  applyTrackVolume(campAudio);
  // Le narrateur a la priorite : on ne lui passe pas la musique par-dessus.
  if (narratorPlaying) return;
  // La lecture automatique est refusee tant que le joueur n'a rien clique :
  // le morceau reste choisi et partira au premier appel autorise.
  campAudio.play().catch(() => {});
}

/*
 * La chanson du narrateur, declenchee depuis les options.
 *
 * Trois choses a tenir :
 *   - lecture unique. Sans le drapeau, chaque clic empilait un narrateur de
 *     plus et ils se parlaient dessus ;
 *   - la musique de fond se met en pause et REPREND a la fin, dans la section
 *     ou le joueur se trouve — pas forcement celle du depart, il a pu partir
 *     en expedition entre-temps ;
 *   - un second clic interrompt. Le morceau fait pres de deux minutes : rester
 *     coince dessus serait penible.
 */
const narratorAudio = new Audio();
let narratorPlaying = false;

const refreshNarratorButton = () => {
  const btn = document.getElementById("btn-narrator");
  if (!btn) return;
  btn.innerText = narratorPlaying
    ? "Faire taire le narrateur"
    : "Écouter le narrateur";
  btn.classList.toggle("is-active", narratorPlaying);
};

/** Rend la main a la musique de fond. */
const endNarrator = () => {
  narratorPlaying = false;
  if (currentSection === "dungeon") dungeonAudio.play().catch(() => {});
  else playCampMusic();
  refreshNarratorButton();
};

export const toggleNarrator = () => {
  if (narratorPlaying) {
    narratorAudio.pause();
    endNarrator();
    return;
  }
  if (trailerPlaying) {
    trailerAudio.pause();
    trailerPlaying = false;
    refreshTrailerButton();
  }
  narratorPlaying = true;
  campAudio.pause();
  dungeonAudio.pause();
  if (!narratorAudio.src) narratorAudio.src = NARRATOR_TRACK;
  applyTrackVolume(narratorAudio);
  narratorAudio.currentTime = 0;
  narratorAudio.onended = endNarrator;
  // Fichier absent ou lecture refusee : on ne laisse pas le jeu muet.
  narratorAudio.onerror = endNarrator;
  narratorAudio.play().catch(endNarrator);
  refreshNarratorButton();
};

/** Meme logique que le narrateur : lecture unique, musique de fond en pause puis reprise. */
const trailerAudio = new Audio();
let trailerPlaying = false;

const refreshTrailerButton = () => {
  const btn = document.getElementById("btn-trailer-music");
  if (!btn) return;
  btn.innerText = trailerPlaying
    ? "Arrêter la musique du trailer"
    : "Musique du trailer";
  btn.classList.toggle("is-active", trailerPlaying);
};

const endTrailerMusic = () => {
  trailerPlaying = false;
  if (currentSection === "dungeon") dungeonAudio.play().catch(() => {});
  else playCampMusic();
  refreshTrailerButton();
};

export const toggleTrailerMusic = () => {
  if (trailerPlaying) {
    trailerAudio.pause();
    endTrailerMusic();
    return;
  }
  if (narratorPlaying) {
    narratorAudio.pause();
    narratorPlaying = false;
    refreshNarratorButton();
  }
  trailerPlaying = true;
  campAudio.pause();
  dungeonAudio.pause();
  if (!trailerAudio.src) trailerAudio.src = TRAILER_TRACK;
  applyTrackVolume(trailerAudio);
  trailerAudio.currentTime = 0;
  trailerAudio.onended = endTrailerMusic;
  trailerAudio.onerror = endTrailerMusic;
  trailerAudio.play().catch(endTrailerMusic);
  refreshTrailerButton();
};

window.toggleTrailerMusic = toggleTrailerMusic;

function playDungeonMusic() {
  campAudio.pause();
  if (currentSection !== "dungeon" || !dungeonAudio.src) {
    currentSection = "dungeon";
    dungeonAudio.src = nextDungeonSong();
  }
  applyTrackVolume(dungeonAudio);
  if (narratorPlaying) return;
  dungeonAudio.play().catch(() => {});
}

import { ASHES_OF_WAR } from "./ashes.js";
import { LANGUES, getLocale } from "./i18n.js";
import { retirerApresAnimation } from "./juice.js";
import { conseilsPourBilan, prendreBilanEnAttente } from "./bilan.js";
import {
  STATS_DE_BUILD,
  affinitesBiome,
  affinitesObjet,
} from "./butin-affinite.js";
import { objetsMeilleurs } from "./comparaison.js";
import { DEBUT, repliConseille, soinDuSansEclat } from "./debut.js";
import { actualiserAcces, ecranAccessible } from "./deblocage.js";
import { pronostiquer } from "./pronostic.js";
import { HORS_LIGNE, prendreRetourHorsLigne } from "./hors-ligne.js";
import { afficherBilan, afficherRetour } from "./ui-bilan.js";
import { getBiomeTrait, repliInterdit } from "./biome-traits.js";
import {
  LEVEL_PER_MAIN_BOSS,
  POINTS_PER_REBIRTH,
  REBIRTH_LEVEL_BONUS,
  REBIRTH_NODES,
  REBIRTH_RUNE_BONUS,
  TRIALS,
  canRebirth,
  getMaxLevel,
  getRebirthAshBonus,
  getNextMainBoss,
  getNodeRank,
  MAIN_BOSS_BIOMES,
  getRebirthCount,
  getRebirthPointsAvailable,
  getRebirthPointsTotal,
  getRebirthRuneBonus,
  isTrialCleared,
} from "./rebirth.js";
import {
  appliquerContempler,
  basculerContempler,
  majDepartContempler,
} from "./camp-contempler.js";
import { acteCourant, appliquerDecorCamp } from "./camp-decor.js";
import {
  DUREE_MARCHE_MS,
  ECHELLE_SCENE,
  entreeEnnemi,
  jouerMort,
  poserDecor,
  preparerScene,
} from "./scene-combat.js";
import { playSfx, primeSfx, setSfxVolume } from "./sfx.js";

import {
  abandonnerContrat,
  chargerPanoplie,
  contratsDebloques,
  effacerPanoplie,
  enregistrerPanoplie,
  equipItem,
  getContratActif,
  getFaveurContrats,
  getMultiUpgradeCost,
  getPanoplies,
  getUpgradeCost,
  proposerContrat,
  reclamerContrat,
  renommerPanoplie,
  selectBlessing,
  selectPreparationConsumable,
  upgradeStat,
} from "./actions.js";
import { BIOMES, LOOT_TABLES } from "./biome.js";
import { libellesDePhase } from "./boss-phases.js";
import { startExploration, terminerRetourAuCamp } from "./core.js";
import {
  CRIT_PER_RANK,
  LEVELS_PER_CRIT_POINT,
  SUPER_CRIT_MULTIPLIER,
  getCritDamageMultiplier,
  getCritPointsAvailable,
  getCritPointsSpent,
  getCritPointsTotal,
  getCritRanks,
  getSuperCritChance,
} from "./crit.js";
import { MONSTERS } from "./monster.js";
import { saveGame } from "./save.js";
import {
  gameState,
  getEffectiveStats,
  getHealth,
  runtimeState,
} from "./state.js";
import { CONTRACTS_MIN_LEVEL } from "./constants.js";
import {
  FAVEUR_MAX,
  REGLAGES_RARETE,
  attenteAvantRelance,
  chanceLegendaire,
  formaterAttente,
  progressionContrat,
} from "./contracts.js";
import {
  FERVEUR_PRIME_PAR_RANG,
  FERVEUR_RANG_BUTIN,
  FERVEUR_RANG_MAX,
  FERVEUR_RANG_RARETE,
  getFerveurMultDanger,
  getFerveurMultRunes,
  getFerveurRang,
} from "./escalation.js";
import { panoplieEstActive } from "./loadouts.js";
import {
  DESCRIPTIONS_AFFLICTIONS,
  STACKING_EFFECTS,
  decrireAffliction,
} from "./status-apply.js";
import { STATUS_EFFECTS } from "./status.js";
import {
  attachInfoTooltip,
  attachTooltipEvents,
  detachTooltipEvents,
  echapperHtml,
  hideTooltip,
  moveTooltip,
  showAshTooltip,
  showItemComparisonTooltip,
  showStatTooltip,
  showTooltip,
} from "./ui-tooltip.js";
import { checkForUpdate } from "./version-check.js";

/*
 * Reexport : tout le panneau de description vit desormais dans ui-tooltip.js.
 *
 * Il etait dissemine ici sur quatre cents lignes, et cinq endroits cablaient
 * le meme panneau de cinq facons differentes — c'est ce qui avait produit le
 * panneau bloque en affiche sur mobile : quatre de ces cinq cablages n'avaient
 * aucun chemin de fermeture au toucher, et personne ne pouvait le voir.
 */
export {
  attachTooltipEvents,
  detachTooltipEvents,
  echapperHtml,
  hideTooltip,
  moveTooltip,
  showAshTooltip,
  showStatTooltip,
  showTooltip,
};
import {
  ActionLog,
  ensureBattleLogLayout,
  refreshConversationHighlights,
} from "./ui-action-log.js";

/*
 * Reexport : le journal de combat a demenage dans ui-action-log.js. Il etait
 * la seule raison pour laquelle item.js importait ui.js — et donc, de proche
 * en proche, game.js et tout l'affichage. Les appelants historiques continuent
 * de lire ActionLog ici.
 */
export { ActionLog };
import { ITEM_SETS } from "./constants.js";
import {
  getAshIcon,
  getEmblemIcon,
  getItemIcon,
  getMiscIcon,
  getStatIcon,
  getStatusIcon,
  iconMarkup,
} from "./icons.js";
import { objetCorrespond } from "./inventory-search.js";
import { ITEMS, conditionsManquantes } from "./item.js";
import { TINTS, getMonsterVisual } from "./monster-visuals.js";
import { CAMP_SCREEN_IDS } from "./shared/player-profile.js";
import {
  ARCHETYPES,
  HERO_SHEETS,
  STAT_META,
  SpriteAnimator,
  getAshElement,
  getDominantStat,
  getHeroIdForStats,
  getMonsterCell,
  getTintedSheet,
  MONSTER_ROWS,
  mountMonster,
  videSousPieds,
  playEffectOnce,
  playMonsterAnimation,
} from "./sprites.js";
import {
  BLESSINGS,
  EVENT_DEFS,
  HAZARD_LABELS,
  PREP_CONSUMABLES,
  applyPreparationStats,
  buildEnemyIntent,
  describeHazards,
  getItemRarity,
  getVictoiresZone,
  syncCodexFromInventory,
} from "./systems.js";
import {
  BIOME_GUIDE,
  BIOME_ORDER,
  calculerPositionsCarte,
  choisirZoneConseillee,
  getBiomeGraphDepth,
  getBiomePowerBand,
  getDangerRelatif,
} from "./world-map.js";

const CAMP_SCREENS = CAMP_SCREEN_IDS;

const ensureUiState = () => {
  if (!gameState.ui) {
    gameState.ui = {
      currentScreen: "hub",
      selectedBiomeId: "limgrave_west",
    };
  }
  return gameState.ui;
};

/**
 * Pose l'icone de chaque ligne de stat de l'ecran Build, une fois pour toutes.
 *
 * Le HTML porte data-stat, le JS fournit les coordonnees d'atlas : les deux
 * n'ont pas a connaitre les memes choses. Les stats sans icone (crit) sont
 * ignorees plutot que de recevoir un cadre vide.
 */
const decorateStatLines = () => {
  document.querySelectorAll("[data-stat]").forEach((el) => {
    if (el.dataset.iconDone) return;
    const icon = getStatIcon(el.dataset.stat, 2);
    if (!icon) {
      el.dataset.iconDone = "skipped";
      return;
    }
    el.insertAdjacentHTML(
      "afterbegin",
      iconMarkup(icon, { scale: 2, className: "stat-line-icon" }),
    );
    el.dataset.iconDone = "true";
  });

  const runeSlot = document.getElementById("rune-icon-slot");
  if (runeSlot && !runeSlot.dataset.iconDone) {
    runeSlot.innerHTML = iconMarkup(getMiscIcon("rune"), {
      scale: 1,
      className: "rune-icon",
      label: "Runes",
    });
    runeSlot.dataset.iconDone = "true";
  }
};

/** Ecrans ouverts pendant cette session et pas encore visites. */
const ecransASignaler = new Set();

/*
 * Nouveautes deja survolees pendant cette visite de l'inventaire.
 *
 * Le survol retire la marque tout de suite, mais l'objet GARDE sa place
 * jusqu'a la sortie de l'ecran : le tri range les nouveautes devant, et une
 * carte qui file ailleurs sous le curseur au moment ou on la lit est pire que
 * pas de tri du tout. Ce jeu sert donc au tri et a l'empreinte, pas au rendu.
 */
const nouveautesVues = new Set();

const updateNavState = () => {
  const ui = ensureUiState();
  for (const ecran of actualiserAcces()) ecransASignaler.add(ecran);
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const target = btn.getAttribute("onclick")?.match(/'([^']+)'/)?.[1];
    btn.classList.toggle("is-active", target === ui.currentScreen);
    btn.disabled = gameState.world.isExploring;
    // Un ecran pas encore utile n'est pas affiche du tout : un onglet grise
    // se lit comme une panne, pas comme une promesse.
    btn.hidden = !ecranAccessible(target);
    btn.classList.toggle(
      "is-nouveau",
      ecransASignaler.has(target) ||
        (target === "inventory" && (ui.objetsNouveaux || []).length > 0),
    );
  });
  // Les raccourcis du Hub suivent la meme regle que les onglets : pas de
  // bouton qui mene a un ecran encore ferme.
  document
    .querySelectorAll("button[onclick*='navigateTo(']:not(.nav-btn)")
    .forEach((btn) => {
      const target = btn.getAttribute("onclick")?.match(/'([^']+)'/)?.[1];
      btn.hidden = !ecranAccessible(target);
    });
};

const updateScreenState = () => {
  const ui = ensureUiState();
  CAMP_SCREENS.forEach((screenId) => {
    const el = document.getElementById(`screen-${screenId}`);
    if (!el) return;
    el.classList.toggle("is-active", ui.currentScreen === screenId);
  });
};

export const navigateTo = (screenId) => {
  const ui = ensureUiState();
  if (!CAMP_SCREENS.includes(screenId)) return;
  if (!ecranAccessible(screenId)) return;
  ecransASignaler.delete(screenId);
  // Quitter l'inventaire, c'est avoir vu ses nouveautes.
  if (ui.currentScreen === "inventory" && screenId !== "inventory") {
    ui.objetsNouveaux = [];
    nouveautesVues.clear();
  }
  ui.currentScreen = screenId;
  updateScreenState();
  updateNavState();
  if (screenId === "map") {
    requestAnimationFrame(() => {
      updateBiomeDisplay();
    });
  }
  // Les boss croises depuis la derniere visite se revelent a l'ouverture.
  if (screenId === "codex") updateCodexDisplay();
  if (!gameState.world.isExploring) {
    saveGame();
  }
};

window.navigateTo = navigateTo;

// La bibliotheque de la carte arrive apres le jeu : si la carte est deja a
// l'ecran, on la redessine avec.
window.addEventListener("carte-prete", () => {
  if (ensureUiState().currentScreen === "map") updateBiomeDisplay();
});
export const formatNumber = (num) => {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  }
  if (num >= 10000) {
    return (num / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  }
  // Deux decimales au plus : 173.70000000000002 est du bruit de flottant.
  return Number(Number(num).toFixed(2)).toString();
};

/*
 * Contrat en cours.
 *
 * Une seule carte, qui doit repondre a trois questions en un coup d'oeil : ou
 * aller, combien il reste, et ce que ca paie. Le bouton change de nature selon
 * l'etat — reclamer quand c'est fini, abandonner sinon — plutot que d'afficher
 * en permanence deux actions dont une seule est jamais pertinente.
 */
/*
 * Le bouton du panneau de contrat.
 *
 * Il portait la meme apparence pour deux actions opposees, et un joueur a
 * lu "Abandonner" comme un "Reclamer" grise : il a cru le contrat bloque et
 * n'a jamais su qu'il pouvait en changer. Trois etats, trois intentions :
 *
 *   honore   -> action gagnante, mise en avant
 *   expire   -> reprise neutre, rien n'est perdu qui ne le soit deja
 *   en cours -> relance, teintee de rouge parce qu'on jette du travail,
 *               et desactivee tant que le delai court
 */
const boutonDuContrat = (contrat) => {
  if (contrat.honore) {
    return `<button type="button" id="contract-claim" class="contract__claim is-ready">Reclamer la récompense</button>`;
  }
  if (contrat.expire) {
    return `<button type="button" id="contract-abandon" class="contract__abandon">Demander un autre contrat</button>`;
  }
  const attente = attenteAvantRelance(contrat);
  if (attente > 0) {
    return `<button type="button" class="contract__abandon" disabled
              title="Un contrat peut etre relance 24 h apres avoir ete demande">
              Relance dans ${formaterAttente(attente)}
            </button>`;
  }
  return `<button type="button" id="contract-abandon" class="contract__abandon is-armed">Relancer ce contrat</button>`;
};

const updateContractDisplay = () => {
  const corps = document.getElementById("contract-body");
  if (!corps) return;

  /*
   * Tant que les contrats sont verrouilles, le panneau entier disparait du
   * Hub. Un panneau grise qui annonce "revenez au niveau 100" occuperait la
   * place la plus visible du camp pendant les cent premiers niveaux pour ne
   * rien dire d'actionnable ; le systeme se decouvre le jour ou il sert.
   */
  const panneau = corps.closest(".contract-panel");
  if (!contratsDebloques()) {
    if (panneau) panneau.hidden = true;
    corps.innerHTML = "";
    return;
  }
  if (panneau) panneau.hidden = false;

  const contrat = getContratActif();

  if (!contrat) {
    /*
     * Le panneau vide affiche la faveur.
     *
     * C'est le seul moment ou le joueur decide s'il relance ou non, et c'etait
     * jusqu'ici un ecran mort : « Aucun contrat en cours » et un bouton. La
     * chance legendaire y est desormais lisible, avec ce qui la fait monter —
     * une jauge qu'on ne voit pas ne change le comportement de personne.
     */
    const faveur = getFaveurContrats();
    const chance = Math.round(chanceLegendaire(faveur) * 1000) / 10;
    const aLaFaveurMax = faveur >= FAVEUR_MAX;
    corps.innerHTML = `
      <p class="contract-empty">Aucun contrat en cours.</p>
      <p class="contract-faveur">
        Chance de contrat légendaire : <strong>${chance}%</strong>
      </p>
      <p class="contract-faveur__aide">${
        aLaFaveurMax
          ? "Faveur au maximum. Le prochain légendaire la remettra à zéro."
          : "Honorez un contrat pour augmenter ces chances : +1 pour un commun, +3 pour un rare."
      }</p>
      <button type="button" id="contract-new">Demander un contrat</button>
    `;
    const btn = document.getElementById("contract-new");
    if (btn) btn.onclick = () => proposerContrat();
    return;
  }

  const part = Math.round(progressionContrat(contrat) * 100);

  /*
   * Marqueurs de tete : etape de chaine et echeance.
   *
   * Ils vont a cote de la rarete parce que ce sont les deux seules
   * informations qui changent la DECISION du joueur — continuer ou repartir
   * ailleurs — et qu'elles doivent se lire avant le texte, pas apres.
   */
  const marqueurs = [];
  if (contrat.chaine) {
    marqueurs.push(
      `<span class="contract__chain">Chaîne ${contrat.chaine.rang}/${contrat.chaine.sur}</span>`,
    );
  }
  if (contrat.echeance > 0) {
    const urgent = contrat.cyclesRestants <= 3;
    marqueurs.push(
      `<span class="contract__deadline${urgent ? " is-urgent" : ""}">${
        contrat.expire
          ? "Expire"
          : `${contrat.cyclesRestants} cycle${contrat.cyclesRestants > 1 ? "s" : ""} restant${contrat.cyclesRestants > 1 ? "s" : ""}`
      }</span>`,
    );
  }

  const recompenses = [];
  if (contrat.recompense.runes > 0) {
    recompenses.push(`${formatNumber(contrat.recompense.runes)} runes`);
  }
  if (contrat.recompense.objet) {
    const nom =
      ITEMS[contrat.recompense.objet]?.name || contrat.recompense.objet;
    recompenses.push(`${nom} (exclusif)`);
  }
  if (contrat.recompense.niveau > 0) {
    recompenses.push(`${contrat.recompense.niveau} niveau`);
  }

  const etats = [
    contrat.honore ? "is-done" : "",
    contrat.expire ? "is-expired" : "",
  ]
    .filter(Boolean)
    .join(" ");

  corps.innerHTML = `
    <article class="contract contract--${contrat.rarete}${etats ? ` ${etats}` : ""}">
      <header class="contract__head">
        <span class="contract__rarity">${REGLAGES_RARETE[contrat.rarete]?.libelle || contrat.rarete}</span>
        ${marqueurs.join("")}
        <strong class="contract__title">${echapperHtml(contrat.titre)}</strong>
      </header>
      <p class="contract__text">${echapperHtml(contrat.texte)}</p>
      <div class="contract__progress" role="progressbar"
           aria-valuenow="${contrat.avancement}" aria-valuemin="0" aria-valuemax="${contrat.objectif}">
        <div class="contract__progress-fill" style="width:${part}%"></div>
        <span class="contract__progress-text">${contrat.avancement} / ${contrat.objectif}</span>
      </div>
      ${
        contrat.expire
          ? '<p class="contract__expired-note">Le délai est passe. La récompense est perdue : demandez-en un autre.</p>'
          : `<p class="contract__reward">Récompense : ${echapperHtml(recompenses.join(" · ") || "aucune")}</p>`
      }
      <div class="contract__actions">
        ${boutonDuContrat(contrat)}
      </div>
    </article>
  `;

  const claim = document.getElementById("contract-claim");
  if (claim) claim.onclick = () => reclamerContrat();
  const abandon = document.getElementById("contract-abandon");
  if (abandon) abandon.onclick = () => abandonnerContrat();
};

/*
 * Builds enregistres.
 *
 * Trois cartes. Une panoplie remplie montre son nom, ses pieces et deux
 * actions ; un emplacement vide ne montre qu'un bouton d'enregistrement, pour
 * qu'un joueur qui n'utilise pas la fonction ne paie pas trois cartes de
 * hauteur — la contrainte vient du telephone, ou l'ecran de build est deja
 * long.
 */
const updateLoadoutsDisplay = () => {
  const liste = document.getElementById("loadouts-list");
  if (!liste) return;

  const panoplies = getPanoplies();
  liste.innerHTML = "";

  panoplies.forEach((panoplie, index) => {
    const carte = document.createElement("div");
    carte.className = "loadout";
    const active = panoplieEstActive(panoplie, gameState);
    if (panoplie.vide) carte.classList.add("is-empty");
    if (active) carte.classList.add("is-active");

    if (panoplie.vide) {
      carte.innerHTML = `
        <button type="button" class="loadout__save-empty" data-index="${index}">
          + Enregistrer le build actuel
        </button>
      `;
    } else {
      const pieces = ["weapon", "armor", "accessory"]
        .map((cle) => panoplie[cle])
        .filter(Boolean)
        .map((id) => ITEMS[id]?.name || id);
      if (panoplie.ash) {
        pieces.push(ASHES_OF_WAR[panoplie.ash]?.name || panoplie.ash);
      }

      carte.innerHTML = `
        <div class="loadout__head">
          <strong class="loadout__name">${echapperHtml(panoplie.nom)}</strong>
          ${active ? '<span class="loadout__badge">Équipée</span>' : ""}
        </div>
        <p class="loadout__pieces">${
          pieces.length
            ? echapperHtml(pieces.join(" · "))
            : "<em>Aucune pièce</em>"
        }</p>
        <div class="loadout__actions">
          <button type="button" class="loadout__load" data-index="${index}" ${
            active ? "disabled" : ""
          }>Équiper</button>
          <button type="button" class="loadout__save" data-index="${index}" title="Remplacer par l'equipement actuel">Écraser</button>
          <button type="button" class="loadout__rename" data-index="${index}" title="Renommer">Renommer</button>
          <button type="button" class="loadout__clear" data-index="${index}" title="Effacer">Effacer</button>
        </div>
      `;
    }

    liste.appendChild(carte);
  });

  // Delegation : les cartes sont reconstruites a chaque rendu, un ecouteur par
  // bouton fuirait a chaque passage.
  liste.onclick = (e) => {
    const btn = e.target.closest("button[data-index]");
    if (!btn) return;
    const index = Number(btn.dataset.index);
    if (btn.classList.contains("loadout__load")) chargerPanoplie(index);
    else if (btn.classList.contains("loadout__rename")) renommerPanoplie(index);
    else if (btn.classList.contains("loadout__clear")) effacerPanoplie(index);
    else enregistrerPanoplie(index);
  };
};

export const updateCycleDisplay = () => {
  const el = document.getElementById("cycle-count");
  if (!el) return;
  if (runtimeState.currentLoopCount > 0) {
    el.innerText = `+${runtimeState.currentLoopCount}`;
    el.style.color = "var(--hover-btn)";
  } else {
    el.innerText = "";
  }
  updateFerveurDisplay();
};

/*
 * Banniere d'avis, en haut de page, au-dessus de tout.
 *
 * Elle vivait dans game.js sous le nom showBootNotice, pour les messages de
 * chargement. Elle sert aussi aux annonces en cours de partie — un deblocage,
 * par exemple — et actions.js ne peut pas importer game.js, qui est le point
 * d'entree et cable `window` a l'import.
 *
 * On n'utilise pas ActionLog pour ca : le journal de combat n'existe pas au
 * chargement, et il n'est pas visible depuis le camp.
 *
 * @param {string} text
 * @param {"warn"|"danger"|"unlock"} tone
 */
export const afficherAvis = (text, tone = "warn") => {
  const banner = document.createElement("div");
  banner.className = `boot-notice boot-notice--${tone}`;

  const message = document.createElement("p");
  message.innerText = text;

  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "boot-notice__close";
  dismiss.setAttribute("aria-label", "Fermer l'avertissement");
  dismiss.innerText = "Compris";
  dismiss.addEventListener("click", () => banner.remove());

  banner.append(message, dismiss);
  document.body.prepend(banner);
  return banner;
};

/*
 * Message bref en reponse a un geste du joueur (« pas assez de runes »).
 *
 * Il remplace alert() : le jeu ne se fige plus, et le message s'efface seul.
 * Le meme texte ne s'empile pas — dix clics sur un bouton trop cher laissent
 * un seul bandeau, dont le delai repart.
 */
const DUREE_MESSAGE_MS = 4500;
let messageEnCours = null;
export const direAuJoueur = (text) => {
  if (messageEnCours) {
    clearTimeout(messageEnCours.minuterie);
    messageEnCours.banner.remove();
  }
  const banner = afficherAvis(text, "warn");
  banner.classList.add("boot-notice--bref");
  banner.setAttribute("role", "status");
  const minuterie = setTimeout(() => {
    banner.remove();
    if (messageEnCours?.banner === banner) messageEnCours = null;
  }, DUREE_MESSAGE_MS);
  messageEnCours = { banner, minuterie };
};

/*
 * Bandeau de Ferveur.
 *
 * Il affiche la seule chose que le joueur doit peser pour decider de se
 * replier : combien est en jeu, et ce qu'il en coute de continuer. Le rang
 * seul ne suffirait pas — c'est le montant de la reserve qui rend la decision
 * concrete.
 */
export const updateFerveurDisplay = () => {
  const banner = document.getElementById("ferveur-banner");
  if (!banner) return;

  const cycles = runtimeState.currentLoopCount || 0;
  const rang = getFerveurRang(cycles);
  const reserve = Math.floor(runtimeState.ferveurBank || 0);

  if (rang <= 0 && reserve <= 0) {
    banner.classList.add("is-hidden");
    return;
  }
  banner.classList.remove("is-hidden");

  const prime = Math.round((getFerveurMultRunes(cycles) - 1) * 100);
  const danger = Math.round((getFerveurMultDanger(cycles) - 1) * 100);

  const rankEl = document.getElementById("ferveur-rank");
  if (rankEl) {
    rankEl.innerText = `Ferveur ${rang} · +${prime}% prime · +${danger}% menace`;
  }
  const bankEl = document.getElementById("ferveur-bank");
  if (bankEl) bankEl.innerText = formatNumber(reserve);

  // Au-dela du plafond de prime, seule la menace continue de monter : il faut
  // que cela se voie sans lire les chiffres.
  banner.classList.toggle("is-overheated", rang >= FERVEUR_RANG_MAX);

  /*
   * Le bandeau montre trois nombres ; il n'expliquait pas ce qu'ils engagent.
   * Or c'est la seule mecanique du jeu ou la mauvaise lecture coute une
   * reserve entiere : un joueur qui croit ses runes en sécurité continue un
   * cycle de trop. Le panneau dit ce qui est en jeu, ce qui le sauve, et ce
   * que le rang suivant apporte.
   *
   * Recable a chaque rendu, avec les nombres du moment : le contenu est une
   * fonction, donc relu a l'ouverture, mais le rang change entre deux cycles.
   */
  attachInfoTooltip(banner, () => explicationFerveur());
};

/** Contenu du panneau de Ferveur, calcule au moment de l'ouverture. */
const explicationFerveur = () => {
  const cycles = runtimeState.currentLoopCount || 0;
  const rang = getFerveurRang(cycles);
  const reserve = Math.floor(runtimeState.ferveurBank || 0);
  const auPlafond = rang >= FERVEUR_RANG_MAX;

  const lignes = [
    "Chaque cycle boucle sans repli fait monter la Ferveur d'un rang.",
    `<br><strong>${formatNumber(reserve)} runes sont en jeu.</strong> La prime ne va pas au coffre : elle s'accumule à part, <strong>versée au repli volontaire</strong> et <strong>entièrement perdue à la mort</strong>.`,
    "<br><small>Les runes de base, elles, restent sécurisées à chaque cycle : la Ferveur n'enleve rien, elle ajoute une mise.</small>",
  ];

  if (auPlafond) {
    lignes.push(
      `<br><strong style="color:var(--danger)">Rang ${FERVEUR_RANG_MAX}, le maximum.</strong> La prime ne monte plus, la menace continue. Chaque cycle de plus ne fait qu'augmenter ce que vous risquez.`,
    );
  } else {
    const gain = Math.round(FERVEUR_PRIME_PAR_RANG * 100);
    lignes.push(
      `<br>Rang suivant : <strong>+${gain}% de prime</strong> contre <strong>+${Math.round((getFerveurMultDanger(cycles + 1) - getFerveurMultDanger(cycles)) * 100)}% de menace</strong>.`,
    );
  }

  const paliers = [];
  if (rang < FERVEUR_RANG_BUTIN) {
    paliers.push(`rang ${FERVEUR_RANG_BUTIN} : un tirage de butin en plus`);
  }
  if (rang < FERVEUR_RANG_RARETE) {
    paliers.push(`rang ${FERVEUR_RANG_RARETE} : butin plus rare`);
  }
  if (paliers.length) {
    lignes.push(`<br><small>À venir — ${paliers.join(", ")}.</small>`);
  }

  return { title: `Ferveur ${rang}`, text: lignes.join("") };
};

const updateRuneDisplay = () => {
  document.getElementById("banked-runes").innerText = formatNumber(
    gameState.runes.banked,
  );
  document.getElementById("carried-runes").innerText = formatNumber(
    gameState.runes.carried,
  );
  // Ce que le repli rapporte, sur le bouton meme : la decision se prend la.
  const repli = document.getElementById("repli-detail");
  if (repli) {
    const enJeu = gameState.runes.carried + (runtimeState.ferveurBank || 0);
    const conseille =
      gameState.world.isExploring &&
      repliConseille({
        niveau: gameState.stats.level,
        runes: gameState.runes.carried + gameState.runes.banked,
        cout: getUpgradeCost("vigor"),
        faceAuBoss: (runtimeState.currentEnemyGroup || []).some(
          (e) => e.isBoss && e.hp > 0,
        ),
      });
    repli.innerText = conseille
      ? "de quoi monter de niveau"
      : enJeu > 0
        ? `met ${formatNumber(enJeu)} runes au coffre`
        : "retour au camp";
    repli.closest("button")?.classList.toggle("is-conseille", conseille);
  }
};

const formatSeconds = (s) => {
  const total = Math.floor(Number(s) || 0);
  if (total <= 0) return "0s";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if ((!h && !m) || sec) parts.push(`${sec}s`);
  return parts.join(" ");
};

/*
 * Charges d'une cendre, telles qu'on les lit au camp.
 *
 * Le camp affichait « 0/1 charges disponibles » : le compteur est celui de
 * l'expedition PRECEDENTE, a zero des qu'on a utilise la cendre. Une partie
 * neuve lisait donc que son soin etait vide. Au camp, ce qui compte est ce
 * dont on disposera au depart.
 */
const libelleChargesCendre = (ashData) => {
  const max = (ashData?.maxUses || 0) + getRebirthAshBonus();
  if (!gameState.world.isExploring) {
    return `${max} charge${max > 1 ? "s" : ""} par expédition`;
  }
  return `${runtimeState.ashUsesLeft}/${max} charges`;
};

/** Les pas d'achat de niveaux proposes sur chaque statistique. */
const PAS_DE_NIVEAU = [1, 5, 10];
const NOM_DE_STAT = {
  vigor: "Vigueur",
  strength: "Force",
  dexterity: "Dextérité",
  intelligence: "Intelligence",
};

export const updateOfflineDisplay = () => {
  const ids = ["offline-bank", "offline-bank-b"];
  const btnIds = ["btn-use-offline", "btn-use-offline-b"];

  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerText = formatSeconds(gameState.save?.offlineTimeBank || 0);
  });

  /*
   * Ce que la banque vaut REELLEMENT, en toutes lettres.
   *
   * Le compteur seul se lit comme une duree de jeu, et il ne l'est pas : a
   * l'acceleration M, une banque de B secondes tient B/(M-1) secondes reelles
   * et fait avancer le jeu de M fois cela. Un joueur qui lit "1 h" et voit son
   * compteur tomber en trente minutes croit legitimement a un bug.
   */
  const M = runtimeState.offlineSpeedMultiplier || 3;
  const banque = Math.max(0, gameState.save?.offlineTimeBank || 0);
  const tenue = M > 1 ? banque / (M - 1) : banque;
  const note =
    banque <= 0
      ? `Se remplit pendant que le jeu est fermé. Une fois dépensée, l'expédition tourne ${M}x plus vite.`
      : `Expédition ${M}x plus vite : ${formatSeconds(Math.round(tenue))} de jeu réel, ` +
        `soit ${formatSeconds(Math.round(tenue * M))} de progression.`;
  ["offline-note", "offline-note-b"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerText = note;
  });

  btnIds.forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const enabled = !!gameState.save?.useOfflineTime;
    btn.innerText = enabled ? "Utiliser : ON" : "Utiliser : OFF";
    btn.classList.toggle("active-offline", enabled);
    btn.setAttribute("aria-pressed", enabled ? "true" : "false");
  });
  updateAutomationDisplay();
};

/*
 * Automatisation d'expedition. Le champ de cycles accepte 0, qui vaut
 * "ne jamais se replier tout seul" — c'est le comportement d'origine.
 */
window.toggleAutoRestart = () => {
  if (!gameState.automation) gameState.automation = {};
  gameState.automation.autoRestart = !gameState.automation.autoRestart;
  runtimeState.autoRestartDeaths = 0;
  runtimeState.relanceCoupee = 0;
  updateAutomationDisplay();
  saveGame();
};

window.setStopAfterCycle = (value) => {
  if (!gameState.automation) gameState.automation = {};
  const n = Math.max(0, Math.min(999, Math.floor(Number(value) || 0)));
  gameState.automation.stopAfterCycle = n;
  updateAutomationDisplay();
  saveGame();
};

/*
 * Les deux boutons du pas. On repart de l'etat, pas de la valeur affichee dans
 * le champ : le joueur peut avoir tape quelque chose sans valider, et un pas
 * doit rester previsible.
 */
window.nudgeStopCycle = (delta) => {
  const courant = gameState.automation?.stopAfterCycle || 0;
  window.setStopAfterCycle(courant + delta);
};

const updateAutomationDisplay = () => {
  const auto = gameState.automation || {};
  const btn = document.getElementById("btn-auto-restart");
  if (btn) {
    btn.innerText = `Relance auto : ${auto.autoRestart ? "ON" : "OFF"}`;
    btn.classList.toggle("is-active", !!auto.autoRestart);
  }
  if (btn)
    btn.setAttribute("aria-pressed", auto.autoRestart ? "true" : "false");
  const input = document.getElementById("input-stop-cycle");
  if (input && document.activeElement !== input) {
    input.value = auto.stopAfterCycle || 0;
  }
  // Le resume se lit bloc replie : on sait ce qui tourne sans l'ouvrir.
  const etat = document.getElementById("combat-reglages-etat");
  if (etat) {
    const actifs = [];
    if (auto.autoRestart) actifs.push("relance auto");
    if (auto.stopAfterCycle > 0)
      actifs.push(`repli au cycle ${auto.stopAfterCycle}`);
    if (gameState.save?.useOfflineTime) actifs.push("vitesse x3");
    etat.innerText = actifs.length ? actifs.join(" · ") : "désactivée";
    etat.classList.toggle("is-actif", actifs.length > 0);
  }
};

window.toggleUseOfflineTime = () => {
  if (!gameState.save) gameState.save = {};
  gameState.save.useOfflineTime = !gameState.save.useOfflineTime;
  updateOfflineDisplay();
  updateUI();
  saveGame();
};

const updateStatDisplay = () => {
  const eff = getEffectiveStats();
  const base = gameState.stats;
  const maxLevel = getMaxLevel();
  const currentLevel = gameState.stats.level;
  const remainingLevels = Math.max(0, maxLevel - currentLevel);
  const levelCapBanner = document.getElementById("build-cap-status");

  if (levelCapBanner) {
    levelCapBanner.classList.add("is-visible");
    levelCapBanner.classList.toggle("is-maxed", remainingLevels === 0);
    /*
     * Le plafond doit dire D'OU il vient et COMMENT le lever.
     *
     * Il depend maintenant des boss de la trame abattus. Un joueur bloque sans
     * explication conclurait a un bug, ou pire, farmerait pour rien : c'est
     * exactement le genre de regle invisible qu'on a deja corrigee ailleurs.
     */
    const prochain = getNextMainBoss();
    const nomProchain = prochain ? BIOMES[prochain]?.name || prochain : null;
    const commentLever = nomProchain
      ? ` Abattez le boss de ${nomProchain} pour gagner ${LEVEL_PER_MAIN_BOSS} niveaux.`
      : " Montez une Renaissance ou investissez dans Volonté pour aller plus loin.";

    levelCapBanner.innerText =
      remainingLevels === 0
        ? `Niveau maximum atteint (${currentLevel}/${maxLevel}).${commentLever}`
        : `Niveau ${currentLevel}/${maxLevel} · ${remainingLevels} amélioration(s) restante(s) avant le plafond.`;
  }

  const statsList = ["vigor", "strength", "dexterity", "intelligence"];
  statsList.forEach((s) => {
    const baseVal = base[s];
    document.getElementById(`base-${s}`).innerText = baseVal;

    const bonus = eff[s] - baseVal;
    const bonusEl = document.getElementById(`bonus-${s}`);
    if (bonus !== 0) {
      bonusEl.innerText =
        bonus > 0
          ? `Equip. +${bonus.toFixed(1)}`
          : `Equip. ${bonus.toFixed(1)}`;
      bonusEl.classList.toggle("has-positive", bonus > 0);
      bonusEl.classList.toggle("has-negative", bonus < 0);
    } else {
      bonusEl.innerText = "";
      bonusEl.classList.remove("has-positive", "has-negative");
    }

    /*
     * Un bouton par pas, qui porte lui-meme ce qu'il achete et ce qu'il coute.
     *
     * Les trois boutons affichaient tous « + », precedes de trois nombres sans
     * libelle : on ne savait ni lequel montait de cinq niveaux, ni que les
     * nombres etaient des prix.
     */
    for (const pas of PAS_DE_NIVEAU) {
      const cout = pas === 1 ? getUpgradeCost(s) : getMultiUpgradeCost(s, pas);
      const plafonne = currentLevel >= maxLevel;
      const horsPlafond = currentLevel + pas > maxLevel;
      const etiquette = document.getElementById(
        pas === 1 ? `cost-${s}` : `cost-${s}-${pas}`,
      );
      if (etiquette)
        etiquette.innerText = plafonne ? "max" : formatNumber(cout);
      const btn = document.getElementById(`btn-${s}-${pas}`);
      if (!btn) continue;
      btn.disabled = gameState.runes.banked < cout || horsPlafond;
      btn.classList.toggle("is-maxed", plafonne);
      const description = plafonne
        ? "Niveau maximum atteint"
        : horsPlafond
          ? `+${pas} niveaux dépasserait le niveau maximum (${maxLevel})`
          : `+${pas} niveau${pas > 1 ? "x" : ""} pour ${formatNumber(cout)} runes`;
      btn.title = description;
      btn.setAttribute("aria-label", `${NOM_DE_STAT[s] || s} : ${description}`);
    }
  });

  /*
   * Le critique se pilote avec des points de competence, pas avec des runes :
   * un point tous les 10 niveaux, a repartir entre chance et degats. Les
   * boutons ne dependent donc plus du solde de runes ni du budget de niveaux.
   */
  const updateCrit = (id, statName, track, isPercent) => {
    const val = eff[statName];
    const baseVal = base[statName];
    const bonus = val - baseVal;

    document.getElementById(`eff-${id}`).innerText = isPercent
      ? `${(val * 100).toFixed(1)}%`
      : `${val.toFixed(1)}x`;

    const bonusEl = document.getElementById(`bonus-${id}`);
    if (bonusEl) {
      if (Math.abs(bonus) > 1e-9) {
        bonusEl.innerText = isPercent
          ? `Equip. ${bonus > 0 ? "+" : ""}${(bonus * 100).toFixed(1)}%`
          : `Equip. ${bonus > 0 ? "+" : ""}${bonus.toFixed(1)}x`;
        bonusEl.classList.toggle("has-positive", bonus > 0);
        bonusEl.classList.toggle("has-negative", bonus < 0);
      } else {
        bonusEl.innerText = "";
        bonusEl.classList.remove("has-positive", "has-negative");
      }
    }

    const ranks = getCritRanks();
    const rankEl = document.getElementById(`rank-${id}`);
    if (rankEl) {
      rankEl.innerText = `Rang ${ranks[track]}`;
      rankEl.title = isPercent
        ? `Chaque rang ajoute ${(CRIT_PER_RANK.chance * 100).toFixed(0)} points de pourcentage`
        : `Chaque rang ajoute ${CRIT_PER_RANK.damage.toFixed(2)}x`;
    }

    const btn = document.getElementById(`btn-${id}-1`);
    if (btn) {
      const canSpend = available > 0;
      btn.disabled = !canSpend;
      btn.innerText = "+";
      btn.classList.toggle("is-maxed", !canSpend);
      btn.title = canSpend
        ? "Investir un point de compétence"
        : "Aucun point disponible : montez de niveau";
    }
  };

  const available = getCritPointsAvailable();
  const total = getCritPointsTotal();
  const spent = getCritPointsSpent();

  const availableEl = document.getElementById("crit-points-available");
  if (availableEl) availableEl.innerText = `${available} / ${total}`;

  const hintEl = document.getElementById("crit-points-hint");
  if (hintEl) {
    const nextAt =
      (Math.floor(currentLevel / LEVELS_PER_CRIT_POINT) + 1) *
      LEVELS_PER_CRIT_POINT;
    hintEl.innerText =
      nextAt > maxLevel
        ? "Tous les points sont acquis"
        : `Prochain point au niveau ${nextAt}`;
  }

  const respecBtn = document.getElementById("btn-crit-respec");
  if (respecBtn) respecBtn.disabled = spent === 0;

  updateCrit("critChance", "critChance", "chance", true);
  updateCrit("critDamage", "critDamage", "damage", false);

  /*
   * Au-dela de 100% de chance effective, le surplus devient du super critique.
   * On l'affiche explicitement, sinon le joueur n'a aucun moyen de savoir que
   * ses points de chance au-dela du plafond servent encore a quelque chose.
   */
  const superEl = document.getElementById("crit-super-line");
  if (superEl) {
    const superChance = getSuperCritChance(eff);
    const mult = getCritDamageMultiplier(eff);
    superEl.innerText =
      superChance > 0
        ? `Super critique ${(superChance * 100).toFixed(1)}% des coups (x${(eff.critDamage * SUPER_CRIT_MULTIPLIER).toFixed(1)}) - dégâts moyens x${mult.toFixed(2)}`
        : `Dégâts moyens x${mult.toFixed(2)}. Au-delà de 100% de chance, le surplus devient du super critique.`;
    superEl.classList.toggle("is-active", superChance > 0);
  }
};

const updateEquipmentDisplay = () => {
  const renderSlotContent = (
    slot,
    title,
    meta = "",
    empty = false,
    icon = null,
  ) => {
    slot.innerHTML = `
      ${iconMarkup(icon, { scale: 3, frame: "slot-icon", label: empty ? "" : title })}
      <span class="slot-text">
        <strong class="slot-item-name">${echapperHtml(title)}</strong>
        <span class="slot-item-meta">${echapperHtml(meta)}</span>
      </span>
    `;
    slot.classList.toggle("slot-empty", empty);
  };

  Object.keys(gameState.equipped).forEach((slotType) => {
    const itemId = gameState.equipped[slotType];
    const slot = document.getElementById(`slot-${slotType}`);
    if (!slot) return;
    if (itemId) {
      const itemInInv = gameState.inventory.find((i) => i.id === itemId);
      if (itemInInv) {
        renderSlotContent(
          slot,
          itemInInv.name,
          `Niveau ${itemInInv.level} · Équipé`,
          false,
          getItemIcon(itemId, itemInInv.level),
        );
        attachTooltipEvents(slot, itemInInv);
        return;
      }
    }
    renderSlotContent(slot, "Emplacement vide", "Aucun objet équipé", true);
    detachTooltipEvents(slot);
  });

  const ashSlot = document.getElementById("slot-ash");
  const equippedAshId = gameState.equippedAsh;
  if (equippedAshId) {
    const ashData = ASHES_OF_WAR[equippedAshId];
    renderSlotContent(
      ashSlot,
      ashData.name,
      libelleChargesCendre(ashData),
      false,
      getAshIcon(equippedAshId),
    );
    attachTooltipEvents(ashSlot, equippedAshId, true);
  } else {
    renderSlotContent(
      ashSlot,
      "Aucune cendre équipée",
      "Sélectionnez une ouverture",
      true,
    );
    detachTooltipEvents(ashSlot);
  }
};

const updateInventoryEquippedDisplay = () => {
  const container = document.getElementById("inventory-equipped-grid");
  if (!container) return;

  const equippedEntries = [
    { key: "weapon", label: "Arme", emptyLabel: "Aucune arme équipée" },
    { key: "armor", label: "Armure", emptyLabel: "Aucune armure équipée" },
    {
      key: "accessory",
      label: "Accessoire",
      emptyLabel: "Aucun accessoire équipé",
    },
    { key: "ash", label: "Cendre", emptyLabel: "Aucune cendre équipée" },
  ];

  container.innerHTML = "";

  equippedEntries.forEach(({ key, label, emptyLabel }) => {
    const card = document.createElement("div");
    card.className = `inventory-equipped-card item-type-${key}`;

    if (key === "ash") {
      const equippedAshId = gameState.equippedAsh;
      if (equippedAshId) {
        const ashData = ASHES_OF_WAR[equippedAshId];
        card.innerHTML = `
          ${iconMarkup(getAshIcon(equippedAshId), { scale: 3, frame: "item-icon", label: ashData.name })}
          <span class="inventory-equipped-label">${label}</span>
          <strong class="inventory-equipped-name">${ashData.name}</strong>
          <span class="inventory-equipped-meta">${libelleChargesCendre(ashData)}</span>
        `;
        attachTooltipEvents(card, equippedAshId, true);
      } else {
        card.classList.add("inventory-equipped-empty");
        card.innerHTML = `
          ${iconMarkup(null, { scale: 3, frame: "item-icon" })}
          <span class="inventory-equipped-label">${label}</span>
          <strong class="inventory-equipped-name">${emptyLabel}</strong>
          <span class="inventory-equipped-meta">À choisir dans les cendres</span>
        `;
      }
      // Sur telephone les cendres passent sous la liste d'objets.
      card.classList.add("est-cliquable");
      card.onclick = () =>
        document
          .getElementById("inventory-ashes-panel")
          ?.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      const itemId = gameState.equipped[key];
      const itemInInv = itemId
        ? gameState.inventory.find((item) => item.id === itemId)
        : null;

      if (itemInInv) {
        card.innerHTML = `
          ${iconMarkup(getItemIcon(itemId, itemInInv.level), { scale: 3, frame: "item-icon", label: itemInInv.name })}
          <span class="inventory-equipped-label">${label}</span>
          <strong class="inventory-equipped-name">${echapperHtml(itemInInv.name)}</strong>
          <span class="inventory-equipped-meta">Niv. ${itemInInv.level} · Équipé</span>
        `;
        attachTooltipEvents(card, itemInInv);
      } else {
        card.classList.add("inventory-equipped-empty");
        card.innerHTML = `
          ${iconMarkup(null, { scale: 3, frame: "item-icon" })}
          <span class="inventory-equipped-label">${label}</span>
          <strong class="inventory-equipped-name">${emptyLabel}</strong>
          <span class="inventory-equipped-meta">Voir les objets de ce type</span>
        `;
      }
      // Un clic sur l'emplacement montre ce qui peut y aller.
      card.classList.add("est-cliquable");
      card.onclick = () => {
        window.setInventoryFilter(TYPE_PAR_EMPLACEMENT[key]);
        document
          .getElementById("inventory-section")
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      };
    }

    container.appendChild(card);
  });
};

let selectedBiomeId = ensureUiState().selectedBiomeId || "limgrave_west";
let worldMapGraph = null;
// Ce que le graphe affiche actuellement : voir renderWorldMap.
let empreinteCarte = "";
// Build dont le butin est surligne sur la carte. undefined = pas encore
// decide (on prendra la dominante du heros), null = aucun surlignage.
let filtreButin;

const getKnownBiomeIds = () => {
  const unlocked = new Set(gameState.world.unlockedBiomes || []);
  const reachable = new Set();

  unlocked.forEach((biomeId) => {
    (BIOMES[biomeId]?.unlocks || []).forEach((nextId) => reachable.add(nextId));
  });

  return BIOME_ORDER.filter(
    (biomeId) => unlocked.has(biomeId) || reachable.has(biomeId),
  );
};

const getSuggestedBiomeId = () => {
  const playerLevel = gameState.stats.level || 1;
  const unlocked = BIOME_ORDER.filter((biomeId) =>
    gameState.world.unlockedBiomes.includes(biomeId),
  );

  return choisirZoneConseillee(unlocked, playerLevel) || "limgrave_west";
};

/**
 * Portrait du heros. On garde l'animateur d'un rendu a l'autre : le recreer a
 * chaque updateUI relancerait la boucle d'animation et ferait clignoter le
 * sprite. On ne recharge la planche que si l'apparence change vraiment.
 */
let heroAnimator = null;
let heroAnimatorId = null;

const renderHeroPortrait = () => {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return null;

  // Stats effectives : l'equipement compte dans la silhouette.
  const heroId = getHeroIdForStats(getEffectiveStats());
  const sheet = HERO_SHEETS[heroId];

  if (heroAnimatorId !== heroId) {
    if (!heroAnimator) {
      heroAnimator = new SpriteAnimator(canvas, { scale: 5, fps: sheet.fps });
    }
    heroAnimator.play(sheet.file, sheet.rows.idle, { fps: sheet.fps });
    heroAnimatorId = heroId;
  }

  return heroId;
};

/* ------------------------------------------------------------------ */
/* Combattants animes                                                 */
/* ------------------------------------------------------------------ */

let combatHeroAnimator = null;
let combatHeroId = null;
let enemyAnimator = null;
let enemyVisualKey = null;
let enemyMountToken = 0;
/** La creature affichee vient de mourir : on ne remonte rien a sa place. */
let ennemiATerre = false;

/** Le heros de la lane de gauche, en attente. */
const mountCombatHero = () => {
  const canvas = document.getElementById("player-sprite");
  if (!canvas) return;

  const heroId = getHeroIdForStats(getEffectiveStats());
  if (combatHeroId === heroId && combatHeroAnimator) return;

  const sheet = HERO_SHEETS[heroId];
  if (!combatHeroAnimator) {
    // Echelle 4 contre 1.6 pour les monstres : les heros n'occupent qu'environ
    // 20 des 32px de leur cellule, les monstres 56 des 64. A echelle egale, le
    // monstre ecrasait le heros.
    combatHeroAnimator = new SpriteAnimator(canvas, {
      scale: 4 * ECHELLE_SCENE,
      fps: sheet.fps,
    });
  }
  combatHeroAnimator.play(sheet.file, sheet.rows.idle, { fps: sheet.fps });
  combatHeroId = heroId;
  poserAuSol(canvas, combatHeroAnimator);
};

/**
 * Dit au socle combien de vide le sprite porte sous ses pieds : le CSS en
 * deduit ou poser le canvas pour que les pieds tombent sur la ligne de sol,
 * quelle que soit la taille de la cellule.
 */
const poserAuSol = (canvas, animator) => {
  canvas?.parentElement?.style?.setProperty?.(
    "--vide-pied",
    `${videSousPieds(animator)}px`,
  );
};

/**
 * Monte le monstre courant dans la lane de droite.
 *
 * Le montage est asynchrone (chargement puis teinture de la planche) : un
 * jeton d'appel evite qu'un montage lent ecrase un montage plus recent quand
 * les ennemis s'enchainent vite.
 */
const mountCombatEnemy = async () => {
  const canvas = document.getElementById("enemy-sprite");
  if (!canvas) return;

  /*
   * On ne monte que sur un ennemi VIVANT.
   *
   * L'ancien code retombait sur currentEnemyGroup[0] quand plus personne
   * n'avait de points de vie. Juste apres la mort d'un boss, ce repli
   * remontait le boss mort — puis la creature suivante arrivait et supplantait
   * ce montage en cours. Comme la planche d'un boss fait 96px et n'est teintee
   * qu'a sa premiere apparition, c'est le montage le plus lent du jeu : la
   * fenetre de course s'ouvrait la, et nulle part ailleurs.
   *
   * Quand tout le groupe est a terre on garde simplement l'animateur en place,
   * qui joue deja son animation de mort. Rien a remonter.
   */
  const enemy = runtimeState.currentEnemyGroup?.find((e) => e.hp > 0);
  if (!enemy?.id) {
    // La creature vient de tomber : sa mort se joue sur une copie (voir
    // playEnemyDeath), le cadre reste vide jusqu'a la suivante.
    if (ennemiATerre) return;
    // Aucun animateur encore monte : on prend la premiere creature du groupe
    // pour ne pas laisser le cadre vide au tout premier affichage.
    const fallback = enemyAnimator ? null : runtimeState.currentEnemyGroup?.[0];
    if (!fallback?.id) return;
    return mountCombatEnemyFor(canvas, fallback);
  }
  return mountCombatEnemyFor(canvas, enemy);
};

const mountCombatEnemyFor = async (canvas, enemy) => {
  const visual = getMonsterVisual(enemy.id);
  const key = `${enemy.id}:${visual.archetype}:${visual.tint}:${visual.scale}`;

  // La cle est posee AVANT l'attente, pas apres. updateHealthBars() est
  // appelee plusieurs fois par seconde pendant un combat : si on ne marquait
  // le montage qu'une fois termine, chaque appel relançait un montage et
  // invalidait le precedent par le jeton — aucun n'aboutissait jamais et le
  // sprite restait bloque sur l'ennemi precedent.
  if (key === enemyVisualKey) return;
  enemyVisualKey = key;

  /*
   * Le cadre s'adapte au gabarit de la creature.
   *
   * Il etait fige a 104px alors qu'un rare en fait 118 et un boss jusqu'a 148
   * — un boss sur trois reutilise une planche commune de 64px, ou l'echelle
   * cumulee monte a 2.32. Trois quarts du bestiaire debordaient par le haut.
   * La classe est posee sur la zone de combat et non sur une seule lane : les
   * deux camps doivent garder la meme ligne de sol.
   */
  const zone = document.getElementById("combat-zone");
  if (zone) {
    zone.classList.toggle("is-tier-boss", !!enemy.isBoss);
    zone.classList.toggle("is-tier-rare", !enemy.isBoss && !!enemy.isRare);
  }

  // On arrete l'ancien AVANT de monter le nouveau. Les deux animateurs
  // partagent le meme canvas : tant que l'ancien tournait pendant le
  // chargement du nouveau, chacun y dessinait sa frame a tour de role et les
  // deux creatures alternaient en scintillant.
  if (enemyAnimator) {
    enemyAnimator.destroy();
    enemyAnimator = null;
  }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const token = ++enemyMountToken;
  let animator = null;
  try {
    // L'echelle vient desormais du gabarit de la planche, pas de l'appelant :
    // les boss ont des planches de 96px, les archetypes communs de 64px.
    animator = await mountMonster(canvas, visual, TINTS[visual.tint], {
      zoom: ECHELLE_SCENE,
    });
  } catch (error) {
    console.warn("[combat] montage du monstre impossible :", error);
  }

  /*
   * Un montage plus recent a pris la main pendant l'attente.
   *
   * Il faut DETRUIRE l'animateur qu'on vient de creer, pas seulement sortir :
   * mountMonster l'a deja demarre, et plus personne ne detient sa reference.
   * Sans ce destroy il continue de peindre #enemy-sprite indefiniment, et
   * chaque montage supplante en laisse un de plus. Deux animateurs sur le meme
   * canvas se relaient d'une frame a l'autre : c'est exactement le
   * scintillement entre deux creatures.
   *
   * Les boss declenchent le probleme parce qu'ils enchainent deux changements
   * de cle rapproches — le boss mort, puis la creature suivante — et que leur
   * planche de 96px met plus longtemps a se teinter, ce qui elargit la fenetre
   * de course.
   */
  /*
   * Un montage plus recent a pris la main pendant l'attente.
   *
   * Il faut DETRUIRE l'animateur qu'on vient de creer, pas seulement sortir :
   * mountMonster l'a deja demarre et plus personne ne detient sa reference.
   * Sans ce destroy il peint #enemy-sprite indefiniment, et deux animateurs
   * sur le meme canvas se relaient d'une frame a l'autre — c'est exactement le
   * scintillement entre deux creatures.
   */
  if (token !== enemyMountToken) {
    animator?.destroy();
    return;
  }

  if (!animator) {
    // On libere la cle pour que le prochain rafraichissement retente.
    enemyVisualKey = null;
    return;
  }

  enemyAnimator = animator;
  poserAuSol(canvas, animator);
  ennemiATerre = false;
  canvas.closest(".fighter-stage")?.classList.remove("is-vide");
  renderEnemyEmblem(visual.emblem);

  // La creature se presente : le heros fait les derniers pas, le decor
  // defile, elle entre par la droite.
  if (entreeEnnemi(canvas.closest(".fighter-stage"))) marcherVersLEnnemi();
};

/** Le heros marche le temps que la creature suivante entre en scene. */
const marcherVersLEnnemi = () => {
  if (!combatHeroAnimator || !combatHeroId) return;
  const sheet = HERO_SHEETS[combatHeroId];
  const [, images] = sheet.rows.walk;
  combatHeroAnimator.play(sheet.file, sheet.rows.walk, {
    // Un cycle de marche complet sur la duree du defilement : les pieds ne
    // patinent pas sur le sol.
    fps: Math.max(sheet.fps, (images * 1000) / DUREE_MARCHE_MS),
    loop: false,
    onEnd: () =>
      combatHeroAnimator.play(sheet.file, sheet.rows.idle, { fps: sheet.fps }),
  });
};

/**
 * Marque de faction a cote du monstre. Elle vit dans son propre element, hors
 * du canvas : la lane ennemie est retournee horizontalement pour que le
 * monstre fasse face au joueur, et un embleme dessine dans le canvas serait
 * retourne avec lui.
 */
const renderEnemyEmblem = (emblem) => {
  const host = document.getElementById("enemy-emblem");
  if (!host) return;
  host.innerHTML = emblem
    ? iconMarkup(getEmblemIcon(emblem), { scale: 2, label: "" })
    : "";
};

/**
 * Publie la hauteur reelle de la zone de combat dans une variable CSS.
 * Le bouton de cendre s'y cale : sa position etait une valeur en dur, que
 * l'ajout des sprites a rendue fausse.
 */
/*
 * Largeur a partir de laquelle le journal de combat tient a cote du reste
 * sans repousser les combattants : il s'ouvre alors de lui-meme.
 */
const LARGEUR_JOURNAL_OUVERT = "(min-width: 1024px)";
/** Sous cette part de points de vie, la cendre de soin est mise en avant. */
export const SEUIL_CONSEIL_CENDRE = 0.5;

let plisPrepares = false;

/*
 * Journal et reglages sont des blocs depliables. Leur etat de depart depend de
 * la place disponible et de ce que le joueur utilise deja ; ensuite c'est lui
 * qui decide, on n'y touche plus.
 */
const preparerPlisDeCombat = () => {
  if (plisPrepares) return;
  const journal = document.getElementById("combat-journal");
  const reglages = document.getElementById("combat-reglages");
  if (!journal || !reglages) return;
  plisPrepares = true;

  const large =
    typeof window.matchMedia === "function" &&
    window.matchMedia(LARGEUR_JOURNAL_OUVERT).matches;
  journal.open = large;

  // Un joueur qui automatise deja ses expeditions garde ses reglages sous les
  // yeux ; un debutant n'a pas a les lire avant d'en avoir l'usage.
  const auto = gameState.automation || {};
  reglages.open =
    large && (!!auto.autoRestart || (auto.stopAfterCycle || 0) > 0);
};

/*
 * Banniere d'evenement.
 *
 * Les evenements ne produisaient qu'une ligne de journal, perdue dans le flot
 * des coups : le joueur ne les remarquait pas. La banniere reste cinq secondes
 * au-dessus de la zone de combat, avec une barre de teinte qui dit tout de
 * suite s'il s'agit d'une aubaine ou d'une tuile.
 *
 * Elle n'attend aucun clic et n'en capte aucun : l'expedition automatique doit
 * pouvoir tourner sans personne devant l'ecran.
 */
const TON_PAR_GENRE = {
  caravane: "gain",
  loot: "gain",
  marchand: "gain",
  runes: "gain",
  altar: "grace",
  blessing: "grace",
  heal: "grace",
  trap: "danger",
  // Le genre de la patrouille rare est "ambush" et non "rare" : sans cette
  // ligne elle tombait dans le repli bleu, alors que c'est une menace.
  ambush: "danger",
  hazard: "danger",
  route: "route",
  brume: "route",
};

let masqueBanniereId = null;

export const showEventBanner = ({ title, kind, text }) => {
  const banniere = document.getElementById("event-banner");
  if (!banniere) return;

  document.getElementById("event-banner-title").innerText =
    title || "Événement";
  document.getElementById("event-banner-text").innerText = text || "";
  banniere.dataset.tone = TON_PAR_GENRE[kind] || "route";

  // On repart de zero : un evenement qui en chasse un autre doit rejouer
  // l'apparition, pas heriter du minuteur precedent.
  clearTimeout(masqueBanniereId);
  banniere.hidden = false;
  /*
   * Un reflow force, et surtout PAS requestAnimationFrame.
   *
   * La transition a besoin que le navigateur ait calcule l'etat de depart
   * avant qu'on ajoute la classe, sinon elle ne se declenche pas. La premiere
   * version passait par rAF — qui est SUSPENDU quand l'onglet est en arriere-
   * plan. La banniere etait alors preparee, jamais revelee, puis masquee cinq
   * secondes plus tard : un joueur revenant sur l'onglet n'avait rien vu.
   *
   * Lire offsetWidth force le calcul immediatement, quel que soit l'etat de
   * l'onglet.
   */
  void banniere.offsetWidth;
  banniere.classList.add("is-visible");
  playSfx("event");

  masqueBanniereId = setTimeout(() => {
    banniere.classList.remove("is-visible");
    setTimeout(() => {
      banniere.hidden = true;
    }, 300);
  }, 5000);
};

/**
 * Entree d'un boss : la banniere d'evenement passe en grand, lettres dorees,
 * avec un flash sur la zone de combat. Meme element et meme minuteur que les
 * evenements, pour qu'un evenement qui suit la chasse proprement.
 */
export const showBossBanner = ({ name, subtitle }) => {
  const banniere = document.getElementById("event-banner");
  if (!banniere) return;

  document.getElementById("event-banner-title").innerText = name || "Boss";
  document.getElementById("event-banner-text").innerText = subtitle || "Boss";
  banniere.dataset.tone = "boss";

  clearTimeout(masqueBanniereId);
  banniere.hidden = false;
  // Retirer puis remettre la classe rejoue l'arrivee si deux boss s'enchainent.
  banniere.classList.remove("is-visible");
  void banniere.offsetWidth;
  banniere.classList.add("is-visible");

  const flash = document.getElementById("boss-flash");
  if (flash) {
    flash.classList.remove("is-on");
    void flash.offsetWidth;
    flash.classList.add("is-on");
    retirerApresAnimation(flash, "is-on");
  }
  playSfx("event");

  masqueBanniereId = setTimeout(() => {
    banniere.classList.remove("is-visible");
    setTimeout(() => {
      banniere.hidden = true;
    }, 300);
  }, 3800);
};

/** Efface la banniere sans attendre, au retour au camp. */
export const clearEventBanner = () => {
  const banniere = document.getElementById("event-banner");
  if (!banniere) return;
  clearTimeout(masqueBanniereId);
  banniere.classList.remove("is-visible");
  banniere.hidden = true;
};

/** Appele a chaque rafraichissement des barres de vie. */
export const syncCombatSprites = () => {
  preparerPlisDeCombat();
  preparerScene();
  poserDecor(gameState.world?.currentBiome);
  mountCombatHero();
  mountCombatEnemy();
};

/** L'ennemi encaisse un coup. */
export const playEnemyHurt = () => playMonsterAnimation(enemyAnimator, "hurt");

/** L'ennemi frappe. */
export const playEnemyAttack = () =>
  playMonsterAnimation(enemyAnimator, "attack");

/*
 * L'ennemi meurt.
 *
 * La mort se joue sur une COPIE du sprite, posee au meme endroit : le canvas
 * de l'ennemi est libere tout de suite, et la creature suivante peut entrer
 * pendant que la precedente se disperse. Avant, le corps restait fige sur sa
 * derniere image jusqu'a etre remplace d'un coup.
 */
const FPS_MORT = 14;
export const playEnemyDeath = () => {
  const canvas = document.getElementById("enemy-sprite");
  const animateur = enemyAnimator;
  // Pas de cadre ou pas de planche montee (tests, ecran masque) : rien a jouer.
  if (!canvas?.parentElement?.append || !animateur?.sheet) return;

  const fantome = document.createElement("canvas");
  fantome.className = "fighter-sprite fighter-fantome";
  fantome.setAttribute("aria-hidden", "true");
  fantome.dataset.retourne = "1";
  canvas.parentElement.append(fantome);
  // Ni ombre ni embleme sous un cadre vide.
  canvas.parentElement.classList.add("is-vide");
  const mort = new SpriteAnimator(fantome, {
    cell: animateur.cell,
    scale: animateur.scale,
  });
  mort.play(animateur.sheet, MONSTER_ROWS.death, {
    fps: FPS_MORT,
    loop: false,
    onEnd: () => mort.destroy(),
  });

  // Le cadre est rendu : rien ne s'y dessine jusqu'a la creature suivante.
  const boss = document
    .getElementById("combat-zone")
    ?.classList.contains("is-tier-boss");
  animateur.destroy();
  enemyAnimator = null;
  enemyVisualKey = null;
  ennemiATerre = true;
  enemyMountToken += 1;
  canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);

  jouerMort(fantome, { boss });
};

/** Le heros frappe, dans la lane de combat. */
export const playHeroCombatAttack = () => {
  if (!combatHeroAnimator || !combatHeroId) return;
  const sheet = HERO_SHEETS[combatHeroId];
  combatHeroAnimator.play(sheet.file, sheet.rows.attack1, {
    fps: sheet.fps * 1.6,
    loop: false,
    onEnd: () =>
      combatHeroAnimator.play(sheet.file, sheet.rows.idle, { fps: sheet.fps }),
  });
};

/** Le heros encaisse. */
export const playHeroCombatHurt = () => {
  if (!combatHeroAnimator || !combatHeroId) return;
  const sheet = HERO_SHEETS[combatHeroId];
  combatHeroAnimator.play(sheet.file, sheet.rows.hurt, {
    fps: sheet.fps,
    loop: false,
    onEnd: () =>
      combatHeroAnimator.play(sheet.file, sheet.rows.idle, { fps: sheet.fps }),
  });
};

/**
 * Joue l'effet elementaire d'une cendre de guerre par-dessus la zone de combat,
 * et l'attaque correspondante sur le portrait du heros.
 *
 * Appele depuis combat.js au moment ou la cendre part. Purement cosmetique :
 * on n'attend pas la fin de l'animation pour resoudre le tour, sinon le rythme
 * du combat dependrait du nombre de frames de la planche.
 */
export const playAshEffect = (ashId) => {
  const canvas = document.getElementById("ash-effect-canvas");
  if (canvas) {
    canvas.classList.add("is-active");
    playEffectOnce(canvas, getAshElement(ashId), { scale: 3 }).finally(() => {
      canvas.classList.remove("is-active");
    });
  }
  playHeroAnimation("attack2");
};

/** Joue une animation ponctuelle puis revient a l'attente. */
export const playHeroAnimation = (name) => {
  if (!heroAnimator || !heroAnimatorId) return;
  const sheet = HERO_SHEETS[heroAnimatorId];
  const row = sheet.rows[name];
  if (!row) return;

  heroAnimator.play(sheet.file, row, {
    fps: sheet.fps,
    loop: false,
    onEnd: () =>
      heroAnimator.play(sheet.file, sheet.rows.idle, { fps: sheet.fps }),
  });
};

/* ------------------------------------------------------------------ */
/* Panneau de fin de partie : renaissance et epreuves                 */
/* ------------------------------------------------------------------ */

/**
 * Reste masque tant que le boss final n'est pas tombe au moins une fois.
 * Une fois visible, il ne disparait plus : le compteur de renaissances et les
 * epreuves accomplies restent consultables entre deux cycles.
 */
const renderEndgamePanel = () => {
  const root = document.getElementById("endgame-panel");
  if (!root) return;

  const count = getRebirthCount();
  const ready = canRebirth();
  /*
   * Pastille sur l'onglet Hub tant qu'une Renaissance attend : le cadre est
   * en bas du Hub, et un joueur qui vit sur la carte ou l'inventaire ne le
   * voyait pas apparaitre.
   */
  const ongletHub = document.getElementById("nav-hub");
  if (ongletHub) {
    ongletHub.classList.toggle("has-alert", ready);
    ongletHub.title = ready ? "Renaissance disponible" : "";
  }
  if (!ready && count === 0) {
    root.classList.add("is-hidden");
    root.innerHTML = "";
    return;
  }
  root.classList.remove("is-hidden");
  root.classList.toggle("is-ready", ready);

  const trials = TRIALS.map((trial) => {
    const done = isTrialCleared(trial.id);
    const locked = !ready;
    return `
      <div class="trial-card${done ? " is-cleared" : ""}">
        <div class="trial-card__head">
          <strong>${trial.name}</strong>
          <span class="trial-card__badge">${
            done ? "Accompli" : `Renaissance ${trial.suggestedRebirth}+`
          }</span>
        </div>
        <p class="trial-card__lore">${trial.lore}</p>
        <button
          type="button"
          onclick="startTrial('${trial.id}')"
          ${locked ? "disabled" : ""}
          title="${locked ? "Terminez la zone finale de ce cycle pour y accéder" : "Aucun butin, aucune rune : l'exploit seul"}"
        >${done ? "Recommencer" : "Affronter"}</button>
      </div>
    `;
  }).join("");

  const cleared = TRIALS.filter((t) => isTrialCleared(t.id)).length;

  const spare = getRebirthPointsAvailable();
  const nodes = REBIRTH_NODES.map((node) => {
    const rank = getNodeRank(node.id);
    const full = rank >= node.maxRank;
    return `
      <div class="tree-node${full ? " is-full" : ""}">
        <div class="tree-node__head">
          <strong>${node.name}</strong>
          <span class="tree-node__rank">${rank} / ${node.maxRank}</span>
        </div>
        <p class="tree-node__detail">${node.detail}</p>
        <button
          type="button"
          onclick="investRebirthNode('${node.id}')"
          ${full || spare <= 0 ? "disabled" : ""}
          title="${full ? "Rang maximum" : spare <= 0 ? "Aucun point disponible" : "Investir un point"}"
        >${full ? "Max" : "+"}</button>
      </div>
    `;
  }).join("");

  root.innerHTML = `
    <div class="section-head">
      <div>
        <h3>Fin de partie${ready ? ' <span class="endgame-ready-badge">Renaissance disponible</span>' : ""}</h3>
        <p>Renaître pour recommencer plus vite, ou rester pour les épreuves.</p>
      </div>
    </div>

    <div class="endgame-stats">
      <div><span>Renaissances</span><b>${count}</b></div>
      <div><span>Gain de runes</span><b>+${Math.round(getRebirthRuneBonus() * 100)}%</b></div>
      <div><span>Niveau maximum</span><b>${getMaxLevel()}</b></div>
      <div><span>Épreuves</span><b>${cleared} / ${TRIALS.length}</b></div>
    </div>

    <div class="endgame-rebirth">
      <p class="panel-copy">
        ${
          ready
            ? `Renaître remet le niveau, les statistiques, l'inventaire et les zones à zéro. Vous conservez le codex, les cendres de guerre et les déblocages de préparation. En échange : <strong>+${Math.round(REBIRTH_RUNE_BONUS * 100)}% de gain de runes</strong> et <strong>+${REBIRTH_LEVEL_BONUS} au niveau maximum</strong>, de façon permanente.`
            : "Terminez la dernière zone de ce cycle pour rouvrir la Renaissance."
        }
      </p>
      <button
        type="button"
        class="endgame-rebirth__btn"
        onclick="requestRebirth()"
        ${ready ? "" : "disabled"}
      >Renaître${ready ? ` (${count + 1})` : ""}</button>
    </div>

    ${
      count > 0
        ? `
    <div class="section-head section-head-tight">
      <div>
        <h4>Arbre de renaissance</h4>
        <p>${getRebirthPointsAvailable()} / ${getRebirthPointsTotal()} point(s) disponible(s). ${POINTS_PER_REBIRTH} par renaissance.</p>
      </div>
      <p class="rebirth-tree__final">Choix définitifs : l'arbre ne se réinitialise pas.</p>
    </div>
    <div class="rebirth-tree">${nodes}</div>`
        : ""
    }

    <div class="section-head section-head-tight">
      <div>
        <h4>Épreuves</h4>
        <p>Des boss hors progression. Aucun butin, aucune rune : seulement l'exploit.</p>
      </div>
    </div>
    <div class="trial-grid">${trials}</div>
  `;
};

const renderHeroPanel = () => {
  const heroId = renderHeroPortrait();
  if (!heroId) return;

  const archetype = ARCHETYPES[heroId] || ARCHETYPES.water;
  const titleEl = document.getElementById("hero-archetype");
  const noteEl = document.getElementById("hero-archetype-note");
  if (titleEl) titleEl.innerText = archetype.title;

  /*
   * Quand la stat dominante ne vient pas des points investis, on le dit.
   *
   * La silhouette se lit sur les stats EFFECTIVES, volontairement : une arme
   * qui donne de la force doit pouvoir changer d'apparence. Mais un joueur qui
   * a mis chacun de ses points en Intelligence, et qui porte la Corne (+1% de
   * Force par point d'Intelligence de base) et la Faucille (70% de l'Int
   * convertie), se voyait annoncer « La force domine » sans avoir investi un
   * seul point dedans. Le jeu disait vrai sur la mecanique et faux sur son
   * intention.
   *
   * La note nomme donc la conversion au lieu de la passer sous silence.
   */
  if (noteEl) {
    const eff = getEffectiveStats();
    const dominante = getDominantStat(eff);
    const investi = Number(gameState.stats[dominante]) || 0;
    const effective = Number(eff[dominante]) || 0;
    // Moins d'un tiers de la valeur effective vient des points : c'est
    // l'equipement qui parle, pas la feuille de personnage.
    const vientDeLEquipement = dominante && investi < effective * 0.34;
    const source = Object.keys(STAT_META)
      .map((key) => [key, Number(gameState.stats[key]) || 0])
      .sort((a, b) => b[1] - a[1])[0];
    noteEl.innerText =
      vientDeLEquipement && source && source[1] > 0 && source[0] !== dominante
        ? `${archetype.note} Elle vient de votre équipement : vos points sont en ${STAT_META[source[0]]?.label || source[0]}.`
        : archetype.note;
  }

  const statsRoot = document.getElementById("hero-stats");
  if (!statsRoot) return;

  const eff = getEffectiveStats();
  const keys = Object.keys(STAT_META);
  const invested = keys.map((key) => Number(gameState.stats[key]) || 0);
  const totals = keys.map((key) => Math.round(Number(eff[key]) || 0));
  // La barre se lit sur le total, comme le chiffre affiche a cote. Elle etait
  // tracee sur les points investis : une arme qui donnait +15 de force
  // n'allongeait pas la barre de force.
  const highest = Math.max(1, ...totals);
  const dominant = getDominantStat(eff);

  const rows = keys
    .map((key, index) => {
      const meta = STAT_META[key];
      const base = invested[index];
      const total = totals[index];
      const bonus = total - base;
      const isDominant = key === dominant;

      return `
        <div class="hero-stat${isDominant ? " is-dominant" : ""}">
          <span class="hero-stat__label">
            ${iconMarkup(getStatIcon(key, 2), { scale: 2, className: "hero-stat__icon" })}
            ${meta.label}
          </span>
          <div class="hero-stat__track">
            <div class="hero-stat__fill" style="width:${Math.round((total / highest) * 100)}%;background:${meta.accent}"></div>
          </div>
          <span class="hero-stat__value">
            ${total}${bonus > 0 ? `<small>+${bonus}</small>` : ""}
          </span>
        </div>
      `;
    })
    .join("");

  statsRoot.innerHTML = `
    <div class="hero-stats__head">
      <div>
        <span class="detail-label">Niveau</span>
        <strong>${gameState.stats.level || 0}</strong>
      </div>
      <div>
        <span class="detail-label">Armure</span>
        <strong>${Math.round(eff.armor)}</strong>
      </div>
      <div>
        <span class="detail-label">Zones repérées</span>
        <strong>${gameState.world.unlockedBiomes.length}</strong>
      </div>
    </div>
    ${rows}
  `;
};

/*
 * La zone du niveau est le choix par defaut — et le redevient quand elle
 * change.
 *
 * La selection etait memorisee pour toujours : un joueur qui avait choisi
 * Necrolimbe Ouest au niveau 3 se la voyait encore proposer au niveau 40, et
 * la bonne zone n'etait qu'un bouton discret a cote. Un choix a la main tient
 * tant que la recommandation ne bouge pas ; des qu'un niveau ou un boss la
 * deplace, le camp repropose la zone du niveau.
 */
const suivreLaZoneDuNiveau = () => {
  const ui = ensureUiState();
  const conseillee = getSuggestedBiomeId();
  if (ui.zoneConseilleeVue === conseillee) return;
  const premiereFois = ui.zoneConseilleeVue === undefined;
  ui.zoneConseilleeVue = conseillee;
  // Une sauvegarde d'avant ce champ : on ne lui reprend son choix que si la
  // zone choisie n'est plus de son niveau.
  if (premiereFois && selectedBiomeId === conseillee) return;
  selectedBiomeId = conseillee;
  ui.selectedBiomeId = conseillee;
};

const ISSUE_EN_CLAIR = {
  mort: "mort",
  repli: "repli",
  objectif: "objectif atteint",
};

/** « Derniere expedition : Necrolimbe Ouest · repli · 12 ennemis · +340 runes ». */
const derniereExpeditionMarkup = () => {
  const d = gameState.journal?.derniere;
  const zone = d && BIOMES[d.biome];
  if (!zone) return "";
  const morceaux = [
    `<strong>${echapperHtml(zone.name)}</strong>`,
    `<span class="hub-derniere__issue hub-derniere__issue--${d.issue}">${ISSUE_EN_CLAIR[d.issue] || "retour"}</span>`,
    `<span>${d.ennemis || 0} ennemi(s)</span>`,
  ];
  if (d.boss) morceaux.push("<span>boss vaincu</span>");
  if (d.runesAbri > 0)
    morceaux.push(
      `<span class="hub-derniere__gain">+${formatNumber(d.runesAbri)} runes</span>`,
    );
  if (d.runesPerdues > 0)
    morceaux.push(
      `<span class="hub-derniere__perte">${formatNumber(d.runesPerdues)} runes perdues</span>`,
    );
  return `
    <p class="hub-derniere">
      <span class="detail-label">Dernière expédition</span>
      ${morceaux.join('<span class="hub-derniere__sep" aria-hidden="true">·</span>')}
    </p>`;
};

/*
 * Ce avec quoi on part, a cote du bouton qui fait partir.
 *
 * Benediction, atout et relance automatique se reglaient sur deux autres
 * ecrans (Build, et le combat une fois parti). On les decouvrait apres coup.
 * Ici ils se LISENT avant le depart ; la relance se bascule sur place, les
 * deux autres menent a leur liste.
 *
 * Une rangee de puces, pas trois tuiles : avec leurs libelles et leurs cadres
 * elles pesaient plus lourd que le bouton de depart, seule action attendue.
 */
const reglagesDepartMarkup = () => {
  const prep = gameState.preparation || {};
  const puce = (actif, reglage, libelle, texte, extra = "") =>
    `<button type="button" class="hub-reglage ${actif ? "is-actif" : ""}" data-reglage="${reglage}" title="${libelle}" ${extra}>${texte}</button>`;
  const lignes = [];
  if ((prep.unlockedBlessings || []).length > 0) {
    const nom = BLESSINGS[prep.selectedBlessingId]?.name;
    lignes.push(
      puce(
        nom,
        "prep",
        "Bénédiction",
        nom ? echapperHtml(nom) : "Aucune bénédiction",
      ),
    );
  }
  if ((prep.unlockedConsumables || []).length > 0) {
    const nom = PREP_CONSUMABLES[prep.selectedConsumableId]?.name;
    lignes.push(
      puce(nom, "prep", "Atout", nom ? echapperHtml(nom) : "Aucun atout"),
    );
  }
  const auto = Boolean(gameState.automation?.autoRestart);
  const coupee = !auto && runtimeState.relanceCoupee > 0;
  lignes.push(
    puce(
      auto,
      "auto",
      coupee
        ? `Coupée après ${runtimeState.relanceCoupee} morts de suite sans terminer un cycle`
        : "Relance après une mort",
      coupee
        ? `Relance auto : coupée après ${runtimeState.relanceCoupee} morts`
        : auto
          ? "Relance auto : oui"
          : "Relance auto : non",
      `aria-pressed="${auto}"`,
    ),
  );
  return `<div class="hub-reglages">${lignes.join("")}</div>`;
};

const renderHubFocus = () => {
  const card = document.getElementById("hub-focus-card");
  if (!card) return;

  suivreLaZoneDuNiveau();
  const suggestedId = getSuggestedBiomeId();
  const biomeId = selectedBiomeId || suggestedId;
  const biome = BIOMES[biomeId];
  const guide = BIOME_GUIDE[biomeId];
  const isUnlocked = gameState.world.unlockedBiomes.includes(biomeId);
  const danger = getDangerRelatif(biomeId, gameState.stats?.level || 0);
  const carteOuverte = ecranAccessible("map");
  const butin = butinParBuildMarkup(biomeId);
  // Le joueur a choisi une autre zone que celle de son niveau : on lui laisse
  // un retour d'un geste, sans lui reprendre son choix.
  const conseil =
    suggestedId !== biomeId ? BIOMES[suggestedId]?.name || "" : "";

  /*
   * Une seule carte, une seule action principale.
   *
   * L'ancienne version s'appelait « Biome recommande » alors qu'elle montrait
   * la zone SELECTIONNEE, et son bouton de depart avait le meme poids que
   * « Voir la carte detaillee » et que quatre raccourcis poses a cote. Rien ne
   * disait par ou commencer.
   */
  const libelleDepart = isUnlocked
    ? "Partir en expédition"
    : "Voir sur la carte";
  majDepartContempler({
    acte: acteCourant().nom,
    zone: biome?.name || "Zone inconnue",
    libelle: libelleDepart,
    desactive: !!gameState.world.isExploring,
  });

  card.innerHTML = `
    <button type="button" class="btn-discret hub-contempler" onclick="basculerContempler()">Contempler</button>
    <div class="hub-depart__info">
      <div class="panel-topline">
        <span class="panel-kicker">Prochaine expédition</span>
        <span class="panel-note">${guide?.chapter || "Campagne"} · ${guide?.region || "Inconnu"}</span>
      </div>
      <p class="hub-acte">${acteCourant().nom}</p>
      <h3 class="hub-focus-card__title">${biome?.name || "Zone inconnue"}</h3>
      <p class="screen-copy">${guide?.focus || "Aucune recommandation disponible."}</p>
      <div class="hub-depart__faits">
        <span class="hub-fait">
          <span class="detail-label">Puissance</span>
          <strong>${getBiomePowerBand(biomeId)}</strong>
        </span>
        <span class="hub-fait">
          <span class="detail-label">Danger</span>
          <span class="danger-badge danger-${danger.cle}">${echapperHtml(danger.libelle)}</span>
        </span>
        <span class="hub-fait">
          <span class="detail-label">Boss</span>
          <strong>${MONSTERS[biome?.boss]?.name || "Inconnu"}</strong>
        </span>
        ${
          butin
            ? `<span class="hub-fait hub-fait--butin">
                 <span class="detail-label">Butin pour</span>
                 <span class="loot-builds">${butin}</span>
               </span>`
            : ""
        }
      </div>
      ${derniereExpeditionMarkup()}
    </div>
    <div class="hub-depart__actions">
      <button id="start-suggested-biome" class="hub-depart__go" ${gameState.world.isExploring ? "disabled" : ""}>
        ${libelleDepart}
      </button>
      <div class="hub-depart__liens">
        ${carteOuverte ? `<button type="button" class="hub-depart__lien" onclick="navigateTo('map')">Choisir une autre zone</button>` : ""}
        ${
          conseil
            ? `<button type="button" id="hub-suivre-conseil" class="hub-depart__lien">
                 <span>Zone de votre niveau :</span> <strong>${conseil}</strong>
               </button>`
            : ""
        }
      </div>
      ${reglagesDepartMarkup()}
    </div>
  `;

  for (const bouton of card.querySelectorAll(".hub-reglage")) {
    bouton.onclick = () => {
      if (bouton.dataset.reglage === "auto") {
        window.toggleAutoRestart();
        renderHubFocus();
        return;
      }
      navigateTo("build");
      document
        .getElementById("preparation-section")
        ?.scrollIntoView({ block: "start" });
    };
  }

  const startBtn = document.getElementById("start-suggested-biome");
  if (startBtn) {
    startBtn.onclick = () => {
      if (isUnlocked) {
        startExploration(biomeId);
      } else {
        navigateTo("map");
      }
    };
  }
  const conseilBtn = document.getElementById("hub-suivre-conseil");
  if (conseilBtn) {
    conseilBtn.onclick = () => {
      selectedBiomeId = suggestedId;
      ensureUiState().selectedBiomeId = suggestedId;
      saveGame();
      updateBiomeDisplay();
    };
  }
};

/** Au plus deux objets proposes : au-dela, c'est l'inventaire qu'il faut ouvrir. */
const HUB_OBJETS_PROPOSES = 2;

/*
 * « A faire au camp » : ce qui merite un geste avant de repartir.
 *
 * Le Hub listait des portes (carte, inventaire, build, options) sans dire
 * laquelle pousser. Ici chaque ligne est une raison, avec le bouton qui la
 * regle. Une liste vide est une information aussi : rien ne retient au camp.
 */
const renderHubTodo = () => {
  const racine = document.getElementById("hub-todo");
  // En expedition le Hub est masque, et objetsMeilleurs() recalcule les
  // statistiques une fois par objet possede : inutile plusieurs fois par
  // seconde.
  if (!racine || gameState.world.isExploring) return;

  const taches = [];
  for (const { id, ecarts } of objetsMeilleurs().slice(
    0,
    HUB_OBJETS_PROPOSES,
  )) {
    taches.push({
      titre: ITEMS[id]?.name || id,
      detail: `+${Math.round(ecarts.gain * 100)}% de puissance par rapport à l'objet porté`,
      bouton: "Équiper",
      action: () => equipItem(id),
    });
  }

  const niveau = gameState.stats.level || 0;
  const buildOuvert = ecranAccessible("build");
  if (niveau >= getMaxLevel()) {
    const prochain = getNextMainBoss();
    if (prochain) {
      taches.push({
        titre: "Niveau plafonne",
        detail: `Abattez le boss de ${BIOMES[prochain]?.name || prochain} pour gagner ${LEVEL_PER_MAIN_BOSS} niveaux.`,
      });
    }
  } else if (buildOuvert) {
    const cout = Math.min(
      ...STATS_DE_BUILD.map((stat) => getUpgradeCost(stat)),
    );
    if (gameState.runes.banked >= cout) {
      taches.push({
        titre: "Un niveau est à votre portée",
        detail: `${formatNumber(cout)} runes sur vos ${formatNumber(gameState.runes.banked)} coffrées`,
        bouton: "Monter de niveau",
        action: () => navigateTo("build"),
      });
    }
  }

  const critique = getCritPointsAvailable();
  if (critique > 0 && buildOuvert) {
    taches.push({
      titre: "Points de critique à placer",
      detail: `${critique} point(s) disponible(s)`,
      bouton: "Les placer",
      action: () => navigateTo("build"),
    });
  }

  racine.innerHTML = `
    <div class="section-head">
      <div>
        <h3>À faire au camp</h3>
      </div>
    </div>
    ${
      taches.length
        ? `<ul class="hub-todo__list">${taches
            .map(
              (t, rang) => `
            <li class="hub-todo__item">
              <div>
                <strong>${t.titre}</strong>
                <p>${t.detail}</p>
              </div>
              ${t.bouton ? `<button type="button" data-tache="${rang}">${t.bouton}</button>` : ""}
            </li>`,
            )
            .join("")}</ul>`
        : `<p class="hub-todo__vide">Rien ne vous retient au camp : vous pouvez partir.</p>`
    }
  `;
  for (const btn of racine.querySelectorAll("button[data-tache]")) {
    btn.onclick = taches[Number(btn.dataset.tache)].action;
  }
};

/**
 * Cable les boutons de la carte, une seule fois.
 *
 * Ils agissent sur worldMapGraph, qui est recree a chaque rendu : on lit donc
 * la reference au moment du clic, jamais au moment du cablage.
 */
let mapControlsBound = false;

const bindMapControls = () => {
  if (mapControlsBound) return;

  const withGraph = (fn) => () => {
    const graph = worldMapGraph;
    if (!graph || graph.destroyed?.() || !graph._private?.renderer) return;
    try {
      fn(graph);
    } catch (error) {
      console.warn("Commande de carte ignorée :", error);
    }
  };

  const wire = (id, handler) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener("click", handler);
  };

  wire(
    "map-zoom-in",
    withGraph((g) =>
      g.zoom({ level: g.zoom() * 1.3, renderedPosition: centerOfMap() }),
    ),
  );
  wire(
    "map-zoom-out",
    withGraph((g) =>
      g.zoom({ level: g.zoom() / 1.3, renderedPosition: centerOfMap() }),
    ),
  );
  wire("map-fit", withGraph(frameMap));
  wire(
    "map-locate",
    withGraph((g) => {
      const node = g.getElementById(selectedBiomeId);
      if (!node || !node.length) return;
      g.animate({ center: { eles: node }, zoom: 1.6 }, { duration: 260 });
    }),
  );

  mapControlsBound = true;
};

/**
 * Cadre le graphe sur son conteneur.
 *
 * `fit` seul ne suffit pas : dans une colonne etroite, faire tenir 34 noeuds
 * donne un zoom de 0.11 ou plus rien n'est cliquable. En dessous d'un plancher,
 * on renonce a la vue d'ensemble et on centre sur la zone selectionnee — le
 * navigateur par chapitres prend alors le relais pour se deplacer.
 */
const MIN_OVERVIEW_ZOOM = 0.28;
const MARGE_CARTE = 48;
// Au-dela, trois zones decouvertes rempliraient le cadre de noeuds enormes.
const ZOOM_MAX_CADRAGE = 1.5;

/*
 * Ecart entre deux cases de la grille, en pixels. Bornes, pas valeurs : le pas
 * reel est choisi par etalerLaCarte pour que le graphe ait la FORME du cadre.
 *
 * Avec un pas fixe de 300 x 90, les premieres zones dessinaient un ruban de
 * 1200 x 270 dans un cadre presque carre : le graphe tenait dans une bande au
 * milieu, zoome a 0,6, avec du vide au-dessus et en dessous. Le plancher
 * garde la place d'un libelle (110px de large) entre deux noeuds.
 */
const PAS_CARTE = Object.freeze({ xMin: 150, xMax: 300, yMin: 90, yMax: 190 });

const borner = (valeur, min, max) => Math.min(max, Math.max(min, valeur));

/** Pose les noeuds en pixels d'apres leur case et la taille du cadre. */
const etalerLaCarte = (graph) => {
  const noeuds = graph.nodes();
  if (!noeuds.length) return;
  const xs = noeuds.map((n) => n.data("gx") ?? 0);
  const ys = noeuds.map((n) => n.data("gy") ?? 0);
  const largeur = Math.max(...xs) - Math.min(...xs);
  const hauteur = Math.max(...ys) - Math.min(...ys);
  const place = (cote) => Math.max(0, cote - 2 * MARGE_CARTE);
  const pasX = largeur
    ? borner(place(graph.width()) / largeur, PAS_CARTE.xMin, PAS_CARTE.xMax)
    : PAS_CARTE.xMax;
  // Le pas vertical donne au graphe les proportions du cadre, une fois le pas
  // horizontal fixe. Viser « remplir la hauteur » ne suffisait pas sur
  // telephone : le plancher horizontal y fait dezoomer, et le graphe
  // redevenait une bande.
  const proportion = place(graph.height()) / Math.max(1, place(graph.width()));
  const pasY = hauteur
    ? borner(
        (pasX * largeur * proportion) / hauteur,
        PAS_CARTE.yMin,
        PAS_CARTE.yMax,
      )
    : PAS_CARTE.yMin;
  noeuds.positions((n) => ({
    x: (n.data("gx") ?? 0) * pasX,
    y: (n.data("gy") ?? 0) * pasY,
  }));
};

/*
 * Graphes deja cadres sur un cadre VISIBLE.
 *
 * Le graphe est reconstruit des que ce qui se dessine change, y compris en
 * expedition, carte masquee : son cadre mesure alors 0 x 0 et le cadrage n'a
 * aucun sens. Au retour, le cadre retrouvait exactement sa taille d'avant,
 * l'observateur concluait « rien n'a change » et la carte restait dans un
 * coin, dezoomee.
 */
const graphesCadres = new WeakSet();

const frameMap = (graph) => {
  if (!graph || graph.destroyed?.() || !graph._private?.renderer) return;
  try {
    graph.resize();
    // Cadre masque : on cadrera quand il aura une taille.
    if (!graph.width() || !graph.height()) return;
    graphesCadres.add(graph);
    etalerLaCarte(graph);
    graph.fit(undefined, MARGE_CARTE);
    if (graph.zoom() > ZOOM_MAX_CADRAGE) {
      graph.zoom(ZOOM_MAX_CADRAGE);
      graph.center();
    }
    if (graph.zoom() >= MIN_OVERVIEW_ZOOM) return;

    graph.zoom(MIN_OVERVIEW_ZOOM);
    const focus =
      graph.getElementById(selectedBiomeId) ||
      graph.getElementById(gameState.world.currentBiome);
    if (focus?.length) graph.center(focus);
  } catch (error) {
    console.warn("Cadrage de la carte ignore :", error);
  }
};

/**
 * Recadre la carte des que son conteneur change de taille.
 *
 * L'ecran de la carte passe de display:none a block a la navigation : au
 * premier rendu, Cytoscape s'initialise sur un conteneur encore sans
 * dimensions et dessine dans le vide. Un simple requestAnimationFrame ne
 * suffit pas, la taille peut arriver plus tard. L'observateur couvre aussi le
 * redimensionnement de la fenetre et les changements de mise en page.
 */
let molettePreparee = false;

/*
 * La molette fait defiler la page, pas zoomer la carte.
 *
 * La carte occupe presque tout l'ecran : des que le curseur passait dessus, la
 * molette zoomait et la page ne descendait plus — on restait coince au-dessus
 * de la fiche de zone. Le zoom reste disponible par Ctrl (ou Cmd) + molette,
 * par les boutons de la carte et par le pincement sur ecran tactile.
 *
 * L'ecouteur est pose en phase de capture sur le cadre : il arrete la molette
 * avant que la carte ne la recoive, sans annuler le defilement natif.
 */
const laisserDefilerSurLaCarte = () => {
  if (molettePreparee) return;
  const cadre = document.getElementById("world-map-shell");
  if (!cadre) return;
  molettePreparee = true;
  cadre.addEventListener(
    "wheel",
    (evenement) => {
      if (evenement.ctrlKey || evenement.metaKey) return;
      evenement.stopPropagation();
    },
    { capture: true, passive: true },
  );
};

let mapResizeObserver = null;

const watchMapSize = () => {
  const map = document.getElementById("world-map");
  if (!map || mapResizeObserver || typeof ResizeObserver !== "function") return;

  let lastWidth = 0;
  let lastHeight = 0;

  mapResizeObserver = new ResizeObserver(() => {
    const graph = worldMapGraph;
    if (!graph || graph.destroyed?.() || !graph._private?.renderer) return;

    const { clientWidth: w, clientHeight: h } = map;
    if (!w || !h) return;
    if (w === lastWidth && h === lastHeight && graphesCadres.has(graph)) {
      return;
    }
    lastWidth = w;
    lastHeight = h;

    frameMap(graph);
  });

  mapResizeObserver.observe(map);
};

const centerOfMap = () => {
  const map = document.getElementById("world-map");
  return {
    x: (map?.clientWidth || 0) / 2,
    y: (map?.clientHeight || 0) / 2,
  };
};

/**
 * Navigateur par chapitres.
 *
 * Remplace la liste plate de "departs rapides", qui melangeait 34 biomes sans
 * hierarchie. Les chapitres existaient deja dans les donnees mais n'etaient
 * qu'un libelle decoratif : ils servent maintenant de structure.
 *
 * Un chapitre est replie par defaut sauf s'il contient la zone selectionnee ou
 * la zone courante — on ouvre sur ce qui concerne le joueur, pas sur tout.
 */
// Etat explicite : ne contient QUE les chapitres que le joueur a lui-meme
// ouverts ou replies. Un clic doit toujours gagner contre l'heuristique
// d'ouverture automatique, sinon le chapitre contenant la zone selectionnee
// devient impossible a replier.
const chapterState = new Map();

const renderBiomeShortcuts = (visibleIds) => {
  const list = document.getElementById("biome-list");
  if (!list) return;

  const visible = new Set(visibleIds);

  // On suit l'ordre de BIOME_ORDER : c'est celui de la progression.
  const chapters = [];
  const byChapter = new Map();
  BIOME_ORDER.forEach((biomeId) => {
    if (!visible.has(biomeId)) return;
    const chapter = BIOME_GUIDE[biomeId]?.chapter || "Hors chapitre";
    if (!byChapter.has(chapter)) {
      byChapter.set(chapter, []);
      chapters.push(chapter);
    }
    byChapter.get(chapter).push(biomeId);
  });

  list.innerHTML = "";

  chapters.forEach((chapter) => {
    const biomes = byChapter.get(chapter);
    const unlockedCount = biomes.filter((id) =>
      gameState.world.unlockedBiomes.includes(id),
    ).length;
    const holdsFocus = biomes.some(
      (id) => id === selectedBiomeId || id === gameState.world.currentBiome,
    );
    // Par defaut on n'ouvre que le chapitre concerne : avec dix chapitres et
    // 34 zones, tout deplier oblige a defiler pour rien.
    const collapsed = chapterState.has(chapter)
      ? chapterState.get(chapter)
      : !holdsFocus;

    const section = document.createElement("section");
    section.className = `chapter-group${collapsed ? " is-collapsed" : ""}`;

    const head = document.createElement("button");
    head.type = "button";
    head.className = "chapter-group__head";
    head.setAttribute("aria-expanded", String(!collapsed));
    head.innerHTML = `
      <span class="chapter-group__name">${chapter}</span>
      <span class="chapter-group__count">${unlockedCount}/${biomes.length}</span>
      <span class="chapter-group__chevron" aria-hidden="true"></span>
    `;
    head.onclick = () => {
      chapterState.set(chapter, !collapsed);
      renderBiomeShortcuts(visibleIds);
    };
    section.appendChild(head);

    const body = document.createElement("div");
    body.className = "chapter-group__body";

    biomes.forEach((biomeId) => {
      const guide = BIOME_GUIDE[biomeId];
      const unlocked = gameState.world.unlockedBiomes.includes(biomeId);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = [
        "biome-shortcut",
        biomeId === selectedBiomeId ? "active-shortcut" : "",
        unlocked ? "" : "is-locked",
        biomeId === gameState.world.currentBiome ? "is-current" : "",
        guide?.wip ? "is-wip" : "",
      ]
        .filter(Boolean)
        .join(" ");

      btn.innerHTML = `
        <span class="biome-shortcut__title">${BIOMES[biomeId]?.name || biomeId}</span>
        <span class="biome-shortcut__meta">
          ${getBiomePowerBand(biomeId)} · ${echapperHtml(getDangerRelatif(biomeId, gameState.stats?.level || 0).libelle)}
        </span>
      `;

      // Les zones verrouillees restent cliquables : on peut lire leur fiche
      // pour preparer la suite, on ne peut simplement pas s'y deployer.
      btn.onclick = () => {
        selectedBiomeId = biomeId;
        ensureUiState().selectedBiomeId = biomeId;
        saveGame();
        updateBiomeDisplay();
      };

      body.appendChild(btn);
    });

    section.appendChild(body);
    list.appendChild(section);
  });
};

/*
 * Zones debloquees depuis la derniere visite de la carte : elles s'allument
 * et les chemins qui y menent se tracent. La liste des zones deja vues vit
 * dans gameState.ui (preferences locales). A la premiere visite apres cette
 * version, tout ce qui est deja debloque est tenu pour vu : on n'allume que
 * les vraies nouveautes.
 */
const revelerNouvellesZones = (graphe) => {
  if (ensureUiState().currentScreen !== "map") return;
  const ui = ensureUiState();
  const debloquees = gameState.world.unlockedBiomes || [];
  if (!Array.isArray(ui.zonesVuesSurCarte)) {
    ui.zonesVuesSurCarte = [...debloquees];
    return;
  }
  const vues = new Set(ui.zonesVuesSurCarte);
  const nouvelles = debloquees.filter((id) => !vues.has(id));
  if (!nouvelles.length) return;
  ui.zonesVuesSurCarte = [...debloquees];

  const reduit = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (reduit) return;
  nouvelles.forEach((id, rang) => {
    const noeud = graphe.getElementById(id);
    if (!noeud || noeud.empty()) return;
    // Les chemins qui arrivent sur la zone se tracent, puis elle s'allume.
    noeud.connectedEdges().forEach((arete) => {
      if (arete.target().id() !== id) return;
      const opacite = arete.style("opacity");
      arete.style("opacity", 0);
      // Cytoscape n'a pas d'option `delay` dans animate() : elle serait
      // ignoree et le chemin resterait invisible. Le delai passe par delay().
      arete
        .delay(200 + rang * 250)
        .animate({ style: { opacity: opacite } }, { duration: 900 });
    });
    const pulser = (restant) => {
      if (restant <= 0 || graphe !== worldMapGraph) return;
      noeud.style({
        "underlay-color": "#ffd98a",
        "underlay-padding": 12,
        "underlay-opacity": 0.85,
      });
      noeud.animate(
        { style: { "underlay-opacity": 0.1 } },
        { duration: 800, complete: () => pulser(restant - 1) },
      );
    };
    setTimeout(() => pulser(3), 700 + rang * 250);
  });
};

/*
 * Butin d'une zone, classe par build : « Force 2 · Dexterite 1 ».
 *
 * Le libelle et le nombre sont deux noeuds de texte separes : la traduction
 * remplace un noeud entier, et « Force 2 » d'un bloc n'existe dans aucune table.
 */
const butinParBuildMarkup = (biomeId) => {
  const { parStat, total } = affinitesBiome(biomeId);
  if (!total) return "";
  if (!parStat.length) {
    return `<span class="loot-build loot-build--neutre">Pour tous les builds</span>`;
  }
  return parStat
    .map(
      ({ stat, objets }) => `
      <span class="loot-build" style="--loot-color:${STAT_META[stat].accent}">
        ${iconMarkup(getStatIcon(stat), { scale: 1 })}
        <span>${STAT_META[stat].label}</span>
        <b>${objets}</b>
      </span>`,
    )
    .join("");
};

/** Le build que la carte surligne : choix du joueur, sinon celui du heros. */
const getFiltreButin = () => {
  if (filtreButin === undefined) {
    const dominante = getDominantStat(getEffectiveStats());
    filtreButin = STATS_DE_BUILD.includes(dominante) ? dominante : null;
  }
  return filtreButin;
};

/*
 * Filtre « Butin pour » au-dessus de la carte.
 *
 * Reecrit seulement quand son etat change : updateUI() passe ici plusieurs
 * fois par seconde, et un bouton remplace entre l'appui et le relachement de
 * la souris ne recoit jamais son clic.
 */
const renderLootFilter = () => {
  const racine = document.getElementById("map-loot-filter");
  if (!racine) return;
  const actif = getFiltreButin();
  const empreinte = String(actif);
  if (racine.dataset.etat === empreinte) return;
  racine.dataset.etat = empreinte;
  const bouton = (stat, contenu, couleur = "") =>
    `<button type="button" class="loot-filter__btn${stat === actif ? " is-active" : ""}"
      data-build="${stat ?? ""}" aria-pressed="${stat === actif}"
      ${couleur ? `style="--loot-color:${couleur}"` : ""}>${contenu}</button>`;
  racine.innerHTML = `
    <span class="detail-label">Butin pour</span>
    ${bouton(null, "<span>Tous</span>")}
    ${STATS_DE_BUILD.map((stat) =>
      bouton(
        stat,
        `${iconMarkup(getStatIcon(stat), { scale: 1 })}<span>${STAT_META[stat].label}</span>`,
        STAT_META[stat].accent,
      ),
    ).join("")}
  `;
  for (const btn of racine.querySelectorAll("button")) {
    btn.onclick = () => {
      filtreButin = btn.dataset.build || null;
      updateBiomeDisplay();
    };
  }
};

const renderWorldMap = (visibleIds) => {
  const map = document.getElementById("world-map");
  const paths = document.getElementById("world-map-paths");
  if (!map || !paths) return;

  bindMapControls();
  watchMapSize();

  const visibleSet = new Set(visibleIds);
  paths.innerHTML = "";

  if (typeof window.cytoscape === "function") {
    const css = getComputedStyle(document.body);
    const textColor = css.getPropertyValue("--text").trim() || "#2f2418";
    const surfaceStrong =
      css.getPropertyValue("--surface-strong").trim() || "#fffaf1";
    const borderStrong =
      css.getPropertyValue("--border-strong").trim() || "#6f5d3d";
    const success = css.getPropertyValue("--success").trim() || "#607a45";
    const info = css.getPropertyValue("--info").trim() || "#5f7f9f";
    const accent = css.getPropertyValue("--accent").trim() || "#867142";
    const danger = css.getPropertyValue("--danger").trim() || "#b75b3b";
    const bg = css.getPropertyValue("--surface-subtle").trim() || "#191510";
    const elements = [];
    /*
     * Le placement n'est plus saisi a la main : il se calcule. Voir
     * calculerPositionsCarte — rang par plus long chemin, ordre vertical par
     * barycentre. Vingt croisements d'aretes sont tombes a trois.
     */
    const positions = calculerPositionsCarte(visibleIds);
    const niveauJoueur = gameState.stats?.level || 0;
    const butinSurligne = getFiltreButin();
    // Cytoscape dessine dans un canvas : il ne resout pas var(--stat-…).
    const couleurButin =
      (butinSurligne &&
        css.getPropertyValue(`--stat-${butinSurligne}`).trim()) ||
      surfaceStrong;

    visibleIds.forEach((biomeId) => {
      const guide = BIOME_GUIDE[biomeId];
      const isUnlocked = gameState.world.unlockedBiomes.includes(biomeId);
      const place = positions.get(biomeId) || { rang: 0, offset: 0 };
      const danger = getDangerRelatif(biomeId, niveauJoueur);
      elements.push({
        data: {
          id: biomeId,
          label: BIOMES[biomeId]?.name || biomeId,
          band: getBiomePowerBand(biomeId),
          state: isUnlocked ? "unlocked" : "reachable",
          // Place sur la grille ; les pixels sont decides par etalerLaCarte.
          gx: place.x ?? 0,
          gy: place.y ?? 0,
        },
        position: {
          x: (place.x ?? 0) * PAS_CARTE.xMax,
          y: (place.y ?? 0) * PAS_CARTE.yMin,
        },
        classes: [
          isUnlocked ? "unlocked-node" : "reachable-node",
          // Le danger se lit par rapport au personnage : une zone « Extrem »
          // finit par devenir une promenade, et l'inverse est vrai aussi.
          `danger-${danger.cle}`,
          MAIN_BOSS_BIOMES.includes(biomeId) ? "main-node" : "side-node",
          // Boss de la zone vaincu : sceau dore, visible en vue d'ensemble.
          gameState.world.defeatedBosses?.includes(biomeId)
            ? "cleared-node"
            : "",
          biomeId === selectedBiomeId ? "selected-node" : "",
          biomeId === gameState.world.currentBiome ? "current-node" : "",
          // La zone donne du butin pour le build surligne : noeud plein.
          butinSurligne &&
          affinitesBiome(biomeId).parStat.some((p) => p.stat === butinSurligne)
            ? "loot-node"
            : "",
          guide?.wip ? "wip-node" : "",
        ]
          .filter(Boolean)
          .join(" "),
      });

      (BIOMES[biomeId]?.unlocks || []).forEach((nextId) => {
        if (!visibleSet.has(nextId) || !BIOME_GUIDE[nextId]) return;
        elements.push({
          data: {
            id: `${biomeId}->${nextId}`,
            source: biomeId,
            target: nextId,
          },
          // Une arete appartient a la trame quand ses deux extremites en sont.
          classes:
            MAIN_BOSS_BIOMES.includes(biomeId) &&
            MAIN_BOSS_BIOMES.includes(nextId)
              ? "main-edge"
              : "side-edge",
        });
      });
    });

    /*
     * updateUI() passe ici plusieurs fois par seconde en combat, carte masquee
     * comprise. Detruire et reconstruire le graphe a chaque fois coutait une
     * instance Cytoscape par seconde pour un dessin identique. On ne
     * reconstruit que si ce qui se DESSINE a change : noeuds, aretes, classes.
     */
    const empreinte = JSON.stringify([
      butinSurligne,
      elements.map((e) => [e.data.id, e.data.label, e.classes, e.position]),
    ]);
    if (worldMapGraph && empreinte === empreinteCarte) return;
    empreinteCarte = empreinte;

    if (worldMapGraph) {
      worldMapGraph.destroy();
      worldMapGraph = null;
    }
    laisserDefilerSurLaCarte();

    const currentGraph = window.cytoscape({
      container: map,
      elements,
      layout: {
        name: "preset",
        fit: false,
        padding: 80,
        animate: false,
      },
      userZoomingEnabled: true,
      userPanningEnabled: true,
      boxSelectionEnabled: false,
      autoungrabify: true,
      wheelSensitivity: 0.16,
      style: [
        {
          selector: "node",
          style: {
            width: 22,
            height: 22,
            label: "data(label)",
            "font-family": "Spectral",
            "font-size": 10,
            color: textColor,
            "text-wrap": "wrap",
            "text-max-width": 110,
            "text-valign": "bottom",
            "text-margin-y": 8,
            "background-color": surfaceStrong,
            "border-width": 2,
            "border-color": borderStrong,
            "overlay-opacity": 0,
            // Fond derriere le texte : sur une carte dense les libelles
            // passaient par-dessus les aretes et devenaient illisibles.
            "text-background-color": bg,
            "text-background-opacity": 0.78,
            "text-background-padding": 3,
            "text-background-shape": "roundrectangle",
            // En vue d'ensemble, 34 libelles se chevauchent et rendent la
            // carte illisible. Cytoscape les masque en dessous de cette taille
            // rendue : ils reapparaissent au zoom, ou l'on a la place.
            "min-zoomed-font-size": 11,
          },
        },
        {
          // Contenu en chantier : present mais visiblement en retrait.
          selector: ".wip-node",
          style: {
            opacity: 0.4,
            "border-style": "dashed",
          },
        },
        {
          selector: ".cleared-node",
          style: {
            "border-color": "#e9c878",
            "border-width": 4,
            "underlay-color": "#e9c878",
            "underlay-opacity": 0.28,
            "underlay-padding": 7,
            "underlay-shape": "ellipse",
          },
        },
        {
          // La zone courante et la zone selectionnee gardent leur libelle en
          // vue d'ensemble : leur police est assez grande pour passer le seuil.
          selector: ".current-node",
          style: {
            // Zone courante : anneau d'accent, nettement plus grosse. En vue
            // d'ensemble le texte est illisible quel que soit le seuil (a 0.36
            // de zoom, une police de 12 rend 4px) : ce sont la taille et la
            // couleur qui portent l'information, pas le libelle.
            width: 30,
            height: 30,
            // "border-color" et "border-width" etaient declares deux fois dans
            // cet objet. Les premieres valeurs etaient mortes : en JavaScript
            // la derniere occurrence gagne, l'anneau faisait donc bien 5 et non
            // 4. Le rendu est inchange, seules les lignes sans effet partent.
            "border-color": accent,
            "border-width": 5,
            "font-size": 12,
            color: accent,
          },
        },
        {
          selector: "edge",
          style: {
            width: 2,
            "line-style": "dashed",
            "line-dash-pattern": [8, 5],
            "line-color": borderStrong,
            "target-arrow-shape": "none",
            "curve-style": "bezier",
            opacity: 0.9,
          },
        },
        {
          /*
           * La trame principale se lit d'un coup d'oeil.
           *
           * Les cinquante aretes avaient toutes la meme apparence : rien ne
           * distinguait la route qui fait avancer la campagne des dix-huit
           * branches optionnelles. Trait plein, plus epais, couleur d'accent.
           */
          selector: ".main-edge",
          style: {
            width: 4,
            "line-style": "solid",
            "line-color": accent,
            opacity: 1,
          },
        },
        {
          // Les branches annexes s'effacent au profit de la trame.
          selector: ".side-edge",
          style: {
            width: 2,
            opacity: 0.55,
          },
        },
        {
          // Une etape de la trame est plus grosse qu'une zone facultative.
          selector: ".main-node",
          style: {
            width: 26,
            height: 26,
          },
        },
        {
          selector: ".side-node",
          style: {
            width: 18,
            height: 18,
          },
        },
        /*
         * Danger RELATIF au personnage.
         *
         * L'etiquette fixe du biome ne bougeait jamais : une zone « Extrem »
         * le restait soixante niveaux plus tard. La couleur suit desormais
         * l'ecart entre le niveau du joueur et la bande recommandee, donc la
         * carte se repeint au fur et a mesure qu'on monte. Voir
         * getDangerRelatif.
         */
        {
          selector: ".danger-suicidaire",
          style: { "background-color": danger, "border-color": danger },
        },
        {
          selector: ".danger-mortel",
          style: {
            "background-color": surfaceStrong,
            "border-color": danger,
            "border-width": 3,
          },
        },
        {
          selector: ".danger-dangereux",
          style: { "border-color": accent, "border-width": 3 },
        },
        {
          selector: ".danger-mesure",
          style: { "border-color": info },
        },
        {
          selector: ".danger-promenade",
          style: {
            "border-color": success,
            opacity: 0.6,
          },
        },
        {
          selector: ".unlocked-node",
          style: {
            "border-color": success,
            "background-color": surfaceStrong,
          },
        },
        {
          selector: ".reachable-node",
          style: {
            "border-color": info,
            "background-color": surfaceStrong,
          },
        },
        {
          selector: ".selected-node",
          style: {
            width: 34,
            height: 34,
            "border-color": danger,
            "border-width": 4,
            "background-color": surfaceStrong,
            "z-index": 999,
          },
        },
        {
          // Apres .selected-node : la selection garde sa taille et son
          // contour, mais le remplissage dit toujours « butin pour vous ».
          selector: ".loot-node",
          style: { "background-color": couleurButin },
        },
        {
          selector: ".selected-node[label]",
          style: {
            "font-size": 13,
            color: danger,
          },
        },
      ],
    });
    worldMapGraph = currentGraph;
    // Poignee de debogage : sans elle, impossible d'inspecter les styles
    // appliques depuis la console.
    window.__eldenChillMap = currentGraph;

    currentGraph.off("tap");
    currentGraph.on("tap", "node", (event) => {
      const biomeId = event.target.id();
      selectedBiomeId = biomeId;
      ensureUiState().selectedBiomeId = biomeId;
      saveGame();
      updateBiomeDisplay();
    });

    // Vue d'ensemble par defaut. L'ancienne version centrait sur la zone
    // selectionnee avec un zoom fixe : sur 34 biomes, on ne voyait que deux ou
    // trois noeuds et la carte paraissait vide.
    requestAnimationFrame(() => {
      if (!currentGraph || currentGraph !== worldMapGraph) return;
      frameMap(currentGraph);
      revelerNouvellesZones(currentGraph);
    });

    return;
  }

  map.innerHTML = "";
};

/*
 * Les traits sont affiches ici, et c'est indispensable : un trait modifie les
 * regles pendant toute l'expedition (soins coupes, esquive annulee, ennemis qui
 * s'emballent). Une regle qu'on subit sans pouvoir la lire avant de partir est
 * une mauvaise surprise, pas une mecanique.
 */
const renderBiomeDetail = (biomeId) => {
  const card = document.getElementById("biome-detail-card");
  if (!card || !biomeId) return;

  const biome = BIOMES[biomeId];
  const guide = BIOME_GUIDE[biomeId];
  const isUnlocked = gameState.world.unlockedBiomes.includes(biomeId);
  const traits = (BIOMES[biomeId]?.traits || [])
    .map(getBiomeTrait)
    .filter(Boolean);
  /*
   * Tout le butin, pas les trois premiers : c'est pour lui qu'on choisit une
   * zone. Chaque objet porte l'icone du build qu'il sert.
   */
  const butin = (LOOT_TABLES[biomeId] || [])
    .filter((loot) => ITEMS[loot.id])
    .map(
      (loot) => `
      <li class="loot-list__item">
        <span>${ITEMS[loot.id].name}</span>
        <span class="loot-list__stats">${affinitesObjet(loot.id)
          .map((stat) =>
            iconMarkup(getStatIcon(stat), {
              scale: 1,
              label: STAT_META[stat].label,
            }),
          )
          .join("")}</span>
      </li>`,
    )
    .join("");
  const nextBiomes = (biome.unlocks || [])
    .map((nextId) => BIOMES[nextId]?.name)
    .filter(Boolean);
  const monsters = (biome.monsters || [])
    .map((monsterId) => MONSTERS[monsterId]?.name)
    .filter(Boolean)
    .slice(0, 3);
  const rares = (biome.rareMonsters || [])
    .map((monsterId) => MONSTERS[monsterId]?.name)
    .filter(Boolean)
    .slice(0, 2);
  const bossName = MONSTERS[biome.boss]?.name || "Inconnu";

  card.innerHTML = `
    <div class="biome-detail-header">
      <div>
        <p class="detail-kicker">${guide?.chapter || "Zone"} · ${guide?.region || "Inconnu"}</p>
        <h4>${biome.name}</h4>
      </div>
      <span class="danger-badge danger-${getDangerRelatif(biomeId, gameState.stats?.level || 0).cle}">${echapperHtml(getDangerRelatif(biomeId, gameState.stats?.level || 0).libelle)}</span>
    </div>
    <p class="biome-focus">${guide?.focus || "Aucune recommandation disponible."}</p>
    <div class="biome-detail-actions">
      <button id="start-selected-biome" ${!isUnlocked || gameState.world.isExploring ? "disabled" : ""}>
        ${isUnlocked ? "Partir en expédition" : "Zone pas encore débloquée"}
      </button>
      <span class="detail-path-role">${guide?.pathRole || ""}</span>
    </div>
    <div class="detail-block loot-block">
      <span class="detail-label">Butin · sert les builds</span>
      ${
        butin
          ? `<div class="loot-builds">${butinParBuildMarkup(biomeId)}</div>
             <ul class="loot-list">${butin}</ul>`
          : "<strong>Butin spécial inconnu</strong>"
      }
    </div>
    <div class="biome-detail-grid">
      <div class="detail-block">
        <span class="detail-label">Puissance attendue</span>
        <strong>${getBiomePowerBand(biomeId)}</strong>
      </div>
      <div class="detail-block">
        <span class="detail-label">Boss</span>
        <strong>${bossName}</strong>
      </div>
      <div class="detail-block">
        <span class="detail-label">Menaces</span>
        <strong>${monsters.join(", ") || "???"}</strong>
      </div>
      <div class="detail-block">
        <span class="detail-label">Rares</span>
        <strong>${rares.join(", ") || "Aucun repère"}</strong>
      </div>
      <div class="detail-block">
        <span class="detail-label">Afflictions</span>
        <strong>${describeHazards(biomeId)}</strong>
      </div>
      <div class="detail-block">
        <span class="detail-label">Après la victoire</span>
        <strong>${nextBiomes.join(", ") || "Cul-de-sac rentable"}</strong>
      </div>
    </div>
    ${traits
      .map(
        (t) => `
      <div class="biome-trait">
        <span class="biome-trait__label">Règle de la zone</span>
        <strong>${t.name}</strong>
        <p>${t.detail}</p>
      </div>`,
      )
      .join("")}
  `;

  const startButton = document.getElementById("start-selected-biome");
  if (startButton && isUnlocked) {
    startButton.onclick = () => startExploration(biomeId);
  }
};

const updateBiomeDisplay = () => {
  selectedBiomeId = ensureUiState().selectedBiomeId || selectedBiomeId;
  const visibleIds = getKnownBiomeIds();
  if (!selectedBiomeId || !visibleIds.includes(selectedBiomeId)) {
    selectedBiomeId = getSuggestedBiomeId();
    ensureUiState().selectedBiomeId = selectedBiomeId;
  }

  renderHeroPanel();
  renderLootFilter();
  renderWorldMap(visibleIds);
  renderBiomeDetail(selectedBiomeId);
  renderBiomeShortcuts(visibleIds);
  renderHubFocus();
  renderHubTodo();
  renderEndgamePanel();
  updateAutomationDisplay();
};

const renderPreparationDisplay = () => {
  const blessingsRoot = document.getElementById("blessings-list");
  const consumablesRoot = document.getElementById("consumables-list");
  if (!blessingsRoot || !consumablesRoot) return;

  blessingsRoot.innerHTML = "";
  consumablesRoot.innerHTML = "";

  const createEmptyPrepOption = ({
    title,
    description,
    details,
    active,
    onClick,
  }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "prep-option prep-option-empty";
    btn.classList.toggle("is-active", active);
    btn.innerHTML = `
      <strong>${title}</strong>
      <span>${description}</span>
      <small>${details}</small>
    `;
    btn.onclick = onClick;
    return btn;
  };

  blessingsRoot.appendChild(
    createEmptyPrepOption({
      title: "Aucune bénédiction",
      description:
        "Partir sans grâce active et compter uniquement sur le build.",
      details: "Aucun bonus temporaire n'est appliqué pour cette expédition.",
      active: !gameState.preparation?.selectedBlessingId,
      onClick: () => selectBlessing(null),
    }),
  );

  consumablesRoot.appendChild(
    createEmptyPrepOption({
      title: "Aucun atout",
      description: "Conserver ses outils et partir sans atout d'expédition.",
      details: "Aucun modificateur d'expédition n'est applique au départ.",
      active: !gameState.preparation?.selectedConsumableId,
      onClick: () => selectPreparationConsumable(null),
    }),
  );

  const unlockedBlessings = new Set(
    gameState.preparation?.unlockedBlessings || [],
  );
  const unlockedConsumables = new Set(
    gameState.preparation?.unlockedConsumables || [],
  );

  Object.values(BLESSINGS)
    .filter((blessing) => unlockedBlessings.has(blessing.id))
    .forEach((blessing) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "prep-option";
      btn.classList.toggle(
        "is-active",
        gameState.preparation?.selectedBlessingId === blessing.id,
      );
      btn.innerHTML = `
      <strong>${blessing.name}</strong>
      <span>${blessing.description}</span>
      <small>${blessing.detailedDescription || ""}</small>
    `;
      btn.onclick = () => selectBlessing(blessing.id);
      blessingsRoot.appendChild(btn);
    });

  Object.values(PREP_CONSUMABLES)
    .filter((consumable) => unlockedConsumables.has(consumable.id))
    .forEach((consumable) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "prep-option";
      btn.classList.toggle(
        "is-active",
        gameState.preparation?.selectedConsumableId === consumable.id,
      );
      btn.innerHTML = `
      <strong>${consumable.name}</strong>
      <span>${consumable.description}</span>
      <small>${consumable.detailedDescription || ""}</small>
    `;
      btn.onclick = () => selectPreparationConsumable(consumable.id);
      consumablesRoot.appendChild(btn);
    });
};

window.setJournalFilter = (value) => {
  if (!gameState.journal) return;
  gameState.journal.filter = value;
  updateJournalDisplay();
  saveGame();
};

const updateJournalDisplay = () => {
  const root = document.getElementById("journal-entries");
  const filterEl = document.getElementById("journal-filter-kind");
  if (!root) return;
  const filterValue = gameState.journal?.filter || "all";
  if (filterEl) filterEl.value = filterValue;
  const entries = (gameState.journal?.entries || [])
    .filter((entry) => entry.runId === runtimeState.currentCombatSession)
    .filter((entry) => filterValue === "all" || entry.kind === filterValue);

  root.innerHTML = entries.length
    ? entries
        .map(
          (entry) => `
            <article class="journal-entry">
              <div class="journal-entry-head">
                <strong>${entry.title}</strong>
                <span>${BIOMES[entry.biomeId]?.name || "Monde"}</span>
              </div>
              <p>${entry.text}</p>
            </article>
          `,
        )
        .join("")
    : `<p class="journal-empty">Le journal s'écrira au fil de la prochaine expédition.</p>`;
};

/*
 * Codex.
 *
 * Cinq collections, une seule a l'ecran : l'onglet porte le compte (« 3 / 131 »),
 * si bien que la barre d'onglets est aussi le resume de la progression. Avant,
 * cinq panneaux s'empilaient, chacun avec son ascenseur dans une page qui
 * defilait deja, et rien ne disait combien il restait a decouvrir.
 *
 * Boss, monstres et panoplies montrent TOUT, l'inconnu en silhouette : on voit
 * ce qui manque. Zones et evenements ne listent que le connu, avec leur compte.
 */
const zoneDuMonstre = (() => {
  let cache = null;
  return (monstreId) => {
    if (!cache) {
      cache = new Map();
      BIOME_ORDER.forEach((biomeId) => {
        const biome = BIOMES[biomeId];
        if (!biome) return;
        const ids = [
          ...(biome.monsters || []),
          ...(biome.rareMonsters || []),
          biome.boss,
        ];
        for (const id of ids) {
          if (id && !cache.has(id)) cache.set(id, biomeId);
        }
      });
    }
    return cache.get(monstreId);
  };
})();

/**
 * Les creatures d'une galerie, dans l'ordre de la campagne. Deux entrees
 * partagent parfois un nom (deux phases d'un boss, trois « Soldat d'Exil ») :
 * une seule carte par nom, rencontree si l'une d'elles l'est.
 */
const listeCreaturesCodex = (() => {
  const cache = new Map();
  return (boss) => {
    if (cache.has(boss)) return cache.get(boss);
    const parNom = new Map();
    Object.entries(MONSTERS).forEach(([id, monstre]) => {
      if (Boolean(monstre.isBoss) !== boss) return;
      const entree = parNom.get(monstre.name);
      if (entree) entree.ids.push(id);
      else parNom.set(monstre.name, { id, name: monstre.name, ids: [id] });
    });
    const rang = (entree) => {
      const zone = entree.ids.map(zoneDuMonstre).find(Boolean);
      const i = zone ? BIOME_ORDER.indexOf(zone) : -1;
      return i < 0 ? BIOME_ORDER.length : i;
    };
    const liste = [...parNom.values()].sort((a, b) => rang(a) - rang(b));
    cache.set(boss, liste);
    return liste;
  };
})();

const dessinerCreatureCodex = async (canvas, monstreId) => {
  const visual = getMonsterVisual(monstreId);
  try {
    const planche = await getTintedSheet(
      visual.archetype,
      visual.tint,
      TINTS[visual.tint],
    );
    const cellule = getMonsterCell(visual.archetype);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      planche,
      0,
      0,
      cellule,
      cellule,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  } catch {
    // Planche introuvable : la carte reste sans image, le nom suffit.
  }
};

const creaturesVues = (boss) =>
  (boss ? gameState.codex?.bossesSeen : gameState.codex?.monstersSeen) || {};

const estCreatureVue = (entree, vus) => entree.ids.some((id) => vus[id]);

const carteCreatureCodex = (entree, vus) => {
  const vu = estCreatureVue(entree, vus);
  const idVu = entree.ids.find((id) => vus[id]) || entree.id;
  const monstre = MONSTERS[idVu];
  const zone = vu
    ? BIOMES[vus[idVu]?.biomeId]?.name || "Zone inconnue"
    : "Non rencontré";
  const etiquette = vu && monstre?.isRare ? "Élite" : "";
  const victoires = vu && monstre?.isBoss ? victoiresSurBoss(entree.ids) : 0;
  return `
    <article class="codex-boss ${vu ? "is-seen" : "is-unknown"}" data-creature="${entree.id}">
      <canvas class="codex-boss__sprite" width="96" height="96" aria-hidden="true"></canvas>
      <strong class="codex-boss__name">${vu ? echapperHtml(entree.name) : "???"}</strong>
      <span class="codex-boss__zone">${echapperHtml(zone)}</span>
      ${
        vu
          ? `<span class="codex-boss__stats">PV ${formatNumber(monstre.hp)} · Attaque ${formatNumber(monstre.atk)}</span>`
          : ""
      }
      ${victoires ? `<span class="codex-boss__stats">Vaincu ${formatNumber(victoires)} fois</span>` : ""}
      ${etiquette ? `<span class="codex-boss__elite">${etiquette}</span>` : ""}
    </article>`;
};

/** Victoires sur un boss : la somme des zones qu'il garde. */
const victoiresSurBoss = (ids) =>
  zonesDuCodex()
    .filter((biomeId) => ids.includes(BIOMES[biomeId].boss))
    .reduce((somme, biomeId) => somme + getVictoiresZone(biomeId), 0);

const totalVictoires = () =>
  zonesDuCodex().reduce((somme, id) => somme + getVictoiresZone(id), 0);

const renderGalerieCodex = (root, boss) => {
  const vus = creaturesVues(boss);
  const liste = listeCreaturesCodex(boss);
  root.innerHTML = `<div class="codex-boss-grid">${liste
    .map((entree) => carteCreatureCodex(entree, vus))
    .join("")}</div>`;
  root.querySelectorAll(".codex-boss").forEach((carte) => {
    dessinerCreatureCodex(
      carte.querySelector("canvas"),
      carte.dataset.creature,
    );
  });
  if (boss) revelerNouveauxBoss(root, liste, vus);
};

/** Un boss rencontre depuis la derniere visite se revele sous les yeux. */
const revelerNouveauxBoss = (root, liste, vus) => {
  const ui = ensureUiState();
  const vusMaintenant = liste
    .filter((entree) => estCreatureVue(entree, vus))
    .map((entree) => entree.id);
  const deja = new Set(ui.bossRevelesCodex || vusMaintenant);
  ui.bossRevelesCodex = vusMaintenant;
  vusMaintenant
    .filter((id) => !deja.has(id))
    .forEach((id, rang) => {
      const carte = root.querySelector(`.codex-boss[data-creature="${id}"]`);
      if (!carte) return;
      carte.style.animationDelay = `${rang * 180}ms`;
      carte.classList.add("is-revealing");
      retirerApresAnimation(carte, "is-revealing");
    });
};

const piecesDePanoplie = (() => {
  let cache = null;
  return (setId) => {
    if (!cache) {
      cache = new Map();
      Object.entries(ITEMS).forEach(([id, item]) => {
        if (!item.set) return;
        if (!cache.has(item.set)) cache.set(item.set, []);
        cache.get(item.set).push(id);
      });
    }
    return cache.get(setId) || [];
  };
})();

const renderPanopliesCodex = (root) => {
  const vues = gameState.codex?.setsSeen || {};
  const possedes = new Set(gameState.inventory.map((item) => item.id));
  const ids = Object.keys(ITEM_SETS).sort(
    (a, b) => Number(Boolean(vues[b])) - Number(Boolean(vues[a])),
  );
  root.innerHTML = `<div class="codex-panoplies">${ids
    .map((setId) => {
      if (!vues[setId]) {
        return `
          <article class="codex-panoplie is-unknown">
            <strong class="codex-panoplie__nom">???</strong>
            <p class="codex-panoplie__vide">Panoplie non identifiée.</p>
          </article>`;
      }
      const set = ITEM_SETS[setId];
      const pieces = piecesDePanoplie(setId)
        .map((id) => {
          const tenu = possedes.has(id);
          return `
            <li class="codex-piece ${tenu ? "est-possedee" : ""}">
              ${iconMarkup(getItemIcon(id), { scale: 2, frame: "item-icon", label: ITEMS[id].name })}
              <span>${echapperHtml(ITEMS[id].name)}</span>
            </li>`;
        })
        .join("");
      const bonus = Object.entries(set.bonuses || {})
        .map(
          ([palier, effet]) => `
            <li><strong>${palier} pièces</strong> ${effet.desc || ""}</li>`,
        )
        .join("");
      return `
        <article class="codex-panoplie">
          <strong class="codex-panoplie__nom">${echapperHtml(set.name)}</strong>
          <ul class="codex-panoplie__pieces">${pieces}</ul>
          <ul class="codex-panoplie__bonus">${bonus}</ul>
        </article>`;
    })
    .join("")}</div>`;
};

const zonesDuCodex = () =>
  BIOME_ORDER.filter((id) => BIOMES[id] && !BIOMES[id].isTrial);

const renderZonesCodex = (root) => {
  const nettoyees = gameState.codex?.biomesCleared || {};
  const lignes = zonesDuCodex().filter((id) => nettoyees[id]);
  if (!lignes.length) {
    root.innerHTML = `<p class="codex-empty">Aucune zone entièrement nettoyée pour le moment.</p>`;
    return;
  }
  root.innerHTML = `<div class="codex-fiches">${lignes
    .map((biomeId) => {
      const biome = BIOMES[biomeId];
      const boss = MONSTERS[biome.boss]?.name;
      return `
        <article class="codex-fiche">
          <strong>${echapperHtml(biome.name)}</strong>
          <dl>
            <div><dt>Puissance</dt><dd>${getBiomePowerBand(biomeId)}</dd></div>
            <div><dt>Afflictions</dt><dd>${describeHazards(biomeId)}</dd></div>
            ${boss ? `<div><dt>Boss</dt><dd>${echapperHtml(boss)}</dd></div>` : ""}
            <div><dt>Victoires</dt><dd>${formatNumber(getVictoiresZone(biomeId))}</dd></div>
          </dl>
        </article>`;
    })
    .join("")}</div>`;
};

/** Le genre d'un evenement, dit en clair. La cle interne s'affichait telle quelle. */
const GENRE_EVENEMENT = {
  gain: "Aubaine",
  grace: "Faveur",
  danger: "Menace",
  route: "Détour",
};

const renderEvenementsCodex = (root) => {
  const vus = gameState.codex?.eventsSeen || {};
  const ids = Object.keys(vus).filter((id) => EVENT_DEFS[id]);
  if (!ids.length) {
    root.innerHTML = `<p class="codex-empty">Aucun événement noté pour le moment.</p>`;
    return;
  }
  root.innerHTML = `<div class="codex-fiches">${ids
    .map((id) => {
      const ton = TON_PAR_GENRE[EVENT_DEFS[id].kind] || "route";
      return `
        <article class="codex-fiche codex-fiche--evenement" data-tone="${ton}">
          <strong>${echapperHtml(EVENT_DEFS[id].title)}</strong>
          <dl>
            <div><dt>Genre</dt><dd>${GENRE_EVENEMENT[ton]}</dd></div>
            <div><dt>Première fois</dt><dd>${echapperHtml(BIOMES[vus[id].biomeId]?.name || "Zone inconnue")}</dd></div>
          </dl>
        </article>`;
    })
    .join("")}</div>`;
};

const compterVues = (boss) => {
  const vus = creaturesVues(boss);
  const liste = listeCreaturesCodex(boss);
  return [liste.filter((e) => estCreatureVue(e, vus)).length, liste.length];
};

/** Les onglets, dans l'ordre. `compte` renvoie [connus, total]. */
const ONGLETS_CODEX = [
  {
    cle: "boss",
    nom: "Boss",
    phrase:
      "Les grands murs de la campagne. Une silhouette = pas encore croisé.",
    compte: () => compterVues(true),
    rendre: (root) => renderGalerieCodex(root, true),
  },
  {
    cle: "monstres",
    nom: "Monstres",
    phrase: "Tout ce qui se bat dans les zones, dans l'ordre de la campagne.",
    compte: () => compterVues(false),
    rendre: (root) => renderGalerieCodex(root, false),
  },
  {
    cle: "panoplies",
    nom: "Panoplies",
    phrase: "Une panoplie se révèle dès que vous trouvez l'une de ses pièces.",
    compte: () => [
      Object.keys(gameState.codex?.setsSeen || {}).filter((id) => ITEM_SETS[id])
        .length,
      Object.keys(ITEM_SETS).length,
    ],
    rendre: renderPanopliesCodex,
  },
  {
    cle: "zones",
    nom: "Zones",
    phrase: "Les zones dont le boss est tombé.",
    compte: () => {
      const nettoyees = gameState.codex?.biomesCleared || {};
      const zones = zonesDuCodex();
      return [zones.filter((id) => nettoyees[id]).length, zones.length];
    },
    rendre: renderZonesCodex,
  },
  {
    cle: "evenements",
    nom: "Événements",
    phrase: "Ce qui peut survenir entre deux combats.",
    compte: () => [
      Object.keys(gameState.codex?.eventsSeen || {}).filter(
        (id) => EVENT_DEFS[id],
      ).length,
      Object.keys(EVENT_DEFS).length,
    ],
    rendre: renderEvenementsCodex,
  },
];

window.setCodexOnglet = (cle) => {
  ensureUiState().codexOnglet = cle;
  updateCodexDisplay();
};

const updateCodexDisplay = () => {
  syncCodexFromInventory();
  /*
   * Rien a dessiner tant que le Codex n'est pas a l'ecran.
   *
   * updateUI() passe ici a chaque rafraichissement, et le rendu chargeait la
   * planche de chaque boss : 43 images et 3 Mo telecharges au demarrage pour
   * un ecran qu'un nouveau joueur ne peut meme pas ouvrir. navigateTo()
   * redessine a l'ouverture.
   */
  const ui = ensureUiState();
  if (ui.currentScreen !== "codex") return;
  const barre = document.getElementById("codex-onglets");
  const contenu = document.getElementById("codex-contenu");
  if (!barre || !contenu) return;

  const actif =
    ONGLETS_CODEX.find((onglet) => onglet.cle === ui.codexOnglet) ||
    ONGLETS_CODEX[0];
  const comptes = ONGLETS_CODEX.map((onglet) => onglet.compte());

  /*
   * On ne redessine que si quelque chose a change : updateUI() repasse ici
   * plusieurs fois par seconde, et reconstruire la galerie ferait clignoter
   * une centaine de canvas.
   */
  const empreinte = JSON.stringify([
    actif.cle,
    comptes,
    actif.cle === "panoplies" ? gameState.inventory.map((i) => i.id) : 0,
    // Le compteur monte sans qu'aucune collection ne grandisse.
    actif.cle === "boss" || actif.cle === "zones" ? totalVictoires() : 0,
  ]);
  if (contenu.dataset.empreinte === empreinte) return;
  contenu.dataset.empreinte = empreinte;

  barre.innerHTML = ONGLETS_CODEX.map((onglet, i) => {
    const [connus, total] = comptes[i];
    const choisi = onglet.cle === actif.cle;
    return `
      <button type="button" role="tab" class="codex-onglet" aria-selected="${choisi}" onclick="setCodexOnglet('${onglet.cle}')">
        <span class="codex-onglet__nom">${onglet.nom}</span>
        <span class="codex-onglet__compte"><strong>${connus}</strong> / ${total}</span>
        <span class="codex-onglet__jauge"><span style="width: ${total ? Math.round((connus / total) * 100) : 0}%"></span></span>
      </button>`;
  }).join("");

  contenu.innerHTML = `<p class="codex-phrase">${actif.phrase}</p><div class="codex-corps"></div>`;
  actif.rendre(contenu.querySelector(".codex-corps"));
};

const updateCombatPresentation = () => {
  const playerName = document.getElementById("player-lane-name");
  const playerMeta = document.getElementById("player-lane-meta");
  const enemyName = document.getElementById("enemy-name");
  const enemyMeta = document.getElementById("enemy-lane-meta");
  if (!playerName || !enemyName) return;

  const eff = getEffectiveStats();
  const currentBiome = BIOMES[gameState.world.currentBiome];
  /*
   * Le premier ennemi VIVANT, comme le sprite et la barre de vie.
   *
   * En lisant currentEnemyGroup[0] la carte annonçait le nom d'une creature
   * deja morte pendant que le sprite montrait la suivante.
   */
  const groupe = runtimeState.currentEnemyGroup || [];
  const currentEnemy = groupe.find((e) => e.hp > 0) || groupe[0];

  playerName.innerText = "Sans-éclat";
  if (playerMeta) {
    /*
     * Arrondies a l'affichage : un objet en pourcentage laisse une armure a
     * 173.70000000000002, que la ligne ecrivait telle quelle.
     */
    playerMeta.innerText = `FOR ${Math.round(eff.strength)} · VIG ${Math.round(eff.vigor)} · ARM ${Math.round(eff.armor)}`;
  }

  if (!currentEnemy) {
    enemyName.innerText = "Aucune menace";
    if (enemyMeta) enemyMeta.innerText = "Le champ de bataille se calme.";
    return;
  }

  const enemyCount = groupe.length;
  const prefix = currentEnemy.isBoss
    ? "Boss"
    : currentEnemy.isRare
      ? "Rare"
      : enemyCount > 1
        ? `Groupe x${enemyCount}`
        : "Standard";

  enemyName.innerText = currentEnemy.name;
  if (enemyMeta) {
    enemyMeta.innerText = `${prefix} · ATK ${Math.round(currentEnemy.atk)}${currentEnemy.armor ? ` · ARM ${Math.round(currentEnemy.armor)}` : ""}`;
  }
};

const updateEnemyIntentDisplay = () => {
  const label = document.getElementById("enemy-intent-label");
  if (!label) return;
  // La severite se pose desormais sur la lane de l'ennemi : le panneau dedie
  // a ete fusionne dedans.
  const panel = label.closest(".combat-lane") || label;

  const groupe = runtimeState.currentEnemyGroup || [];
  const enemy = groupe.find((e) => e.hp > 0) || groupe[0];

  /*
   * Plus personne en face : on efface la ligne.
   *
   * Elle gardait sinon la derniere intention affichee, et la lane annonçait
   * "Aucune menace" tout en promettant une "Attaque directe · Elite".
   */
  if (!enemy || enemy.hp <= 0) {
    panel.classList.remove(
      "intent-boss",
      "intent-elite",
      "intent-heavy",
      "intent-normal",
    );
    label.innerText = "";
    const tenue = document.getElementById("player-lane-intent");
    if (tenue) tenue.innerText = "";
    return;
  }

  const intent = runtimeState.enemyIntent || buildEnemyIntent(enemy);
  panel.classList.remove(
    "intent-boss",
    "intent-elite",
    "intent-heavy",
    "intent-normal",
  );

  if (!intent) {
    panel.classList.add("intent-normal");
    label.innerText = "Analyse en cours";
    return;
  }

  panel.classList.add(`intent-${intent.severity || "normal"}`);
  /*
   * Intitule et precisions sur UNE ligne.
   *
   * Ils occupaient deux lignes, ce qui donnait cinq rangees a la lane de
   * l'ennemi contre trois au joueur : les barres de vie ne s'alignaient plus.
   */
  /*
   * Les comportements de seconde phase passent AVANT l'intention.
   *
   * L'intention decrit le prochain coup ; les comportements decrivent ce que
   * le boss est devenu, et c'est ce qui explique pourquoi le combat s'est mis
   * a mal tourner. Un joueur qui revient devant son ecran doit pouvoir le lire
   * sans avoir vu passer la ligne de journal du franchissement.
   */
  const issue = pronostiquer(
    {
      pv: runtimeState.playerCurrentHp,
      force: getEffectiveStats().strength,
      armure: getEffectiveStats().armor,
    },
    runtimeState.currentEnemyGroup,
  );
  /*
   * Ce que l'ennemi va faire, puis ce qu'il reste a lui faire. L'ancien
   * troisieme terme (« Escarmouche », « Elite », « Boss ») repetait la ligne
   * du dessus, et le quatrieme repetait l'alteration deja nommee par le
   * premier.
   */
  label.innerText = [
    // Le pronostic d'abord : sur telephone la ligne est tronquee, et c'est
    // lui qui sert a decider.
    issue
      ? `≈ ${issue.coupsAPorter} coup${issue.coupsAPorter > 1 ? "s" : ""} à porter`
      : null,
    ...libellesDePhase(enemy),
    intent.label,
  ]
    .filter(Boolean)
    .join(" · ");

  // La rangee du joueur, restee vide par symetrie, porte son pronostic.
  const tenue = document.getElementById("player-lane-intent");
  if (tenue) {
    tenue.innerText = issue
      ? `Vous tenez ≈ ${issue.coupsEncaissables} coup${issue.coupsEncaissables > 1 ? "s" : ""}`
      : "";
    tenue.classList.toggle("is-critique", !!issue?.critique);
  }
};

let currentInventoryFilter = "Tous";
let currentInventorySearch = "";
const TYPE_PAR_EMPLACEMENT = Object.freeze({
  weapon: "Arme",
  armor: "Armure",
  accessory: "Accessoire",
});

const RARETE_EN_CLAIR = Object.freeze({
  commun: "Commun",
  rare: "Rare",
  legendaire: "Légendaire",
  relique: "Relique",
});

const NIVEAU_MAX_OBJET = 10;

/**
 * Objets qui feraient mieux que ceux portes, par identifiant.
 *
 * Calcule seulement quand l'inventaire est a l'ecran : chaque candidat coute
 * un getEffectiveStats, et updateUI passe ici plusieurs fois par seconde.
 */
const gainsDesMeilleursObjets = () => {
  if (ensureUiState().currentScreen !== "inventory") return new Map();
  return new Map(objetsMeilleurs().map((o) => [o.id, o.ecarts.gain]));
};

const marquerFiltreActif = () => {
  for (const bouton of document.querySelectorAll(
    "#filter-buttons [data-filtre]",
  )) {
    bouton.setAttribute(
      "aria-pressed",
      bouton.dataset.filtre === currentInventoryFilter ? "true" : "false",
    );
  }
};

let lastInventorySnapshot = "";
/*
 * Une phrase entiere par statistique, et non un gabarit a deux trous : la
 * traduction remplace des textes complets, et un nom de statistique glisse
 * dans un trou resterait en francais.
 */
const CONDITION_EN_CLAIR = {
  vigor: (n) => `Requiert ${n} de Vigueur`,
  strength: (n) => `Requiert ${n} de Force`,
  dexterity: (n) => `Requiert ${n} de Dextérité`,
  intelligence: (n) => `Requiert ${n} d'Intelligence`,
  critChance: (n) => `Requiert ${Math.round(n * 100)} % de critique`,
};

/** Une ligne par condition manquante, vide si l'objet est utilisable. */
const lignesCondition = (itemId) =>
  conditionsManquantes(itemId)
    .map(
      ({ stat, requis }) =>
        `<span class="inventory-item-condition">${CONDITION_EN_CLAIR[stat]?.(requis) || "Condition non remplie"}</span>`,
    )
    .join("");

const marquerVu = (itemDiv, itemId) => {
  const ui = ensureUiState();
  if (!(ui.objetsNouveaux || []).includes(itemId)) return;
  ui.objetsNouveaux = ui.objetsNouveaux.filter((id) => id !== itemId);
  nouveautesVues.add(itemId);
  // Sur place : reconstruire la grille fermerait l'infobulle qui vient de
  // s'ouvrir.
  itemDiv.classList.remove("est-nouveau");
  itemDiv.querySelector(".inventory-item-pastille.est-nouveau")?.remove();
  updateNavState();
};

const updateInventoryDisplay = () => {
  const gains = gameState.world.isExploring
    ? new Map()
    : gainsDesMeilleursObjets();
  // Tout ce qui change une carte entre dans l'empreinte : niveau et doublons,
  // mais aussi l'objet porte et le gain annonce, qui bougent sans que
  // l'inventaire change (clic d'equipement, montee de niveau).
  const nouveaux = new Set(ensureUiState().objetsNouveaux || []);
  const rangNouveau = (id) =>
    Number(nouveaux.has(id) || nouveautesVues.has(id));
  const verrouille = (id) => Number(conditionsManquantes(id).length > 0);
  const currentSnapshot = JSON.stringify([
    gameState.inventory.map((i) => [i.id, i.level, i.count]),
    gameState.equipped,
    [...nouveaux, ...nouveautesVues].sort(),
    // Les conditions d'usage suivent les statistiques investies.
    gameState.inventory.map((i) => conditionsManquantes(i.id).length),
    [...gains].map(([id, gain]) => [id, Math.round(gain * 100)]),
  ]);
  // Un filtre ou une recherche saisis pendant l'expedition doivent repondre
  // tout de suite : seul le rafraichissement automatique est suspendu.
  if (gameState.world.isExploring && !runtimeState.filterChanged) return;
  if (
    currentSnapshot === lastInventorySnapshot &&
    !runtimeState.filterChanged
  ) {
    console.log("MEMORED INVENTORY UPDATE");
    return;
  }
  lastInventorySnapshot = currentSnapshot;
  runtimeState.filterChanged = false;

  const invGrid = document.getElementById("inventory-grid");
  invGrid.innerHTML = "";

  if (gameState.inventory.length === 0) {
    invGrid.innerHTML =
      '<div style="color: grey; margin-bottom: 10px;">Inventaire vide</div>';
    return;
  }

  const filteredInventory = gameState.inventory.filter((item) => {
    const itemData = ITEMS[item.id];
    if (!objetCorrespond(itemData, currentInventorySearch)) return false;
    if (currentInventoryFilter === "Tous") return true;
    return itemData.type === currentInventoryFilter;
  });

  // 2. Trier une copie de l'inventaire
  // Ce qu'on ne peut pas equiper tout a la fin ; avant cela, ce qui merite un
  // geste d'abord, puis les trouvailles, puis du plus haut niveau au plus bas.
  const sortedInventory = filteredInventory.sort(
    (a, b) =>
      verrouille(a.id) - verrouille(b.id) ||
      (gains.get(b.id) || 0) - (gains.get(a.id) || 0) ||
      rangNouveau(b.id) - rangNouveau(a.id) ||
      b.level - a.level,
  );

  if (sortedInventory.length === 0) {
    invGrid.innerHTML = `<div style="color: grey; padding: 10px;">${
      currentInventorySearch.trim()
        ? "Aucun objet ne correspond à cette recherche"
        : "Aucun objet de ce type"
    }</div>`;
    return;
  }

  const typeToSlotKey = {
    Arme: "weapon",
    Armure: "armor",
    Accessoire: "accessory",
  };

  // 3. On utilise sortedInventory au lieu de gameState.inventory pour l'affichage
  sortedInventory.forEach((item) => {
    const itemData = ITEMS[item.id];
    /*
     * Une entree dont l'identifiant n'existe plus dans ITEMS faisait planter
     * tout l'affichage de l'inventaire sur `itemData.type`, et avec lui le
     * reste de updateUI().
     *
     * Le cas se produit sans tricherie : un objet retire du jeu entre deux
     * versions reste dans les sauvegardes existantes. La normalisation de
     * shared/player-profile.js valide la FORME des identifiants, pas leur
     * existence — elle ne peut pas importer item.js sans cycle. On ignore donc
     * l'entree ici plutot que d'emporter l'ecran avec elle.
     */
    if (!itemData) return;

    const itemDiv = document.createElement("div");
    itemDiv.className = "inventory-item";

    const slotKey = typeToSlotKey[itemData.type];

    if (slotKey) {
      itemDiv.classList.add(`item-type-${slotKey}`);
    }
    itemDiv.classList.add(`rarity-${getItemRarity(item.id)}`);

    const currentlyEquippedId = gameState.equipped[slotKey];
    if (currentlyEquippedId && currentlyEquippedId === item.id) {
      itemDiv.classList.add("equipped-highlight"); // Ajoute un style pour l'objet Ã©quipÃ©
    }

    const auMax = item.level >= NIVEAU_MAX_OBJET;
    const rarete = getItemRarity(item.id);
    const gain = gains.get(item.id);
    const estPorte = currentlyEquippedId === item.id;
    const estNouveau = nouveaux.has(item.id);
    if (estNouveau) itemDiv.classList.add("est-nouveau");
    // La condition manquante s'ecrit sous le nom, a la place des reperes :
    // en pastille elle recouvrait l'icone et ne se lisait pas.
    const verrou = lignesCondition(item.id);
    if (verrou) itemDiv.classList.add("est-verrouille");
    // Une seule pastille : le geste a faire prime sur la nouveaute. Un objet
    // inutilisable n'est jamais « mieux ».
    const pastille = verrou
      ? estNouveau
        ? '<span class="inventory-item-pastille est-nouveau">Nouveau</span>'
        : ""
      : gain
        ? `<span class="inventory-item-pastille est-mieux">Mieux · +${Math.round(gain * 100)} %</span>`
        : estNouveau
          ? '<span class="inventory-item-pastille est-nouveau">Nouveau</span>'
          : estPorte
            ? '<span class="inventory-item-pastille">Équipé</span>'
            : "";
    const builds = affinitesObjet(item.id)
      .map((stat) =>
        iconMarkup(getStatIcon(stat), {
          scale: 1,
          label: STAT_META[stat].label,
        }),
      )
      .join("");
    // « commun » couvre neuf objets sur dix : l'ecrire partout ne dit rien.
    const puceRarete =
      rarete === "commun"
        ? ""
        : `<span class="inventory-item-rarity">${RARETE_EN_CLAIR[rarete] || rarete}</span>`;
    itemDiv.innerHTML = `
      ${pastille}
      ${iconMarkup(getItemIcon(item.id, item.level), { scale: 4, frame: "item-icon", label: item.name })}
      <strong class="inventory-item-name">${echapperHtml(item.name)}</strong>
      ${
        verrou
          ? `<div class="inventory-item-conditions">${verrou}</div>`
          : `<div class="inventory-item-reperes">${builds}${puceRarete}</div>`
      }
      <div class="inventory-item-footer">
        <span class="inventory-item-meta">Niv. ${item.level}</span>
        <span class="inventory-item-progress">${auMax ? "MAX" : `${item.count}/${item.level}`}</span>
      </div>
      <span class="inventory-item-jauge" title="Doublons avant le niveau suivant"><span style="width:${auMax ? 100 : Math.min(100, (item.count / item.level) * 100)}%"></span></span>
    `;
    attachTooltipEvents(itemDiv, item);

    itemDiv.dataset.itemId = item.id;
    itemDiv.onclick = () => equipItem(item.id);
    if (estNouveau) {
      itemDiv.addEventListener("mouseenter", () => marquerVu(itemDiv, item.id));
    }
    invGrid.appendChild(itemDiv);
  });
};

window.setInventoryFilter = (type) => {
  currentInventoryFilter = type;
  marquerFiltreActif();
  runtimeState.filterChanged = true;
  updateInventoryDisplay();
};

window.setInventorySearch = (requete) => {
  currentInventorySearch = requete;
  runtimeState.filterChanged = true;
  updateInventoryDisplay();
};

/*
 * Replier les cendres de guerre de l'inventaire.
 *
 * La liste grandit avec la partie et repousse les objets tout en bas de
 * l'ecran. L'etat est garde dans le navigateur : c'est une preference
 * d'affichage, elle n'a rien a faire dans la sauvegarde. Le stockage peut
 * etre indisponible (navigation privee) : on replie alors sans memoriser.
 */
const CLE_CENDRES_REPLIEES = "elden_chill_inventory_ashes_collapsed";

const appliquerCendresRepliees = (repliees) => {
  const corps = document.getElementById("inventory-ashes-body");
  const btn = document.getElementById("btn-collapse-ashes");
  if (!corps || !btn) return;
  corps.hidden = repliees;
  btn.innerText = repliees ? "Déplier" : "Replier";
  btn.setAttribute("aria-expanded", String(!repliees));
};

window.toggleInventoryAshesCollapse = () => {
  const repliees = !document.getElementById("inventory-ashes-body")?.hidden;
  appliquerCendresRepliees(repliees);
  try {
    localStorage.setItem(CLE_CENDRES_REPLIEES, repliees ? "1" : "0");
  } catch {
    // Preference non memorisee : le repli marche quand meme.
  }
};

try {
  appliquerCendresRepliees(localStorage.getItem(CLE_CENDRES_REPLIEES) === "1");
} catch {
  // Stockage indisponible : panneau deplie par defaut.
}

export const updateStatusIcons = () => {
  const pContainer = document.getElementById("player-status-container");
  const eContainer = document.getElementById("enemy-status-container");

  const renderStatus = (eff) => {
    const data = STATUS_EFFECTS[eff.id];
    if (!data) return "";

    // Cumuls ou duree : la reponse vit dans status-apply.js, aux cotes de
    // STACKING_EFFECTS, pour ne pas se desynchroniser a la prochaine
    // affliction ajoutee.
    const affichage = decrireAffliction(eff);
    if (!affichage.visible) return "";
    const text = affichage.compteur ? ` (${affichage.compteur})` : "";

    // Icone + compteur, plutot que le nom de l'effet en pastille coloree :
    // en combat la place est comptee et huit noms ecrits saturaient la ligne.
    // Le nom reste accessible en title et en aria-label.
    const label = `${data.name}${text}`;
    // Pas de title : le panneau d'explication le remplace au survol.
    return `<div class="status-icon status-icon--${eff.id.toLowerCase()}" data-effect="${eff.id}" aria-label="${label}">
              ${iconMarkup(getStatusIcon(eff.id, 2), { scale: 2, label: data.name })}
              ${text ? `<span class="status-icon__count">${text.trim().replace(/[()]/g, "")}</span>` : ""}
            </div>`;
  };

  /*
   * Rendu seulement si la barre change : elle est rafraichie plusieurs fois
   * par seconde, et remplacer l'icone survolee a chaque fois refermerait son
   * panneau en boucle.
   */
  // `lireEffets` et non le tableau : il est remplace a chaque expedition, et
  // le panneau doit lire l'etat du moment ou il s'ouvre.
  const rendre = (container, lireEffets) => {
    if (!container) return;
    const html = lireEffets().map(renderStatus).join("");
    if (container.dataset.rendu === html) return;
    // L'icone survolee va disparaitre : aucun mouseleave ne refermera plus
    // son panneau.
    if (container.matches(":hover")) hideTooltip();
    container.innerHTML = html;
    container.dataset.rendu = html;
    container.querySelectorAll(".status-icon").forEach((icone) => {
      const id = icone.dataset.effect;
      attachInfoTooltip(icone, () => {
        const actuel = lireEffets().find((e) => e.id === id);
        const affichage = actuel ? decrireAffliction(actuel) : {};
        const cumul = STACKING_EFFECTS.has(id);
        const etat = affichage.compteur
          ? `<br><em>${cumul ? "Cumuls" : "Tours restants"} : ${affichage.compteur}</em>`
          : "";
        return {
          title: STATUS_EFFECTS[id]?.name || id,
          text: `${DESCRIPTIONS_AFFLICTIONS[id] || ""}${etat}`,
        };
      });
    });
  };

  rendre(pContainer, () => gameState.playerEffects);
  rendre(eContainer, () => gameState.ennemyEffects);
};

window.primeAsh = () => {
  if (runtimeState.ashUsesLeft > 0 && !runtimeState.ashIsPrimed) {
    runtimeState.ashIsPrimed = true;
    ActionLog("Posture de combat !", "log-self");
    document.getElementById("ash-button").classList.add("ash-primed");
  }
};

export const updateAshButton = () => {
  // Le bouton vit dans la barre d'actions : on masque le bouton lui-meme, il
  // n'a plus de conteneur dedie.
  const ashBtn = document.getElementById("ash-button");
  const ash = ASHES_OF_WAR[gameState.equippedAsh];
  if (!ashBtn) return;

  if (ash && gameState.world.isExploring) {
    ashBtn.classList.remove("is-hidden");
    document.getElementById("ash-name").innerText = ash.name;
    document.getElementById("ash-uses").innerText = runtimeState.ashUsesLeft;
    ashBtn.disabled = runtimeState.ashUsesLeft <= 0 || runtimeState.ashIsPrimed;

    if (runtimeState.ashIsPrimed) {
      ashBtn.classList.add("ash-primed");
    } else {
      ashBtn.classList.remove("ash-primed");
    }
    /*
     * Le bouton s'allume quand le soin sert vraiment : cendre de soin,
     * charge disponible, points de vie sous la moitie. Un debutant ne sait
     * pas quand appuyer ; le bouton le lui dit au moment utile et se tait le
     * reste du temps.
     */
    const pvMax = getHealth(getEffectiveStats().vigor);
    const conseille =
      !ashBtn.disabled &&
      /heal/i.test(gameState.equippedAsh) &&
      runtimeState.playerCurrentHp > 0 &&
      runtimeState.playerCurrentHp / pvMax < SEUIL_CONSEIL_CENDRE;
    ashBtn.classList.toggle("is-conseille", conseille);
    return;
  }

  ashBtn.classList.add("is-hidden");
  ashBtn.classList.remove("ash-primed", "is-conseille");
};

/*
 * Une seule liste de cendres, rendue a deux endroits.
 *
 * La liste ne vivait que dans l'onglet Build. L'inventaire affichait une carte
 * morte de la cendre equipee, portant la mention "A selectionner dans Build" :
 * arme, armure et accessoire s'equipent depuis l'inventaire, la cendre etait
 * le seul emplacement a ne pas repondre au clic.
 *
 * Le rendu est partage plutot que duplique : deux copies auraient diverge des
 * la premiere evolution du bouton.
 */
// Le Build affichait aussi la liste : doublon de l'inventaire, retire.
const CONTENEURS_CENDRES = ["inventory-ashes-list"];

const peindreCendres = (container) => {
  /*
   * L'ancienne version sortait avant de vider le conteneur quand le joueur ne
   * possedait aucune cendre. Le texte d'attente restait donc affiche — correct
   * par accident au premier rendu, faux des qu'une cendre etait perdue.
   */
  if (gameState.ashesOfWarOwned.length === 0) {
    container.textContent = "Aucune cendre de guerre possédée";
    return;
  }

  container.innerHTML = "";

  gameState.ashesOfWarOwned.forEach((ashId) => {
    const data = ASHES_OF_WAR[ashId];
    const isEquipped = gameState.equippedAsh === ashId;

    const btn = document.createElement("button");
    btn.className = `ash-item ${isEquipped ? "active-ash" : ""}`;
    btn.setAttribute("aria-pressed", isEquipped ? "true" : "false");
    btn.innerHTML = `
      <strong>${data.name}</strong><br>
      <small>${data.maxUses} utilisations</small>
    `;

    btn.onclick = () => equipAsh(ashId);
    attachTooltipEvents(btn, ashId, true);
    container.appendChild(btn);
  });
};

const updateAshesDisplay = () => {
  for (const id of CONTENEURS_CENDRES) {
    const container = document.getElementById(id);
    if (container) peindreCendres(container);
  }
};

let showRealTime = false;

export const toggleRealTimeStats = () => {
  showRealTime = !showRealTime;
  const panel = document.getElementById("real-time-stats-panel");
  panel.style.display = showRealTime ? "block" : "none";
  const btn = document.getElementById("btn-real-time-stats");
  if (btn) {
    btn.innerText = showRealTime
      ? "Masquer les stats effectives"
      : "Voir les stats effectives";
    btn.setAttribute("aria-expanded", String(showRealTime));
  }
  updateRealTimeStatsDisplay();
};

export const updateRealTimeStatsDisplay = () => {
  if (!showRealTime) return;

  const eff = getEffectiveStats();
  const container = document.getElementById("real-time-content");

  // Calcul des stats spÃ©cifiques
  // Meme formule que combat.js, objets compris.
  const dodgeChance = Math.floor(
    Math.min(0.5, gameState.stats.dexterity / 400 + (eff.dodgeChance || 0)) *
      100,
  );
  const flatPen = eff.flatDamagePenetration || 0;
  const percentPen = (eff.percentDamagePenetration || 0) * 100;
  const maxHp = Math.floor(getHealth(eff.vigor));
  const resistances = eff.resistances || {};

  /*
   * Par groupes titres, pas en une seule grille : la version precedente
   * melait 21 lignes et des <hr> qui devenaient des cellules vides, et
   * chaque libelle s'ecartait de sa valeur sur toute la largeur.
   */
  const ligne = (libelle, valeur) =>
    `<div class="rt-stat"><span>${libelle}</span><b>${valeur}</b></div>`;
  const groupe = (titre, lignes) =>
    `<section class="rt-group"><h5>${titre}</h5>${lignes.join("")}</section>`;
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const attaquesEnPlus =
    eff.extraAttackChance > 0.005
      ? ` <small>+${Math.round(eff.extraAttackChance * 100)}% d'une ${eff.attacksPerTurn + 1}e</small>`
      : "";

  container.innerHTML = [
    groupe("Personnage", [
      ligne("Niveau", eff.level || 0),
      ligne("Runes dépensées", formatNumber(gameState.stats.runesSpent || 0)),
      ligne("Gain de runes", `+${pct(eff.runeGainMult || 0)}`),
    ]),
    groupe("Attributs", [
      ligne("Force", formatNumber(eff.strength)),
      ligne("Dextérité", formatNumber(eff.dexterity)),
      ligne("Intelligence", formatNumber(eff.intelligence)),
      ligne("Vigueur", formatNumber(eff.vigor)),
    ]),
    groupe("Attaque", [
      ligne("Attaques / tour", `${eff.attacksPerTurn}${attaquesEnPlus}`),
      ligne("Chance critique", pct(eff.critChance || 0)),
      ligne("Dégâts critiques", `x${(eff.critDamage || 0).toFixed(2)}`),
      ligne("Pénétration fixe", formatNumber(flatPen)),
      ligne("Pénétration", `${percentPen.toFixed(1)}%`),
      ligne("Dégâts de zone", formatNumber(eff.splashDamage || 0)),
    ]),
    groupe("Survie", [
      ligne("Points de vie max", formatNumber(maxHp)),
      ligne("Armure", formatNumber(Math.round(eff.armor))),
      ligne("Esquive", `${dodgeChance.toFixed(1)}%`),
      ligne("Mitigation des boss", pct(eff.bossMitigation || 0)),
      ligne("Dégâts min. des épines", Math.floor(eff.vigor / 2) || 0),
    ]),
    groupe("Résistances", [
      ligne("Poison", resistances.poison || 0),
      ligne("Gel", resistances.gel || 0),
      ligne("Folie", resistances.folie || 0),
      ligne("Putréfaction", resistances.putrefaction || 0),
    ]),
  ].join("");
};

window.basculerContempler = basculerContempler;

export const updateUI = () => {
  appliquerDecorCamp();
  appliquerContempler();
  decorateStatLines();
  updateScreenState();
  updateNavState();
  updateRuneDisplay();
  updateLoadoutsDisplay();
  updateContractDisplay();
  updateStatDisplay();
  updateEquipmentDisplay();
  updateInventoryEquippedDisplay();
  updateBiomeDisplay();
  renderPreparationDisplay();
  updateCombatPresentation();
  updateEnemyIntentDisplay();
  updateJournalDisplay();
  updateInventoryDisplay();
  updateCodexDisplay();
  updateCycleDisplay();
  updateStatusIcons();
  updateAshButton();
  updateAshesDisplay();
  updateRealTimeStatsDisplay();
  updateOfflineDisplay();
};

/*
 * Bilan de fin d'expedition, affiche a l'arrivee au camp.
 *
 * Le bilan est ferme par core.js au moment ou l'expedition se termine — mort,
 * repli ou objectif de cycles — et attend ici que le camp soit a l'ecran. Une
 * mort suivie d'une relance automatique ne passe pas par la : elle est
 * annoncee par un bandeau, pour ne pas bloquer un joueur qui ne regarde pas.
 */
/** Ecran de retour apres une absence, s'il y a quelque chose a annoncer. */
export const montrerRetourHorsLigne = () => {
  const retour = prendreRetourHorsLigne();
  if (!retour) return;
  afficherRetour(retour, {
    format: formatNumber,
    plafondS: HORS_LIGNE.PLAFOND_S,
    rendement: HORS_LIGNE.RENDEMENT,
    actions: [
      {
        cle: "repartir",
        libelle: "Repartir en expédition",
        principal: true,
        faire: () =>
          startExploration(
            gameState.world.currentBiome || DEBUT.ZONE_DE_DEPART,
          ),
      },
      { cle: "camp", libelle: "Rester au camp" },
    ],
  });
};

const montrerBilanEnAttente = () => {
  const bilan = prendreBilanEnAttente();
  if (!bilan) return;

  const niveauPlafonne = gameState.stats.level >= getMaxLevel();
  const coutNiveau = getUpgradeCost("vigor");
  const cendre = ASHES_OF_WAR[gameState.equippedAsh];
  const meilleurs = objetsMeilleurs();
  const conseils = conseilsPourBilan(bilan, {
    coutNiveau,
    niveauPlafonne,
    cendreEquipee: Boolean(cendre),
    soinCendre:
      gameState.equippedAsh === "beginer_tarnished_heal"
        ? soinDuSansEclat(gameState.stats.level)
        : 0,
    objetsAEquiper: meilleurs.map((objet) => objet.id),
    tailleZone: BIOMES[bilan.biome]?.length || 10,
  });

  const peutMonter = !niveauPlafonne && gameState.runes.banked >= coutNiveau;
  const zone = bilan.biome;
  const actions = [];
  if (meilleurs.length) {
    actions.push({
      cle: "inventaire",
      libelle: "Équiper le butin",
      principal: true,
      faire: () => navigateTo("inventory"),
    });
  }
  if (peutMonter) {
    actions.push({
      cle: "build",
      libelle: "Monter de niveau",
      principal: !meilleurs.length,
      faire: () => navigateTo("build"),
    });
  }
  if (zone && BIOMES[zone]) {
    actions.push({
      cle: "relancer",
      libelle: "Repartir en expédition",
      principal: !meilleurs.length && !peutMonter,
      faire: () => startExploration(zone),
    });
  }
  actions.push({ cle: "hub", libelle: "Rester au camp", faire: () => {} });

  afficherBilan(bilan, {
    nomZone: BIOMES[zone]?.name || "",
    format: formatNumber,
    nomObjet: (id) => ITEMS[id]?.name || id,
    nomCendre: (id) => ASHES_OF_WAR[id]?.name || id,
    conseils,
    actions,
  });
};

export const toggleView = (view) => {
  /*
   * "Nulle part ou fuir" bloque enfin le repli.
   *
   * Le trait posait runBuff: { noRetreat: 1 } et l'affichait sur la fiche de
   * biome, mais aucune ligne ne lisait cette cle : le joueur pouvait se replier
   * d'une zone qui lui annonçait le contraire.
   */
  if (view !== "biome" && repliInterdit()) {
    ActionLog(
      "Il n'y a plus de route derrière vous : le repli sera possible une fois le boss vaincu.",
      "log-event",
    );
    return;
  }

  const camp = document.getElementById("camp-view");
  const biome = document.getElementById("biome-view");
  const particles = document.getElementById("fire-particles");
  const scene = document.getElementById("camp-scene");
  const nav = document.getElementById("primary-nav");

  if (view === "biome") {
    camp.style.display = "none";
    biome.style.display = "block";
    gameState.world.isExploring = true;
    ensureUiState().currentScreen = "combat";
    if (nav) nav.style.display = "none";
    document.body.classList.add("en-expedition");
    if (particles) particles.classList.add("hidden");
    if (scene) scene.classList.add("hidden");
    playDungeonMusic();
  } else {
    clearEventBanner();
    /*
     * Repli VOLONTAIRE : c'est le seul moment ou la reserve de Ferveur est
     * mise a l'abri. Le versement precede l'encaissement des runes portees
     * pour que le journal se lise dans l'ordre du geste. Voir escalation.js.
     */
    terminerRetourAuCamp();
    const layout = ensureBattleLogLayout();
    if (layout) {
      layout.enemyColumn.innerHTML = "";
      layout.playerColumn.innerHTML = "";
      const entry = document.createElement("p");
      entry.className = "log-entry player-side";
      entry.innerText = "> De retour au repos...";
      layout.playerColumn.prepend(entry);
      refreshConversationHighlights(layout);
    }
    camp.style.display = "block";
    biome.style.display = "none";
    gameState.world.isExploring = false;
    // Rendre la main a la feuille de style, pas imposer "flex" : sur
    // telephone la barre est une grille de six colonnes, et un display en
    // ligne l'ecrasait — elle restait resserree a gauche apres chaque combat.
    if (nav) nav.style.display = "";
    document.body.classList.remove("en-expedition");
    navigateTo("hub");
    if (particles) particles.classList.remove("hidden");
    if (scene) scene.classList.remove("hidden");
    playCampMusic();
    checkForUpdate();
    saveGame();
    montrerBilanEnAttente();
  }
  updateUI();
};

export const updateHealthBars = () => {
  syncCombatSprites();
  const stats = getEffectiveStats();
  const playerMaxHp = getHealth(stats.vigor);
  const playerPercent = (runtimeState.playerCurrentHp / playerMaxHp) * 100;
  document.getElementById("player-hp-fill").style.width = `${Math.max(
    0,
    playerPercent,
  )}%`;
  document.getElementById("player-hp-text").innerText = `${formatNumber(
    Math.max(0, Math.floor(runtimeState.playerCurrentHp)),
  )} / ${formatNumber(playerMaxHp)}`;

  const enemyBar = document.getElementById("enemy-hp-fill");
  const enemyText = document.getElementById("enemy-hp-text");
  const groupe = runtimeState.currentEnemyGroup || [];
  /*
   * La barre suit le meme ennemi que le sprite : le premier VIVANT.
   *
   * Elle lisait currentEnemyGroup[0] alors que mountCombatEnemy monte le
   * premier ennemi encore debout. Des la premiere mort d'un groupe, l'image et
   * la barre parlaient donc de deux creatures differentes — le sprite montrait
   * le loup suivant, la barre affichait le precedent a zero.
   */
  const cible = groupe.find((e) => e.hp > 0) || groupe[0];
  if (cible) {
    const enemyPercent = (cible.hp / cible.maxHp) * 100;
    enemyBar.style.width = `${Math.max(0, enemyPercent)}%`;
    // Les points de vie sont bornes a zero A L'AFFICHAGE.
    //
    // La largeur de barre etait deja clampee, pas le texte : un coup a 7399
    // sur un ennemi a 10 points affichait "-7389 / 10" le temps d'une frame.
    // Avec une arme un peu forte, chaque mise a mort passe par la.
    enemyText.innerText = `${formatNumber(
      Math.max(0, Math.floor(cible.hp)),
    )} / ${formatNumber(cible.maxHp)}`;
  } else {
    enemyBar.style.width = "0%";
    enemyText.innerText = "0 / 0";
  }
  // La mise en avant de la cendre et le pronostic suivent les points de vie,
  // pas le rythme des rafraichissements complets de l'interface.
  updateAshButton();
  updateEnemyIntentDisplay();
};

export const triggerShake = () => {
  const container = document.getElementById("game-container");
  container.classList.add("shake-effect");
  // Respect offline bank speedups for the visual shake timeout
  const delayed = (fn, ms) => {
    let delay = ms;
    try {
      const save = gameState.save || {};
      const use =
        save.useOfflineTime &&
        (save.offlineTimeBank || 0) > 0 &&
        gameState.world.isExploring;
      const M = runtimeState.offlineSpeedMultiplier || 3;
      if (use && M > 1 && ms > 0) {
        const fullSavedMs = Math.max(0, ms - Math.floor(ms / M));
        const bankMs = (save.offlineTimeBank || 0) * 1000;
        if (bankMs >= fullSavedMs) {
          delay = Math.max(0, Math.floor(ms / M));
          save.offlineTimeBank = Math.max(
            0,
            (save.offlineTimeBank || 0) - fullSavedMs / 1000,
          );
        } else if (bankMs > 0) {
          delay = Math.max(0, Math.floor(ms - bankMs));
          save.offlineTimeBank = 0;
        }
        try {
          updateUI();
        } catch (e) {}
      }
    } catch (e) {}
    return setTimeout(fn, delay);
  };

  delayed(() => {
    container.classList.remove("shake-effect");
  }, 400);
};

export const updateStepper = () => {
  const biome = BIOMES[gameState.world.currentBiome];
  const progress = gameState.world.progress;
  const total = biome.length;
  const percent = (progress / total) * 100;
  document.getElementById("stepper-fill").style.width = `${Math.min(
    100,
    percent,
  )}%`;
  const compteur = document.getElementById("stepper-text");
  compteur.innerText = `${progress} / ${total}`;
  compteur.setAttribute(
    "aria-label",
    `${progress} ennemis vaincus sur ${total}`,
  );
  compteur.title = "Ennemis vaincus avant le boss";
  const markersContainer = document.getElementById("stepper-markers");
  if (progress === 0) {
    markersContainer.innerHTML = "";
    const midPoint = Math.floor(total / 2);
    const graceMarker = document.createElement("div");
    graceMarker.className = "marker marker-grace";
    graceMarker.style.left = `${(midPoint / total) * 100}%`;
    graceMarker.title = "Site de Grâce";
    markersContainer.appendChild(graceMarker);
    const bossMarker = document.createElement("div");
    bossMarker.className = "marker marker-boss";
    bossMarker.style.left = "100%";
    bossMarker.title = "Boss de zone";
    markersContainer.appendChild(bossMarker);
  }
};

export const toggleOptions = (show) => {
  navigateTo(show ? "options" : "hub");
};

/**
 * Braises qui montent au-dessus du camp.
 *
 * Chaque braise recoit sa taille, sa derive horizontale, sa teinte et son
 * opacite de pointe : sans ce tirage elles montaient toutes a la verticale, de
 * la meme couleur, et l'ensemble lisait comme une pluie reguliere plutot que
 * comme des cendres.
 */
const EMBER_COLORS = ["#ec984c", "#c6ac74", "#e8c06a", "#b8683c"];

export const createFireParticles = () => {
  const container = document.getElementById("fire-particles");
  if (!container) return;
  if (container.childElementCount) return; // deja peuplé

  const count = 46;
  for (let i = 0; i < count; i += 1) {
    const particle = document.createElement("div");
    particle.className = "particle";

    // Tailles entieres : une braise de 3.7px se retrouve anti-aliasee et
    // perd le rendu pixel.
    const size = 2 + Math.floor(Math.random() * 4);
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    particle.style.left = `${Math.random() * 100}%`;
    particle.style.animationDelay = `${Math.random() * 12}s`;
    particle.style.animationDuration = `${8 + Math.random() * 9}s`;
    particle.style.setProperty(
      "--drift-x",
      `${Math.round((Math.random() - 0.35) * 90)}px`,
    );
    particle.style.setProperty(
      "--ember-color",
      EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)],
    );
    particle.style.setProperty(
      "--ember-peak",
      (0.25 + Math.random() * 0.45).toFixed(2),
    );

    container.appendChild(particle);
  }
};

/**
 * Parallaxe du decor du camp : le fond et le sol se decalent au defilement a
 * des rythmes differents, ce qui donne de la profondeur a une image plate.
 *
 * Le ciel bouge le moins, le premier plan le plus. Les valeurs sont volontairement
 * faibles : au-dela, l'horizon se decolle visiblement des montagnes.
 */
const PARALLAX_FACTORS = [
  [".camp-scene__fond", 0.02],
  // Le feu de camp vit hors de #camp-scene (voir juice.js). Le sol fait
  // desormais partie du paysage : le feu defile donc au meme rythme que lui,
  // sinon il glisse sur l'herbe.
  ["#camp-fire", 0.02],
];

export const initCampParallax = () => {
  const scene = document.getElementById("camp-scene");
  if (!scene) return;

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;

  const layers = PARALLAX_FACTORS.map(([selector, factor]) => [
    scene.querySelector(selector) || document.querySelector(selector),
    factor,
  ]).filter(([el]) => el);

  let pending = false;
  const apply = () => {
    pending = false;
    const y = window.scrollY;
    layers.forEach(([el, factor]) => {
      el.style.setProperty("--parallax", `${Math.round(y * factor)}px`);
    });
  };

  // On passe par requestAnimationFrame : l'evenement de defilement peut se
  // declencher bien plus souvent qu'une image, et ecrire un style a chaque
  // fois provoquerait des recalculs inutiles.
  window.addEventListener(
    "scroll",
    () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(apply);
    },
    { passive: true },
  );

  apply();
};

export const setAudioListener = () => {
  /*
   * Deux curseurs separes. Beaucoup de joueurs coupent la musique et gardent
   * les effets, ou l'inverse : un reglage unique force a choisir entre les
   * deux.
   */
  const sfxSlider = document.getElementById("sfx-volume");
  if (sfxSlider) {
    sfxSlider.value = gameState.save?.sfxVolume ?? 0.5;
    sfxSlider.oninput = (e) => {
      setSfxVolume(Number.parseFloat(e.target.value));
      // Un retour immediat : sans lui, on regle a l'aveugle.
      playSfx("hit");
      saveGame();
    };
  }

  // Precharge les bruitages de combat : sans ca le premier coup est muet, le
  // temps que le navigateur telecharge le fichier. Au premier geste du joueur
  // et non au chargement : la page s'affiche d'abord.
  window.addEventListener("pointerdown", primeSfx, { once: true });

  /*
   * Le selecteur de langue est rempli depuis LANGUES, pas ecrit dans le HTML :
   * ajouter une langue ne doit demander qu'une entree dans i18n.js.
   */
  const selecteurLangue = document.getElementById("select-locale");
  if (selecteurLangue && !selecteurLangue.options.length) {
    for (const [code, libelle] of Object.entries(LANGUES)) {
      const option = document.createElement("option");
      option.value = code;
      option.innerText = libelle;
      selecteurLangue.appendChild(option);
    }
    selecteurLangue.value = getLocale();
  }

  refreshNarratorButton();

  const volumeSlider = document.getElementById("music-volume");

  if (volumeSlider) {
    const currentVolume = gameState.save?.audioVolume ?? 0.3;
    volumeSlider.value = currentVolume;

    // Le gain de la piste s'applique par-dessus le volume maitre : on passe
    // par applyTrackVolume plutot que d'ecrire .volume directement.
    [campAudio, dungeonAudio, narratorAudio].forEach(applyTrackVolume);

    volumeSlider.oninput = (e) => {
      const volume = Number.parseFloat(e.target.value);

      if (!gameState.save) gameState.save = {};
      gameState.save.audioVolume = volume;
      [campAudio, dungeonAudio, narratorAudio].forEach(applyTrackVolume);

      saveGame();
    };
  }
};

// ui.js
