// Simulateur des premieres minutes : joue le VRAI moteur, sur horloge virtuelle.
//
// Pourquoi un outil de plus, a cote de simulate-balance.mjs : celui-la reecrit
// la boucle de combat et farme jusqu'au niveau 55, ce qui masque tout ce qui se
// passe avant le premier boss. Ici on ne reecrit rien. On remplace seulement
// setTimeout, Date.now et Math.random, puis on laisse core.js, combat.js et
// spawn.js derouler une partie neuve exactement comme dans le navigateur :
// evenements, groupes, phases de boss, cendres, site de grace compris.
//
//   node tools/sim-debut.mjs                    # 5 profils x 400 graines
//   node tools/sim-debut.mjs --n=1000 --profil=naif
//   node tools/sim-debut.mjs --json=docs/improvements/sim-avant.json
//
// REPRODUCTIBILITE : la graine fixe tout l'alea. Meme code + meme graine =
// meme partie, au tour pres.
//
// CE QUE L'OUTIL NE MESURE PAS : le temps qu'un humain met a lire, hesiter et
// cliquer. Chaque profil paie un forfait par passage au camp (TEMPS_CAMP_MS) ;
// c'est une hypothese, pas une mesure.

import { writeFileSync } from "node:fs";
import { mountDomStub } from "./headless-stub.mjs";

/* ------------------------------------------------------------------ */
/* Horloge virtuelle et alea a graine                                  */
/* ------------------------------------------------------------------ */

let maintenant = 0;
let prochainId = 1;
let file = [];
const erreursBouchon = new Map();

const vraiDateNow = Date.now;
Date.now = () => maintenant;
globalThis.setTimeout = (fn, ms = 0) => {
  const id = prochainId++;
  file.push({ id, t: maintenant + Math.max(0, ms || 0), fn });
  return id;
};
/*
 * tempo.js enchaine les etapes a delai nul par queueMicrotask. Une microtache
 * ne s'execute qu'au retour a la boucle d'evenements : dans une boucle
 * synchrone comme celle-ci, le combat s'arretait au premier delai nul.
 */
globalThis.queueMicrotask = (fn) => {
  file.push({ id: prochainId++, t: maintenant, fn });
};
globalThis.clearTimeout = (id) => {
  file = file.filter((e) => e.id !== id);
};

/** mulberry32 : petit, rapide, suffisant pour un tirage de jeu. */
const creerAlea = (graine) => {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Avance jusqu'a `jusqua` en executant les minuteurs echus, dans l'ordre. */
const avancer = (jusqua) => {
  for (;;) {
    let idx = -1;
    for (let i = 0; i < file.length; i += 1) {
      if (file[i].t <= jusqua && (idx < 0 || file[i].t < file[idx].t)) idx = i;
    }
    if (idx < 0) break;
    const [evt] = file.splice(idx, 1);
    maintenant = Math.max(maintenant, evt.t);
    /*
     * Le bouchon DOM ne rend pas de vrais noeuds : une animation purement
     * decorative (juice.js) peut y lever une erreur qui n'existe pas dans un
     * navigateur. On la compte au lieu de laisser tomber la partie, et le
     * total est affiche : un chiffre non nul hors de l'affichage se verrait.
     */
    try {
      evt.fn();
    } catch (erreur) {
      erreursBouchon.set(
        String(erreur?.stack || erreur)
          .split("\n")[1]
          ?.trim() || "inconnue",
        (erreursBouchon.get(
          String(erreur?.stack || erreur)
            .split("\n")[1]
            ?.trim() || "inconnue",
        ) || 0) + 1,
      );
    }
  }
  maintenant = jusqua;
};

mountDomStub();
// Absent du bouchon ; juice.js s'en sert pour cibler une vignette d'inventaire.
globalThis.CSS = { escape: (v) => String(v) };
// Les traces du moteur noieraient le tableau.
console.log = () => {};
const dire = (...args) => process.stdout.write(`${args.join(" ")}\n`);

await import("../game.js");
const { gameState, runtimeState, setGameState, getEffectiveStats, getHealth } =
  await import("../state.js");
const { normalizePlayerProfile } = await import("../shared/player-profile.js");
const { startExploration } = await import("../core.js");
const { toggleView } = await import("../ui.js");
const { upgradeStat, getUpgradeCost, equipItem, equipAsh } = await import(
  "../actions.js"
);
const { ITEMS } = await import("../item.js");
const { ASHES_OF_WAR } = await import("../ashes.js");

/* ------------------------------------------------------------------ */
/* Arguments                                                           */
/* ------------------------------------------------------------------ */

const arg = (nom, defaut) => {
  const brut = process.argv.find((a) => a.startsWith(`--${nom}=`));
  return brut ? brut.slice(nom.length + 3) : defaut;
};
const N = Number(arg("n", 400));
const GRAINE0 = Number(arg("graine", 1));
const DUREE_MAX_MS = Number(arg("max-min", 45)) * 60_000;
const PROFIL_SEUL = arg("profil", null);
const SORTIE_JSON = arg("json", null);
const ZONE = "limgrave_west";
const PAS_MS = 250;
// Aligne sur le conseil de repli du jeu (onboarding).
const CONSEIL_JUSQUAU_NIVEAU = Number(arg("conseil", 5));

/* ------------------------------------------------------------------ */
/* Profils de joueur                                                   */
/* ------------------------------------------------------------------ */

/*
 * tempsCampMs : forfait paye a chaque retour au camp (lire, cliquer).
 * repliSousPv : se replie quand les PV passent sous cette part du maximum.
 * equipe      : equipe le meilleur objet trouve.
 * cendre      : utilise la cendre de soin sous 50% des PV.
 * relanceAuto : laisse la relance automatique faire, ne touche a rien en
 *               expedition, repasse au camp toutes les `visiteMs`.
 */
const PROFILS = {
  naif: {
    libelle: "Debutant (ne se replie pas, n'equipe rien)",
    tempsCampMs: 8000,
    repliSousPv: 0,
    equipe: false,
    cendre: false,
  },
  /*
   * Suit ce que l'ecran lui montre, et rien d'autre : le conseil de repli
   * quand les runes portees paient un niveau (affiche jusqu'au niveau
   * CONSEIL_JUSQUAU_NIVEAU), l'objet a equiper en un clic au camp, le bouton
   * de soin qui s'allume sous la moitie des PV. Ces aides n'existaient pas
   * avant la refonte : ce profil n'a de sens que sur le code d'apres.
   */
  guide: {
    libelle: "Debutant guide (suit les conseils affiches)",
    tempsCampMs: 8000,
    repliSousPv: 0,
    equipe: true,
    cendre: true,
    suitLeConseil: true,
  },
  repli: {
    libelle: "Se replie sous 35% des PV",
    tempsCampMs: 6000,
    repliSousPv: 0.35,
    equipe: false,
    cendre: false,
  },
  optimiseur: {
    libelle: "Repli + meilleur equipement + cendre",
    tempsCampMs: 6000,
    repliSousPv: 0.35,
    equipe: true,
    cendre: true,
  },
  passif: {
    libelle: "Passif (relance auto, visite toutes les 3 min)",
    tempsCampMs: 6000,
    repliSousPv: 0,
    equipe: true,
    cendre: false,
    relanceAuto: true,
    visiteMs: 180_000,
  },
  actif: {
    libelle: "Actif (repli fin, cendre, encaisse avant le boss)",
    tempsCampMs: 4000,
    repliSousPv: 0.3,
    equipe: true,
    cendre: true,
    encaisseAvantBoss: true,
  },
};

/* ------------------------------------------------------------------ */
/* Gestes du joueur                                                    */
/* ------------------------------------------------------------------ */

const pvMax = () => getHealth(getEffectiveStats().vigor);

/** Score grossier d'un build : ce qu'un joueur lit sur sa fiche. */
const scoreBuild = () => {
  const s = getEffectiveStats();
  return s.strength * 10 + getHealth(s.vigor) / 10 + (s.armor - 100);
};

const equiperLeMieux = () => {
  for (const objet of [...gameState.inventory]) {
    const fiche = ITEMS[objet.id];
    if (!fiche?.type) continue;
    const emplacement = {
      Arme: "weapon",
      Armure: "armor",
      Accessoire: "accessory",
    }[fiche.type];
    if (!emplacement || gameState.equipped[emplacement] === objet.id) continue;
    const avant = gameState.equipped[emplacement];
    const scoreAvant = scoreBuild();
    equipItem(objet.id);
    if (scoreBuild() <= scoreAvant) {
      // Pas mieux : on remet l'ancien (equipItem sur l'objet porte le retire).
      if (avant) equipItem(avant);
      else equipItem(objet.id);
    }
  }
  if (!gameState.equippedAsh && gameState.ashesOfWarOwned.length) {
    const soin = gameState.ashesOfWarOwned.find((id) => /heal/i.test(id));
    equipAsh(soin || gameState.ashesOfWarOwned[0]);
  }
};

/** Deux points de Force pour un de Vigueur : le reflexe d'un debutant. */
const acheterNiveaux = () => {
  let achats = 0;
  for (let garde = 0; garde < 200; garde += 1) {
    const stat = gameState.stats.level % 3 === 2 ? "vigor" : "strength";
    if (gameState.runes.banked < getUpgradeCost(stat)) break;
    const avant = gameState.stats.level;
    upgradeStat(stat);
    if (gameState.stats.level === avant) break;
    achats += 1;
  }
  return achats;
};

/* ------------------------------------------------------------------ */
/* Une partie                                                          */
/* ------------------------------------------------------------------ */

const jouer = (profil, graine) => {
  // Remise a neuf complete : etat, horloge, minuteurs, alea.
  file = [];
  maintenant = 0;
  Math.random = creerAlea(graine);
  runtimeState.currentCombatSession =
    (runtimeState.currentCombatSession || 0) + 1;
  setGameState(normalizePlayerProfile({}));
  runtimeState.currentEnemyGroup = [];
  runtimeState.defeatedEnemies = [];
  runtimeState.ferveurBank = 0;
  runtimeState.currentLoopCount = 0;
  runtimeState.autoRestartDeaths = 0;
  runtimeState.combatFrozen = false;
  gameState.automation.autoRestart = Boolean(profil.relanceAuto);

  const m = {
    premierEnnemi: null,
    premierButin: null,
    premierNiveau: null,
    niveau5: null,
    premierBossVu: null,
    premierBossVaincu: null,
    morts: 0,
    replis: 0,
    tentativesBoss: 0,
    eliteAvantNiveau1: false,
    runesPerdues: 0,
    niveauAuBoss: null,
  };

  let enExpedition = false;
  let repliDemande = false;
  let dernierEnnemi = null;
  let derniereVisite = 0;
  let runesPortees = 0;
  const inventaireInitial = gameState.inventory.length;

  const partir = () => {
    startExploration(ZONE);
    enExpedition = true;
    repliDemande = false;
    dernierEnnemi = null;
  };

  const auCamp = () => {
    avancer(maintenant + profil.tempsCampMs);
    if (profil.equipe) equiperLeMieux();
    const achats = acheterNiveaux();
    if (achats > 0 && m.premierNiveau === null) m.premierNiveau = maintenant;
    if (gameState.stats.level >= 5 && m.niveau5 === null)
      m.niveau5 = maintenant;
  };

  partir();

  while (maintenant < DUREE_MAX_MS && m.premierBossVaincu === null) {
    avancer(maintenant + PAS_MS);

    const ennemi = runtimeState.currentEnemyGroup?.[0] || null;
    if (ennemi && ennemi !== dernierEnnemi) {
      dernierEnnemi = ennemi;
      if (ennemi.isRare && gameState.stats.level === 0) {
        m.eliteAvantNiveau1 = true;
      }
      if (ennemi.isBoss) {
        m.tentativesBoss += 1;
        if (m.premierBossVu === null) {
          m.premierBossVu = maintenant;
          m.niveauAuBoss = gameState.stats.level;
        }
      }
    }

    if (m.premierEnnemi === null && gameState.runes.carried > 0) {
      m.premierEnnemi = maintenant;
    }
    if (
      m.premierButin === null &&
      gameState.inventory.length > inventaireInitial
    ) {
      m.premierButin = maintenant;
    }
    if (gameState.world.defeatedBosses?.includes(ZONE)) {
      m.premierBossVaincu = maintenant;
      break;
    }

    // Sortie d'expedition que le profil n'a pas demandee : c'est une mort.
    if (enExpedition && !gameState.world.isExploring && !repliDemande) {
      m.morts += 1;
      m.runesPerdues += runesPortees;
      enExpedition = false;
      if (profil.relanceAuto && gameState.automation.autoRestart) {
        // La relance repart seule ; le joueur passif ne fait rien.
        avancer(maintenant + 2500);
        enExpedition = gameState.world.isExploring;
      }
      if (!enExpedition) {
        avancer(maintenant + 3200); // retour au camp differe par le moteur
        auCamp();
        gameState.automation.autoRestart = Boolean(profil.relanceAuto);
        partir();
      }
      continue;
    }
    runesPortees = gameState.runes.carried;

    if (!enExpedition || !gameState.world.isExploring) continue;

    const part = runtimeState.playerCurrentHp / pvMax();

    if (
      profil.cendre &&
      gameState.equippedAsh &&
      runtimeState.ashUsesLeft > 0 &&
      !runtimeState.ashIsPrimed &&
      part < 0.5
    ) {
      globalThis.primeAsh?.();
    }

    const doitVisiter =
      profil.relanceAuto && maintenant - derniereVisite >= profil.visiteMs;
    const bossProche =
      profil.encaisseAvantBoss &&
      !ennemi?.isBoss &&
      gameState.world.progress >= 9 &&
      gameState.runes.carried >= getUpgradeCost("strength");
    const conseilDeRepli =
      profil.suitLeConseil &&
      !ennemi?.isBoss &&
      gameState.stats.level < CONSEIL_JUSQUAU_NIVEAU &&
      gameState.runes.carried + gameState.runes.banked >=
        getUpgradeCost("strength");
    const doitSeReplier =
      conseilDeRepli ||
      (profil.repliSousPv > 0 &&
        part < profil.repliSousPv &&
        !ennemi?.isBoss) ||
      bossProche ||
      doitVisiter;

    if (doitSeReplier) {
      repliDemande = true;
      toggleView("camp");
      if (!gameState.world.isExploring) {
        m.replis += 1;
        enExpedition = false;
        derniereVisite = maintenant;
        auCamp();
        partir();
      } else {
        repliDemande = false;
      }
    }
  }

  m.niveauFinal = gameState.stats.level;
  m.dureeMs = maintenant;
  return m;
};

/* ------------------------------------------------------------------ */
/* Agregation                                                          */
/* ------------------------------------------------------------------ */

const centile = (valeurs, p) => {
  const tri = valeurs.filter((v) => v !== null).sort((a, b) => a - b);
  if (!tri.length) return null;
  return tri[Math.min(tri.length - 1, Math.floor((p / 100) * tri.length))];
};
const sec = (ms) => (ms === null ? "—" : `${Math.round(ms / 1000)} s`);
const min = (ms) => (ms === null ? "—" : `${(ms / 60000).toFixed(1)} min`);
const part = (n, total) => `${Math.round((100 * n) / total)} %`;

const resume = {};
const noms = PROFIL_SEUL ? [PROFIL_SEUL] : Object.keys(PROFILS);

for (const nom of noms) {
  const profil = PROFILS[nom];
  if (!profil) {
    dire(`Profil inconnu : ${nom}`);
    process.exit(1);
  }
  const parties = [];
  for (let i = 0; i < N; i += 1) parties.push(jouer(profil, GRAINE0 + i));

  const col = (cle) => parties.map((p) => p[cle]);
  const vaincus = parties.filter((p) => p.premierBossVaincu !== null);

  resume[nom] = {
    libelle: profil.libelle,
    parties: N,
    premierEnnemi: {
      p50: centile(col("premierEnnemi"), 50),
      p90: centile(col("premierEnnemi"), 90),
    },
    premierButin: {
      p50: centile(col("premierButin"), 50),
      p90: centile(col("premierButin"), 90),
    },
    premierNiveau: {
      p50: centile(col("premierNiveau"), 50),
      p90: centile(col("premierNiveau"), 90),
      sous60s:
        parties.filter(
          (p) => p.premierNiveau !== null && p.premierNiveau <= 60_000,
        ).length / N,
    },
    niveau5: {
      p50: centile(col("niveau5"), 50),
      p90: centile(col("niveau5"), 90),
    },
    premierBossVu: {
      p50: centile(col("premierBossVu"), 50),
      p90: centile(col("premierBossVu"), 90),
    },
    premierBossVaincu: {
      p10: centile(col("premierBossVaincu"), 10),
      p50: centile(col("premierBossVaincu"), 50),
      p90: centile(col("premierBossVaincu"), 90),
      taux: vaincus.length / N,
    },
    mortsAvantBoss: {
      p50: centile(
        vaincus.map((p) => p.morts),
        50,
      ),
      p90: centile(
        vaincus.map((p) => p.morts),
        90,
      ),
    },
    tentativesBoss: {
      p50: centile(
        vaincus.map((p) => p.tentativesBoss),
        50,
      ),
      p90: centile(
        vaincus.map((p) => p.tentativesBoss),
        90,
      ),
      enTroisMax: vaincus.length
        ? vaincus.filter((p) => p.tentativesBoss <= 3).length / vaincus.length
        : 0,
    },
    niveauAuBoss: { p50: centile(col("niveauAuBoss"), 50) },
    niveauALaVictoire: {
      p50: centile(
        vaincus.map((p) => p.niveauFinal),
        50,
      ),
    },
    eliteAvantNiveau1: parties.filter((p) => p.eliteAvantNiveau1).length / N,
  };

  const r = resume[nom];
  dire(
    `\n== ${nom} — ${profil.libelle} (${N} parties, graines ${GRAINE0}..${GRAINE0 + N - 1})`,
  );
  dire(
    `  premier ennemi vaincu   p50 ${sec(r.premierEnnemi.p50)}  p90 ${sec(r.premierEnnemi.p90)}`,
  );
  dire(
    `  premier butin           p50 ${sec(r.premierButin.p50)}  p90 ${sec(r.premierButin.p90)}`,
  );
  dire(
    `  premier niveau          p50 ${sec(r.premierNiveau.p50)}  p90 ${sec(r.premierNiveau.p90)}  (<60 s : ${part(r.premierNiveau.sous60s * N, N)})`,
  );
  dire(
    `  niveau 5                p50 ${min(r.niveau5.p50)}  p90 ${min(r.niveau5.p90)}`,
  );
  dire(
    `  premier boss rencontre  p50 ${min(r.premierBossVu.p50)}  p90 ${min(r.premierBossVu.p90)}  (niveau p50 ${r.niveauAuBoss.p50})`,
  );
  dire(
    `  premier boss vaincu     p10 ${min(r.premierBossVaincu.p10)}  p50 ${min(r.premierBossVaincu.p50)}  p90 ${min(r.premierBossVaincu.p90)}  (${part(vaincus.length, N)} en < ${DUREE_MAX_MS / 60000} min, niveau p50 ${r.niveauALaVictoire.p50})`,
  );
  dire(
    `  morts avant victoire    p50 ${r.mortsAvantBoss.p50}  p90 ${r.mortsAvantBoss.p90}`,
  );
  dire(
    `  tentatives de boss      p50 ${r.tentativesBoss.p50}  p90 ${r.tentativesBoss.p90}  (<= 3 : ${part(r.tentativesBoss.enTroisMax * 100, 100)})`,
  );
  dire(
    `  elite avant le niveau 1 ${part(r.eliteAvantNiveau1 * N, N)} des parties`,
  );
}

if (erreursBouchon.size) {
  dire("\nErreurs levees par le bouchon d'affichage (ignorees) :");
  for (const [ou, n] of erreursBouchon) dire(`  ${n} x ${ou}`);
}

if (SORTIE_JSON) {
  writeFileSync(
    SORTIE_JSON,
    `${JSON.stringify({ zone: ZONE, parties: N, graine: GRAINE0, dureeMaxMin: DUREE_MAX_MS / 60000, resume }, null, 2)}\n`,
  );
  dire(`\nEcrit : ${SORTIE_JSON}`);
}

Date.now = vraiDateNow;
process.exit(0);
