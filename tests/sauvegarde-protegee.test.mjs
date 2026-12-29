import assert from "node:assert/strict";
/*
 * Une sauvegarde valide n'est jamais ecrasee par un etat neuf.
 *
 * SCENARIO REPRODUIT : le jeu est mis a jour, un onglet reste ouvert sur
 * l'ancienne version (ou un module ancien sort d'un cache). Le joueur joue sur
 * la nouvelle, puis l'ancienne page se recharge : elle lit une sauvegarde plus
 * recente qu'elle, la refuse, demarre une partie neuve... et l'enregistrait
 * par-dessus trente secondes plus tard.
 */
import test from "node:test";
import { profil } from "./aide.mjs";

const sauvegarde = await import("../save.js");
const crypto = await import("../save-crypto.js");
const { normalizePlayerProfile, PLAYER_PROFILE_VERSION } = profil;
const {
  SAVE_NAME,
  SAVE_BACKUP_NAME,
  SAVE_QUARANTINE_NAME,
  loadGame,
  saveGame,
  reprendreSauvegardePourTest,
  signalerEcritureExterne,
} = sauvegarde;

const sceller = ({
  version = PLAYER_PROFILE_VERSION,
  level = 0,
  banked = 0,
  sequence = 1,
}) => {
  const profile = normalizePlayerProfile({
    stats: { level },
    runes: { banked },
  });
  profile.save.version = version;
  profile.save.saveSequence = sequence;
  return crypto.sealSave(profile);
};

const repartir = () => {
  localStorage.clear();
  reprendreSauvegardePourTest();
};

test("une sauvegarde plus recente que le code n'est jamais ecrasee", () => {
  repartir();
  const future = sceller({ version: "99.0.0", level: 125, banked: 4200 });
  localStorage.setItem(SAVE_NAME, future);

  const rapport = loadGame();
  assert.equal(rapport.status, "blocked-version");

  // Ce que la page ferait ensuite : sauvegarde periodique, puis fermeture.
  assert.equal(saveGame("interval"), false);
  assert.equal(saveGame("interval"), false);
  assert.equal(saveGame("beforeunload"), false);

  assert.equal(
    localStorage.getItem(SAVE_NAME),
    future,
    "l'emplacement principal est intact",
  );
  assert.equal(
    localStorage.getItem(SAVE_BACKUP_NAME),
    null,
    "rien n'a tourne vers la copie de secours",
  );
});

test("meme avec une copie de secours lisible, la sauvegarde plus recente reste en place", () => {
  repartir();
  const future = sceller({ version: "99.0.0", level: 125 });
  localStorage.setItem(SAVE_NAME, future);
  localStorage.setItem(SAVE_BACKUP_NAME, sceller({ level: 40 }));

  const rapport = loadGame();
  assert.equal(rapport.status, "blocked-version");
  saveGame("interval");
  assert.equal(localStorage.getItem(SAVE_NAME), future);
});

test("une sauvegarde corrompue est mise de cote, et la partie neuve peut s'enregistrer", () => {
  repartir();
  localStorage.setItem(SAVE_NAME, "ceci-n-est-pas-une-sauvegarde");

  const rapport = loadGame();
  assert.equal(rapport.status, "rejected");
  assert.equal(
    JSON.parse(localStorage.getItem(SAVE_QUARANTINE_NAME)).payload,
    "ceci-n-est-pas-une-sauvegarde",
  );
  assert.equal(saveGame("interval"), true);
});

test("une quarantaine authentique n'est pas chassee par une enveloppe illisible", () => {
  repartir();
  const authentique = sceller({ version: "99.0.0", level: 125 });
  localStorage.setItem(
    SAVE_QUARANTINE_NAME,
    JSON.stringify({
      reason: "INCOMPATIBLE_VERSION",
      at: 1,
      payload: authentique,
    }),
  );
  localStorage.setItem(SAVE_NAME, "des-octets-au-hasard");

  loadGame();

  assert.equal(
    JSON.parse(localStorage.getItem(SAVE_QUARANTINE_NAME)).payload,
    authentique,
    "la progression mise de cote reste recuperable",
  );
});

test("une ecriture venue d'un autre onglet met cette page en pause", () => {
  repartir();
  localStorage.setItem(SAVE_NAME, sceller({ level: 12, sequence: 5 }));
  loadGame();
  assert.equal(saveGame("interval"), true);

  // L'autre onglet a joue et enregistre.
  const autre = sceller({ level: 30, sequence: 99 });
  localStorage.setItem(SAVE_NAME, autre);
  assert.equal(signalerEcritureExterne(SAVE_NAME, autre), true);

  assert.equal(saveGame("interval"), false, "cette page n'ecrit plus");
  assert.equal(localStorage.getItem(SAVE_NAME), autre);
});

test("les ecritures sans rapport avec la sauvegarde ne mettent rien en pause", () => {
  repartir();
  loadGame();
  assert.equal(signalerEcritureExterne("eldenChillPrefs", "{}"), false);
  assert.equal(signalerEcritureExterne(SAVE_NAME, null), false);
  assert.equal(saveGame("interval"), true);
});
