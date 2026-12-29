import assert from "node:assert/strict";
/*
 * Progression pendant l'absence.
 *
 * Les cas couvrent ce qui peut couter cher : un gain verse deux fois, une
 * horloge avancee, une sauvegarde reimportee.
 */
import test from "node:test";
import { etatNeuf, state } from "./aide.mjs";

const {
  HORS_LIGNE,
  gainHorsLigne,
  noterDebit,
  reclamerHorsLigne,
  prendreRetourHorsLigne,
} = await import("../hors-ligne.js");
const save = await import("../save.js");
const { gameState, runtimeState } = state;

const HEURE = 3600;

test("pas de gain sans absence reelle ni rythme connu", () => {
  assert.equal(gainHorsLigne(HORS_LIGNE.ABSENCE_MIN_S - 1, 5), 0);
  assert.equal(gainHorsLigne(HEURE, 0), 0);
  assert.equal(gainHorsLigne(-50, 5), 0);
  assert.equal(gainHorsLigne(Number.NaN, 5), 0);
});

test("le gain suit l'absence, puis plafonne", () => {
  const uneHeure = gainHorsLigne(HEURE, 4);
  assert.equal(uneHeure, Math.floor(HEURE * 4 * HORS_LIGNE.RENDEMENT));
  const plafond = gainHorsLigne(HORS_LIGNE.PLAFOND_S, 4);
  assert.equal(
    gainHorsLigne(HORS_LIGNE.PLAFOND_S * 30, 4),
    plafond,
    "une horloge avancee d'un mois ne rapporte pas plus",
  );
  assert.ok(uneHeure < HEURE * 4, "attendre rapporte moins que jouer");
});

test("le rythme vient de la derniere expedition assez longue", () => {
  etatNeuf();
  noterDebit({ dureeMs: 20_000, runesObtenues: 9999, runesEpargnees: 0 });
  assert.equal(
    gameState.suivi.debitRunes || 0,
    0,
    "vingt secondes ne disent rien",
  );
  noterDebit({ dureeMs: 120_000, runesObtenues: 500, runesEpargnees: 100 });
  assert.equal(gameState.suivi.debitRunes, 5);
});

test("reclamer verse au coffre et laisse un retour a afficher une fois", () => {
  etatNeuf();
  runtimeState.retourHorsLigne = null;
  gameState.suivi.debitRunes = 2;
  gameState.runes.banked = 100;
  const retour = reclamerHorsLigne(2 * HEURE);
  const attendu = Math.floor(2 * HEURE * 2 * HORS_LIGNE.RENDEMENT);
  assert.equal(retour.runes, attendu);
  assert.equal(gameState.runes.banked, 100 + attendu);
  assert.equal(retour.plafonnee, false);
  assert.equal(prendreRetourHorsLigne(), retour);
  assert.equal(prendreRetourHorsLigne(), null);
});

test("recharger la page ne verse pas le gain une seconde fois", () => {
  etatNeuf();
  runtimeState.retourHorsLigne = null;
  gameState.suivi.debitRunes = 2;
  gameState.runes.banked = 0;
  save.saveGame("test");
  // On vieillit la sauvegarde de trois heures, comme si l'onglet etait ferme.
  const cle = save.SAVE_NAME;
  const vraiMaintenant = Date.now;
  try {
    Date.now = () => vraiMaintenant() + 3 * HEURE * 1000;
    save.loadGame();
    const apresRetour = gameState.runes.banked;
    assert.equal(apresRetour, Math.floor(3 * HEURE * 2 * HORS_LIGNE.RENDEMENT));
    assert.ok(runtimeState.retourHorsLigne, "le retour est annonce");

    // Second chargement, meme instant : second onglet ou rechargement.
    save.saveGame("test");
    runtimeState.retourHorsLigne = null;
    save.loadGame();
    assert.equal(gameState.runes.banked, apresRetour, "rien de plus");
    assert.equal(runtimeState.retourHorsLigne, null);
  } finally {
    Date.now = vraiMaintenant;
    localStorage.removeItem(cle);
  }
});

test("reimporter une vieille sauvegarde ne compte pas comme une absence", () => {
  etatNeuf();
  runtimeState.retourHorsLigne = null;
  gameState.suivi.debitRunes = 3;
  gameState.runes.banked = 50;
  save.saveGame("test");
  const code = save.exportSaveString();
  const vraiMaintenant = Date.now;
  try {
    Date.now = () => vraiMaintenant() + 5 * HEURE * 1000;
    const resultat = save.importSaveString(code);
    assert.equal(resultat.ok, true);
    assert.equal(gameState.runes.banked, 50);
    assert.equal(runtimeState.retourHorsLigne, null);
  } finally {
    Date.now = vraiMaintenant;
  }
});
