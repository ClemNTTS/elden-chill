import { ASHES_OF_WAR } from "./ashes.js";
import { delayedSetTimeout } from "./tempo.js";
import { jalon } from "./telemetrie.js";
import { noterCendreUtilisee } from "./bilan.js";
import { tickBiomeTraits } from "./biome-traits.js";
import {
  actionDePhase,
  declencherPhase2,
  riposteDePhase,
} from "./boss-phases.js";
import { handleDeath, handleVictory } from "./core.js";
import { rollCrit } from "./crit.js";
import { ITEMS, objetUtilisable } from "./item.js";
import { elanAttaque, retourDeCoup, texteFlottant } from "./juice.js";
import { getRebirthDamageMult } from "./rebirth.js";
import { playSfx } from "./sfx.js";
import { getMagicDamage } from "./state.js";
import {
  gameState,
  getEffectiveStats,
  getHealth,
  runtimeState,
} from "./state.js";
import { STACKING_EFFECTS, applyEffect } from "./status-apply.js";
import { STATUS_EFFECTS } from "./status.js";
import {
  adjustStatusApplication,
  buildEnemyIntent,
  getRunModifier,
} from "./systems.js";
import {
  ActionLog,
  formatNumber,
  playAshEffect,
  playEnemyAttack,
  playEnemyDeath,
  playEnemyHurt,
  playHeroCombatAttack,
  playHeroCombatHurt,
  triggerShake,
  updateHealthBars,
  updateUI,
} from "./ui.js";

/*
 * Reexport : applyEffect a demenage dans status-apply.js pour rompre le cycle
 * d'imports (voir l'en-tete de ce module). Les appelants qui le lisent encore
 * ici continuent de fonctionner.
 */
export { applyEffect };

/* ================= HELPERS ================= */

function getEntityHp(entity) {
  if ("currentHp" in entity) return entity.currentHp;
  if ("hp" in entity) return entity.hp;
  return 0;
}

function setEntityHp(entity, value) {
  if ("currentHp" in entity) entity.currentHp = value;
  else if ("hp" in entity) entity.hp = value;
}

function getMonsterArmor(monster) {
  if (monster && typeof monster.armor === "number") return monster.armor;
  return 100;
}

function clamp(v, min = 0) {
  return Math.max(min, v);
}

/* ================= STATUS EFFECTS ================= */

/*
 * Plafond des afflictions exprimees en pourcentage des points de vie maximum.
 *
 * Une affliction ne peut pas depasser six fois le coup qui la declenche. Sans
 * ce garde-fou, une part fixe des pv maximum devient d'autant plus forte que
 * la cible est grosse, alors que les degats du joueur, eux, ne suivent pas la
 * meme courbe : les afflictions cessaient d'etre un complement pour devenir la
 * seule chose qui compte en fin de partie.
 *
 * Le plafond conserve leur interet partout : en debut de partie c'est le
 * pourcentage qui mord, en fin de partie c'est le plafond.
 */
const AFFLICTION_CAP = 6;

/*
 * Part des degats de zone qui touche la cible elle-meme quand elle est SEULE.
 *
 * splashDamage ne visait que "le reste du groupe" (targetGroup[1..]) : contre
 * un boss solo — Rykard, Fia, la quasi-totalite des combats qui comptent pour
 * juger un build — chaque objet qui en donne (baton de l'astronome, robe du
 * sage de Caelid, set ACADEMY_PRIME/AINSEL_ASTRAL...) ne faisait litteralement
 * rien. C'est ce qui poussait tout personnage d'Intelligence a converger vers
 * la conversion INT -> Force (Loretta, Marteau de Haima) : c'etait la seule
 * part de son investissement qui comptait encore en solo.
 *
 * Une moitie plutot que la valeur pleine : les degats de zone restent
 * meilleurs contre un groupe, ce qui est leur identite, mais cessent d'etre
 * un mur contre un boss.
 */
const SPLASH_SOLO_RATIO = 0.5;

/** Cumuls necessaires au declenchement. */
const MADNESS_THRESHOLD = 8;
const DEATH_BLIGHT_THRESHOLD = 12;
/** Charognard toxique (3 pieces) l'abaisse a 6 : voir stats.toxineSeuilReduit. */
const TOXIN_THRESHOLD = 8;
const TOXIN_THRESHOLD_REDUIT = 6;

const processTurnEffects = (entity, effectsArray) => {
  const logMessages = [];
  let skipTurn = false;

  if (effectsArray.length === 0) return { logMessages, skipTurn };

  for (let i = effectsArray.length - 1; i >= 0; i--) {
    const effectRef = effectsArray[i];
    const effectData = STATUS_EFFECTS[effectRef.id];

    if (effectData.onTurnStart) {
      // POISON en a besoin pour poser un cumul de Toxine (voir status.js et
      // le SEUIL DE TOXINE plus bas) ; les autres l'ignorent simplement.
      const result = effectData.onTurnStart(entity, effectsArray);
      if (result?.message) logMessages.push(result.message);
      // Les tics d'affliction se lisent aussi sur le combattant, a la couleur
      // de l'affliction, et pas seulement dans le journal.
      if (result?.damage > 0) {
        texteFlottant(
          "currentHp" in entity ? "heros" : "ennemi",
          `-${formatNumber(result.damage)}`,
          effectData.color,
        );
      }
      if (result?.skipTurn) skipTurn = true;
    }

    if (!STACKING_EFFECTS.has(effectRef.id)) {
      effectRef.duration--;
      if (effectRef.duration <= 0) {
        effectsArray.splice(i, 1);
      }
    }
  }

  return { logMessages, skipTurn };
};

/* ================= GENERIC ATTACK ================= */

export function performAttack({
  attackers,
  target,
  targetGroup,
  stats,
  targetEffects,
  logPrefix,
  isPlayer = false,
  ashEffect = null,
  castsMagic = true,
}) {
  attackers.forEach((attacker) => {
    let damage = attacker.atk ?? stats?.strength ?? 0;

    /* ================= ENEMY DODGE (PLAYER ATTACK ONLY) ================= */
    if (isPlayer && target) {
      const isStunned = targetEffects?.some((e) => e.id === "STUN");
      const dodgeChance = target.dodgeChance ?? 0;

      if (!isStunned && dodgeChance > 0 && Math.random() < dodgeChance) {
        ActionLog(`ESQUIVE ! ${target.name} évite l'attaque.`, "log-dodge");
        texteFlottant("ennemi", "Esquive", "esquive");
        return; // cancel this hit completely
      }
    } else {
      logPrefix = attacker.name;
    }
    // --- NEW BLEED LOGIC ---
    const bleedEffect = targetEffects.find((eff) => eff.id === "BLEED");
    if (bleedEffect && bleedEffect.stacks > 0) {
      const procChance = bleedEffect.stacks * 0.1;
      if (Math.random() < procChance) {
        const bleedDamage = Math.floor(damage * (0.2 * bleedEffect.stacks));
        damage += bleedDamage;

        ActionLog(
          `HÉMORRAGIE ! Le saignement inflige ${formatNumber(bleedDamage)} dégâts supplémentaires !`,
          "log-crit",
        );

        // Consume stacks
        const bleedIndex = targetEffects.findIndex((eff) => eff.id === "BLEED");
        if (bleedIndex > -1) {
          targetEffects.splice(bleedIndex, 1);
        }
      }
    }
    // --- END NEW BLEED LOGIC ---
    // --- FROSTBITE LOGIC ---

    const frostEffect = targetEffects.find((eff) => eff.id === "FROSTBITE");
    if (frostEffect && frostEffect.stacks >= 10) {
      /*
       * Plafonne par rapport au coup du joueur (voir AFFLICTION_CAP).
       *
       * En pourcentage pur, cette affliction ecrasait tout : contre la Bete
       * d'Elden elle valait 3 276 degats par tour face aux 700 d'un bon build.
       * Les points de vie des boss ont ete multiplies par neuf entre le
       * premier chapitre et le dixieme, ceux du joueur par bien moins : une
       * part fixe des pv maximum devait forcement finir par tout dominer.
       */
      let frostDamage = Math.min(
        Math.floor(target.maxHp * 0.1) + 30,
        Math.floor(damage * AFFLICTION_CAP),
      );
      if (target.isBoss) {
        frostDamage = Math.floor(frostDamage * 0.7);
      }
      damage += frostDamage;
      if (!isPlayer) {
        runtimeState.playerArmorDebuff += 20;
      } else {
        if (typeof target.armor === "number") {
          target.armor -= 20;
        } else {
          target.armor = 80;
        }
      }
      ActionLog(
        `❄️ GELURE ! ${target.name} subit ${frostDamage} dégâts, perd 20 d'armure et est brisé par le froid !`,
        "log-dodge",
      );
      frostEffect.stacks -= 10;
      if (frostEffect.stacks <= 0) {
        const idx = targetEffects.findIndex((e) => e.id === "FROSTBITE");
        if (idx > -1) targetEffects.splice(idx, 1);
      }
    }
    /* ===== SEUIL DE FOLIE ===== */
    const madness = targetEffects.find((e) => e.id === "MADNESS");
    if (madness && madness.stacks >= MADNESS_THRESHOLD) {
      const burst = Math.floor(damage * 1.5) + 40;
      damage += burst;
      applyEffect(targetEffects, "STUN", 1);
      ActionLog(
        `FOLIE ! L'esprit de ${target.name} cède : ${burst} dégâts et un tour perdu.`,
        "log-crit",
      );
      madness.stacks -= MADNESS_THRESHOLD;
      if (madness.stacks <= 0) {
        const idx = targetEffects.findIndex((e) => e.id === "MADNESS");
        if (idx > -1) targetEffects.splice(idx, 1);
      }
    }

    /* ===== SEUIL DE FLEAU MORTEL ===== */
    const blight = targetEffects.find((e) => e.id === "DEATH_BLIGHT");
    if (blight && blight.stacks >= DEATH_BLIGHT_THRESHOLD) {
      // En pourcentage des pv maximum : c'est la seule affliction qui reste
      // dangereuse contre une cible a plusieurs millions de points de vie.
      const maxHp = target.maxHp || 100;
      // Meme plafond que la gelure, et une part reduite : a 25% non plafonnes,
      // un seul proc valait 28 tours de degats normaux contre le boss final.
      const toll = Math.min(
        Math.floor(maxHp * 0.12),
        Math.floor(damage * AFFLICTION_CAP),
      );
      damage += toll;
      // Le message dit QUI paie : sur le journal, "Votre heros perd..." se
      // lisait mal au milieu des degats infliges aux ennemis.
      ActionLog(
        isPlayer
          ? `FLÉAU MORTEL ! ${target.name} perd ${formatNumber(toll)} PV (12% de ses PV max).`
          : `FLÉAU MORTEL ! Le fléau vous ronge : ${formatNumber(toll)} dégâts de plus sur ce coup (12% de vos PV max).`,
        "log-crit",
      );
      const idx = targetEffects.findIndex((e) => e.id === "DEATH_BLIGHT");
      if (idx > -1) targetEffects.splice(idx, 1);
    }

    /*
     * ===== SEUIL DE TOXINE =====
     *
     * Meme forme que la Folie : rien jusqu'au seuil, puis un burst qui
     * consomme les cumuls. Le Charognard toxique (panoplie complete) abaisse
     * le seuil a 6 via stats.toxineSeuilReduit — `stats` est deja
     * l'effective du joueur au complet a ce point de l'appel (voir plus haut
     * dans performAttack), les bonus de panoplie y sont donc deja.
     *
     * Plafonne comme la Gelure et le Fleau mortel (AFFLICTION_CAP) : sans
     * plafond, une panoplie pensee pour ESCALADER pendant un combat long
     * recreerait exactement ce que la Putrefaction a appris a ce fichier a
     * ne plus jamais faire.
     */
    const toxine = targetEffects.find((e) => e.id === "TOXIN");
    const seuilToxine =
      isPlayer && stats?.toxineSeuilReduit
        ? TOXIN_THRESHOLD_REDUIT
        : TOXIN_THRESHOLD;
    if (toxine && toxine.stacks >= seuilToxine) {
      const maxHp = target.maxHp || 100;
      const burst = Math.min(
        Math.floor(maxHp * 0.08) + 20,
        Math.floor(damage * AFFLICTION_CAP),
      );
      damage += burst;
      ActionLog(
        `TOXINE ! La charogne de ${target.name} se repand (${burst} dégâts).`,
        "log-crit",
      );
      toxine.stacks -= seuilToxine;
      if (toxine.stacks <= 0) {
        const idx2 = targetEffects.findIndex((e) => e.id === "TOXIN");
        if (idx2 > -1) targetEffects.splice(idx2, 1);
      }
    }

    if (ashEffect?.damageMult) {
      damage *= ashEffect.damageMult;
    }

    if (ashEffect?.status) {
      applyEffect(
        targetEffects,
        ashEffect.status.id,
        ashEffect.status.duration,
      );
    }

    if (isPlayer && runtimeState.nextAtkMultBonus !== 1) {
      damage *= runtimeState.nextAtkMultBonus;
      runtimeState.nextAtkMultBonus = 1;
    }

    const crit = rollCrit(stats);
    const isCrit = crit.isCrit;
    const critDamage = crit.multiplier;
    if (isCrit) {
      damage *= critDamage;
    }

    damage = Math.max(0, damage);

    /* ================= ARMOR SYSTEM ================= */

    let armor;
    const eff = getEffectiveStats();
    if (isPlayer) {
      /* PLAYER ATTACKING MONSTER */
      const monsterArmor = getMonsterArmor(target);
      const playerPercentPen = eff.percentDamagePenetration ?? 0;
      const playerFlatPen = eff.flatDamagePenetration ?? 0;

      armor = monsterArmor;
      armor *= 1 - playerPercentPen;
      armor -= playerFlatPen;
      /*
       * Plancher a 25% de l'armure d'origine.
       *
       * `armor` est ensuite clampe a 1 pour eviter la division par zero, ce qui
       * transforme toute penetration superieure a l'armure en multiplicateur
       * x100. La falaise etait atteignable : les objets cumulent jusqu'a 0,9 de
       * penetration en pourcentage, et la force en donne desormais en fixe.
       * Le plancher borne le gain a x4 au lieu de x100.
       */
      armor = Math.max(armor, monsterArmor * 0.25);
    } else {
      /* MONSTER ATTACKING PLAYER */
      armor =
        (eff.armor ?? 100) * getRunModifier("armorMult", 1) -
        runtimeState.playerArmorDebuff;
      const monsterPercentPen = attacker.percentDamagePenetration ?? 0;
      const monsterFlatPen = attacker.flatDamagePenetration ?? 0;
      armor *= 1 - monsterPercentPen;
      armor -= monsterFlatPen;
    }

    armor = clamp(armor, 1); // avoid division by 0

    const damageMultiplier = 100 / armor;

    let finalDamage = Math.floor(damage * damageMultiplier);

    /*
     * Degats magiques de l'intelligence : ajoutes apres la division par
     * l'armure, donc jamais reduits par elle. Ils critent comme le reste.
     * Reserves au joueur — les monstres n'ont pas d'intelligence.
     *
     * UNE SEULE FOIS PAR TOUR, pas par attaque. Par attaque, dexterite et
     * intelligence se multipliaient : le simulateur a montre qu'un build
     * dexterite avait interet a equiper des objets d'intelligence pour
     * multiplier leurs degats magiques par six attaques. Un sort se lance,
     * il ne s'ajoute pas a chaque coup d'epee.
     */
    if (isPlayer && castsMagic) {
      const magic = getMagicDamage(stats?.intelligence ?? 0);
      if (magic > 0) {
        finalDamage += Math.floor(isCrit ? magic * critDamage : magic);
      }
    }

    // "Tranchant du Sans-Eclat" : apres l'armure et la magie, pour amplifier
    // le coup entier, quel que soit le build.
    if (isPlayer) {
      finalDamage = Math.floor(finalDamage * getRebirthDamageMult());
    }

    if (!isPlayer && attacker?.isBoss) {
      finalDamage = Math.floor(
        finalDamage * (1 - Math.min(0.45, eff.bossMitigation || 0)),
      );
    }
    if (isPlayer && targetEffects.__executionBonus) {
      finalDamage += targetEffects.__executionBonus;
      Reflect.deleteProperty(targetEffects, "__executionBonus");
    }
    finalDamage = Math.max(0, finalDamage);

    /* ===== APPLY DAMAGE ===== */
    // Le sommeil se dissipe des qu'on encaisse : c'est ce qui le distingue de
    // l'etourdissement, qui tient quoi qu'il arrive.
    if (finalDamage > 0) {
      const asleep = targetEffects.findIndex((e) => e.id === "SLEEP");
      if (asleep > -1) {
        targetEffects.splice(asleep, 1);
        ActionLog(`${target.name} se réveille en sursaut.`, "log-status");
      }
    }

    if (isPlayer) runtimeState.degatsJoueurDuTour += finalDamage;

    setEntityHp(target, getEntityHp(target) - finalDamage);

    // Animations : l'attaquant frappe, la cible encaisse. Si le coup est
    // mortel, la cible joue sa mort plutot que son encaissement.
    if (isPlayer) {
      playHeroCombatAttack();
      // Le son suit l'animation deja en place : un seul endroit a maintenir.
      playSfx(isCrit ? "crit" : "hit");
      const mortel = getEntityHp(target) <= 0;
      if (mortel) {
        playEnemyDeath();
        playSfx("kill");
      } else {
        playEnemyHurt();
      }
      elanAttaque("heros");
      retourDeCoup({
        cible: "ennemi",
        texte: formatNumber(finalDamage),
        critique: isCrit,
        mortel,
      });
    } else {
      playEnemyAttack();
      playHeroCombatHurt();
      playSfx("hurt");
      elanAttaque("ennemi");
      retourDeCoup({
        cible: "heros",
        texte: `-${formatNumber(finalDamage)}`,
        critique: isCrit,
      });
    }

    updateHealthBars();

    ActionLog(
      `${logPrefix} ${isPlayer ? "infligez" : "frappe"} ${formatNumber(finalDamage)} dégâts ${
        crit.isSuper ? "SUPER CRITIQUES !!" : isCrit ? "CRITIQUES !" : "."
      }`,
      isCrit ? "log-crit" : "",
    );

    if (!isPlayer) {
      // Monster is attacking player, check for on-being-hit item effects
      Object.values(gameState.equipped).forEach((itemId) => {
        const itemLevel = gameState.inventory.find(
          (i) => i.id === itemId,
        )?.level;
        const item = ITEMS[itemId];
        if (item && typeof item.funcOnBeingHit === "function") {
          item.funcOnBeingHit(eff, attackers[0], finalDamage, itemLevel);
          updateHealthBars();
          updateUI();
        }
      });
    }

    /* ================= SECONDE PHASE ================= */
    /*
     * Un seul point de controle, delegue a boss-phases.js.
     *
     * Il y en avait DEUX dans cette fonction, a soixante lignes d'ecart, avec
     * deux implementations divergentes : la seconde ignorait l'esquive et le
     * changement d'affliction. Elle ne tournait jamais — la premiere posait le
     * drapeau — mais elle attendait qu'on la modifie seule.
     */
    const entreeEnPhase = declencherPhase2(target, getEntityHp(target));
    if (entreeEnPhase) {
      entreeEnPhase.messages.forEach((msg) =>
        ActionLog(msg, "log-flavor-orange"),
      );
      /*
       * Les echos rejoignent le groupe DERRIERE le boss : le premier de la
       * liste est la cible et la tete d'affiche a l'ecran, et voir le boss
       * remplace par sa propre copie au moment ou il se dedouble serait
       * illisible.
       */
      if (entreeEnPhase.invocations.length && Array.isArray(targetGroup)) {
        targetGroup.push(...entreeEnPhase.invocations);
        updateHealthBars();
        updateUI();
      }
    }

    /*
     * Riposte : une part des degats encaisses revient a l'attaquant. Ne
     * s'applique qu'au joueur — un ennemi qui se riposterait entre echos
     * s'entretuerait tout seul.
     */
    if (isPlayer && finalDamage > 0) {
      const retour = riposteDePhase(target, finalDamage);
      if (retour.renvoi > 0) {
        // Jamais mortelle : elle doit faire reflechir a la cadence, pas
        // terminer une expedition sur un coup que le joueur a bien joue.
        runtimeState.playerCurrentHp = Math.max(
          1,
          runtimeState.playerCurrentHp - retour.renvoi,
        );
        retour.messages.forEach((msg) => ActionLog(msg, "log-warning"));
        updateHealthBars();
      }
    }

    /* ===== SPLASH ===== */
    let splash = stats?.splashDamage ?? 0;
    if (isCrit) {
      splash *= critDamage;
    }

    splash = Math.round(splash);
    if (splash > 0 && targetGroup?.length > 1) {
      for (let i = 1; i < targetGroup.length; i++) {
        targetGroup[i].hp -= splash;
      }

      ActionLog(
        `${logPrefix} ${isPlayer ? "infligez" : "inflige"} ${formatNumber(splash)} dégâts de zone au reste du groupe de ${targetGroup[0].name}.`,
      );
    } else if (splash > 0 && isPlayer) {
      // Voir SPLASH_SOLO_RATIO : sans cible pour l'encaisser, une part brule
      // la cible principale plutot que de se perdre.
      const soloDamage = Math.floor(splash * SPLASH_SOLO_RATIO);
      if (soloDamage > 0) {
        setEntityHp(target, getEntityHp(target) - soloDamage);
        ActionLog(
          `${logPrefix} embrasez ${target.name} de dégâts de zone (${formatNumber(soloDamage)}).`,
        );
      }
    }

    /* ===== TARGET EFFECT REACTIONS ===== */
    targetEffects.forEach((eff) => {
      const effectData = STATUS_EFFECTS[eff.id];
      if (effectData.onBeingHit) {
        target.__effects = targetEffects;
        const result = effectData.onBeingHit(attacker, target, finalDamage);

        if (result?.message) ActionLog(result.message, "log-warning");
      }
    });

    const attackerHp =
      "currentHp" in attacker ? attacker.currentHp : attacker.hp;
    if (attackerHp <= 0) {
      return; // On arrête l'attaque immédiatement
    }

    /* ===== ATTACKER ON-HIT EFFECT ===== */
    if (attacker.onHitEffect) {
      const { id, duration, chance } = attacker.onHitEffect;
      if (Math.random() < chance) {
        applyEffect(targetEffects, id, duration);
        if (id === "BLEED") {
          ActionLog(
            `Saignement appliqué ! (+${duration} stack(s))`,
            "log-status",
          );
        } else {
          ActionLog(
            `${isPlayer ? "Vous appliquez" : "L'attaque applique"} ${duration} ${STATUS_EFFECTS[id].name} !`,
            "log-warning",
          );
        }
      }
    }

    /* ===== PLAYER ITEMS ===== */
    if (isPlayer) {
      Object.values(gameState.equipped).forEach((itemId) => {
        //level de l'item
        const itemLevel = gameState.inventory.find(
          (i) => i.id === itemId,
        )?.level;
        const item = ITEMS[itemId];
        if (!item) return;
        // Condition d'usage non remplie : l'objet est porte mais inerte.
        if (!objetUtilisable(itemId)) return;

        if (typeof item.funcOnHit === "function") {
          item.funcOnHit(eff, targetEffects, itemLevel);
          updateHealthBars();
          updateUI();
        }

        if (item?.onHitEffect) {
          const { id, duration, chance } = item.onHitEffect;
          if (Math.random() < chance) {
            applyEffect(targetEffects, id, duration);
            if (id === "BLEED") {
              ActionLog(
                `Saignement appliqué ! (+${duration} stack(s))`,
                "log-status",
              );
            } else {
              ActionLog(
                `Vous appliquez ${duration} ${STATUS_EFFECTS[id].name} à l'ennemi !`,
                "log-warning",
              );
            }
          }
        }
      });
    }
  });
}

/* ================= REMAINING ENEMY MESSAGE HELPERS ================= */

/*
 * Soin d'un ennemi, point de passage unique.
 *
 * Trois chemins soignaient un ennemi — `onTurnAction`, la regeneration de
 * phase et le drain — chacun avec son propre `Math.min(maxHp, ...)`. Le Sceau
 * de Mort devait pouvoir les bloquer tous les trois : il ne pouvait pas y
 * avoir trois endroits a penser, sinon la cendre aurait tenu sur deux des
 * trois et personne ne l'aurait vu.
 *
 * @returns {number} ce qui a reellement ete rendu.
 */
const soignerEnnemi = (ennemi, montant) => {
  if (!ennemi || !(montant > 0)) return 0;
  if (ennemi.soinsScelles > 0) return 0;

  const avant = ennemi.hp;
  ennemi.hp = Math.min(ennemi.maxHp ?? ennemi.hp, ennemi.hp + montant);
  return ennemi.hp - avant;
};

const countEnemyTypes = (enemies) => {
  const counts = {};
  enemies.forEach((e) => {
    counts[e.name] = (counts[e.name] || 0) + 1;
  });
  return counts;
};

const generateRemainingEnemiesMessage = (enemies) => {
  if (enemies.length === 0) return "";

  const counts = countEnemyTypes(enemies);
  const parts = Object.entries(counts).map(
    ([name, count]) => `${count} ${name}`,
  );

  if (parts.length === 1) return `Il reste encore ${parts[0]} !`;
  if (parts.length === 2) return `Il reste encore ${parts[0]} et ${parts[1]} !`;

  const last = parts.pop();
  return `Il reste encore ${parts.join(", ")}, et ${last} !`;
};

/* ================= COMBAT LOOP ================= */

export const combatLoop = (sessionId) => {
  buildEnemyIntent(runtimeState.currentEnemyGroup[0]);
  if (!gameState.world.isExploring || runtimeState.combatFrozen) return;
  if (sessionId !== runtimeState.currentCombatSession) return;

  const playerObj = {
    name: "Votre héros",
    currentHp: runtimeState.playerCurrentHp,
    /*
     * Vigueur EFFECTIVE, comme la barre de vie affichee (ui.js). La vigueur
     * de base sous-estimait le maximum : le Fleau mortel (12% des PV max) et
     * les traits de biome en pourcentage partaient d'une barre plus courte
     * que celle du joueur.
     */
    maxHp: getHealth(getEffectiveStats().vigor),
  };

  // Tick des traits de biome, avant tout le reste du tour : c'est la regle
  // locale de la zone, elle s'applique meme si le joueur est etourdi.
  tickBiomeTraits(playerObj.maxHp).forEach((msg) =>
    ActionLog(msg, "log-status"),
  );
  playerObj.currentHp = runtimeState.playerCurrentHp;

  delayedSetTimeout(() => {
    let reductionHappened = false;
    //Applique la réduction de status si le joueur possède des items adéquats
    Object.values(gameState.equipped).forEach((itemId) => {
      const item = ITEMS[itemId];
      if (item?.passiveStatusReduction && objetUtilisable(itemId)) {
        const effectsBefore = JSON.stringify(gameState.playerEffects);
        gameState.playerEffects = item.passiveStatusReduction(
          gameState.playerEffects,
          item.level,
        );
        if (effectsBefore !== JSON.stringify(gameState.playerEffects)) {
          reductionHappened = true;
        }
      }
    });
    updateHealthBars();
    updateUI();

    const delay = reductionHappened ? 500 : 0;
    delayedSetTimeout(() => {
      const playerStatus = processTurnEffects(
        playerObj,
        gameState.playerEffects,
      );
      runtimeState.playerCurrentHp = playerObj.currentHp;

      if (playerStatus.logMessages.length)
        playerStatus.logMessages.forEach((msg) =>
          ActionLog(msg, "log-warning"),
        );

      // --- STYPTIC BOLUSES LOGIC ---
      let hasStypticBoluses = false;
      for (const itemId of Object.values(gameState.equipped)) {
        if (ITEMS[itemId]?.passiveEffect === "HALVE_BLEED") {
          hasStypticBoluses = true;
          break;
        }
      }

      if (hasStypticBoluses) {
        const bleedEffect = gameState.playerEffects.find(
          (e) => e.id === "BLEED",
        );
        if (bleedEffect && bleedEffect.stacks > 0) {
          const stacksBefore = bleedEffect.stacks;
          bleedEffect.stacks = Math.floor(bleedEffect.stacks / 2);
          const stacksRemoved = stacksBefore - bleedEffect.stacks;
          if (stacksRemoved > 0) {
            ActionLog(
              `Vos Boluses Styptiques réduisent le saignement de ${stacksRemoved} charges.`,
              "log-heal", // Using a heal-like color for positive feedback
            );
          }
        }
      }

      // --- END STYPTIC BOLUSES LOGIC ---

      if (runtimeState.playerCurrentHp <= 0) {
        handleDeath();
        return;
      }

      /* ================= PLAYER TURN ================= */

      if (!playerStatus.skipTurn) {
        const stats = getEffectiveStats();

        let ashEffect = null;
        if (runtimeState.ashIsPrimed && runtimeState.ashUsesLeft > 0) {
          const ash = ASHES_OF_WAR[gameState.equippedAsh];
          ashEffect = ash.effect(stats, runtimeState.currentEnemyGroup[0]);
          runtimeState.ashUsesLeft--;
          runtimeState.ashIsPrimed = false;
          // Le contrat « Discipline » exige un cycle sans cendre : le drapeau
          // est lu et remis a zero a la fermeture du cycle, dans core.js.
          runtimeState.ashUsedThisLoop = true;
          jalon("first_ash_used", { ash: gameState.equippedAsh });
          noterCendreUtilisee();
          playAshEffect(gameState.equippedAsh);
          playSfx("ash");
          ActionLog(`CENDRE : ${ash.name} activée !`, "log-ash-activation");
          if (ashEffect.msg) ActionLog(ashEffect.msg, "log-status");
        }

        // Nouveau tour du joueur : la reference de degats des afflictions
        // repart de zero (voir runtimeState.degatsJoueurDuTour).
        runtimeState.degatsJoueurDuTour = 0;

        // La fraction de dexterite non convertie en attaque entiere se joue
        // ici, une fois par tour.
        const bonusAttack =
          Math.random() < (stats.extraAttackChance || 0) ? 1 : 0;
        const attackCount =
          stats.attacksPerTurn + runtimeState.nextNbAtkBonus + bonusAttack;

        for (let i = 0; i < attackCount; i++) {
          // Find first alive enemy
          const currentTarget = runtimeState.currentEnemyGroup.find(
            (e) => e.hp > 0,
          );

          // No alive enemies left
          if (!currentTarget) break;

          performAttack({
            attackers: [{ atk: stats.strength }],
            target: currentTarget,
            targetGroup: runtimeState.currentEnemyGroup,
            stats,
            targetEffects: gameState.ennemyEffects,
            logPrefix: "Vous",
            isPlayer: true,
            ashEffect,
            castsMagic: i === 0,
          });
        }
      }
      runtimeState.nextNbAtkBonus = 0; // reset extra attacks after use

      const enemyIsDefeated =
        runtimeState.currentEnemyGroup.length > 0 &&
        runtimeState.currentEnemyGroup[0].hp <= 0;

      const continueCombat = () => {
        /* ================= KILL CHECK ================= */
        const defeatedEnemies = [];

        for (let i = runtimeState.currentEnemyGroup.length - 1; i >= 0; i--) {
          const enemy = runtimeState.currentEnemyGroup[i];
          if (enemy.hp <= 0) {
            defeatedEnemies.push(enemy);
            runtimeState.currentEnemyGroup.splice(i, 1);
          }
        }

        // Reward runes
        if (defeatedEnemies.length > 0) {
          const eff = getEffectiveStats();
          const intBonus = 1 + eff.intelligence / 100;

          defeatedEnemies.forEach((enemy) => {
            runtimeState.defeatedEnemies.push(enemy);
            /*const runesAwarded = Math.floor(enemy.runes * intBonus);
          gameState.runes.carried += Math.floor(runesAwarded);
          ActionLog(
            `${enemy.name} a été vaincu ! (+${formatNumber(runesAwarded)} runes)`,
            "log-runes",
          );*/
          });

          // Show remaining enemies message only if there are enemies left
          if (runtimeState.currentEnemyGroup.length > 0) {
            const msg = generateRemainingEnemiesMessage(
              runtimeState.currentEnemyGroup,
            );
            if (msg) ActionLog(msg);
          }
        }

        /* ================= VICTORY CHECK ================= */
        if (runtimeState.currentEnemyGroup.length === 0) {
          runtimeState.lastDefeatedEnemy =
            defeatedEnemies[defeatedEnemies.length - 1] || null;
          delayedSetTimeout(() => handleVictory(sessionId), 500);
          return;
        }

        /* ================= UI UPDATE ================= */
        const front = runtimeState.currentEnemyGroup[0];
        const groupSizeText =
          runtimeState.currentEnemyGroup.length > 1
            ? ` (x${runtimeState.currentEnemyGroup.length})`
            : "";

        document.getElementById("enemy-name").innerText =
          runtimeState.currentLoopCount > 0
            ? `${front.name}${groupSizeText} +${runtimeState.currentLoopCount}`
            : `${front.name}${groupSizeText}`;

        updateHealthBars();
        updateUI();

        /* ================= ENEMY TURN ================= */
        delayedSetTimeout(() => {
          if (
            sessionId !== runtimeState.currentCombatSession ||
            !gameState.world.isExploring
          )
            return;

          const enemyStatus = processTurnEffects(
            runtimeState.currentEnemyGroup[0],
            gameState.ennemyEffects,
          );

          if (runtimeState.currentEnemyGroup[0].hp <= 0) {
            ActionLog(
              `${runtimeState.currentEnemyGroup[0].name} succombe à ses blessures !`,
            );
            updateHealthBars();
            delayedSetTimeout(continueCombat, 500);
            return;
          }

          if (enemyStatus.logMessages.length > 0) {
            enemyStatus.logMessages.forEach((msg) =>
              ActionLog(msg, "log-status"),
            );
          }

          /*
           * Le sceau se consume au tour de l'ennemi, qu'il ait agi ou non :
           * un boss etourdi ne doit pas faire durer la cendre gratuitement.
           */
          const scelle = runtimeState.currentEnemyGroup[0];
          if (scelle?.soinsScelles > 0) {
            scelle.soinsScelles -= 1;
            if (scelle.soinsScelles === 0) {
              ActionLog(`Le sceau se brise sur ${scelle.name}.`, "log-status");
            }
          }

          if (!enemyStatus.skipTurn) {
            const eff = getEffectiveStats();
            // Dexterite investie + esquive apportee par les objets, plafonnees
            // ensemble a 50%.
            const dodgeChance =
              Math.min(
                0.5,
                gameState.stats.dexterity / 400 + (eff.dodgeChance || 0),
              ) * getRunModifier("dodgeMult", 1);

            const playerIsStunned = gameState.playerEffects.some(
              (e) => e.id === "STUN",
            );

            if (Math.random() < dodgeChance && !playerIsStunned) {
              ActionLog("ESQUIVE ! Vous évitez le coup.", "log-dodge");
              texteFlottant("heros", "Esquive", "esquive");
              delayedSetTimeout(() => combatLoop(sessionId), 500);
              return;
            }

            const loop = runtimeState.currentEnemyGroup[0].specificStats
              ?.attacksPerTurn
              ? runtimeState.currentEnemyGroup[0].specificStats.attacksPerTurn
              : 1;

            const enemy = runtimeState.currentEnemyGroup[0];
            let enemyDmgMult = 1;
            if (enemy.onTurnAction) {
              const action = enemy.onTurnAction(enemy, playerObj);
              if (action.msg) ActionLog(action.msg, "log-flavor-orange");

              if (action.skipAttack) {
                delayedSetTimeout(() => combatLoop(sessionId), 800);
                return;
              }

              if (action.dmgMult) enemyDmgMult = action.dmgMult;

              if (action.healAmount) {
                soignerEnnemi(enemy, action.healAmount);
                updateHealthBars();
              }
            }

            /*
             * Comportements de seconde phase.
             *
             * Appliques APRES onTurnAction et sans l'ecraser : un boss peut
             * porter les deux. onTurnAction reste l'echappatoire pour un
             * comportement unique a un seul boss ; les comportements de phase
             * sont ceux qu'on veut partager.
             */
            /*
             * Chaque comportement est applique puis annonce, dans cet ordre :
             * une action bloquee ne doit pas laisser son message derriere elle.
             */
            let drainDuTour = 0;
            for (const entree of actionDePhase(enemy, playerObj)) {
              let aAgi = false;

              if (entree.healAmount > 0) {
                const rendu = soignerEnnemi(enemy, entree.healAmount);
                if (rendu > 0) {
                  aAgi = true;
                  updateHealthBars();
                } else if (enemy.soinsScelles > 0) {
                  ActionLog(
                    `Le sceau tient : ${enemy.name} ne se referme pas.`,
                    "log-status",
                  );
                }
              }

              entree.effets.forEach((effet) => {
                applyEffect(gameState.playerEffects, effet.id, effet.duree);
                aAgi = true;
              });

              if (entree.drain > 0) {
                drainDuTour = Math.max(drainDuTour, entree.drain);
                aAgi = true;
              }

              if (aAgi && entree.msg) {
                ActionLog(entree.msg, "log-flavor-orange");
              }
            }

            // Reference pour le drain : ce que le boss aura reellement fait
            // passer, esquive et armure deduites.
            const pvAvantAssaut = runtimeState.playerCurrentHp;

            // Enemy attacks the player
            for (let i = 0; i < loop; i++) {
              playerObj.currentHp = runtimeState.playerCurrentHp; // sync before attack
              performAttack({
                attackers: runtimeState.currentEnemyGroup,
                target: playerObj,
                targetGroup: null,
                attackerEffects: gameState.ennemyEffects,
                targetEffects: gameState.playerEffects,
                stats: runtimeState.currentEnemyGroup[0].specificStats
                  ? runtimeState.currentEnemyGroup[0].specificStats
                  : null,
                logPrefix: runtimeState.currentEnemyGroup[0].name,
                isPlayer: false,
                ashEffect: { damageMult: enemyDmgMult },
              });
              runtimeState.playerCurrentHp = playerObj.currentHp; // sync back

              // Shake effect for heavy hits
              runtimeState.currentEnemyGroup.forEach((enemy) => {
                if (enemy.atk > getHealth(eff.vigor) * 0.15) triggerShake();
              });
            }

            /*
             * Drain : le boss se nourrit de ce qu'il a fait passer, pas de ce
             * qu'il a tente. Un coup esquive ou absorbe par l'armure ne le
             * soigne de rien — c'est ce qui rend l'esquive et l'armure une
             * reponse au comportement plutot qu'un simple ralentissement.
             */
            if (drainDuTour > 0) {
              const inflige = Math.max(
                0,
                pvAvantAssaut - runtimeState.playerCurrentHp,
              );
              const vole = soignerEnnemi(
                enemy,
                Math.floor(inflige * drainDuTour),
              );
              if (vole > 0) {
                ActionLog(
                  `${enemy.name} se repaît de ${formatNumber(vole)} points de vie.`,
                  "log-warning",
                );
              }
            }
          }

          updateHealthBars();
          updateUI();

          if (runtimeState.playerCurrentHp <= 0) {
            handleDeath();
          } else if (runtimeState.currentEnemyGroup[0].hp <= 0) {
            delayedSetTimeout(continueCombat, 500);
          } else {
            delayedSetTimeout(() => combatLoop(sessionId), 500);
          }
        }, 800);
      };

      if (enemyIsDefeated) {
        delayedSetTimeout(continueCombat, 400); // Delay for animation
      } else {
        continueCombat();
      }
    }, delay);
  }, 800);
};
