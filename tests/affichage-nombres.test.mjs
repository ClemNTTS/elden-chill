/*
 * Un nombre affiche ne montre jamais le bruit d'un calcul flottant.
 *
 * Une armure a 173.70000000000002 et une attaque a 74.10000000000001 se
 * lisaient telles quelles sur l'ecran de combat.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mountDomStub } from "../tools/headless-stub.mjs";

mountDomStub();
await import("../game.js");
const { formatNumber } = await import("../ui.js");

test("formatNumber retire le bruit de flottant", () => {
  assert.equal(formatNumber(173.70000000000002), "173.7");
  assert.equal(formatNumber(74.10000000000001), "74.1");
  assert.equal(formatNumber(2.4000000000000004), "2.4");
});

test("formatNumber ne change rien aux valeurs deja propres", () => {
  assert.equal(formatNumber(0), "0");
  assert.equal(formatNumber(916), "916");
  assert.equal(formatNumber(9999), "9999");
  assert.equal(formatNumber(2.25), "2.25");
  assert.equal(formatNumber(12500), "12.5k");
  assert.equal(formatNumber(3400000), "3.4M");
});
