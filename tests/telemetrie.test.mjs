import assert from "node:assert/strict";
/*
 * Jalons de parcours. Rien ne sort du navigateur : on verifie le tampon local.
 *
 * Un jalon n'est franchi qu'une fois par partie, une sauvegarde anterieure
 * n'en franchit aucun, et aucun appel reseau n'est tente.
 */
import test from "node:test";
import { etatNeuf, profil, state } from "./aide.mjs";

const { jalon, suivre, derniersEvenements, viderTampon } = await import(
  "../telemetrie.js"
);

test("un jalon n'est franchi qu'une fois par partie", () => {
  etatNeuf();
  viderTampon();
  assert.equal(jalon("first_level_up", { stat: "vigor" }), true);
  assert.equal(jalon("first_level_up", { stat: "vigor" }), false);
  const [seul, ...reste] = derniersEvenements();
  assert.equal(reste.length, 0);
  assert.equal(seul.nom, "first_level_up");
  assert.equal(seul.params.stat, "vigor");
  assert.equal(seul.params.level, 0);
});

test("une partie neuve repart sans jalon : la liste ne fuit pas d'une partie a l'autre", () => {
  etatNeuf();
  jalon("first_death");
  assert.ok(state.gameState.jalons.includes("first_death"));
  etatNeuf();
  assert.deepEqual(state.gameState.jalons, []);
});

test("une sauvegarde anterieure n'a aucun premier a franchir", () => {
  const ancienne = profil.normalizePlayerProfile({ stats: { level: 42 } });
  assert.deepEqual(ancienne.jalons, ["herite"]);
  state.setGameState(ancienne);
  viderTampon();
  assert.equal(jalon("first_level_up"), false);
  assert.equal(derniersEvenements().length, 0);
});

test("un nom non declare est ignore", () => {
  etatNeuf();
  viderTampon();
  assert.equal(jalon("premier_truc"), false);
  assert.equal(suivre("nimporte_quoi"), false);
  assert.equal(derniersEvenements().length, 0);
});

test("rien ne part vers un service externe", () => {
  etatNeuf();
  const appels = [];
  globalThis.gtag = (...args) => appels.push(args);
  const fetchDOrigine = globalThis.fetch;
  globalThis.fetch = (...args) => appels.push(args);
  try {
    jalon("first_retreat", { runes_secured: 12 });
    suivre("feature_unlocked", { feature: "build" });
  } finally {
    globalThis.gtag = undefined;
    globalThis.fetch = fetchDOrigine;
  }
  assert.equal(appels.length, 0);
});

test("seuls des nombres et des identifiants courts sont gardes", () => {
  etatNeuf();
  viderTampon();
  suivre("feature_unlocked", {
    feature: "build",
    texte: "une phrase libre avec des espaces",
    objet: { a: 1 },
    n: 1.23456,
  });
  const { params } = derniersEvenements()[0];
  assert.equal(params.feature, "build");
  assert.equal(params.n, 1.23);
  assert.equal("texte" in params, false);
  assert.equal("objet" in params, false);
});
