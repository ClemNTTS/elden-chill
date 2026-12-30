/*
 * Le Codex compte les victoires sur le boss de chaque zone.
 *
 * Un joueur qui farme un objet n'avait aucun moyen de savoir combien de fois
 * il avait reellement nettoye la zone : seule la date de la derniere victoire
 * etait gardee.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mountDomStub } from "../tools/headless-stub.mjs";

mountDomStub();
await import("../game.js");
const { gameState } = await import("../state.js");
const sys = await import("../systems.js");
const profil = await import("../shared/player-profile.js");

test("chaque victoire s'ajoute au compteur de la zone", () => {
  gameState.codex.biomesCleared = {};
  assert.equal(sys.getVictoiresZone("caelid_south"), 0);
  for (let n = 1; n <= 3; n += 1) {
    sys.markCodexBiomeCleared("caelid_south");
    assert.equal(sys.getVictoiresZone("caelid_south"), n);
  }
  assert.equal(sys.getVictoiresZone("limgrave_west"), 0);
});

test("une zone nettoyee avant le compteur vaut une victoire, puis compte", () => {
  gameState.codex.biomesCleared = { caelid_south: { clearedAt: 1 } };
  assert.equal(sys.getVictoiresZone("caelid_south"), 1);
  sys.markCodexBiomeCleared("caelid_south");
  assert.equal(sys.getVictoiresZone("caelid_south"), 2);
});

test("le compteur survit a la normalisation du profil", () => {
  const out = profil.normalizePlayerProfile({
    codex: { biomesCleared: { caelid_south: { clearedAt: 1, victoires: 19 } } },
  });
  assert.equal(out.codex.biomesCleared.caelid_south.victoires, 19);
});
