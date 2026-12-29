import assert from "node:assert/strict";
/*
 * Telemetrie de parcours.
 *
 * Trois proprietes comptent, et chacune a un cas : un jalon ne part qu'une
 * fois par partie, une sauvegarde anterieure n'emet aucun « premier », et un
 * refus de suivi coupe reellement l'envoi.
 */
import test from "node:test";
import { etatNeuf, profil, state } from "./aide.mjs";

const telemetrie = await import("../telemetrie.js");
const { jalon, suivre, derniersEvenements, viderTampon, reglerTelemetrie } =
  telemetrie;

const avecGtag = (fn) => {
  const appels = [];
  globalThis.gtag = (...args) => appels.push(args);
  try {
    fn(appels);
  } finally {
    globalThis.gtag = undefined;
    reglerTelemetrie(true);
  }
};

test("un jalon n'est emis qu'une fois par partie", () => {
  etatNeuf();
  viderTampon();
  avecGtag((appels) => {
    assert.equal(jalon("first_level_up", { stat: "vigor" }), true);
    assert.equal(jalon("first_level_up", { stat: "vigor" }), false);
    assert.equal(appels.length, 1);
    assert.equal(appels[0][1], "first_level_up");
    assert.equal(appels[0][2].stat, "vigor");
    assert.equal(appels[0][2].level, 0);
  });
  assert.equal(derniersEvenements().length, 1);
});

test("une partie neuve repart sans jalon : la liste ne fuit pas d'une partie a l'autre", () => {
  etatNeuf();
  jalon("first_death");
  assert.ok(state.gameState.jalons.includes("first_death"));
  etatNeuf();
  assert.deepEqual(state.gameState.jalons, []);
});

test("une sauvegarde anterieure a la telemetrie n'emet aucun premier", () => {
  const ancienne = profil.normalizePlayerProfile({ stats: { level: 42 } });
  assert.deepEqual(ancienne.jalons, ["herite"]);
  state.setGameState(ancienne);
  avecGtag((appels) => {
    assert.equal(jalon("first_level_up"), false);
    assert.equal(appels.length, 0);
  });
});

test("un nom non declare n'est jamais envoye", () => {
  etatNeuf();
  avecGtag((appels) => {
    assert.equal(jalon("premier_truc"), false);
    assert.equal(suivre("nimporte_quoi"), false);
    assert.equal(appels.length, 0);
  });
});

test("le refus de suivi coupe l'envoi, pas le jeu", () => {
  etatNeuf();
  avecGtag((appels) => {
    reglerTelemetrie(false);
    assert.equal(jalon("first_retreat", { runes_secured: 12 }), true);
    assert.equal(appels.length, 0);
    reglerTelemetrie(true);
    assert.equal(suivre("feature_unlocked", { feature: "build" }), true);
    assert.equal(appels.length, 1);
  });
});

test("seuls des nombres et des identifiants courts partent", () => {
  etatNeuf();
  avecGtag((appels) => {
    suivre("feature_unlocked", {
      feature: "build",
      texte: "une phrase libre avec des espaces",
      objet: { a: 1 },
      n: 1.23456,
    });
    const params = appels[0][2];
    assert.equal(params.feature, "build");
    assert.equal(params.n, 1.23);
    assert.equal("texte" in params, false);
    assert.equal("objet" in params, false);
  });
});
