import assert from "node:assert/strict";
/*
 * Bilan d'expedition.
 *
 * Ce que le panneau affiche doit etre vrai au rune pres : chaque cas verifie
 * une ligne de compte contre l'etat reel du jeu, pas contre un texte.
 */
import test from "node:test";
import { etatNeuf, state } from "./aide.mjs";

const bilan = await import("../bilan.js");
const core = await import("../core.js");
const { gameState, runtimeState } = state;

const partir = () => {
  etatNeuf();
  runtimeState.bilanEnAttente = null;
  runtimeState.ferveurBank = 0;
  gameState.automation.autoRestart = false;
  gameState.world.isExploring = true;
  gameState.world.currentBiome = "limgrave_west";
  bilan.ouvrirBilan("limgrave_west", 1_000);
};

test("les comptes s'additionnent : obtenues = abri + perdues", () => {
  partir();
  bilan.noterMiseALAbri(300);
  bilan.noterEnnemi({ isRare: true });
  bilan.noterEnnemi({});
  const b = bilan.cloreBilan({
    issue: bilan.ISSUES.MORT,
    bourreau: { id: "x", name: "Loup", atk: 6, hp: 3, maxHp: 15 },
    runesPerdues: 120,
    maintenant: 61_000,
  });
  assert.equal(b.runesObtenues, 420);
  assert.equal(b.runesAbri + b.runesPerdues, b.runesObtenues);
  assert.equal(b.ennemis, 2);
  assert.equal(b.elites, 1);
  assert.equal(b.dureeMs, 60_000);
  assert.equal(b.bourreau.nom, "Loup");
  assert.equal(b.bourreau.pvRestants, 3);
});

test("la premiere mort epargne les runes portees, la seconde les prend", () => {
  partir();
  gameState.runes.carried = 250;
  gameState.runes.banked = 40;
  runtimeState.currentEnemyGroup = [
    { id: "wolf1", name: "Loup", atk: 6, hp: 5, maxHp: 15 },
  ];
  core.handleDeath();
  let b = runtimeState.bilanEnAttente;
  assert.equal(gameState.runes.banked, 290, "les runes portees vont au coffre");
  assert.equal(gameState.runes.carried, 0);
  assert.equal(b.issue, "mort");
  assert.equal(b.runesEpargnees, 250);
  assert.equal(b.runesPerdues, 0);
  assert.equal(b.runesCoffre, 290);
  assert.ok(gameState.jalons.includes(bilan.MARQUE_PREMIERE_MORT));

  // Seconde mort de la meme partie : plus de filet.
  gameState.world.isExploring = true;
  bilan.ouvrirBilan("limgrave_west");
  gameState.runes.carried = 180;
  core.handleDeath();
  b = runtimeState.bilanEnAttente;
  assert.equal(gameState.runes.banked, 290, "le coffre ne bouge pas");
  assert.equal(b.runesEpargnees, 0);
  assert.equal(b.runesPerdues, 180);
});

test("la Ferveur n'est jamais epargnee, meme a la premiere mort", () => {
  partir();
  gameState.runes.carried = 100;
  runtimeState.ferveurBank = 75;
  runtimeState.currentEnemyGroup = [
    { id: "x", name: "X", atk: 1, hp: 1, maxHp: 1 },
  ];
  core.handleDeath();
  const b = runtimeState.bilanEnAttente;
  assert.equal(b.runesEpargnees, 100);
  assert.equal(b.ferveurPerdue, 75);
  assert.equal(b.runesPerdues, 75);
  assert.equal(gameState.runes.banked, 100);
});

test("une sauvegarde anterieure n'a pas droit a la premiere mort epargnee", () => {
  partir();
  gameState.jalons = ["herite"];
  gameState.runes.carried = 500;
  runtimeState.currentEnemyGroup = [
    { id: "x", name: "X", atk: 1, hp: 1, maxHp: 1 },
  ];
  core.handleDeath();
  assert.equal(gameState.runes.banked, 0);
  assert.equal(runtimeState.bilanEnAttente.runesPerdues, 500);
});

test("un repli met tout au coffre et le bilan le dit", () => {
  partir();
  gameState.runes.carried = 333;
  gameState.runes.banked = 10;
  bilan.noterObjet("iron_sword", "nouveau", 1);
  core.terminerRetourAuCamp();
  const b = runtimeState.bilanEnAttente;
  assert.equal(b.issue, "repli");
  assert.equal(b.runesAbri, 333);
  assert.equal(b.runesPerdues, 0);
  assert.equal(b.runesCoffre, 343);
  assert.deepEqual(b.objets, [
    { id: "iron_sword", statut: "nouveau", niveau: 1 },
  ]);
  assert.equal(bilan.prendreBilanEnAttente(), b);
  assert.equal(
    bilan.prendreBilanEnAttente(),
    null,
    "le bilan n'est rendu qu'une fois",
  );
});

test("une mort en relance automatique ne laisse aucun bilan en attente", () => {
  partir();
  gameState.automation.autoRestart = true;
  gameState.runes.carried = 50;
  runtimeState.currentEnemyGroup = [
    { id: "x", name: "X", atk: 1, hp: 1, maxHp: 1 },
  ];
  core.handleDeath();
  assert.equal(runtimeState.bilanEnAttente, null);
  gameState.automation.autoRestart = false;
});

test("la relance coupee par le garde-fou se lit dans le bilan", () => {
  const morts = core.MAX_AUTO_DEATHS;
  partir();
  gameState.automation.autoRestart = true;
  // A une mort de la coupure : pas de relance programmee a attendre.
  runtimeState.autoRestartDeaths = morts - 1;
  runtimeState.relanceCoupee = 0;
  runtimeState.currentEnemyGroup = [
    { id: "x", name: "X", atk: 1, hp: 1, maxHp: 1, isBoss: true },
  ];
  core.handleDeath();
  assert.equal(gameState.automation.autoRestart, false);
  const dernier = runtimeState.bilanEnAttente;
  assert.equal(dernier.relanceCoupee, morts);
  assert.equal(runtimeState.relanceCoupee, morts);
  const conseils = bilan.conseilsPourBilan(dernier, {
    coutNiveau: 1,
    objetsAEquiper: ["iron_sword", "keen_dagger"],
  });
  assert.equal(conseils[0].cle, "relance");
  assert.match(conseils[0].texte, new RegExp(`${morts} morts`));
  assert.equal(conseils.length, bilan.CONSEILS_MAX);

  // Une mort ordinaire n'en parle pas.
  assert.ok(
    !bilan
      .conseilsPourBilan({ issue: "mort", runesCoffre: 0, runesPerdues: 5 })
      .some((c) => c.cle === "relance"),
  );
  runtimeState.relanceCoupee = 0;
  runtimeState.bilanEnAttente = null;
});

test("les conseils suivent la situation, deux au plus", () => {
  const mortBoss = {
    issue: "mort",
    runesCoffre: 500,
    runesPerdues: 200,
    cendresUtilisees: 0,
    bourreau: { boss: true },
  };
  const c = bilan.conseilsPourBilan(mortBoss, {
    coutNiveau: 98,
    cendreEquipee: true,
    soinCendre: 60,
    objetsAEquiper: ["iron_sword"],
  });
  assert.equal(c.length, bilan.CONSEILS_MAX);
  assert.deepEqual(
    c.map((x) => x.cle),
    ["equiper", "niveau"],
  );

  const sansRien = bilan.conseilsPourBilan(
    { ...mortBoss, runesCoffre: 0 },
    { coutNiveau: 98, cendreEquipee: true, soinCendre: 60 },
  );
  assert.deepEqual(
    sansRien.map((x) => x.cle),
    ["boss", "cendre"],
  );
  assert.match(sansRien[1].texte, /60 PV/);

  const elite = bilan.conseilsPourBilan(
    {
      ...mortBoss,
      runesCoffre: 0,
      cendresUtilisees: 1,
      bourreau: { elite: true },
    },
    { coutNiveau: 98 },
  );
  assert.deepEqual(
    elite.map((x) => x.cle),
    ["elite", "repli"],
  );

  const repli = bilan.conseilsPourBilan(
    { issue: "repli", runesCoffre: 40, runesPerdues: 0, cendresUtilisees: 0 },
    { coutNiveau: 98 },
  );
  assert.deepEqual(
    repli.map((x) => x.cle),
    ["encore"],
  );
  assert.match(repli[0].texte, /58 runes/);
});

test("un objet trouve s'equipe seul si l'emplacement est libre, jamais sinon", async () => {
  partir();
  const { DEBUT } = await import("../debut.js");
  // Premier ennemi vaincu d'une partie neuve : l'epee offerte remplace les poings.
  runtimeState.defeatedEnemies = [{ id: "soldier1" }];
  assert.equal(gameState.equipped.weapon, "fists");
  core.remettrePremierButin();
  assert.equal(gameState.equipped.weapon, DEBUT.BUTIN_PREMIERE_VICTOIRE);
  assert.ok(gameState.jalons.includes("first_item_equipped"));
  const b = bilan.cloreBilan({ issue: bilan.ISSUES.REPLI });
  assert.equal(b.objets[0].statut, "equipe");

  // Une arme deja choisie n'est jamais remplacee par une trouvaille.
  gameState.inventory.push({
    id: "keen_dagger",
    name: "x",
    level: 1,
    count: 0,
  });
  gameState.equipped.weapon = "keen_dagger";
  gameState.jalons = [];
  gameState.inventory = gameState.inventory.filter(
    (o) => o.id !== "iron_sword",
  );
  core.remettrePremierButin();
  assert.equal(gameState.equipped.weapon, "keen_dagger");
  runtimeState.defeatedEnemies = [];
});
