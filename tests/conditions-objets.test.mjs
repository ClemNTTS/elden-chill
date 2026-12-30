/*
 * Les objets « a condition » declarent leur condition, et la declaration dit
 * la meme chose que leur code.
 *
 * La condition n'existait que sous forme de `if` autour des bonus. On pouvait
 * donc equiper l'objet sans la remplir, et les effets poses hors du `if`
 * (onHitEffect, passiveStatusReduction) restaient actifs.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mountDomStub } from "../tools/headless-stub.mjs";

mountDomStub();
await import("../game.js");
const { ITEMS, conditionsManquantes, objetUtilisable } = await import(
  "../item.js"
);
const { gameState } = await import("../state.js");
const { DEFAULT_PLAYER_PROFILE } = await import("../shared/player-profile.js");

const NIVEAU_OBJET = 5;
/** Un personnage qui remplit largement toute autre exigence que celle testee. */
const statsDeBase = (requiert, ecart) => {
  const stats = JSON.parse(JSON.stringify(DEFAULT_PLAYER_PROFILE.stats));
  for (const [stat, seuil] of Object.entries(requiert)) {
    stats[stat] = stat === "critChance" ? seuil + ecart * 0.05 : seuil + ecart;
  }
  return stats;
};

/** Ce que les bonus de l'objet changent sur un jeu de statistiques neutre. */
const effetDe = (item) => {
  const depart = () => ({
    vigor: 50,
    strength: 50,
    dexterity: 50,
    intelligence: 50,
    armor: 100,
    critChance: 0.2,
    critDamage: 1.5,
    splashDamage: 0,
    attacksPerTurn: 1,
  });
  const stats = depart();
  item.applyFlat?.(stats, NIVEAU_OBJET);
  item.applyMult?.(stats, NIVEAU_OBJET);
  return JSON.stringify(stats) !== JSON.stringify(depart());
};

const aCondition = Object.entries(ITEMS).filter(([, item]) => item.requiert);

test("tout objet dont la description annonce « Requiert » declare sa condition", () => {
  const oublies = Object.entries(ITEMS)
    .filter(([, item]) => /requiert/i.test(String(item.description || "")))
    .filter(([, item]) => !item.requiert)
    .map(([id]) => id);
  assert.deepEqual(oublies, []);
  assert.ok(aCondition.length >= 11);
});

for (const [id, item] of aCondition) {
  test(`${id} : inerte sous sa condition, actif des qu'elle est remplie`, () => {
    const avant = gameState.stats;
    try {
      gameState.stats = statsDeBase(item.requiert, 0);
      assert.equal(objetUtilisable(id), true, "condition tout juste remplie");
      assert.equal(effetDe(item), true, "ses bonus doivent s'appliquer");

      for (const stat of Object.keys(item.requiert)) {
        gameState.stats = statsDeBase(item.requiert, 0);
        gameState.stats[stat] -= stat === "critChance" ? 0.05 : 1;
        assert.deepEqual(
          conditionsManquantes(id).map((c) => c.stat),
          [stat],
        );
        assert.equal(effetDe(item), false, `inerte sans ${stat}`);
      }
    } finally {
      gameState.stats = avant;
    }
  });
}
