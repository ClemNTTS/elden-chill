/*
 * Mode Contempler : le camp sans ses panneaux.
 *
 * Le decor du camp est recouvert par trois colonnes de panneaux, utiles a
 * chaque retour d'expedition. Ce mode les retire le temps de regarder : il ne
 * reste que le paysage de l'acte, le feu, le heros pres du foyer et une ligne
 * en bas pour repartir.
 *
 * Le choix vit dans localStorage, comme la langue : c'est une preference
 * d'affichage, pas un etat de partie. Il ne s'applique qu'au camp, hors
 * expedition ; partout ailleurs la classe tombe d'elle-meme.
 */
import { HERO_SHEETS, SpriteAnimator, getHeroIdForStats } from "./sprites.js";
import { gameState, getEffectiveStats } from "./state.js";

const CLE_STOCKAGE = "eldenchill.contempler";
const CLASSE = "contempler";
/** Le heros est dessine a l'echelle du decor : un pixel de sprite = un pixel d'image. */
const ECHELLE_HEROS = 1;

const lirePreference = () => {
  try {
    return localStorage.getItem(CLE_STOCKAGE) === "1";
  } catch {
    return false;
  }
};

const ecrirePreference = (valeur) => {
  try {
    localStorage.setItem(CLE_STOCKAGE, valeur ? "1" : "0");
  } catch {
    // Stockage refuse : le mode marche quand meme, il ne sera pas memorise.
  }
};

let voulu = lirePreference();
let barre = null;
let signatureBarre = "";
let depart = { acte: "", zone: "", libelle: "", desactive: false };
let animateur = null;
let herosAffiche = null;

const aUnDom = () =>
  typeof document !== "undefined" && !!document.body?.classList;

const estPossible = () =>
  gameState.ui?.currentScreen === "hub" && !gameState.world?.isExploring;

export const contemplerActif = () => voulu && estPossible();

const quitter = () => {
  if (!voulu) return;
  voulu = false;
  ecrirePreference(false);
  appliquerContempler();
};

const assurerBarre = () => {
  if (barre) return barre;
  barre = document.createElement("div");
  barre.id = "contempler-barre";
  barre.className = "contempler-barre";
  barre.hidden = true;
  barre.innerHTML = `
    <div class="contempler-barre__texte">
      <span class="hub-acte"></span>
      <strong class="contempler-barre__zone"></strong>
    </div>
    <button type="button" class="hub-depart__go contempler-barre__go"></button>
    <button type="button" class="btn-discret contempler-barre__retour">Revenir au camp</button>`;
  // Le depart reste celui de la carte du camp : une seule logique de depart.
  barre.querySelector(".contempler-barre__go").onclick = () =>
    document.getElementById("start-suggested-biome")?.click();
  barre.querySelector(".contempler-barre__retour").onclick = quitter;
  document.body.append(barre);

  document.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Escape" && contemplerActif()) quitter();
  });
  // Un clic dans le paysage : les calques du decor laissent passer le clic,
  // il arrive donc sur le body lui-meme.
  document.addEventListener("click", (evenement) => {
    if (!contemplerActif()) return;
    if (
      evenement.target === document.body ||
      evenement.target === document.documentElement
    ) {
      quitter();
    }
  });
  return barre;
};

const dessinerBarre = () => {
  const signature = `${depart.acte}|${depart.zone}|${depart.libelle}|${depart.desactive}`;
  if (signature === signatureBarre) return;
  signatureBarre = signature;
  barre.querySelector(".hub-acte").textContent = depart.acte;
  barre.querySelector(".contempler-barre__zone").textContent = depart.zone;
  const go = barre.querySelector(".contempler-barre__go");
  go.textContent = depart.libelle;
  go.disabled = depart.desactive;
};

/** Le heros pres du foyer. Meme regle d'apparence que le portrait du camp. */
const poserHeros = () => {
  const feu = document.getElementById("camp-fire");
  if (!feu) return;
  let canvas = feu.querySelector(".camp-fire__heros");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "camp-fire__heros";
    feu.append(canvas);
  }
  const heroId = getHeroIdForStats(getEffectiveStats());
  if (heroId === herosAffiche) return;
  const planche = HERO_SHEETS[heroId];
  if (!planche) return;
  if (!animateur) {
    animateur = new SpriteAnimator(canvas, {
      scale: ECHELLE_HEROS,
      fps: planche.fps,
    });
  }
  animateur.play(planche.file, planche.rows.idle, { fps: planche.fps });
  herosAffiche = heroId;
};

/**
 * Pose ou retire le mode. Appele a chaque rafraichissement : n'ecrit dans le
 * DOM que si quelque chose change.
 */
export const appliquerContempler = () => {
  if (!aUnDom()) return;
  const actif = contemplerActif();
  if (!actif && !barre) return;
  assurerBarre();
  document.body.classList.toggle(CLASSE, actif);
  barre.hidden = !actif;
  if (!actif) return;
  dessinerBarre();
  poserHeros();
};

/** Ce que la carte de depart du camp affiche, repris sur la ligne du bas. */
export const majDepartContempler = (etat) => {
  depart = etat;
  if (barre && contemplerActif()) dessinerBarre();
};

export const basculerContempler = () => {
  voulu = !voulu;
  ecrirePreference(voulu);
  appliquerContempler();
};
