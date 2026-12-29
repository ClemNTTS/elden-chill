/*
 * Captures et mesures de l'ecran de combat, a plusieurs largeurs.
 *
 *   node tools/capture-combat.mjs --sortie=docs/improvements/captures/avant
 *
 * Lance un navigateur sans interface sur le serveur de developpement, demarre
 * une partie neuve, entre en combat, puis pour chaque largeur :
 *   - enregistre une capture PNG ;
 *   - mesure ce qu'un oeil verifierait : les barres de vie sont-elles dans le
 *     premier ecran, quelle part de l'ecran prend la barre d'actions, des
 *     boutons se chevauchent-ils, la page deborde-t-elle en largeur.
 *
 * Aucune dependance : le navigateur est pilote par son protocole de debogage,
 * avec le WebSocket fourni par Node. Le profil du navigateur est jetable, donc
 * aucune sauvegarde reelle n'est touchee.
 */

import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const arg = (nom, defaut) => {
  const brut = process.argv.find((a) => a.startsWith(`--${nom}=`));
  return brut ? brut.slice(nom.length + 3) : defaut;
};

const URL_JEU = arg("url", "http://127.0.0.1:8124/");
const SORTIE = arg("sortie", "docs/improvements/captures");
const PORT = Number(arg("port", 9333));
const ATTENTE_COMBAT_MS = Number(arg("attente", 6000));
const ECRANS = [
  [320, 568],
  [375, 812],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
];

const NAVIGATEURS = [
  process.env.NAVIGATEUR,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const navigateur = NAVIGATEURS.find((chemin) => existsSync(chemin));
if (!navigateur) {
  console.error(
    "Aucun navigateur Chromium trouve. Indiquez-le par NAVIGATEUR=...",
  );
  process.exit(1);
}

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const profil = mkdtempSync(join(tmpdir(), "elden-chill-capture-"));
const processus = spawn(
  navigateur,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profil}`,
    "--no-first-run",
    "--hide-scrollbars",
    "--mute-audio",
    "about:blank",
  ],
  { stdio: "ignore" },
);

const fermer = () => {
  processus.kill();
  try {
    rmSync(profil, { recursive: true, force: true });
  } catch {
    // Le navigateur tient parfois encore un fichier : le dossier temporaire
    // sera nettoye par le systeme.
  }
};

/** Ouvre la session de debogage de l'onglet. */
const connecter = async () => {
  for (let essai = 0; essai < 50; essai++) {
    try {
      const onglets = await (
        await fetch(`http://127.0.0.1:${PORT}/json`)
      ).json();
      const page = onglets.find((o) => o.type === "page");
      if (page) return new WebSocket(page.webSocketDebuggerUrl);
    } catch {
      // Le navigateur n'ecoute pas encore.
    }
    await pause(200);
  }
  throw new Error("Le navigateur ne repond pas.");
};

let prochainId = 0;
const enAttente = new Map();
const socket = await connecter();
await new Promise((ok) => socket.addEventListener("open", ok, { once: true }));
socket.addEventListener("message", (message) => {
  const recu = JSON.parse(message.data);
  const attente = enAttente.get(recu.id);
  if (!attente) return;
  enAttente.delete(recu.id);
  if (recu.error) attente.rejeter(new Error(recu.error.message));
  else attente.resoudre(recu.result);
});

const envoyer = (method, params = {}) =>
  new Promise((resoudre, rejeter) => {
    const id = ++prochainId;
    enAttente.set(id, { resoudre, rejeter });
    socket.send(JSON.stringify({ id, method, params }));
  });

const evaluer = async (expression) => {
  const { result, exceptionDetails } = await envoyer("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails)
    throw new Error(
      exceptionDetails.exception?.description || "erreur de page",
    );
  return result.value;
};

/*
 * Mesures prises dans la page. Tout est exprime en fraction de la hauteur de
 * l'ecran, pour comparer un telephone et un grand moniteur.
 */
const MESURER = `(() => {
  const h = innerHeight;
  const boite = (sel) => {
    const el = document.querySelector(sel);
    if (!el || !el.offsetParent) return null;
    const r = el.getBoundingClientRect();
    return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right };
  };
  const croise = (a, b) =>
    a && b && a.gauche < b.droite - 1 && b.gauche < a.droite - 1 &&
    a.haut < b.bas - 1 && b.haut < a.bas - 1;
  const actions = boite("#combat-actions");
  const pvJoueur = boite("#player-hp-fill")
    ? document.querySelector("#player-hp-fill").parentElement.getBoundingClientRect()
    : null;
  const pvEnnemi = document.querySelector("#enemy-hp-fill")?.parentElement.getBoundingClientRect();
  const boutons = [...document.querySelectorAll("#combat-actions button, #combat-actions input")]
    .filter((b) => b.offsetParent)
    .map((b) => {
      const r = b.getBoundingClientRect();
      return { nom: (b.id || b.textContent.trim()).slice(0, 24), haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right, h: r.height, l: r.width };
    });
  const chevauchements = [];
  for (let i = 0; i < boutons.length; i++)
    for (let j = i + 1; j < boutons.length; j++)
      if (croise(boutons[i], boutons[j])) chevauchements.push(boutons[i].nom + " / " + boutons[j].nom);
  const basVisible = actions ? Math.min(actions.haut, h) : h;
  return {
    pvJoueurBas: pvJoueur ? Math.round(pvJoueur.bottom) : null,
    pvEnnemiBas: pvEnnemi ? Math.round(pvEnnemi.bottom) : null,
    pvVisibles: !!pvJoueur && !!pvEnnemi && pvJoueur.top >= 0 && pvEnnemi.top >= 0 &&
      pvJoueur.bottom <= basVisible && pvEnnemi.bottom <= basVisible,
    partActions: actions ? Math.round(((Math.min(actions.bas, h) - Math.max(actions.haut, 0)) / h) * 100) : 0,
    chevauchements,
    ciblesTropPetites: boutons.filter((b) => b.h < 44 || b.l < 44).map((b) => b.nom + " " + Math.round(b.l) + "x" + Math.round(b.h)),
    debordement: document.documentElement.scrollWidth - innerWidth,
  };
})()`;

try {
  mkdirSync(SORTIE, { recursive: true });
  await envoyer("Page.enable");
  await envoyer("Runtime.enable");
  const rapport = {};
  for (const [largeur, hauteur] of ECRANS) {
    // Une partie neuve par largeur : l'etat de depart des blocs depliables
    // depend de la taille de l'ecran AU CHARGEMENT. Redimensionner une page
    // deja ouverte montrerait un ecran qu'aucun joueur ne voit.
    await envoyer("Emulation.setDeviceMetricsOverride", {
      width: largeur,
      height: hauteur,
      deviceScaleFactor: 1,
      mobile: largeur < 768,
    });
    await envoyer("Page.navigate", { url: URL_JEU });
    await pause(2500);
    // La page sauvegarde en se fermant : on lui retire l'ecriture avant de
    // vider, sinon la partie de la largeur precedente revient.
    await evaluer("Storage.prototype.setItem = () => {}; localStorage.clear()");
    await envoyer("Page.navigate", { url: URL_JEU });
    await pause(2500);
    const parti = await evaluer(`(() => {
      const bouton = [...document.querySelectorAll("button")].find(
        (b) => b.offsetParent && /Explorer|Partir/.test(b.textContent));
      if (!bouton) return false;
      bouton.click();
      return true;
    })()`);
    if (!parti)
      throw new Error("Bouton de depart introuvable : le jeu a-t-il charge ?");
    await pause(ATTENTE_COMBAT_MS);
    await evaluer("scrollTo(0, 0)");
    await pause(300);
    rapport[largeur] = await evaluer(MESURER);
    const { data } = await envoyer("Page.captureScreenshot", { format: "png" });
    writeFileSync(
      join(SORTIE, `combat-${largeur}.png`),
      Buffer.from(data, "base64"),
    );
  }
  writeFileSync(
    join(SORTIE, "mesures.json"),
    `${JSON.stringify(rapport, null, 2)}\n`,
  );

  console.log(
    "largeur  PV visibles  bas PV (joueur/ennemi)  barre d'actions  chevauchements  debordement",
  );
  for (const [largeur, m] of Object.entries(rapport)) {
    console.log(
      `${String(largeur).padStart(6)}   ${m.pvVisibles ? "oui" : "NON"}          ${String(m.pvJoueurBas).padStart(5)} / ${String(m.pvEnnemiBas).padEnd(5)}          ${String(m.partActions).padStart(3)} %            ${m.chevauchements.length || "-"}               ${m.debordement > 0 ? `${m.debordement}px` : "-"}`,
    );
    if (m.chevauchements.length)
      console.log(`         chevauchement : ${m.chevauchements.join(" ; ")}`);
    if (m.ciblesTropPetites.length)
      console.log(
        `         cibles < 44 px : ${m.ciblesTropPetites.join(" ; ")}`,
      );
  }
  console.log(`\nCaptures : ${SORTIE}`);

  // Sert aussi de controle : un ecran ou l'on ne voit pas les points de vie,
  // ou dont deux commandes se recouvrent, fait echouer la commande.
  const fautes = Object.entries(rapport).filter(
    ([, m]) => !m.pvVisibles || m.chevauchements.length || m.debordement > 0,
  );
  if (fautes.length) {
    console.error(
      `\nMise en page en defaut a : ${fautes.map(([l]) => l).join(", ")} px`,
    );
    process.exitCode = 1;
  }
} finally {
  socket.close();
  fermer();
}
