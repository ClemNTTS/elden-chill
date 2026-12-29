import assert from "node:assert/strict";
/*
 * Butin par build : la carte annonce a qui sert le butin d'une zone. Une
 * etiquette fausse envoie un build Dexterite farmer une zone qui ne lui donne
 * rien, et rien d'autre ne le signalerait.
 */
import test from "node:test";
import "./aide.mjs";

const { LOOT_TABLES } = await import("../biome.js");
const { ITEMS } = await import("../item.js");
const { STATS_DE_BUILD, affinitesBiome, affinitesObjet } = await import(
  "../butin-affinite.js"
);

test("un objet qui DONNE une statistique sert ce build", () => {
  assert.deepEqual(affinitesObjet("iron_sword"), ["strength"]);
  assert.deepEqual(affinitesObjet("crimson_amber"), ["vigor"]);
});

test("une conversion sert le build de la statistique LUE, pas de celle donnee", () => {
  // La Faucille convertit l'intelligence en force : c'est un objet d'Intelligence.
  assert.deepEqual(affinitesObjet("kama"), ["intelligence"]);
  // La Massue convertit la vigueur en force.
  assert.deepEqual(affinitesObjet("heavy_club"), ["vigor"]);
});

test("un malus n'est pas une affinite", () => {
  // +1 Vigueur par niveau, -25% de force : rien pour le build Force.
  assert.deepEqual(affinitesObjet("briar_armor"), ["vigor"]);
});

test("un objet sans statistique de build est neutre, un objet inconnu aussi", () => {
  assert.deepEqual(affinitesObjet("leather_vest"), []);
  assert.deepEqual(affinitesObjet("objet_qui_n_existe_pas"), []);
});

test("le bilan d'une zone compte chaque objet et trie par build le mieux servi", () => {
  const bilan = affinitesBiome("limgrave_west");
  assert.equal(bilan.total, 4);
  assert.equal(bilan.parStat[0].stat, "intelligence");
  assert.equal(bilan.parStat[0].objets, 2);
  for (let i = 1; i < bilan.parStat.length; i++) {
    assert.ok(bilan.parStat[i - 1].objets >= bilan.parStat[i].objets);
  }
});

test("aucune zone ne plante, et chaque objet de butin est compte une fois au moins", () => {
  for (const biomeId of Object.keys(LOOT_TABLES)) {
    const bilan = affinitesBiome(biomeId);
    const objets = LOOT_TABLES[biomeId].filter((e) => ITEMS[e.id]).length;
    assert.equal(bilan.total, objets, biomeId);
    const classes = bilan.parStat.reduce((s, p) => s + p.objets, 0);
    assert.ok(classes + bilan.neutres >= objets, biomeId);
    for (const { stat } of bilan.parStat) {
      assert.ok(STATS_DE_BUILD.includes(stat), `${biomeId} : ${stat}`);
    }
  }
});

test("une zone inconnue rend un bilan vide", () => {
  assert.deepEqual(affinitesBiome("nulle_part"), {
    parStat: [],
    neutres: 0,
    total: 0,
  });
});
