/*
 * Le libelle de danger lit les niveaux MESURES par le banc des boss, et la
 * table versionnee est bien celle que le banc produit aujourd'hui.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mountDomStub } from "../tools/headless-stub.mjs";

mountDomStub();
await import("../game.js");
const { getDangerRelatif } = await import("../world-map.js");
const { DANGER_MESURE } = await import("../danger-mesure.js");
const { niveauDeSurvie, niveauDeConfort } = await import(
  "../tools/mesure-boss.mjs"
);
const { BIOMES } = await import("../biome.js");
const { MONSTERS } = await import("../monster.js");

const cle = (zone, niveau) => getDangerRelatif(zone, niveau).cle;

test("la Peninsule larmoyante n'est plus suicidaire au niveau 45", () => {
  // Releve de terrain : boss battu sans difficulte a ce niveau.
  assert.equal(cle("weeping_peninsula", 45), "promenade");
});

test("les paliers suivent survie et confort", () => {
  const [survie, confort] = DANGER_MESURE.redmane_castle;
  assert.equal(cle("redmane_castle", Math.floor(survie / 2)), "suicidaire");
  assert.equal(cle("redmane_castle", survie - 1), "mortel");
  assert.equal(cle("redmane_castle", survie), "dangereux");
  assert.equal(cle("redmane_castle", confort), "mesure");
  assert.equal(cle("redmane_castle", 2 * confort - survie), "promenade");
});

test("releve de terrain : mort a Leyndell au niveau 185, Volcan traverse", () => {
  assert.equal(cle("leyndell_royal", 185), "dangereux");
  assert.equal(cle("volcano_manor", 185), "promenade");
});

test("la table versionnee est celle que le banc mesure", () => {
  for (const [zone, [survie, confort]] of Object.entries(DANGER_MESURE)) {
    const boss = MONSTERS[BIOMES[zone].boss];
    assert.deepEqual(
      [niveauDeSurvie(zone, boss), niveauDeConfort(zone, boss)],
      [survie, confort],
      `${zone} : relancer node tools/banc-boss.mjs --ecrire-danger`,
    );
  }
});

test("la bande ecrite et le libelle lisent la meme mesure", async () => {
  const { getBiomePowerBand } = await import("../world-map.js");
  const [survie, confort] = DANGER_MESURE.weeping_peninsula;
  assert.equal(
    getBiomePowerBand("weeping_peninsula"),
    `Niv. ${survie}-${confort}`,
  );
  // Au niveau de confort affiche, la zone ne peut pas se lire comme un danger.
  const { DEBUT } = await import("../debut.js");
  for (const [zone, [, haut]] of Object.entries(DANGER_MESURE)) {
    // La zone de depart garde sa bande ecrite a la main (DEBUT.BANDE_DEPART).
    if (zone === DEBUT.ZONE_DE_DEPART) continue;
    const c = cle(zone, haut);
    assert.ok(
      c !== "suicidaire" && c !== "mortel" && c !== "dangereux",
      `${zone} : ${c} au haut de sa bande`,
    );
  }
});

test("la zone conseillee est la plus dure qui reste confortable", async () => {
  const { choisirZoneConseillee } = await import("../world-map.js");
  const ouvertes = [
    "limgrave_west",
    "limgrave_east",
    "limgrave_north",
    "weeping_peninsula",
    "stormwind_castle",
    "raya_lucaria_academy",
  ];
  // Releve de la relecture : un niveau 40 etait envoye a Necrolimbe Est.
  const choisie = choisirZoneConseillee(ouvertes, 40);
  assert.equal(choisie, "stormwind_castle");
  assert.equal(cle(choisie, 40), "mesure");
  // Aucune zone confortable : la moins dangereuse, jamais rien.
  assert.equal(choisirZoneConseillee(["limgrave_west"], 1), "limgrave_west");
  assert.equal(choisirZoneConseillee([], 40), null);
});
