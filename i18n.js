// Choix de langue : francais ou anglais.
//
// PRINCIPE — les fichiers de donnees SONT la version francaise. Il n'existe
// donc pas de catalogue francais a l'execution : le francais, c'est ne rien
// faire. Seul l'anglais est une surcouche, appliquee sur les tables au
// demarrage.
//
// Ce choix evite de dupliquer 39 000 signes deja presents dans le code, et
// garantit qu'une chaine francaise ne peut pas se desynchroniser d'elle-meme.
//
// POURQUOI ON RECHARGE LA PAGE — le nom d'un objet est lu a 113 endroits, et
// plusieurs vues sont construites une seule fois au chargement. Rejouer tout
// le rendu a chaud demanderait de tracer chaque point d'affichage ; recharger
// est immediat, sans angle mort, et le joueur ne change pas de langue toutes
// les cinq minutes.
//
// OU EST STOCKE LE CHOIX — dans localStorage, sous sa propre cle, PAS dans la
// sauvegarde. Il faut connaitre la langue avant de charger la partie, et une
// preference d'affichage n'a rien a faire dans un etat de jeu qui se remet a
// zero a chaque renaissance.

import { ITEMS } from "./item.js";
import { MONSTERS } from "./monster.js";
import { BIOMES } from "./biome.js";
import { ASHES_OF_WAR } from "./ashes.js";
import { BLESSINGS, PREP_CONSUMABLES, EVENT_DEFS } from "./systems.js";
import { BIOME_TRAITS } from "./biome-traits.js";
import { TRIALS, REBIRTH_NODES } from "./rebirth.js";
import { gameState } from "./state.js";
import { EN, EN_CODE, EN_UI } from "./locales/en.js";

const CLE_STOCKAGE = "eldenchill.locale";

/** Langues proposees, dans l'ordre d'affichage. */
export const LANGUES = {
  fr: "Français",
  en: "English",
};

export const LANGUE_PAR_DEFAUT = "fr";

export const getLocale = () => {
  try {
    const valeur = localStorage.getItem(CLE_STOCKAGE);
    return LANGUES[valeur] ? valeur : LANGUE_PAR_DEFAUT;
  } catch {
    // Navigation privee, stockage refuse : on retombe sur le francais plutot
    // que de laisser une exception casser le demarrage.
    return LANGUE_PAR_DEFAUT;
  }
};

/** Le joueur a-t-il deja choisi sa langue, ici ou dans les options ? */
export const langueDejaChoisie = () => {
  try {
    return Boolean(LANGUES[localStorage.getItem(CLE_STOCKAGE)]);
  } catch {
    // Stockage refuse : la reponse ne pourrait pas etre retenue, et la
    // question reviendrait a chaque demarrage. Autant ne pas la poser.
    return true;
  }
};

/**
 * Langue a mettre en avant a la premiere partie : celle du navigateur si le
 * jeu la parle, sinon l'anglais — un visiteur non francophone lit plus
 * probablement l'anglais que le francais.
 */
export const langueDuNavigateur = (langues = navigator.languages || []) => {
  const connue = langues
    .map((l) => String(l).slice(0, 2).toLowerCase())
    .find((l) => LANGUES[l]);
  return connue || "en";
};

/**
 * Retient le choix de la premiere partie. Ne recharge que si la langue change
 * vraiment : choisir le francais sur un jeu deja en francais ne coute rien.
 */
export const retenirLocale = (langue) => {
  if (!LANGUES[langue]) return;
  const active = getLocale();
  try {
    localStorage.setItem(CLE_STOCKAGE, langue);
  } catch {
    return;
  }
  if (langue !== active) window.location.reload();
};

/**
 * Change la langue et recharge.
 *
 * La sauvegarde est ecrite par le gestionnaire beforeunload : rien n'est perdu.
 */
export const setLocale = (langue) => {
  if (!LANGUES[langue] || langue === getLocale()) return;
  try {
    localStorage.setItem(CLE_STOCKAGE, langue);
  } catch {
    return;
  }
  window.location.reload();
};

/*
 * Prefixe de cle -> table de donnees.
 *
 * Les cles du catalogue ont la forme `prefixe.identifiant.champ`, par exemple
 * `item.iron_sword.name`. Elles sont produites par tools/extract-strings.mjs,
 * jamais ecrites a la main.
 */
const TABLES = {
  item: ITEMS,
  monster: MONSTERS,
  biome: BIOMES,
  ash: ASHES_OF_WAR,
  blessing: BLESSINGS,
  consumable: PREP_CONSUMABLES,
  event: EVENT_DEFS,
  trait: BIOME_TRAITS,
  // Ces deux-la sont des tableaux : on les indexe par identifiant pour que la
  // meme forme de cle fonctionne partout.
  trial: Object.fromEntries((TRIALS || []).map((t) => [t.id, t])),
  rebirth: Object.fromEntries((REBIRTH_NODES || []).map((n) => [n.id, n])),
};

/*
 * Champ CALCULE : la description du Soin du Sans-Eclat est un accesseur, elle
 * depend du niveau. L'affecter leve une TypeError qui arrete tout le
 * demarrage — le jeu ne s'ouvrait plus en anglais.
 *
 * On garde donc l'accesseur francais et on reporte ses nombres, dans l'ordre,
 * dans la traduction : `{1}` est le premier nombre du texte francais, `{2}`
 * le deuxieme. La traduction reste dans le catalogue, et la valeur suit le
 * niveau comme en francais.
 */
const NOMBRE = /\d+(?:[.,]\d+)?/g;

const poser = (entree, champ, valeur) => {
  const lire = Object.getOwnPropertyDescriptor(entree, champ)?.get;
  if (!lire) {
    entree[champ] = valeur;
    return;
  }
  Object.defineProperty(entree, champ, {
    configurable: true,
    enumerable: true,
    get() {
      const nombres = String(lire.call(this)).match(NOMBRE) || [];
      return valeur.replace(/\{(\d+)\}/g, (trou, n) => nombres[n - 1] ?? trou);
    },
  });
};

/** Nombre d'entrees appliquees, pour le diagnostic. */
let appliquees = 0;
let orphelines = [];

/**
 * Ecrase les champs textuels des tables avec la traduction.
 *
 * On mute les objets de donnees plutot que d'ajouter un accesseur partout :
 * `.name` est lu a 113 endroits, et une resolution en amont laisse ces 113
 * sites inchanges. Le retour au francais passe par un rechargement, donc
 * aucune copie du francais n'a besoin d'etre conservee en memoire.
 */
const appliquerCatalogue = (catalogue) => {
  appliquees = 0;
  orphelines = [];

  for (const [cle, valeur] of Object.entries(catalogue)) {
    const premier = cle.indexOf(".");
    const dernier = cle.lastIndexOf(".");
    if (premier <= 0 || dernier <= premier) continue;

    const prefixe = cle.slice(0, premier);
    const id = cle.slice(premier + 1, dernier);
    const champ = cle.slice(dernier + 1);

    const table = TABLES[prefixe];
    if (!table) continue; // cles d'interface, traitees ailleurs
    const entree = table[id];
    if (!entree) {
      orphelines.push(cle);
      continue;
    }
    poser(entree, champ, valeur);
    appliquees += 1;
  }
};

/*
 * Le nom des objets est RECOPIE dans la sauvegarde.
 *
 * core.js et game.js ecrivent `name: itemTemplate.name` en ramassant un objet.
 * Une partie commencee en francais garde donc des noms francais meme apres
 * bascule. On les rafraichit depuis le modele, une fois, au demarrage.
 *
 * On ne touche pas aux objets dont l'identifiant est inconnu : mieux vaut un
 * nom perime qu'une ligne vide.
 */
export const rafraichirNomsSauvegardes = () => {
  let corriges = 0;
  for (const entree of gameState.inventory || []) {
    const modele = ITEMS[entree?.id];
    if (modele?.name && entree.name !== modele.name) {
      entree.name = modele.name;
      corriges += 1;
    }
  }
  return corriges;
};

/*
 * Interface : on remplace par APPARIEMENT DU TEXTE, pas par position ni par cle.
 *
 * Deux sources, un seul mecanisme :
 *   - les libelles d'index.html (EN_UI) ;
 *   - les textes construits dans le code (EN_CODE) : journal de combat,
 *     libelles dynamiques, infobulles, dialogues.
 *
 * Donner une cle a chacun de ces 1 100 textes aurait demande de reecrire tous
 * leurs points d'affichage. On traduit a la place ce qui ARRIVE dans la page :
 * un observateur regarde chaque noeud de texte pose ou modifie et le remplace
 * si son contenu figure dans la table. Le code du jeu reste en francais et ne
 * sait rien de la langue.
 *
 * Un texte absent de la table reste en francais : c'est le bon repli, et
 * tools/audit-traduction.mjs compte ce qui manque.
 *
 * LES TROUS — `Niveau {1} atteint` reconnait « Niveau 12 atteint ». La valeur
 * capturee est traduite a son tour si elle figure dans la table (un nom de
 * statut, par exemple), sinon recopiee. Les gabarits les plus precis passent
 * en premier ; un gabarit presque vide (`{1} {2}`) est ecarte, il avalerait
 * n'importe quoi.
 */
const TROUS = /\{(\d+)\}/g;
const SPECIAUX = /[.*+?^${}()|[\]\\]/g;
const LETTRES = /\p{L}{3}/u;
const PROFONDEUR_MAX = 3;
const CACHE_MAX = 4000;

/**
 * Construit la fonction francais -> anglais.
 *
 * @param {Record<string,string>} paires
 * @returns {(texte: string) => string | null} null quand rien ne correspond
 */
export const creerTraducteur = (paires) => {
  const exactes = new Map();
  const gabarits = [];

  for (const [francais, anglais] of Object.entries(paires)) {
    if (!francais.includes("{")) {
      exactes.set(francais, anglais);
      continue;
    }
    const fixe = francais.replace(TROUS, "");
    if (!LETTRES.test(fixe)) continue;
    const ordre = [];
    const source = francais
      .split(/(\{\d+\})/)
      .map((morceau) => {
        const trou = /^\{(\d+)\}$/.exec(morceau);
        if (!trou) return morceau.replace(SPECIAUX, "\\$&");
        ordre.push(trou[1]);
        return "(.*?)";
      })
      .join("");
    gabarits.push({
      motif: new RegExp(`^${source}$`, "s"),
      anglais,
      ordre,
      poids: fixe.length,
    });
  }
  gabarits.sort((a, b) => b.poids - a.poids);

  const cache = new Map();

  const direct = (net, profondeur) => {
    const exacte = exactes.get(net);
    if (exacte !== undefined) return exacte;
    if (profondeur >= PROFONDEUR_MAX || !LETTRES.test(net)) return null;
    for (const gabarit of gabarits) {
      const trouve = gabarit.motif.exec(net);
      if (!trouve) continue;
      const valeurs = {};
      gabarit.ordre.forEach((numero, rang) => {
        const valeur = trouve[rang + 1];
        valeurs[numero] = traduire(valeur, profondeur + 1) ?? valeur;
      });
      return gabarit.anglais.replace(TROUS, (_, n) => valeurs[n] ?? "");
    }
    return null;
  };

  /*
   * Textes ASSEMBLES par le code a partir de morceaux deja connus :
   *   « A · B · C »           des faits mis bout a bout ;
   *   « Titre : detail »      un evenement et sa description.
   * On traduit les morceaux. Pour « · », un morceau inconnu est garde tel
   * quel (c'est souvent un nombre ou un nom) ; pour « : », les deux cotes
   * doivent etre connus, sinon on risque de couper une phrase ordinaire.
   */
  const assemble = (net, profondeur) => {
    if (net.includes(" · ")) {
      const morceaux = net.split(" · ");
      const traduits = morceaux.map((m) => traduire(m, profondeur + 1));
      if (traduits.some((t) => t !== null))
        return traduits.map((t, i) => t ?? morceaux[i]).join(" · ");
    }
    const coupe = net.indexOf(" : ");
    if (coupe > 0) {
      const titre = traduire(net.slice(0, coupe), profondeur + 1);
      const detail = traduire(net.slice(coupe + 3), profondeur + 1);
      if (titre !== null && detail !== null) return `${titre}: ${detail}`;
    }
    return null;
  };

  const traduire = (texte, profondeur = 0) => {
    const net = texte.replace(/\s+/g, " ").trim();
    if (!net) return null;
    if (cache.has(net)) return cache.get(net);

    // Le chevron d'une ligne de journal s'ote AVANT tout : sinon un gabarit
    // qui commence par un trou l'avale comme une valeur.
    const chevron = /^(>\s*)(.+)$/s.exec(net);
    let resultat = null;
    if (chevron) {
      const suite = traduire(chevron[2], profondeur);
      resultat = suite === null ? null : chevron[1] + suite;
    } else {
      resultat = direct(net, profondeur);
      if (resultat === null && profondeur < PROFONDEUR_MAX && LETTRES.test(net))
        resultat = assemble(net, profondeur);
    }

    // Les PV et les degats changent sans cesse : le cache est borne.
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(net, resultat);
    return resultat;
  };

  return traduire;
};

const ATTRIBUTS = ["title", "aria-label", "placeholder"];
const SANS_TEXTE = new Set(["SCRIPT", "STYLE", "TEXTAREA"]);

/**
 * Traduit la page, puis tout ce qui y arrive ensuite.
 *
 * L'observateur est rappele avant le rendu suivant : le joueur ne voit jamais
 * le francais passer. Il ne depend pas de requestAnimationFrame, donc il
 * travaille aussi dans un onglet en arriere-plan.
 *
 * @param {Record<string,string>} paires francais -> anglais
 */
export const suivreAffichage = (paires) => {
  if (typeof MutationObserver === "undefined") return null;
  const traduire = creerTraducteur(paires);
  // Ce qu'on vient d'ecrire revient comme une modification : on ne le relit pas.
  const ecrits = new WeakMap();

  const texte = (noeud) => {
    const parent = noeud.parentElement;
    if (!parent || SANS_TEXTE.has(parent.tagName)) return;
    const valeur = noeud.nodeValue;
    if (ecrits.get(noeud) === valeur) return;
    const traduction = traduire(valeur);
    if (traduction === null) return;
    // On garde les espaces qui entourent le texte.
    const neuf = valeur.match(/^\s*/)[0] + traduction + valeur.match(/\s*$/)[0];
    ecrits.set(noeud, neuf);
    noeud.nodeValue = neuf;
  };

  const attribut = (element, nom) => {
    const valeur = element.getAttribute(nom);
    if (!valeur) return;
    const traduction = traduire(valeur);
    if (traduction !== null && traduction !== valeur)
      element.setAttribute(nom, traduction);
  };

  const element = (racine) => {
    for (const nom of ATTRIBUTS) {
      if (racine.hasAttribute(nom)) attribut(racine, nom);
      for (const cible of racine.querySelectorAll(`[${nom}]`))
        attribut(cible, nom);
    }
    const parcours = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    const noeuds = [];
    while (parcours.nextNode()) noeuds.push(parcours.currentNode);
    for (const noeud of noeuds) texte(noeud);
  };

  const observateur = new MutationObserver((lots) => {
    for (const lot of lots) {
      if (lot.type === "characterData") texte(lot.target);
      else if (lot.type === "attributes")
        attribut(lot.target, lot.attributeName);
      else
        for (const ajoute of lot.addedNodes) {
          if (ajoute.nodeType === Node.TEXT_NODE) texte(ajoute);
          else if (ajoute.nodeType === Node.ELEMENT_NODE) element(ajoute);
        }
    }
  });

  element(document.body);
  observateur.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTS,
  });
  return observateur;
};

/**
 * Applique la langue choisie. A appeler AVANT tout rendu.
 *
 * @returns {{ langue: string, appliquees: number, orphelines: string[] }}
 */
export const applyLocale = () => {
  const langue = getLocale();
  // Lecteurs d'ecran et traduction automatique du navigateur lisent cet attribut.
  document.documentElement.lang = langue;
  if (langue !== "fr") {
    appliquerCatalogue(EN);
    suivreAffichage({ ...EN_UI, ...EN_CODE });
  }
  return { langue, appliquees, orphelines };
};
