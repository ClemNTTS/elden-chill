import assert from "node:assert/strict";
/*
 * Couche de langue : le catalogue anglais doit s'appliquer en entier, sans
 * lever. Une seule cle qui echoue arrete le demarrage du jeu en anglais, et
 * rien ne le signale tant que personne ne change de langue.
 */
import test from "node:test";
import "./aide.mjs";

await import("../game.js");
const { ASHES_OF_WAR } = await import("../ashes.js");
const { MONSTERS } = await import("../monster.js");
const { gameState } = await import("../state.js");
const i18n = await import("../i18n.js");

const soin = ASHES_OF_WAR.beginer_tarnished_heal;
const nombres = (texte) => texte.match(/\d+/g);
const francais = soin.description;

// Le faux DOM n'a pas de parcours de noeuds de texte : la traduction des
// libelles d'index.html se verifie dans un vrai navigateur, pas ici.
globalThis.NodeFilter ??= { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
document.createTreeWalker ??= () => ({ nextNode: () => null });

localStorage.setItem("eldenchill.locale", "en");
const bilan = i18n.applyLocale();

test("le catalogue anglais s'applique sans erreur ni cle orpheline", () => {
  assert.equal(bilan.langue, "en");
  assert.deepEqual(bilan.orphelines, []);
  assert.ok(bilan.appliquees > 700, `${bilan.appliquees} entrees appliquees`);
  assert.equal(MONSTERS.runeBear1.name, "Rune Boar");
});

test("une description calculee est traduite et suit toujours le niveau", () => {
  assert.match(soin.description, /^Restores \d+ HP/);
  assert.doesNotMatch(soin.description, /\{\d+\}/);
  assert.deepEqual(nombres(soin.description), nombres(francais));

  const avant = soin.description;
  gameState.stats.level += 10;
  assert.notEqual(soin.description, avant);
  gameState.stats.level -= 10;
});
