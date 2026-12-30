import { envolerRunes } from "./juice.js";
import { ASHES_OF_WAR } from "./ashes.js";
import { delayedSetTimeout, reinitialiserRattrapage } from "./tempo.js";
import {
  getFerveurBoostRarete,
  getFerveurLibelle,
  getFerveurRang,
  getFerveurTiragesButin,
  getPrimeFerveur,
} from "./escalation.js";
import { getTraitRunBuffs } from "./biome-traits.js";
import { BIOMES, LOOT_TABLES } from "./biome.js";
import { ITEMS, objetUtilisable } from "./item.js";
import { MONSTERS } from "./monster.js";
import {
  MAIN_BOSS_BIOMES,
  getProgressionCap,
  getRebirthAshBonus,
  getRebirthRareMult,
  getTrialByBiome,
  markFinalBiomeCleared,
  markTrialCleared,
} from "./rebirth.js";
import { saveGame } from "./save.js";
import { encaisserRunes } from "./shared/runes.js";
import { playSfx } from "./sfx.js";
import { compter, jalon } from "./telemetrie.js";
import { DEBUT, MARQUE_PREMIER_BUTIN, elitesAutorisees } from "./debut.js";
import {
  ARME_PAR_DEFAUT,
  SEUIL_GAIN,
  ecartsAvec,
  emplacementDe,
} from "./comparaison.js";
import {
  ISSUES,
  cloreBilan,
  consommerPremiereMort,
  noterCendreObtenue,
  noterCycle,
  noterEnnemi,
  noterMiseALAbri,
  noterObjet,
  ouvrirBilan,
} from "./bilan.js";
import { devSpawnQueue, spawnMonster } from "./spawn.js";
import {
  INT_RUNE_CAP,
  gameState,
  getEffectiveStats,
  getHealth,
  runtimeState,
} from "./state.js";
import { proposerContrat, signalerContrat } from "./actions.js";
import { FILTRES } from "./contracts.js";
import {
  addJournalEntry,
  applyPreparationLoadout,
  clearRunBuffs,
  describeHazards,
  getItemRarity,
  getItemRarityWeight,
  getRunModifier,
  getWeightedBiomeEvent,
  grantPreparationRewardForBiome,
  markCodexBiomeCleared,
  markCodexSetSeen,
  registerRunBuff,
  resolveBiomeEvent,
  syncCodexFromInventory,
} from "./systems.js";
import {
  ActionLog,
  afficherAvis,
  formatNumber,
  showEventBanner,
  toggleView,
  triggerShake,
  updateCycleDisplay,
  updateHealthBars,
  updateStepper,
  updateUI,
} from "./ui.js";

/*
 * Etiquettes d'un ennemi abattu.
 *
 * Ce sont les seules « familles » que les fiches de monstres decrivent
 * reellement : une affliction posee au contact, une attaque multiple, un
 * groupe. On ne fabrique pas de taxonomie par-dessus les donnees — un
 * archetype invente ici devrait etre maintenu a la main pour 225 monstres.
 *
 * `tailleDuGroupe` vient de la rencontre, pas de la fiche : c'est le spawn qui
 * decide si la creature arrive seule ou accompagnee.
 */
const etiquettesEnnemi = (enemy, tailleDuGroupe = 1) => {
  const tags = [];
  if (enemy.onHitEffect) tags.push(FILTRES.AFFLICTION);
  if ((enemy.specificStats?.attacksPerTurn || enemy.attacksPerTurn || 1) > 1) {
    tags.push(FILTRES.RAPIDE);
  }
  if (tailleDuGroupe >= 3) tags.push(FILTRES.MEUTE);
  return tags;
};

/*
 * Un objet trouve va de lui-meme dans un emplacement LIBRE.
 *
 * Le premier butin d'une partie etait une epee que le joueur gardait dans son
 * sac : rien ne lui disait de l'equiper, et il affrontait le premier boss a
 * mains nues. Un emplacement vide — ou l'arme tenue par les seuls poings —
 * n'est pas un choix de build a respecter, c'est un oubli a corriger.
 *
 * Jamais de remplacement d'un objet choisi, et seulement si la puissance y
 * gagne : un objet a contrepartie reste une decision du joueur.
 */
const equiperSiEmplacementLibre = (itemId) => {
  const emplacement = emplacementDe(itemId);
  if (!emplacement) return false;
  const porte = gameState.equipped[emplacement];
  if (porte && porte !== ARME_PAR_DEFAUT) return false;
  if (!objetUtilisable(itemId)) return false;
  if (ecartsAvec(itemId).gain <= SEUIL_GAIN) return false;
  gameState.equipped[emplacement] = itemId;
  runtimeState.filterChanged = true;
  jalon("first_item_equipped", { item: itemId, slot: emplacement, auto: true });
  ActionLog(
    `${ITEMS[itemId].name} équipé : l'emplacement était libre.`,
    "log-loot",
  );
  return true;
};

const dropItem = (itemId) => {
  const itemTemplate = ITEMS[itemId];
  if (!itemTemplate) return;
  const inventoryItem = gameState.inventory.find((item) => item.id === itemId);

  /*
   * Le contrat « depeceur » compte les objets tombes par rarete. On signale
   * AVANT de trancher entre premiere trouvaille et doublon : un contrat de
   * butin compte ce qui tombe, pas ce qui est nouveau — sinon un joueur bien
   * equipe ne pourrait plus jamais l'honorer.
   */
  signalerContrat("butin", 1, gameState.world.currentBiome, [
    getItemRarity(itemId),
  ]);

  if (!inventoryItem) {
    gameState.inventory.push({
      id: itemId,
      name: itemTemplate.name,
      level: itemTemplate?.isAlwaysMax ? 10 : 1,
      count: 0,
    });
    addJournalEntry(
      "loot",
      "Butin notable",
      `${itemTemplate.name} rejoint votre arsenal (${getItemRarity(itemId)}).`,
      gameState.world.currentBiome,
    );
    ActionLog(`Vous avez trouvé : ${itemTemplate.name} !`);
    /*
     * Retenu jusqu'a la prochaine visite de l'inventaire, qui le met en
     * avant. Sans cela une premiere trouvaille se perdait parmi les objets
     * deja possedes : rien ne la distinguait d'un doublon.
     */
    if (!gameState.ui) gameState.ui = {};
    gameState.ui.objetsNouveaux = [
      ...new Set([...(gameState.ui.objetsNouveaux || []), itemId]),
    ];
    noterObjet(
      itemId,
      equiperSiEmplacementLibre(itemId) ? "equipe" : "nouveau",
      1,
    );
    playSfx("loot");
  } else {
    if (inventoryItem.level >= 10) {
      if (inventoryItem.level > 10) inventoryItem.level = 10;
      ActionLog(
        `${itemTemplate.name} est déjà au niveau maximum (10) !`,
        "log-loot",
      );
      /*
       * Indexee sur la valeur du biome, pas sur le niveau.
       *
       * L'ancienne formule, 7 x niveau, plafonnait a environ 1 500 runes en
       * fin de parcours, quand un simple monstre standard de Farum Azula en
       * donne 55 000 : le butin cessait d'avoir la moindre valeur des que
       * l'equipement etait maxe, c'est-a-dire exactement au moment ou il
       * tombe le plus souvent.
       */
      const biomeUnit =
        MONSTERS[BIOMES[gameState.world.currentBiome]?.monsters?.[0]]?.runes ||
        7 * gameState.stats.level;
      const compensation = Math.floor(biomeUnit);
      gameState.runes.banked += compensation;
      noterMiseALAbri(compensation);
      noterObjet(itemId, "max", 10);
      ActionLog(
        `Vous recevez ${formatNumber(compensation)} runes en compensation.`,
      );
      saveGame();
      return;
    }

    inventoryItem.count++;
    if (inventoryItem.count >= inventoryItem.level) {
      inventoryItem.level++;
      inventoryItem.count = 0;
      noterObjet(itemId, "niveau", inventoryItem.level);
      ActionLog(
        `${itemTemplate.name} monte au niveau ${inventoryItem.level} !`,
        "log-loot",
      );
    } else {
      noterObjet(itemId, "copie", inventoryItem.level);
      ActionLog(
        `Copie de ${itemTemplate.name} trouvée (${inventoryItem.count}/${inventoryItem.level})`,
      );
    }
  }

  if (itemTemplate.set) {
    markCodexSetSeen(itemTemplate.set);
  }
  syncCodexFromInventory();
  updateUI();
};

const getWeightedDrop = (lootTable) => {
  const rarityBoost =
    getRunModifier("lootRarityBoost", 0) +
    getFerveurBoostRarete(runtimeState.currentLoopCount);
  const weightedLoot = lootTable.map((item) => {
    const rarityWeight = getItemRarityWeight(getItemRarity(item.id || ""));
    return {
      ...item,
      chance: item.chance * (1 + rarityBoost * Math.max(0, rarityWeight - 1)),
    };
  });
  const totalWeight = weightedLoot.reduce((sum, item) => sum + item.chance, 0);
  let random = Math.random() * totalWeight;

  for (const item of weightedLoot) {
    if (random < item.chance) return item;
    random -= item.chance;
  }
  return weightedLoot[0];
};

/*
 * Butin de premiere victoire.
 *
 * Le premier objet du jeu ne tombait que d'une elite ou du boss : un joueur
 * pouvait passer dix minutes sans rien trouver. Le tout premier ennemi vaincu
 * d'une partie laisse desormais une arme, une seule fois. La marque vit dans
 * la liste des jalons, donc dans la sauvegarde ; une partie anterieure, deja
 * equipee, n'y a pas droit.
 */
export const remettrePremierButin = () => {
  if (!Array.isArray(gameState.jalons)) gameState.jalons = [];
  if (gameState.jalons.includes(MARQUE_PREMIER_BUTIN)) return;
  if (gameState.jalons.includes("herite")) return;
  if (!runtimeState.defeatedEnemies.length) return;
  gameState.jalons.push(MARQUE_PREMIER_BUTIN);
  const id = DEBUT.BUTIN_PREMIERE_VICTOIRE;
  if (gameState.inventory.some((objet) => objet.id === id)) return;
  dropItem(id);
};

/** Morts consecutives sans progresser avant de couper la relance automatique. */
export const MAX_AUTO_DEATHS = 5;

/** Le temps de voir la barre de vie tomber, pas davantage. */
const DELAI_RETOUR_APRES_MORT_MS = 1800;

/**
 * Mort suivie d'une relance : le bilan est consomme ici, sous forme de
 * bandeau, pour ne pas ressortir en panneau au prochain passage au camp.
 */
const annoncerMortEnRelance = (bilan) => {
  runtimeState.bilanEnAttente = null;
  if (!bilan) return;
  const perte =
    bilan.runesEpargnees > 0
      ? `${formatNumber(bilan.runesEpargnees)} runes épargnées`
      : `${formatNumber(bilan.runesPerdues)} runes perdues`;
  showEventBanner({
    title: "Expédition perdue",
    kind: "danger",
    text: `${bilan.bourreau?.nom || "Un ennemi"} vous a vaincu après ${bilan.ennemis} ennemi(s) : ${perte}. Relance en cours.`,
  });
};

export const handleDeath = () => {
  playSfx("death");
  const biomeAtDeath = gameState.world.currentBiome;
  const bourreau = runtimeState.currentEnemyGroup?.[0] || null;
  const portees = Math.floor(gameState.runes.carried || 0);
  const ferveurPerdue = Math.floor(runtimeState.ferveurBank || 0);
  /*
   * Premiere mort d'une partie : les runes portees vont au coffre, une seule
   * fois (voir bilan.js). La Ferveur, elle, reste un pari et part toujours.
   */
  const epargnee = portees > 0 && consommerPremiereMort();
  if (epargnee) {
    gameState.runes.banked += portees;
    ActionLog(
      `Première chute : la Grâce vous épargne. Vos ${formatNumber(portees)} runes rejoignent le coffre. La prochaine fois, elles seront perdues.`,
      "log-runes",
    );
  } else {
    ActionLog("Vous êtes mort. Les runes portées sont perdues ...");
  }
  addJournalEntry(
    "checkpoint",
    "Expédition interrompue",
    epargnee
      ? "Votre tentative s'effondre ici. La Grâce vous rend vos runes, pour cette fois."
      : "Votre tentative s'effondre ici. Les runes portées sont perdues.",
    gameState.world.currentBiome,
  );
  jalon("first_death", {
    cause: bourreau?.id || "inconnue",
    enemy_rare: Boolean(bourreau?.isRare),
    enemy_boss: Boolean(bourreau?.isBoss),
    runes_lost: epargnee ? 0 : portees,
    deaths: compter("morts"),
  });
  gameState.runes.carried = 0;
  const bilan = cloreBilan({
    issue: ISSUES.MORT,
    bourreau,
    runesPerdues: (epargnee ? 0 : portees) + ferveurPerdue,
    runesEpargnees: epargnee ? portees : 0,
    ferveurPerdue,
  });
  // La reserve de Ferveur part avec l'expedition : c'est tout l'enjeu.
  if (runtimeState.ferveurBank > 0) {
    ActionLog(
      `Ferveur perdue : ${formatNumber(Math.floor(runtimeState.ferveurBank))} runes de prime s'évanouissent.`,
      "log-crit",
    );
    runtimeState.ferveurBank = 0;
  }
  // Annule les contrats « sans mourir », ou qu'on soit tombe.
  signalerContrat("mort", 1, null);
  gameState.world.isExploring = false;
  gameState.playerEffects = [];
  gameState.ennemyEffects = [];
  gameState.ashesOfWaruses = {};
  runtimeState.playerArmorDebuff = 0;
  runtimeState.enemyIntent = null;
  clearRunBuffs();
  saveGame();

  /*
   * Relance automatique.
   *
   * Le garde-fou n'est pas decoratif : sans lui, un joueur qui active la
   * relance sur un biome trop dur boucle indefiniment sur sa propre mort sans
   * jamais s'en apercevoir. Au bout de MAX_AUTO_DEATHS morts consecutives sans
   * avoir boucle un seul cycle, on coupe et on le dit.
   *
   * Le compteur se remet a zero des qu'un cycle est nettoye (handleVictory).
   */
  const auto = gameState.automation;
  if (auto?.autoRestart) {
    runtimeState.autoRestartDeaths = (runtimeState.autoRestartDeaths || 0) + 1;
    if (runtimeState.autoRestartDeaths >= MAX_AUTO_DEATHS) {
      auto.autoRestart = false;
      runtimeState.autoRestartDeaths = 0;
      /*
       * Le journal de combat disparait avec le retour au camp : le joueur
       * retrouvait sa relance eteinte sans savoir pourquoi. Le bilan et la
       * puce du camp le disent.
       */
      runtimeState.relanceCoupee = MAX_AUTO_DEATHS;
      bilan.relanceCoupee = MAX_AUTO_DEATHS;
      ActionLog(
        `Relance automatique coupée après ${MAX_AUTO_DEATHS} morts sans progresser.`,
        "log-crit",
      );
      saveGame();
      delayedSetTimeout(() => toggleView("camp"), 2500);
      updateUI();
      return;
    }
    ActionLog("Relance automatique de l'expédition...", "log-runes");
    // Pas de panneau : il bloquerait un joueur qui a choisi de ne pas
    // regarder. Le bilan passe par un bandeau qui ne demande rien.
    annoncerMortEnRelance(bilan);
    delayedSetTimeout(() => {
      runtimeState.currentCombatSession++;
      startExploration(biomeAtDeath);
    }, 2000);
    updateUI();
    return;
  }

  // If offline-time use is enabled and we still have banked time, automatically
  // restart the exploration in the same biome. Otherwise return to camp as before.
  if (
    gameState.save?.useOfflineTime &&
    (gameState.save.offlineTimeBank || 0) > 0
  ) {
    annoncerMortEnRelance(bilan);
    delayedSetTimeout(() => {
      runtimeState.currentCombatSession++;
      startExploration(biomeAtDeath);
    }, 1000);
  } else {
    // toggleView("camp") affiche le bilan en attente (voir ui.js).
    delayedSetTimeout(() => toggleView("camp"), DELAI_RETOUR_APRES_MORT_MS);
  }
};

export const handleDrops = (sessionId) => {
  const eff = getEffectiveStats();
  const intBonus =
    1 +
    Math.min(INT_RUNE_CAP, eff.intelligence / 100) +
    (eff.runeGainMult || 0);
  let wasABossEncounter = false;
  if (runtimeState.defeatedEnemies.length > 1) {
    ActionLog("Vous avez triomphé ! Voici un détail des gains : ", "log-crit");
  }
  remettrePremierButin();
  runtimeState.defeatedEnemies.forEach((enemy) => {
    jalon("first_enemy_defeated", { enemy: enemy.id || "inconnu" });
    noterEnnemi(enemy);
    if (enemy.isBoss) {
      wasABossEncounter = true;
      jalon("first_boss_defeated", {
        boss: enemy.id || "inconnu",
        attempts: gameState.suivi?.tentativesBoss || 0,
        deaths: gameState.suivi?.morts || 0,
      });
      /*
       * On note le biome, pas le boss : c'est le biome qui figure dans la
       * liste des boss principaux, et deux zones peuvent partager un modele
       * de creature.
       */
      const zone = gameState.world.currentBiome;
      if (!gameState.world.defeatedBosses) gameState.world.defeatedBosses = [];
      if (zone && !gameState.world.defeatedBosses.includes(zone)) {
        gameState.world.defeatedBosses.push(zone);
        // getProgressionCap() relit la liste qu'on vient d'etendre, donc la
        // valeur annoncee est deja la nouvelle.
        if (MAIN_BOSS_BIOMES.includes(zone)) {
          ActionLog(
            `Le chemin s'ouvre : niveau maximum porte à ${getProgressionCap()}.`,
            "log-crit",
          );
        }
      }
    }
    const runesAwarded = Math.floor(enemy.runes * intBonus) || 1;
    gameState.runes.carried += Math.floor(runesAwarded);
    envolerRunes(runesAwarded);
    /*
     * La prime de Ferveur ne passe PAS par runes.carried : celles-ci sont
     * encaissees a chaque cycle nettoye, ce qui la mettrait aussitot a l'abri
     * et supprimerait le pari. Elle attend dans une reserve a part, versee au
     * repli volontaire et perdue a la mort. Voir escalation.js.
     */
    signalerContrat(
      "monstre",
      1,
      gameState.world.currentBiome,
      etiquettesEnnemi(enemy, runtimeState.defeatedEnemies.length),
    );
    if (enemy.isRare) signalerContrat("rare", 1, gameState.world.currentBiome);
    if (enemy.isBoss) signalerContrat("boss", 1, gameState.world.currentBiome);

    const prime = getPrimeFerveur(runesAwarded, runtimeState.currentLoopCount);
    if (prime > 0) {
      runtimeState.ferveurBank += prime;
    }
    ActionLog(
      `${enemy.name} a été vaincu ! (+${formatNumber(runesAwarded)} runes${
        prime > 0 ? ` · +${formatNumber(prime)} en Ferveur` : ""
      })`,
      "log-runes",
    );
    if (enemy.isRare && enemy.drops) {
      enemy.drops.forEach((loot) => {
        if (loot.ashId) {
          if (
            !gameState.ashesOfWarOwned.includes(loot.ashId) &&
            Math.random() < loot.chance
          ) {
            gameState.ashesOfWarOwned.push(loot.ashId);
            noterCendreObtenue(loot.ashId);
            ActionLog(
              `OBJET UNIQUE OBTENU : Cendre de Guerre - ${ASHES_OF_WAR[loot.ashId].name} !`,
              "log-crit",
            );
          }
        } else if (loot.id && Math.random() < loot.chance) {
          dropItem(loot.id);
        }
      });
    }
  });
  if (wasABossEncounter) {
    runtimeState.areaCleared = true;
  }
  runtimeState.defeatedEnemies = []; // Clear after processing
};

/**
 * Verse la reserve de Ferveur au coffre. A n'appeler que sur un repli
 * VOLONTAIRE : c'est la seule facon de securiser la prime.
 */
export const encaisserFerveur = (raison = "Repli") => {
  const montant = Math.floor(runtimeState.ferveurBank || 0);
  if (montant <= 0) {
    runtimeState.ferveurBank = 0;
    return 0;
  }
  gameState.runes.banked += montant;
  noterMiseALAbri(montant);
  runtimeState.ferveurBank = 0;
  ActionLog(
    `${raison} : ${formatNumber(montant)} runes de Ferveur mises à l'abri.`,
    "log-runes",
  );
  addJournalEntry(
    "checkpoint",
    "Ferveur encaissée",
    `Vous rentrez avec ${formatNumber(montant)} runes de prime.`,
    gameState.world.currentBiome,
  );
  return montant;
};

/** Libelle du repli declenche par « Replier au cycle N ». */
const RAISON_OBJECTIF = "Objectif de cycles atteint";

/** Termine un retour reussi avant que l'interface n'affiche le camp. */
export const terminerRetourAuCamp = (raison = "Repli au camp") => {
  const revenaitDExpedition = gameState.world.isExploring;
  // Groupe entierement abattu mais victoire pas encore reglee (voir
  // handleVictory) : le butin et les runes de ce combat sont gagnes, on les
  // verse avant de compter ce qui rentre au coffre. Un groupe entame mais
  // encore debout ne rapporte rien, comme avant.
  if (
    revenaitDExpedition &&
    runtimeState.defeatedEnemies.length > 0 &&
    runtimeState.currentEnemyGroup.length === 0
  ) {
    handleDrops(runtimeState.currentCombatSession);
  }
  const ferveur = revenaitDExpedition ? encaisserFerveur(raison) : 0;
  const portees = encaisserRunes(gameState);
  noterMiseALAbri(portees);
  const montant = portees + ferveur;
  if (revenaitDExpedition) {
    jalon("first_retreat", { runes_secured: montant });
    cloreBilan({
      issue: raison === RAISON_OBJECTIF ? ISSUES.OBJECTIF : ISSUES.REPLI,
    });
  }
  gameState.world.isExploring = false;
  runtimeState.currentCombatSession++;
  runtimeState.enemyIntent = null;
  clearRunBuffs();
  gameState.ui.currentScreen = "hub";
  saveGame("retour-au-camp");
  return { revenaitDExpedition, montant, ferveur };
};

export const handleVictory = (sessionId) => {
  /*
   * combat.js programme cet appel 500 ms apres le dernier coup. Un repli dans
   * cet intervalle ferme l'expedition, puis la victoire arrivait quand meme :
   * elle creditait des runes PORTEES a un joueur revenu au camp, que l'en-tete
   * affichait comme une somme en danger alors que plus rien ne l'etait.
   * terminerRetourAuCamp() regle desormais la victoire en attente ; celle qui
   * arrive apres coup n'a plus rien a faire.
   */
  if (sessionId !== runtimeState.currentCombatSession) return;
  handleDrops(sessionId);
  gameState.ennemyEffects = [];
  runtimeState.playerArmorDebuff = 0;
  gameState.world.progress++;
  updateStepper();

  if (runtimeState.areaCleared) {
    markCodexBiomeCleared(gameState.world.currentBiome);
    runtimeState.areaCleared = false;
    runtimeState.usedRenaissance = false;
    runtimeState.usedAbsolution = false;
    runtimeState.avareUtilise = false;
    if (gameState.runes.carried > 0) playSfx("runes");
    noterMiseALAbri(gameState.runes.carried);
    noterCycle();
    gameState.runes.banked += gameState.runes.carried;
    gameState.runes.carried = 0;

    const currentBiome = BIOMES[gameState.world.currentBiome];
    gameState.world.rareSpawnsCount = 0;
    runtimeState.ashUsesLeft = gameState.equippedAsh
      ? ASHES_OF_WAR[gameState.equippedAsh].maxUses + getRebirthAshBonus()
      : 0;

    ActionLog("BOSS VAINCU !");
    playSfx("bossDown");
    addJournalEntry(
      "checkpoint",
      "Zone nettoyée",
      `${currentBiome.name} cède enfin. Les routes changent autour de vous.`,
      gameState.world.currentBiome,
    );
    const biomeId = gameState.world.currentBiome;
    const trial = getTrialByBiome(biomeId);
    if (trial) {
      if (markTrialCleared(trial.id)) {
        ActionLog(`ÉPREUVE ACCOMPLIE : ${trial.name} !`, "log-crit");
        addJournalEntry(
          "checkpoint",
          "Épreuve accomplie",
          `${trial.name} tombe. Rien à ramasser : c'était le but.`,
          biomeId,
        );
      } else {
        ActionLog(`${trial.name} tombe à nouveau.`, "log-crit");
      }
    } else if (markFinalBiomeCleared(biomeId)) {
      ActionLog(
        "La route est achevée. La Renaissance vous attend au camp.",
        "log-crit",
      );
      /*
       * La ligne de journal ne suffisait pas : dans un jeu qui tourne seul,
       * l'expedition enchaine le cycle suivant et la ligne file hors de vue.
       * Le bandeau reste en haut de page, sur tous les ecrans, jusqu'a ce que
       * le joueur le ferme ; l'onglet Hub garde ensuite une pastille (voir
       * renderEndgamePanel dans ui.js).
       */
      afficherAvis(
        "La Bête d'Elden est tombée : vous avez terminé le jeu. La Renaissance et les Épreuves sont ouvertes au camp, cadre Fin de partie.",
        "unlock",
      );
      addJournalEntry(
        "checkpoint",
        "Fin de partie",
        "La Bête d'Elden est tombée. La Renaissance et les Épreuves sont ouvertes au camp.",
        biomeId,
      );
    }

    const prepUnlocks = grantPreparationRewardForBiome(
      gameState.world.currentBiome,
    );
    if (prepUnlocks.length) {
      ActionLog(
        `Nouvelle préparation disponible : ${prepUnlocks.join(", ")}.`,
        "log-crit",
      );
    }

    if (currentBiome.unlocks) {
      let newlyUnlockedCount = 0;

      currentBiome.unlocks.forEach((biomeId) => {
        // On vérifie si le biome existe et s'il n'est pas déjà débloqué
        if (
          BIOMES[biomeId] &&
          !gameState.world.unlockedBiomes.includes(biomeId)
        ) {
          gameState.world.unlockedBiomes.push(biomeId);
          addJournalEntry(
            "unlock",
            "Nouvelle zone",
            `${BIOMES[biomeId].name} rejoint votre atlas de campagne.`,
            biomeId,
          );
          ActionLog(`Nouvelle zone découverte : ${BIOMES[biomeId].name} !`);
          newlyUnlockedCount++;
        }
      });

      // Si au moins une zone a été découverte, on fait l'annonce et on sauvegarde
      if (newlyUnlockedCount > 0) {
        sendDiscordAnnouncement(MONSTERS[currentBiome.boss].name);
        saveGame();
        updateUI();
      }
    }

    const currentLootTable = LOOT_TABLES[gameState.world.currentBiome];
    if (currentLootTable) {
      /*
       * Les tables acceptent desormais des cendres (`ashId`) en plus des
       * objets. Sans ca, les cendres ne pouvaient tomber que des monstres
       * rares, et une entree `{ id: "great_shield" }` — une cendre glissee
       * dans la table de Caelid Ouest — etait silencieusement perdue :
       * dropItem() sort sans rien dire sur un identifiant inconnu.
       */
      const eligibleLoot = currentLootTable.filter((lootItem) => {
        if (lootItem.ashId) {
          return !gameState.ashesOfWarOwned.includes(lootItem.ashId);
        }
        const inventoryItem = gameState.inventory.find(
          (i) => i.id === lootItem.id,
        );
        return !inventoryItem || inventoryItem.level < 10;
      });

      /*
       * lootChanceMult donne des TIRAGES supplementaires.
       *
       * Le trait "Offrande bestiale" annonçait +120% de chance de butin et
       * posait lootChanceMult: 2.2, que rien ne lisait. Il n'y avait de toute
       * facon aucune chance a multiplier : le butin tombe systematiquement a
       * la fin d'un biome, getWeightedDrop choisit lequel et non si.
       *
       * 2.2 se lit donc : deux objets garantis, plus 20% de chance d'un
       * troisieme.
       */
      const tirages =
        Math.max(1, getRunModifier("lootChanceMult", 1)) +
        getFerveurTiragesButin(runtimeState.currentLoopCount);
      const garantis = Math.floor(tirages);
      const total = garantis + (Math.random() < tirages - garantis ? 1 : 0);

      for (let n = 0; n < total; n += 1) {
        const rolled =
          eligibleLoot.length > 0 ? getWeightedDrop(eligibleLoot) : null;
        if (rolled?.ashId) {
          if (!gameState.ashesOfWarOwned.includes(rolled.ashId)) {
            gameState.ashesOfWarOwned.push(rolled.ashId);
            noterCendreObtenue(rolled.ashId);
            ActionLog(
              `CENDRE DE GUERRE OBTENUE : ${ASHES_OF_WAR[rolled.ashId].name} !`,
              "log-crit",
            );
          }
        } else {
          dropItem(rolled?.id || "rune_fragment");
        }
      }
      saveGame();
    }

    runtimeState.currentLoopCount++;
    /*
     * Un cycle boucle sans qu'aucune cendre n'ait ete activee vaut une
     * etiquette : c'est ce qui fait avancer le contrat « Discipline », sans
     * qu'il faille un evenement de plus dans la boucle.
     */
    const etiquettesCycle = runtimeState.ashUsedThisLoop
      ? []
      : [FILTRES.SANS_CENDRE];
    runtimeState.ashUsedThisLoop = false;
    signalerContrat("cycle", 1, gameState.world.currentBiome, etiquettesCycle);
    /*
     * La Ferveur se signale en PALIER atteint et non en increment : c'est un
     * rang courant, pas un cumul. avancerContrat le sait et prend le maximum.
     */
    signalerContrat(
      "ferveur",
      getFerveurRang(runtimeState.currentLoopCount),
      gameState.world.currentBiome,
    );
    gameState.world.progress = 0;
    gameState.world.checkpointReached = false;
    // Un cycle boucle : l'expedition progresse, le garde-fou repart de zero.
    runtimeState.autoRestartDeaths = 0;

    updateCycleDisplay();

    /*
     * Repli automatique. Les runes portees sont encaissees a chaque cycle
     * nettoye, mais celles du cycle en cours sont perdues a la mort : pouvoir
     * s'arreter a un nombre de cycles choisi evite de tout risquer en boucle.
     */
    const stopAt = gameState.automation?.stopAfterCycle || 0;
    if (stopAt > 0 && runtimeState.currentLoopCount >= stopAt) {
      ActionLog(
        `Objectif de ${stopAt} cycle(s) atteint : repli au camp.`,
        "log-crit",
      );
      terminerRetourAuCamp(RAISON_OBJECTIF);
      delayedSetTimeout(() => toggleView("camp"), 1500);
      updateUI();
      return;
    }

    ActionLog(`--- DÉBUT DU CYCLE ${runtimeState.currentLoopCount + 1} ---`);
    if (runtimeState.currentLoopCount > 0) {
      ActionLog(
        getFerveurLibelle(runtimeState.currentLoopCount),
        "log-ash-activation",
      );
    }

    delayedSetTimeout(() => {
      updateStepper();
      nextEncounter(sessionId);
    }, 3000);
  } else {
    delayedSetTimeout(() => nextEncounter(sessionId), 1000);
  }
  updateUI();
};

const handleCampfireEvent = (sessionId) => {
  gameState.world.checkpointReached = true;
  const container = document.getElementById("game-container");
  container.classList.add("blink-effect");

  noterMiseALAbri(gameState.runes.carried);
  gameState.runes.banked += gameState.runes.carried;
  gameState.runes.carried = 0;
  runtimeState.playerCurrentHp = getHealth(getEffectiveStats().vigor);

  updateHealthBars();
  updateUI();
  saveGame();

  delayedSetTimeout(() => {
    container.classList.remove("blink-effect");
    ActionLog("Site de grâce touché. Runes sécurisées.");
    addJournalEntry(
      "checkpoint",
      "Site de grâce",
      "Vous sécurisez vos runes et reformez votre souffle avant la seconde moitié de la zone.",
      gameState.world.currentBiome,
    );
    nextEncounter(sessionId);
  }, 1200);
};

export function nextEncounter(sessionId) {
  if (sessionId !== runtimeState.currentCombatSession) return;

  const biome = BIOMES[gameState.world.currentBiome];
  const midPoint = Math.floor(biome.length / 2);

  if (
    gameState.world.progress === midPoint &&
    !gameState.world.checkpointReached
  ) {
    handleCampfireEvent(sessionId);
    return;
  }
  if (devSpawnQueue.length > 0) {
    const devMonsterId = devSpawnQueue.shift();
    spawnMonster(devMonsterId, sessionId);
    return;
  }

  if (gameState.world.progress >= biome.length) {
    spawnMonster(biome.boss, sessionId);
    return;
  }

  const canTriggerEvent =
    gameState.world.progress > 0 &&
    gameState.world.progress !== gameState.world.lastEventProgress &&
    Math.random() < 0.22;

  if (canTriggerEvent) {
    const eventDef = getWeightedBiomeEvent(gameState.world.currentBiome);
    const eventResult = resolveBiomeEvent(
      eventDef,
      gameState.world.currentBiome,
    );
    gameState.world.lastEventProgress = gameState.world.progress;

    if (eventResult?.log) {
      ActionLog(eventResult.log, "log-event");
      // Le journal seul ne suffisait pas : la banniere rend l'evenement visible.
      showEventBanner({
        title: eventDef?.title,
        kind: eventDef?.kind,
        text: eventResult.log,
      });
    }

    if (eventResult?.applyHazard) {
      const hazardMap = {
        poison: "POISON",
        gel: "FROSTBITE",
        folie: "STUN",
        putrefaction: "SCARLET_ROT",
      };
      if (hazardMap[eventResult.applyHazard]) {
        gameState.playerEffects.push({
          id: hazardMap[eventResult.applyHazard],
          duration: eventResult.hazardValue || 1,
        });
      }
      updateHealthBars();
      updateUI();
    }

    if (
      eventResult?.forceRare &&
      biome.rareMonsters?.length &&
      elitesAutorisees(gameState.stats.level)
    ) {
      const rareId =
        biome.rareMonsters[
          Math.floor(Math.random() * biome.rareMonsters.length)
        ];
      gameState.world.rareSpawnsCount++;
      spawnMonster(rareId, sessionId);
      return;
    }
  }

  // Pas d'elite devant un personnage qui debute : voir debut.js.
  const canSpawnRare =
    biome.rareMonsters &&
    elitesAutorisees(gameState.stats.level) &&
    gameState.world.rareSpawnsCount < (biome.maxRareSpawns || 0);

  const rareSpawnChance =
    0.15 * getRunModifier("rareChanceMult", 1) * getRebirthRareMult();
  if (canSpawnRare && Math.random() < rareSpawnChance) {
    const rareId =
      biome.rareMonsters[Math.floor(Math.random() * biome.rareMonsters.length)];
    if (!MONSTERS[rareId]) {
      console.log(`ENNEMI INCONNU : ${rareId}`);
      nextEncounter(sessionId);
      return;
    }
    gameState.world.rareSpawnsCount++;
    spawnMonster(rareId, sessionId);
    return;
  }
  spawnMonster(
    biome.monsters[Math.floor(Math.random() * biome.monsters.length)],
    sessionId,
  );
  return;
}

export const startExploration = (biomeId) => {
  if (gameState.world.isExploring) {
    toggleView("biome");
    return;
  }

  runtimeState.currentLoopCount = 0;
  runtimeState.currentCombatSession++;
  ouvrirBilan(biomeId);
  compter("expeditions");
  jalon("first_expedition_started", { biome: biomeId });
  // Le rattrapage est propre a une expedition : une dette laissee par la
  // precedente offrirait des etapes gratuites au demarrage de celle-ci.
  reinitialiserRattrapage();
  runtimeState.usedRenaissance = false;
  // Bourse plombee (ECONOME) : "une fois par expedition", meme portee que
  // usedRenaissance ci-dessus.
  runtimeState.avareUtilise = false;
  const sessionAtStart = runtimeState.currentCombatSession;
  const biome = BIOMES[biomeId];
  clearRunBuffs();
  gameState.world.isExploring = true;
  gameState.world.currentBiome = biomeId;
  gameState.world.progress = 0;
  gameState.world.checkpointReached = false;
  gameState.world.activeBiomeHazards = biome.hazards || [];
  // Traits du biome : la regle locale qui distingue la zone. Voir biome-traits.js.
  gameState.world.activeTraits = biome.traits || [];
  gameState.world.lastEventProgress = -1;
  runtimeState.defeatedEnemies = [];
  gameState.playerEffects = [];
  gameState.ennemyEffects = [];
  gameState.world.rareSpawnsCount = 0;
  runtimeState.enemyIntent = null;
  const selectedAsh = ASHES_OF_WAR[gameState.equippedAsh];
  runtimeState.ashUsesLeft = selectedAsh
    ? selectedAsh.maxUses + getRebirthAshBonus()
    : 0;
  runtimeState.ashIsPrimed = false;
  runtimeState.ashUsedThisLoop = false;
  runtimeState.nextNbAtkBonus = 0;
  applyPreparationLoadout();
  // Apres applyPreparationLoadout, qui vide activeRunBuffs.
  getTraitRunBuffs(gameState.world.activeTraits).forEach(registerRunBuff);

  runtimeState.playerCurrentHp = getHealth(getEffectiveStats().vigor);

  document.getElementById("action-log").innerHTML = "";

  toggleView("biome");

  document.getElementById("current-biome-text").innerText = biome.name;
  addJournalEntry(
    "departure",
    "Départ d'expédition",
    `Vous entrez dans ${biome.name}. Dangers dominants : ${describeHazards(biomeId)}.`,
    biomeId,
  );

  updateHealthBars();
  updateStepper();

  nextEncounter(sessionAtStart);
};

/*
 * Annonce Discord — desactivee.
 *
 * L'implementation precedente contenait l'URL du webhook EN CLAIR dans ce
 * fichier. Un webhook Discord n'est pas une cle d'API : quiconque l'a peut
 * poster ce qu'il veut dans le salon, sans limite et sans authentification.
 * Dans un depot public, c'etait une porte ouverte.
 *
 * L'URL est retiree, mais elle reste dans l'historique git : le seul correctif
 * reel est de SUPPRIMER ce webhook dans les parametres du salon Discord et
 * d'en creer un autre.
 *
 * Un webhook ne peut pas etre appele depuis le navigateur de toute facon :
 * Discord ne renvoie pas d'en-tete CORS, d'ou le proxy tiers qu'utilisait
 * l'ancienne version — lequel voyait passer chaque annonce. Une annonce
 * automatique fiable demande un petit service cote serveur qui garde le
 * secret ; tant qu'il n'existe pas, cette fonction ne fait rien.
 */
function sendDiscordAnnouncement(bossName) {
  return;
}
