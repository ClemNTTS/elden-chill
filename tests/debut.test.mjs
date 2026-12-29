import assert from "node:assert/strict";
/*
 * Reglages des premieres minutes (debut.js).
 *
 * Chaque cas correspond a un constat du playtest sur partie neuve : premier
 * niveau plus cher qu'une sortie ne rapporte, elite des la deuxieme rencontre,
 * premiere arme identique aux poings, fiole dangereuse preselectionnee.
 */
import test from "node:test";
import { etatNeuf, profil, state } from "./aide.mjs";

const debut = await import("../debut.js");
const { DEBUT, facteurCoutDebut, elitesAutorisees, soinDuSansEclat } = debut;
const actions = await import("../actions.js");
const { ITEMS } = await import("../item.js");
const worldMap = await import("../world-map.js");

/** Ancienne courbe, recopiee telle qu'elle etait avant la rampe. */
const ancienCout = (niveau) => {
  const x = Math.max((niveau - 11) * 0.02, 0);
  return Math.floor((x + 0.1) * (niveau + 81) ** 2 + 1);
};

test("le premier niveau coute ce que rapportent deux ennemis", () => {
  etatNeuf();
  const cout = actions.getUpgradeCost("vigor");
  assert.ok(cout >= 80 && cout <= 120, `cout du niveau 0 : ${cout}`);
});

test("la rampe ne fait que croitre et rejoint exactement l'ancienne courbe", () => {
  let precedent = 0;
  for (let niveau = 0; niveau <= 40; niveau += 1) {
    const cout = actions.coutDuNiveau("vigor", niveau);
    assert.ok(
      cout > precedent,
      `le niveau ${niveau} coute moins que le precedent`,
    );
    assert.ok(
      cout <= ancienCout(niveau),
      `le niveau ${niveau} coute plus qu'avant`,
    );
    precedent = cout;
  }
  for (const niveau of [12, 13, 25, 60, 150, 364]) {
    assert.equal(facteurCoutDebut(niveau), 1);
    assert.equal(actions.coutDuNiveau("vigor", niveau), ancienCout(niveau));
  }
});

test("acheter cinq niveaux d'un coup coute autant que cinq achats", () => {
  etatNeuf();
  const groupe = actions.getMultiUpgradeCost("strength", 5);
  let unParUn = 0;
  for (let n = 0; n < 5; n += 1) unParUn += actions.coutDuNiveau("strength", n);
  assert.equal(groupe, unParUn);
});

test("aucune elite avant le niveau minimum", () => {
  assert.equal(elitesAutorisees(0), false);
  assert.equal(elitesAutorisees(DEBUT.NIVEAU_MIN_ELITES - 1), false);
  assert.equal(elitesAutorisees(DEBUT.NIVEAU_MIN_ELITES), true);
  assert.equal(elitesAutorisees(200), true);
});

test("le soin de depart est utile au niveau 0 et garde son plafond", () => {
  assert.equal(soinDuSansEclat(0), DEBUT.SOIN_CENDRE.base);
  assert.ok(soinDuSansEclat(0) >= 50);
  assert.equal(soinDuSansEclat(1000), DEBUT.SOIN_CENDRE.max);
});

test("les trois armes d'ouverture battent les poings", () => {
  const force = (arme) => {
    etatNeuf();
    state.gameState.inventory.push({
      id: arme,
      name: arme,
      level: 1,
      count: 0,
    });
    state.gameState.equipped.weapon = arme;
    return state.getEffectiveStats().strength;
  };
  const poings = force("fists");
  for (const arme of ["iron_sword", "keen_dagger", "heavy_club"]) {
    assert.ok(ITEMS[arme], arme);
    assert.ok(force(arme) > poings, `${arme} ne fait pas mieux que les poings`);
  }
  assert.ok(force(DEBUT.BUTIN_PREMIERE_VICTOIRE) >= poings + 3);
});

test("une partie neuve part avec le soin equipe et sans fiole", () => {
  const neuf = profil.normalizePlayerProfile({});
  assert.deepEqual(neuf.ashesOfWarOwned, [DEBUT.CENDRE_DE_DEPART]);
  assert.equal(neuf.equippedAsh, DEBUT.CENDRE_DE_DEPART);
  assert.equal(neuf.preparation.selectedConsumableId, null);
  assert.deepEqual(neuf.preparation.unlockedConsumables, []);
});

test("une sauvegarde existante garde sa cendre, son absence de cendre et sa fiole", () => {
  const ancienne = profil.normalizePlayerProfile({
    stats: { level: 30 },
    ashesOfWarOwned: ["bloody_slash"],
    equippedAsh: null,
    preparation: {
      selectedConsumableId: "rare_tracker",
      unlockedConsumables: ["rare_tracker"],
    },
  });
  assert.deepEqual(ancienne.ashesOfWarOwned, ["bloody_slash"]);
  assert.equal(ancienne.equippedAsh, null);
  assert.equal(ancienne.preparation.selectedConsumableId, "rare_tracker");
  assert.deepEqual(ancienne.preparation.unlockedConsumables, ["rare_tracker"]);
});

test("la zone de depart n'est plus annoncee suicidaire au niveau 0", () => {
  const zone = DEBUT.ZONE_DE_DEPART;
  assert.equal(worldMap.getBiomePowerBand(zone), "Niv. 0-10");
  assert.notEqual(worldMap.getDangerRelatif(zone, 0).cle, "suicidaire");
  assert.notEqual(worldMap.getDangerRelatif(zone, 0).cle, "mortel");
  // La bande calculee, elle, n'a pas bouge : les zones suivantes s'y appuient.
  assert.deepEqual(worldMap.getBandeRecommandee(zone), [20, 25]);
});

test("le repli n'est conseille qu'au debut, avec de quoi payer, et jamais face au boss", async () => {
  const { repliConseille, CONSEIL_REPLI_JUSQUAU_NIVEAU } = await import(
    "../debut.js"
  );
  assert.equal(repliConseille({ niveau: 0, runes: 98, cout: 98 }), true);
  assert.equal(repliConseille({ niveau: 0, runes: 97, cout: 98 }), false);
  assert.equal(
    repliConseille({ niveau: 0, runes: 500, cout: 98, faceAuBoss: true }),
    false,
  );
  assert.equal(
    repliConseille({
      niveau: CONSEIL_REPLI_JUSQUAU_NIVEAU,
      runes: 9999,
      cout: 98,
    }),
    false,
  );
});
