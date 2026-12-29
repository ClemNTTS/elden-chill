import assert from "node:assert/strict";
/*
 * Deblocage progressif des ecrans du camp.
 */
import test from "node:test";
import { etatNeuf, state } from "./aide.mjs";

const { actualiserAcces, ecranAccessible, REGLES_D_ACCES } = await import(
  "../deblocage.js"
);
const { gameState } = state;

test("une partie neuve n'ouvre que le Hub et les Options", () => {
  etatNeuf();
  assert.deepEqual(actualiserAcces(), []);
  assert.equal(ecranAccessible("hub"), true);
  assert.equal(ecranAccessible("options"), true);
  for (const ecran of Object.keys(REGLES_D_ACCES)) {
    assert.equal(ecranAccessible(ecran), false, ecran);
  }
});

test("chaque ecran s'ouvre a son moment, une seule fois, et pour de bon", () => {
  etatNeuf();
  gameState.runes.banked = 120;
  assert.deepEqual(actualiserAcces(), ["build"]);
  assert.deepEqual(actualiserAcces(), [], "pas de second signalement");

  gameState.inventory.push({ id: "iron_sword", name: "x", level: 1, count: 0 });
  assert.deepEqual(actualiserAcces(), ["inventory"]);

  gameState.suivi.tentativesBoss = 1;
  assert.deepEqual(actualiserAcces(), ["codex"]);

  gameState.world.unlockedBiomes.push("stormhill");
  assert.deepEqual(actualiserAcces(), ["map"]);

  // Les runes depensees ne referment rien.
  gameState.runes.banked = 0;
  actualiserAcces();
  assert.equal(ecranAccessible("build"), true);
});

test("une sauvegarde anterieure garde tous ses ecrans", () => {
  etatNeuf();
  gameState.jalons = ["herite"];
  assert.deepEqual(actualiserAcces(), []);
  for (const ecran of Object.keys(REGLES_D_ACCES)) {
    assert.equal(ecranAccessible(ecran), true, ecran);
  }
  assert.deepEqual(gameState.jalons, ["herite"], "rien n'est ecrit pour elle");
});

test("un ecran inconnu du systeme reste accessible", () => {
  etatNeuf();
  assert.equal(ecranAccessible("un_ecran_futur"), true);
});
