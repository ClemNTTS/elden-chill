import assert from "node:assert/strict";
/*
 * Decors de combat : chaque zone a un paysage, toujours le meme, et aucune
 * recette ne cite une forme que la scene ne sait pas dessiner.
 */
import test from "node:test";
import "./aide.mjs";

const { BIOMES } = await import("../biome.js");
const decors = await import("../decors.js");
const scene = await import("../scene-combat.js");

test("toutes les zones du jeu ont un decor complet", () => {
  for (const zone of Object.keys(BIOMES)) {
    const decor = decors.decorDeZone(zone);
    assert.ok(decors.FAMILLES[decor.famille], `${zone} : famille inconnue`);
    assert.ok(decor.ciel.length >= 3, `${zone} : ciel trop pauvre`);
    for (const calque of ["lointain", "moyen"]) {
      assert.ok(decor[calque].formes.length, `${zone} : calque ${calque} vide`);
    }
    assert.ok(decor.sol.couleur && decor.sol.clair, `${zone} : sol incomplet`);
  }
});

test("les recettes ne citent que des formes que la scene dessine", () => {
  assert.deepEqual(
    [...scene.FORMES_DESSINEES].sort(),
    [...decors.FORMES_CONNUES].sort(),
  );
  for (const [nom, famille] of Object.entries(decors.FAMILLES)) {
    for (const calque of ["lointain", "moyen"]) {
      for (const forme of famille[calque].formes) {
        assert.ok(
          decors.FORMES_CONNUES.includes(forme),
          `${nom}.${calque} : forme inconnue « ${forme} »`,
        );
      }
    }
  }
});

test("le paysage d'une zone est le meme a chaque visite", () => {
  const a = decors.tirage(decors.graineDeZone("limgrave_west"));
  const b = decors.tirage(decors.graineDeZone("limgrave_west"));
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test("deux zones d'une meme famille n'ont pas le meme relief", () => {
  assert.equal(
    decors.familleDeZone("limgrave_west"),
    decors.familleDeZone("limgrave_east"),
  );
  assert.notEqual(
    decors.graineDeZone("limgrave_west"),
    decors.graineDeZone("limgrave_east"),
  );
});

test("une zone inconnue retombe sur le decor par defaut", () => {
  assert.equal(
    decors.familleDeZone("zone_ajoutee_demain"),
    decors.FAMILLE_PAR_DEFAUT,
  );
});

test("sur un faux DOM sans canvas, la scene ne plante pas", () => {
  // Le moteur tourne en test sans navigateur : la scene est cosmetique et ne
  // doit jamais interrompre un combat.
  assert.doesNotThrow(() => {
    scene.preparerScene();
    scene.poserDecor("limgrave_west");
    scene.entreeEnnemi(null);
    scene.jouerMort(null);
  });
});
