import assert from "node:assert/strict";
/*
 * Le camp change avec l'aventure : actes du decor et rappel de la derniere
 * expedition.
 */
import test from "node:test";
import "../tools/headless-stub.mjs";

const { ACTES, acteDuCamp } = await import("../camp-decor.js");
const { MAIN_BOSS_BIOMES } = await import("../rebirth.js");
const { normalizePlayerProfile, DEFAULT_PLAYER_PROFILE } = await import(
  "../shared/player-profile.js"
);
const { gameState, runtimeState } = await import("../state.js");
const { ouvrirBilan, cloreBilan, ISSUES } = await import("../bilan.js");

test("une partie neuve est a l'aube, la fin de partie aux cendres", () => {
  assert.equal(acteDuCamp(0).cle, "aube");
  assert.equal(acteDuCamp(MAIN_BOSS_BIOMES.length).cle, "cendre");
});

test("l'acte ne recule jamais quand les boss tombent", () => {
  let rang = 0;
  for (let n = 0; n <= MAIN_BOSS_BIOMES.length; n += 1) {
    const atteint = ACTES.indexOf(acteDuCamp(n));
    assert.ok(atteint >= rang, `recul a ${n} boss`);
    rang = atteint;
  }
  assert.equal(rang, ACTES.length - 1, "le dernier acte doit etre atteignable");
});

test("chaque acte s'atteint, et son seuil tient dans la liste des boss", () => {
  for (const acte of ACTES) {
    assert.ok(acte.seuil <= MAIN_BOSS_BIOMES.length, acte.cle);
    assert.equal(acteDuCamp(acte.seuil).cle, acte.cle);
  }
});

test("une valeur absurde retombe sur l'aube", () => {
  for (const n of [-3, Number.NaN, undefined, null, "x"]) {
    assert.equal(acteDuCamp(n).cle, "aube");
  }
});

test("clore une expedition laisse son resume dans la sauvegarde", () => {
  gameState.journal.derniere = null;
  ouvrirBilan("limgrave_west", 1000);
  runtimeState.bilan.ennemis = 7;
  runtimeState.bilan.runesAbri = 340;
  cloreBilan({ issue: ISSUES.MORT, runesPerdues: 55, maintenant: 61000 });
  assert.deepEqual(gameState.journal.derniere, {
    biome: "limgrave_west",
    issue: "mort",
    ennemis: 7,
    boss: false,
    runesAbri: 340,
    runesPerdues: 55,
    dureeMs: 60000,
  });
});

test("une sauvegarde d'avant ce champ, ou abimee, donne un rappel vide", () => {
  assert.equal(normalizePlayerProfile({}).journal.derniere, null);
  const abimee = normalizePlayerProfile({ journal: { derniere: "hier" } });
  assert.equal(abimee.journal.derniere, null);
  assert.equal(DEFAULT_PLAYER_PROFILE.journal.derniere, null);
});

test("le rappel survit a un aller-retour de sauvegarde", () => {
  const derniere = { biome: "caelid_west", issue: "repli", ennemis: 3 };
  const relue = normalizePlayerProfile(
    JSON.parse(JSON.stringify({ journal: { derniere } })),
  );
  assert.deepEqual(relue.journal.derniere, derniere);
});
