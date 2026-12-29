/*
 * Chaque objet a une icone.
 *
 * getItemIcon renvoie null pour un identifiant absent des tables de cellules,
 * et l'interface dessine alors un carre hachure, sans erreur. 19 objets (le
 * butin des contrats de zone, le sceau du Necromancien) sont restes ainsi
 * pendant des mois : l'audit le voyait, mais personne ne le lancait.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { mountDomStub } from "../tools/headless-stub.mjs";

mountDomStub();
await import("../game.js");
const { ITEMS } = await import("../item.js");
const { ASHES_OF_WAR } = await import("../ashes.js");
const { ATLASES, getAshIcon, getItemIcon } = await import("../icons.js");

const horsPlanche = (icone) => {
  const planche = ATLASES[icone.atlas];
  return !planche || icone.col >= planche.cols || icone.row >= planche.rows;
};

test("chaque objet a une icone, dans les limites de sa planche", () => {
  const sans = [];
  const dehors = [];
  for (const [id, objet] of Object.entries(ITEMS)) {
    if (!objet.type) continue;
    const icone = getItemIcon(id);
    if (!icone) sans.push(id);
    else if (horsPlanche(icone)) dehors.push(id);
  }
  assert.deepEqual(sans, [], "objets sans cellule dans icons.js");
  assert.deepEqual(dehors, [], "cellules hors de leur planche");
});

test("chaque cendre a une icone", () => {
  const sans = Object.keys(ASHES_OF_WAR).filter((id) => !getAshIcon(id));
  assert.deepEqual(sans, []);
});
