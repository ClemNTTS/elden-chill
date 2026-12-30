import { celebrerEquipement, celebrerNiveau } from "./juice.js";
import { ActionLog } from "./ui-action-log.js";
import {
  NOM_PANOPLIE_MAX,
  capturerPanoplie,
  normaliserPanoplies,
  panoplieVide,
  resoudrePanoplie,
} from "./loadouts.js";
import { BIOMES } from "./biome.js";
import {
  CONTRACTS_MIN_LEVEL,
  CONTRACT_ITEM_IDS,
  SETS_PAR_ARCHETYPE,
  SET_UNIVERSEL,
} from "./constants.js";
import {
  RARETES,
  attenteAvantRelance,
  avancerContrat,
  formaterAttente,
  ecoulerEcheance,
  etapeSuivanteChaine,
  faveurApresContrat,
  genererContrat,
  normaliserContrat,
  normaliserFaveur,
  peutRelancer,
  primeDeChaine,
} from "./contracts.js";
import { filtresPossiblesPourZone } from "./contrats-zone.js";
import { addJournalEntry } from "./systems.js";
import { startExploration } from "./core.js";
import {
  getCritPointsAvailable,
  resetCritRanks,
  spendCritPoint,
  syncCritStats,
} from "./crit.js";
import { ITEMS, objetUtilisable } from "./item.js";
import { jalon } from "./telemetrie.js";
import { facteurCoutDebut } from "./debut.js";
import {
  LEVEL_PER_MAIN_BOSS,
  REBIRTH_LEVEL_BONUS,
  REBIRTH_RUNE_BONUS,
  TRIALS,
  canRebirth,
  getMaxLevel,
  getNextMainBoss,
  getRebirthCount,
  investRebirthPoint,
  performRebirth,
  REBIRTH_NODES,
} from "./rebirth.js";
import { clearSaveStorage, saveGame, suspendreSauvegarde } from "./save.js";
import { gameState, runtimeState } from "./state.js";
import { afficherAvis, direAuJoueur, updateUI } from "./ui.js";
import { dialogue } from "./ui-dialogue.js";

/*
 * Le critique n'est plus achetable avec des runes et ne consomme plus de
 * niveau du budget global : il a sa propre monnaie, un point tous les
 * 10 niveaux, geree par crit.js. Seules les quatre stats principales restent
 * ici.
 */
const upgradeCosts = {
  vigor: 1,
  strength: 1,
  dexterity: 1,
  intelligence: 1,
};

const MAIN_STATS = new Set(Object.keys(upgradeCosts));

/** Depense un point de competence critique. Expose a l'interface. */
export const investCritPoint = (track, count = 1) => {
  if (!spendCritPoint(track, count)) return;
  saveGame("invest_crit_point");
  updateUI();
};

/** Rend tous les points critiques. Gratuit : ils viennent du niveau. */
export const respecCritPoints = async () => {
  // Le texte de confirmation de la renaissance avait ete copie ici par
  // erreur : il lisait un `next` qui n'existe pas dans cette portee, et
  // l'exception levee empechait toute reinitialisation.
  if (
    !(await dialogue.demander(
      "Réinitialiser vos points de critique ? Tous les points vous seront rendus.",
      { valider: "Réinitialiser" },
    ))
  ) {
    return;
  }
  resetCritRanks();
  saveGame("respec_crit_points");
  updateUI();
};

export { getCritPointsAvailable };

/* ------------------------------------------------------------------ */
/* Fin de partie                                                      */
/* ------------------------------------------------------------------ */

/**
 * Investit un point de renaissance dans un noeud de l'arbre.
 *
 * DEFINITIF : l'arbre ne se reinitialise plus, le choix des points est une
 * decision de build a part entiere. D'ou la confirmation, pour qu'un clic de
 * trop ne coute pas un point pour toujours.
 */
export const investRebirthNode = async (nodeId) => {
  const node = REBIRTH_NODES.find((n) => n.id === nodeId);
  if (!node) return;
  if (
    !(await dialogue.demander(
      `Investir un point dans ${node.name} ? (${node.detail}) Ce choix est définitif.`,
      { valider: "Investir" },
    ))
  ) {
    return;
  }
  if (!investRebirthPoint(nodeId)) return;
  gameState.save.maxLevel = getMaxLevel();
  saveGame("invest_rebirth_node");
  updateUI();
};

/** Lance une epreuve. Ce sont des biomes hors graphe, jamais debloques. */
export const startTrial = (trialId) => {
  const trial = TRIALS.find((t) => t.id === trialId);
  if (!trial || !canRebirth()) return;
  if (gameState.world.isExploring) {
    direAuJoueur(
      "Terminez ou quittez votre expédition en cours avant d'affronter une épreuve.",
    );
    return;
  }
  startExploration(trial.biomeId);
};

/**
 * Renaissance. Double confirmation : c'est la seule action du jeu qui detruit
 * volontairement une partie entiere, et elle n'est pas annulable.
 */
export const requestRebirth = async () => {
  if (!canRebirth()) return;
  if (gameState.world.isExploring) {
    direAuJoueur(
      "Terminez ou quittez votre expédition en cours avant de renaître.",
    );
    return;
  }
  const next = getRebirthCount() + 1;
  const resume = [
    `Renaître pour la ${next}e fois ?`,
    "",
    "Vous perdez : niveau, statistiques, points critiques, runes,",
    "inventaire, équipement et zones débloquées.",
    "Vous gardez : codex, cendres de guerre, bénédictions et atouts.",
    "",
    `Gain permanent : +${Math.round(REBIRTH_RUNE_BONUS * 100)}% de gain de runes`,
    `et +${REBIRTH_LEVEL_BONUS} au niveau maximum.`,
  ].join(String.fromCharCode(10));
  if (
    !(await dialogue.demander(resume, { valider: "Renaître", danger: true }))
  ) {
    return;
  }
  performRebirth();
  gameState.save.maxLevel = getMaxLevel();
  syncCritStats();
  saveGame("rebirth");
  // Pas d'annonce bloquante ici : la page se recharge sur la nouvelle partie,
  // dont le compteur de Renaissances dit deja tout.
  /*
   * Rechargement, comme apres un import de sauvegarde (game.js).
   *
   * updateUI() seul ne suffisait pas : plusieurs vues ne sont construites
   * qu'au chargement et gardaient l'ancienne partie. Le joueur acceptait la
   * Renaissance et ne voyait rien changer tant qu'il n'avait pas rafraichi.
   * La sauvegarde est deja ecrite, le beforeunload reecrit le meme etat.
   */
  window.location.reload();
};

export const equipAsh = (ashId) => {
  gameState.equippedAsh = gameState.equippedAsh === ashId ? null : ashId;
  saveGame("equip_ash");
  updateUI();
};

export const selectBlessing = (blessingId) => {
  if (blessingId == null) {
    gameState.preparation.selectedBlessingId = null;
    saveGame("select_blessing");
    updateUI();
    return;
  }
  if (!gameState.preparation.unlockedBlessings?.includes(blessingId)) return;
  gameState.preparation.selectedBlessingId = blessingId;
  saveGame("select_blessing");
  updateUI();
};

export const selectPreparationConsumable = (consumableId) => {
  if (consumableId == null) {
    gameState.preparation.selectedConsumableId = null;
    saveGame("select_consumable");
    updateUI();
    return;
  }
  if (!gameState.preparation.unlockedConsumables?.includes(consumableId))
    return;
  gameState.preparation.selectedConsumableId = consumableId;
  saveGame("select_consumable");
  updateUI();
};

/**
 * Cout du passage du niveau `niveau` au suivant.
 *
 * La formule etait ecrite deux fois, a l'identique, dans getUpgradeCost et
 * dans getMultiUpgradeCost. La rampe de debut de partie (debut.js) aurait du
 * etre ajoutee aux deux, et il suffisait d'en oublier une pour que l'achat par
 * cinq coute plus cher que cinq achats.
 */
export const coutDuNiveau = (statName, niveau) => {
  const baseCost = upgradeCosts[statName] || 10;
  const x = Math.max((niveau - 11) * 0.02, 0);
  const courbe = baseCost * ((x + 0.1) * (niveau + 81) ** 2 + 1);
  return Math.floor(courbe * facteurCoutDebut(niveau));
};

export const getUpgradeCost = (statName) =>
  coutDuNiveau(statName, gameState.stats.level);

export const getMultiUpgradeCost = (statName, count) => {
  let totalCost = 0;
  for (let i = 0; i < count; i += 1) {
    totalCost += coutDuNiveau(statName, gameState.stats.level + i);
  }
  return totalCost;
};

export const upgradeStat = (statName) => {
  if (!MAIN_STATS.has(statName)) return;
  const cost = getUpgradeCost(statName);

  if (gameState.stats.level >= getMaxLevel()) {
    direAuJoueur(
      (() => {
        // Meme message que la banniere du build : le joueur doit savoir quel
        // boss lever, pas seulement qu'il est bloque.
        const prochain = getNextMainBoss();
        return prochain
          ? `Niveau maximum atteint (${getMaxLevel()}). Abattez le boss de ${BIOMES[prochain]?.name || prochain} pour gagner ${LEVEL_PER_MAIN_BOSS} niveaux.`
          : `Niveau maximum atteint (${getMaxLevel()}). Montez une Renaissance ou investissez dans Volonté pour aller plus loin.`;
      })(),
    );
    return;
  }

  if (gameState.runes.banked >= cost) {
    gameState.runes.banked -= cost;

    gameState.stats[statName] += 1;
    gameState.stats.level++;
    gameState.stats.runesSpent = Math.floor(gameState.stats.runesSpent + cost);
    jalon("first_level_up", { stat: statName });
    saveGame("upgrade_stat");
    verifierDeblocageContrats();
    updateUI();
    celebrerNiveau({ stat: statName, niveau: gameState.stats.level });
  } else {
    direAuJoueur("Pas assez de runes pour renforcer votre lien avec la Grâce.");
  }
};

export const upgradeStatMultiple = (statName, count) => {
  if (!MAIN_STATS.has(statName)) return;
  const totalCost = getMultiUpgradeCost(statName, count);

  if (gameState.stats.level + count > getMaxLevel()) {
    direAuJoueur(
      `Vous atteindriez le niveau maximum. Vous ne pouvez ajouter que ${getMaxLevel() - gameState.stats.level} niveaux.`,
    );
    return;
  }

  if (gameState.runes.banked >= totalCost) {
    gameState.runes.banked -= totalCost;

    for (let i = 0; i < count; i += 1) {
      gameState.stats[statName] += 1;
      gameState.stats.level++;
    }
    // On comptabilise le cout reellement debite. L'ancienne version rappelait
    // getUpgradeCost() APRES le level++ : elle facturait donc les niveaux
    // L+1..L+n au lieu de L..L+n-1, gonflait runesSpent, et le remboursement
    // rendait plus de runes qu'il n'en avait ete depense.
    gameState.stats.runesSpent = Math.floor(
      gameState.stats.runesSpent + totalCost,
    );
    jalon("first_level_up", { stat: statName });
    saveGame("upgrade_stat_multiple");
    verifierDeblocageContrats();
    updateUI();
    celebrerNiveau({
      stat: statName,
      niveau: gameState.stats.level,
      gain: count,
    });
  } else {
    direAuJoueur("Pas assez de runes pour renforcer votre lien avec la Grâce.");
  }
};

export const refundRunes = async () => {
  if (
    !(await dialogue.demander("Récupérer vos runes ? Vous en perdrez 20 %.", {
      valider: "Récupérer",
      danger: true,
    }))
  ) {
    return;
  }

  gameState.runes.banked = Math.floor(
    gameState.runes.banked + gameState.stats.runesSpent * 0.8,
  );
  gameState.stats.runesSpent = 0;
  gameState.stats.level = 0;
  gameState.stats.vigor = 0;
  gameState.stats.strength = 0;
  gameState.stats.dexterity = 0;
  gameState.stats.intelligence = 0;
  resetCritRanks();
  gameState.stats.splashDamage = 0;
  gameState.stats.armor = 100;
  gameState.equipped = { weapon: null, armor: null, accessory: null };
  gameState.order = [null, null, null];
  saveGame("refund_runes");
  updateUI();
};

export const equipItem = (itemId) => {
  const itemData = ITEMS[itemId];
  if (!itemData) return;

  if (!itemData.type) {
    console.error("Type d'objet inconnu");
    return;
  }

  const typeSlot = {
    Arme: "weapon",
    Armure: "armor",
    Accessoire: "accessory",
  };

  const slotKey = typeSlot[itemData.type];

  const currentlyEquipped = gameState.equipped[slotKey];

  if (currentlyEquipped === itemId) {
    gameState.equipped[slotKey] = null;
  } else {
    // La carte de l'objet dit ce qu'il manque ; ici on refuse seulement.
    if (!objetUtilisable(itemId)) {
      direAuJoueur(
        "Condition non remplie : cet objet ne peut pas être équipé pour l'instant.",
      );
      return;
    }
    gameState.equipped[slotKey] = itemId;
  }

  runtimeState.filterChanged = true;
  // Les poings sont l'arme de depart : les remettre n'est pas un premier choix.
  if (gameState.equipped[slotKey] === itemId && itemId !== "fists") {
    jalon("first_item_equipped", { item: itemId, slot: slotKey });
  }
  saveGame("equip_item");
  updateUI();
  // On ne fete que l'equipement, pas le retrait.
  if (gameState.equipped[slotKey] === itemId) {
    celebrerEquipement({ slot: slotKey, itemId });
  }
};

/* ------------------------------------------------------------------ */
/* Contrats de zone                                                   */
/* ------------------------------------------------------------------ */

/** Etat des contrats, cree a la volee pour les sauvegardes anterieures. */
export const getEtatContrats = () => {
  if (!gameState.contracts || typeof gameState.contracts !== "object") {
    gameState.contracts = { actif: null, completed: 0, total: 0, faveur: 0 };
  }
  // Une sauvegarde d'avant la faveur, ou retouchee, ne doit pas la laisser
  // indefinie : tout le systeme lit ce nombre.
  gameState.contracts.faveur = normaliserFaveur(gameState.contracts.faveur);
  if (gameState.contracts.actif) {
    gameState.contracts.actif = normaliserContrat(gameState.contracts.actif);
    /*
     * Un contrat impossible est jete, sans delai ni confirmation.
     *
     * Les sauvegardes d'avant la garde de contrats-zone.js portent des
     * objectifs que leur zone ne peut pas honorer — une meute la ou les
     * monstres arrivent seuls. Les laisser en place condamnerait le joueur a
     * attendre vingt-quatre heures pour avoir le droit de relancer une barre
     * qui ne peut pas bouger.
     */
    const actif = gameState.contracts.actif;
    if (
      actif.filtre &&
      !filtresPossiblesPourZone(actif.biomeId).includes(actif.filtre)
    ) {
      gameState.contracts.actif = null;
      ActionLog(
        `Contrat annule : "${actif.titre}" demandait des proies que ${actif.nomBiome} n'abrite pas.`,
        "log-event",
      );
    }
  }
  return gameState.contracts;
};

/*
 * Les contrats sont un systeme de fin de partie : ils n'existent pas avant
 * CONTRACTS_MIN_LEVEL. Le verrou est pose ici, au niveau des regles, et pas
 * seulement dans l'affichage — sinon un contrat pourrait etre tire, avance ou
 * reclame par un chemin qui contourne le panneau.
 */
export const contratsDebloques = () =>
  (gameState.stats?.level || 0) >= CONTRACTS_MIN_LEVEL;

/*
 * Annonce du deblocage, une fois et une seule.
 *
 * Sans elle, les contrats apparaissaient en silence : le panneau se
 * materialisait dans le camp entre deux passages, et rien ne disait au joueur
 * ce que c'etait ni pourquoi c'etait la maintenant.
 *
 * Le drapeau vit dans gameState.contracts, donc il voyage avec la sauvegarde :
 * l'annonce ne se rejoue pas a chaque rechargement. Un joueur deja au-dela du
 * seuil au moment ou cette version arrive la verra une fois au demarrage
 * suivant — c'est voulu, la fonctionnalite est neuve pour lui aussi.
 *
 * Appelee depuis les trois endroits ou un niveau se gagne, et au chargement.
 * Volontairement pas depuis updateUI() : une fonction de rendu ne doit pas
 * ecrire dans la sauvegarde.
 */
export const verifierDeblocageContrats = () => {
  if (!contratsDebloques()) return false;
  const etat = getEtatContrats();
  if (etat.annonce) return false;

  etat.annonce = true;
  addJournalEntry(
    "quete",
    "Contrats de zone",
    `Niveau ${CONTRACTS_MIN_LEVEL} atteint : les zones déjà traversées redeviennent utiles.`,
  );
  afficherAvis(
    `Niveau ${CONTRACTS_MIN_LEVEL} : vous débloquez les CONTRATS DE ZONE. ` +
      "Un objectif à la fois, dans une région que vous avez déjà traversée, " +
      "paye en runes, en équipement exclusif et — pour les légendaires — en niveau. " +
      "Le panneau vous attend au camp.",
    "unlock",
  );
  saveGame("deblocage_contrats");
  return true;
};

/** Le contrat en cours, ou null tant que les contrats sont verrouilles. */
export const getContratActif = () =>
  contratsDebloques() ? getEtatContrats().actif : null;

/** Faveur accumulee, qui pousse la chance de contrat legendaire. */
export const getFaveurContrats = () => getEtatContrats().faveur;

/*
 * Zones eligibles : celles que le joueur a debloquees.
 *
 * Un contrat ne doit jamais viser une zone inaccessible — ce serait une
 * impasse silencieuse. Les zones anciennes restent dans le tirage : les y
 * ramener est tout l'objet du systeme.
 */
const zonesEligibles = () =>
  (gameState.world.unlockedBiomes || []).filter((id) => BIOMES[id]);

/*
 * Pieces d'une panoplie de contrat.
 *
 * Relue ici depuis ITEMS plutot qu'importee de items/contracts.js : cette
 * table importe state.js, qui importe item.js, qui la reagrege. Importer
 * items/contracts.js depuis actions.js faisait de ce module le point d'entree
 * du cycle et cassait le chargement de la page entiere
 * ("Cannot access 'CONTRACT_ITEMS' before initialization").
 */
const piecesDuSet = (setId) =>
  CONTRACT_ITEM_IDS.filter((id) => ITEMS[id]?.set === setId);

/*
 * Archetype dominant du joueur, d'apres ses statistiques investies.
 *
 * Les afflictions ne sont pas une statistique : on les detecte a l'equipement,
 * quand le joueur porte deja des pieces qui posent des statuts. C'est le seul
 * archetype qui se lit dans le build plutot que dans la feuille de stats.
 */
const archetypeDominant = () => {
  const s = gameState.stats;
  const portePieceStatut = Object.values(gameState.equipped).some((id) => {
    const objet = ITEMS[id];
    return (
      objet?.funcOnHit &&
      /Saignement|Putrefaction|Folie|Fleau/i.test(objet.description || "")
    );
  });
  if (portePieceStatut) return "afflictions";

  const candidats = [
    ["strength", s.strength || 0],
    ["dexterity", s.dexterity || 0],
    ["intelligence", s.intelligence || 0],
    ["vigor", s.vigor || 0],
  ];
  candidats.sort((a, b) => b[1] - a[1]);
  return candidats[0][1] > 0 ? candidats[0][0] : "strength";
};

/*
 * Pool de recompense d'un contrat.
 *
 * Le tirage est DIRIGE, et c'est indispensable : completer une panoplie de
 * trois pieces tirees au hasard parmi quinze demanderait des dizaines de
 * contrats rares ou legendaires. La recompense serait annoncee et jamais
 * atteinte.
 *
 * On vise donc le set de l'archetype du joueur, et en priorite les pieces
 * qu'il ne possede pas encore. Un set devient completable en trois contrats,
 * ce qui en fait un objectif plutot qu'une loterie.
 *
 * Quand le set est complet, le pool s'ouvre aux autres : le joueur qui a fini
 * sa panoplie peut en viser une seconde, ou monter le niveau des pieces
 * acquises grace aux copies.
 */
const possede = (id) => gameState.inventory.some((entree) => entree.id === id);

const poolRecompense = () => {
  const setVise = SETS_PAR_ARCHETYPE[archetypeDominant()];
  const manquantesDuSet = piecesDuSet(setVise).filter((id) => !possede(id));
  /*
   * L'Avare (SET_UNIVERSEL) ne remplace jamais le set d'archetype : il
   * s'ajoute. C'est le seul set qui ne cible personne en particulier — le
   * exclure ici reviendrait a le reserver aux joueurs qui ont deja fini le
   * leur, ce qui contredit sa raison d'etre (voir constants.js).
   */
  const manquantesUniverselles = piecesDuSet(SET_UNIVERSEL).filter(
    (id) => !possede(id),
  );
  const cibles = [...manquantesDuSet, ...manquantesUniverselles];
  if (cibles.length > 0) return cibles;

  /*
   * Le set vise est complet : on ouvre aux autres panoplies.
   *
   * On ne propose JAMAIS une piece deja possedee. Les pieces de contrat sont
   * `isAlwaysMax` — une copie n'ajoute pas un niveau, elle n'ajoute rien du
   * tout. Offrir un doublon en recompense d'un contrat legendaire serait pire
   * que de ne rien offrir, puisque le joueur aurait vu la promesse s'afficher.
   *
   * Quand tout est ramasse, le pool est vide et calculerRecompense convertit la
   * part d'objet en runes.
   */
  return CONTRACT_ITEM_IDS.filter((id) => !possede(id));
};

/**
 * Propose un nouveau contrat.
 *
 * @param {string|null} zonePreferee force la zone (sinon tirage parmi les
 *   zones debloquees)
 */
export const proposerContrat = (zonePreferee = null) => {
  if (!contratsDebloques()) return null;
  const etat = getEtatContrats();
  const zones = zonesEligibles();
  if (zones.length === 0) return null;

  const biomeId =
    zonePreferee && zones.includes(zonePreferee)
      ? zonePreferee
      : zones[Math.floor(Math.random() * zones.length)];

  const contrat = genererContrat({
    biomeId,
    nomBiome: BIOMES[biomeId]?.name || biomeId,
    niveauJoueur: gameState.stats.level || 1,
    objetsExclusifs: poolRecompense(),
    faveur: etat.faveur,
    // Sans ca, le tirage peut demander a une zone ce qu'elle ne produit
    // jamais — une meute la ou les monstres arrivent seuls. Voir
    // contrats-zone.js.
    filtresPossibles: filtresPossiblesPourZone(biomeId),
  });

  /*
   * La faveur est depensee par le TIRAGE, pas par la reclamation : c'est le
   * tirage qu'elle a influence. La garder apres avoir sorti un legendaire
   * rendrait le suivant presque certain.
   */
  if (contrat?.rarete === RARETES.LEGENDAIRE) etat.faveur = 0;

  etat.actif = contrat;
  saveGame("new_contract");
  updateUI();
  return contrat;
};

/**
 * Relance le contrat en cours et en tire un autre.
 *
 * Soumise a un delai depuis la demande : voir DELAI_REROLL_MS. La regle vit
 * dans contracts.js, ici on ne fait que refuser poliment.
 */
export const abandonnerContrat = async () => {
  const etat = getEtatContrats();
  if (!etat.actif) return;
  // Un contrat expire n'a plus rien a perdre : on ne demande ni delai ni
  // confirmation pour jeter ce qui est deja mort.
  if (etat.actif.expire) {
    etat.actif = null;
    proposerContrat();
    return;
  }
  if (!peutRelancer(etat.actif)) {
    ActionLog(
      `Ce contrat ne peut pas encore être relancé : ${formaterAttente(
        attenteAvantRelance(etat.actif),
      )} restantes.`,
      "log-warning",
    );
    return;
  }
  if (
    !(await dialogue.demander(
      `Relancer "${etat.actif.titre}" ? Un autre contrat sera propose.`,
      { valider: "Relancer" },
    ))
  ) {
    return;
  }
  etat.actif = null;
  proposerContrat();
};

/**
 * Verse la recompense d'un contrat honore et en propose un nouveau.
 *
 * Le niveau offert respecte le plafond de progression : un contrat ne doit pas
 * etre un moyen de le contourner, sans quoi il deviendrait la voie optimale et
 * viderait la trame principale de son role.
 */
export const reclamerContrat = () => {
  const etat = getEtatContrats();
  const contrat = etat.actif;
  if (!contrat || !contrat.honore) return;

  const { runes, objet, niveau } = contrat.recompense;

  if (runes > 0) {
    gameState.runes.banked += runes;
    ActionLog(`Contrat honore : +${runes} runes.`, "log-runes");
  }

  /*
   * Le pool ne propose jamais une piece deja possedee (voir poolRecompense),
   * mais une sauvegarde ancienne ou retouchee peut en porter une. On ne cree
   * pas de doublon : les pieces de contrat sont `isAlwaysMax`, une copie
   * n'apporterait rien et encombrerait l'inventaire.
   */
  if (objet && ITEMS[objet] && !possede(objet)) {
    gameState.inventory.push({
      id: objet,
      name: ITEMS[objet].name,
      level: ITEMS[objet].isAlwaysMax ? 10 : 1,
      count: 0,
    });
    ActionLog(`OBJET UNIQUE OBTENU : ${ITEMS[objet].name} !`, "log-crit");
  }

  if (niveau > 0) {
    if (gameState.stats.level < getMaxLevel()) {
      gameState.stats.level += niveau;
      // Le niveau offert va en Vigueur : c'est la statistique la moins
      // susceptible de casser un build, et la seule dont personne ne regrette
      // un point.
      gameState.stats.vigor += niveau;
      ActionLog(
        `Contrat légendaire : niveau ${gameState.stats.level} atteint.`,
        "log-crit",
      );
    } else {
      ActionLog(
        "Contrat légendaire : niveau maximum déjà atteint, le niveau offert est perdu.",
        "log-event",
      );
    }
  }

  /*
   * Chaine achevee : la prime finale tombe en plus de la recompense d'etape.
   * C'est elle qui paie la duree — sans quoi une chaine ne serait que trois
   * contrats a la suite, ce que le renouvellement automatique donne deja.
   */
  const prime = primeDeChaine(contrat);
  if (prime > 0) {
    gameState.runes.banked += prime;
    ActionLog(`CHAÎNE ACHEVÉE : +${prime} runes de prime.`, "log-crit");
  }

  etat.completed = (etat.completed || 0) + 1;
  etat.total = (etat.total || 0) + 1;
  etat.faveur = faveurApresContrat(etat.faveur, contrat.rarete);
  etat.actif = null;

  addJournalEntry(
    "checkpoint",
    "Contrat honore",
    contrat.chaine
      ? `${contrat.titre} — étape ${contrat.chaine.rang}/${contrat.chaine.sur}.`
      : `${contrat.titre} (${contrat.rarete}).`,
    contrat.biomeId,
  );

  /*
   * Etape suivante d'une chaine, dans une AUTRE zone : une chaine qui se
   * deroulerait sur place ne serait qu'un contrat decoupe en trois.
   */
  const suite = contrat.chaine ? tirerEtapeSuivante(contrat) : null;
  if (suite) {
    etat.actif = suite;
    ActionLog(
      `CHAÎNE : étape ${suite.chaine.rang}/${suite.chaine.sur} — ${suite.titre}.`,
      "log-crit",
    );
    saveGame("etape_chaine");
    updateUI();
    return;
  }

  // Renouvellement immediat : le joueur ne doit jamais se retrouver sans
  // contrat, c'est ce qui fait de ce systeme une boucle et non une liste.
  proposerContrat();
};

/*
 * Etape suivante d'une chaine, ancree ailleurs.
 *
 * Si le joueur n'a debloque qu'une seule zone, on ne peut pas changer de
 * region : la chaine y reste plutot que de s'interrompre. Le cas est theorique
 * — les contrats n'existent qu'a partir du niveau 100 — mais une chaine qui
 * s'evapore serait pire qu'une chaine repetitive.
 */
const tirerEtapeSuivante = (contrat) => {
  const zones = zonesEligibles();
  const ailleurs = zones.filter((id) => id !== contrat.biomeId);
  const pool = ailleurs.length > 0 ? ailleurs : zones;
  if (pool.length === 0) return null;

  const biomeId = pool[Math.floor(Math.random() * pool.length)];
  return etapeSuivanteChaine(contrat, {
    biomeId,
    nomBiome: BIOMES[biomeId]?.name || biomeId,
    niveauJoueur: gameState.stats.level || 1,
    objetsExclusifs: poolRecompense(),
    filtresPossibles: filtresPossiblesPourZone(biomeId),
  });
};

/**
 * Signale un evenement de jeu aux contrats. Appele par core.js.
 *
 * Le contrat n'avance QUE dans sa zone : `biomeId` est verifie par
 * avancerContrat. Quand l'objectif tombe, on ne verse rien tout de suite —
 * le joueur reclame lui-meme, pour que la recompense soit un moment et non
 * une ligne de journal noyee dans un combat.
 */
export const signalerContrat = (
  evenement,
  quantite = 1,
  biomeId = null,
  etiquettes = [],
) => {
  if (!contratsDebloques()) return;
  const etat = getEtatContrats();
  if (!etat.actif || etat.actif.honore) return;

  const avant = etat.actif.avancement;
  etat.actif = avancerContrat(
    etat.actif,
    evenement,
    quantite,
    biomeId,
    etiquettes,
  );

  // Une annulation se dit : sinon le compteur repart de zero sans un mot et le
  // joueur croit a un bug.
  if (etat.actif.avancement === 0 && avant > 0) {
    ActionLog(`CONTRAT REMIS À ZÉRO : ${etat.actif.titre}.`, "log-crit");
  }

  /*
   * L'echeance se decompte sur TOUT cycle, meme hors de la zone visee — c'est
   * ce qui la rend contraignante. Elle est traitee apres l'avancement : un
   * cycle qui honore le contrat au dernier moment doit compter.
   */
  if (evenement === "cycle") {
    const avantExpiration = etat.actif.expire;
    etat.actif = ecoulerEcheance(etat.actif);
    if (etat.actif.expire && !avantExpiration) {
      ActionLog(
        `CONTRAT EXPIRE : ${etat.actif.titre}. Demandez-en un autre au camp.`,
        "log-event",
      );
    }
  }

  if (etat.actif.honore && avant < etat.actif.objectif) {
    ActionLog(
      `CONTRAT ACCOMPLI : ${etat.actif.titre} — reclamez votre du au camp.`,
      "log-crit",
    );
  }
};

/* ------------------------------------------------------------------ */
/* Builds enregistres                                             */
/* ------------------------------------------------------------------ */

/** Liste normalisee, toujours de NB_PANOPLIES entrees. */
export const getPanoplies = () => {
  gameState.loadouts = normaliserPanoplies(gameState.loadouts);
  return gameState.loadouts;
};

const possedeObjet = (id) =>
  id === "fists" || gameState.inventory.some((entree) => entree.id === id);

const possedeCendre = (id) => (gameState.ashesOfWarOwned || []).includes(id);

/** Enregistre l'equipement courant dans l'emplacement donne. */
export const enregistrerPanoplie = async (index) => {
  const panoplies = getPanoplies();
  if (!panoplies[index]) return;

  const ancien = panoplies[index];
  if (
    !ancien.vide &&
    !(await dialogue.demander(
      `Remplacer "${ancien.nom}" par votre équipement actuel ?`,
      { valider: "Remplacer" },
    ))
  ) {
    return;
  }

  // Le nom choisi survit a l'ecrasement : on remplace le contenu, pas
  // l'etiquette que le joueur a posee dessus.
  panoplies[index] = capturerPanoplie(gameState, ancien.nom);
  saveGame("save_loadout");
  updateUI();
};

/**
 * Recharge une panoplie.
 *
 * Les pieces manquantes sont ignorees et signalees : une panoplie enregistree
 * avant une renaissance reference des objets que le joueur n'a plus.
 */
export const chargerPanoplie = (index) => {
  const panoplie = getPanoplies()[index];
  if (!panoplie || panoplie.vide) return;

  const { applicable, manquants, verrouilles } = resoudrePanoplie(
    panoplie,
    possedeObjet,
    possedeCendre,
    objetUtilisable,
  );

  gameState.equipped.weapon = applicable.weapon;
  gameState.equipped.armor = applicable.armor;
  gameState.equipped.accessory = applicable.accessory;
  gameState.equippedAsh = applicable.ash;

  runtimeState.filterChanged = true;
  saveGame("load_loadout");
  updateUI();

  if (manquants.length > 0) {
    ActionLog(
      `${panoplie.nom} : ${manquants.length} pièce(s) introuvable(s), emplacement laissé vide.`,
      "log-event",
    );
  }
  if (verrouilles.length > 0) {
    direAuJoueur(
      `${panoplie.nom} : ${verrouilles.map((id) => ITEMS[id]?.name ?? id).join(", ")} — condition non remplie, emplacement laissé vide.`,
    );
  }
};

/** Renomme un emplacement. */
export const renommerPanoplie = async (index) => {
  const panoplies = getPanoplies();
  const panoplie = panoplies[index];
  if (!panoplie) return;

  const saisi = await dialogue.saisir(
    `Nom du build (${NOM_PANOPLIE_MAX} signes maximum)`,
    { defaut: panoplie.nom, max: NOM_PANOPLIE_MAX },
  );
  if (saisi === null) return;

  const propre = saisi.trim().slice(0, NOM_PANOPLIE_MAX);
  panoplie.nom = propre || `Build ${index + 1}`;
  saveGame("rename_loadout");
  updateUI();
};

/** Vide un emplacement. */
export const effacerPanoplie = async (index) => {
  const panoplies = getPanoplies();
  const panoplie = panoplies[index];
  if (!panoplie || panoplie.vide) return;
  if (
    !(await dialogue.demander(`Effacer le build "${panoplie.nom}" ?`, {
      valider: "Effacer",
      danger: true,
    }))
  ) {
    return;
  }

  panoplies[index] = panoplieVide(index);
  saveGame("clear_loadout");
  updateUI();
};

export const resetGame = async () => {
  if (
    await dialogue.demander(
      "Tout effacer ? Votre progression sera perdue à jamais.",
      { valider: "Tout effacer", danger: true },
    )
  ) {
    /*
     * L'ordre compte, et le verrou est indispensable.
     *
     * location.reload() declenche beforeunload, qui appelle saveGame() et
     * reecrivait l'etat encore en memoire juste apres l'effacement. La
     * progression revenait intacte — le bouton ne servait a rien.
     */
    suspendreSauvegarde();
    clearSaveStorage();
    location.reload();
  }
};
