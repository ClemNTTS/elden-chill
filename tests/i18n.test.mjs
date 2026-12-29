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

/*
 * Textes construits dans le code : traduits a l'affichage, par leur contenu.
 * L'observateur ne tourne que dans un navigateur ; la fonction qui decide
 * quoi ecrire, elle, se verifie ici.
 */
const traduire = i18n.creerTraducteur({
  "Site de grace": "Site of grace",
  Poison: "Poison (en)",
  "Niveau {1}": "Level {1}",
  "Niveau {1} atteint": "Level {1} reached",
  "Inflige {1}": "Inflicts {1}",
  "{1} cycle{2} restant{3}": "{1} cycle{2} left",
  "{1} {2}": "jamais",
});

test("un texte connu est traduit, un texte inconnu est laisse tel quel", () => {
  assert.equal(traduire("Site de grace"), "Site of grace");
  assert.equal(traduire("  Site de\n   grace "), "Site of grace");
  assert.equal(traduire("Texte jamais inventorie"), null);
  assert.equal(traduire("226.8k / 226.8k"), null);
});

test("un gabarit reprend ses valeurs, et le plus precis l'emporte", () => {
  assert.equal(traduire("Niveau 12"), "Level 12");
  assert.equal(traduire("Niveau 12 atteint"), "Level 12 reached");
  assert.equal(traduire("3 cycles restants"), "3 cycles left");
  // La valeur capturee est traduite quand la table la connait.
  assert.equal(traduire("Inflige Poison"), "Inflicts Poison (en)");
  assert.equal(traduire("Inflige Autre"), "Inflicts Autre");
});

test("le catalogue des textes du code garde les memes trous des deux cotes", async () => {
  const { EN_CODE } = await import("../locales/en.js");
  const trous = (t) => [...new Set(t.match(/\{\d+\}/g) || [])].sort().join();
  const tolerees = new Set(["{1} cycle{2} restant{3}"]);
  const fautives = Object.entries(EN_CODE)
    .filter(([fr, en]) => !tolerees.has(fr) && trous(fr) !== trous(en))
    .map(([fr]) => fr);
  assert.deepEqual(fautives, []);
});

test("un texte assemble par le code est traduit morceau par morceau", () => {
  assert.equal(traduire("> Site de grace"), "> Site of grace");
  // Le chevron ne doit pas etre pris pour la valeur d'un gabarit.
  assert.equal(traduire("> 3 cycles restants"), "> 3 cycles left");
  assert.equal(traduire("Niveau 4 · Site de grace"), "Level 4 · Site of grace");
  assert.equal(traduire("ATK 5 · Site de grace"), "ATK 5 · Site of grace");
  assert.equal(traduire("Site de grace : Niveau 3"), "Site of grace: Level 3");
  // Un seul cote connu autour de « : » : on ne coupe pas une phrase ordinaire.
  assert.equal(traduire("Site de grace : rien de connu"), null);
});

test("premiere partie : la langue du navigateur passe en premier, l'anglais par defaut", () => {
  assert.equal(i18n.langueDuNavigateur(["fr-FR", "en"]), "fr");
  assert.equal(i18n.langueDuNavigateur(["en-US"]), "en");
  // Langue que le jeu ne parle pas : un visiteur allemand lit plus
  // probablement l'anglais que le francais.
  assert.equal(i18n.langueDuNavigateur(["de-DE"]), "en");
  assert.equal(i18n.langueDuNavigateur(["de-DE", "fr-CH"]), "fr");
  assert.equal(i18n.langueDuNavigateur([]), "en");
});

test("la question de langue n'est posee que si aucun choix n'a ete retenu", () => {
  const avant = localStorage.getItem("eldenchill.locale");
  localStorage.removeItem("eldenchill.locale");
  assert.equal(i18n.langueDejaChoisie(), false);
  localStorage.setItem("eldenchill.locale", "klingon");
  assert.equal(i18n.langueDejaChoisie(), false);
  localStorage.setItem("eldenchill.locale", "fr");
  assert.equal(i18n.langueDejaChoisie(), true);
  if (avant) localStorage.setItem("eldenchill.locale", avant);
});
