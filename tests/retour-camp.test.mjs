import assert from "node:assert/strict";
import test from "node:test";
import { etatNeuf, state } from "./aide.mjs";

const { terminerRetourAuCamp, handleDeath, handleVictory } = await import(
  "../core.js"
);
const { toggleView } = await import("../ui.js");
const { loadGame, saveGame, SAVE_NAME } = await import("../save.js");

const preparer = () => {
  localStorage.clear();
  etatNeuf();
  state.gameState.runes = { banked: 815, carried: 348 };
  state.gameState.world.isExploring = true;
  state.runtimeState.ferveurBank = 0;
  state.runtimeState.currentLoopCount = 0;
};

test("retour volontaire : les runes sont sauvegardees avant l'affichage du Hub", () => {
  preparer();
  const getElement = document.getElementById;
  // Le moteur doit pouvoir terminer le repli meme si l'affichage echoue ensuite.
  document.getElementById = () => {
    throw new Error("affichage du camp");
  };
  try {
    terminerRetourAuCamp();
  } finally {
    document.getElementById = getElement;
  }
  assert.deepEqual(state.gameState.runes, { banked: 1163, carried: 0 });
  assert.equal(state.gameState.world.isExploring, false);
  assert.equal(state.gameState.ui.currentScreen, "hub");
  const saved = localStorage.getItem(SAVE_NAME);
  assert.ok(saved);
  etatNeuf();
  loadGame();
  assert.deepEqual(state.gameState.runes, { banked: 1163, carried: 0 });
  assert.equal(localStorage.getItem(SAVE_NAME), saved);
});

test("le repli encaisse la Ferveur une seule fois", () => {
  preparer();
  state.runtimeState.ferveurBank = 42;
  terminerRetourAuCamp();
  terminerRetourAuCamp();
  assert.deepEqual(state.gameState.runes, { banked: 1205, carried: 0 });
  assert.equal(state.runtimeState.ferveurBank, 0);
});

test("le bouton de retour au camp appelle bien l'encaissement", () => {
  preparer();
  const timeout = globalThis.setTimeout;
  const fetch = globalThis.fetch;
  globalThis.setTimeout = () => 0;
  globalThis.fetch = async () => ({ json: async () => ({}) });
  try {
    toggleView("camp");
  } finally {
    globalThis.setTimeout = timeout;
    globalThis.fetch = fetch;
  }
  assert.deepEqual(state.gameState.runes, { banked: 1163, carried: 0 });
  assert.equal(state.gameState.world.isExploring, false);
});

test("un repli interdit ne transfere aucune rune", () => {
  preparer();
  state.gameState.preparation.activeRunBuffs = [{ noRetreat: 1 }];
  toggleView("camp");
  assert.deepEqual(state.gameState.runes, { banked: 815, carried: 348 });
  assert.equal(state.gameState.world.isExploring, true);
});

for (const exploring of [true, false]) {
  test(`chargement au camp : corrige les runes portees (expedition=${exploring})`, () => {
    preparer();
    state.gameState.world.isExploring = exploring;
    saveGame();
    etatNeuf();
    loadGame();
    assert.deepEqual(state.gameState.runes, { banked: 1163, carried: 0 });
    assert.equal(state.gameState.world.isExploring, false);
    const saved = localStorage.getItem(SAVE_NAME);
    etatNeuf();
    loadGame();
    assert.deepEqual(state.gameState.runes, { banked: 1163, carried: 0 });
    assert.equal(localStorage.getItem(SAVE_NAME), saved);
  });
}

/*
 * La regle generale. La toute premiere mort d'une partie fait exception — les
 * runes portees sont epargnees une fois, voir bilan.js et tests/bilan.test.mjs
 * — donc on se place apres elle.
 */
test("la mort perd les runes portees et la Ferveur", () => {
  preparer();
  state.gameState.jalons = ["premiere_mort_epargnee"];
  state.runtimeState.ferveurBank = 42;
  const timeout = globalThis.setTimeout;
  globalThis.setTimeout = () => 0;
  try {
    handleDeath();
    terminerRetourAuCamp();
  } finally {
    globalThis.setTimeout = timeout;
  }
  assert.deepEqual(state.gameState.runes, { banked: 815, carried: 0 });
  assert.equal(state.runtimeState.ferveurBank, 0);
});

test("repli juste apres le dernier coup : la victoire est reglee, puis plus rien ne s'ajoute", () => {
  preparer();
  state.gameState.world.currentBiome = "limgrave_west";
  const session = state.runtimeState.currentCombatSession;
  // Le groupe vient de tomber ; handleVictory n'a pas encore tourne.
  state.runtimeState.currentEnemyGroup = [];
  state.runtimeState.defeatedEnemies = [
    { id: "soldier", name: "Soldat", runes: 100 },
  ];

  terminerRetourAuCamp();
  // Les runes du combat gagne sont au coffre, rien ne reste porte.
  assert.equal(state.gameState.runes.carried, 0);
  assert.ok(state.gameState.runes.banked >= 815 + 348 + 100);
  const coffre = state.gameState.runes.banked;

  // La victoire programmee arrive apres le retour : elle ne doit rien crediter.
  state.runtimeState.defeatedEnemies = [
    { id: "soldier", name: "Soldat", runes: 100 },
  ];
  handleVictory(session);
  assert.deepEqual(state.gameState.runes, { banked: coffre, carried: 0 });
});

test("repli au milieu d'un groupe : les ennemis deja tombes ne rapportent rien", () => {
  preparer();
  state.gameState.world.currentBiome = "limgrave_west";
  state.runtimeState.currentEnemyGroup = [{ id: "wolf", name: "Loup", hp: 10 }];
  state.runtimeState.defeatedEnemies = [
    { id: "soldier", name: "Soldat", runes: 100 },
  ];
  terminerRetourAuCamp();
  assert.deepEqual(state.gameState.runes, { banked: 1163, carried: 0 });
});
