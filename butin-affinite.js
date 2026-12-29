/*
 * A quel build sert le butin d'une zone ?
 *
 * La carte nommait trois objets par zone, sans dire a qui ils servent : il
 * fallait connaitre chaque objet par coeur pour savoir si une expedition
 * valait le detour pour un build Dexterite. On le deduit ici, par objet puis
 * par zone.
 *
 * La reponse vient du CODE de l'objet, pas de sa description : la description
 * est traduite (elle ne dit plus « Force » en anglais) et elle a deja menti.
 * Le code, lui, est ce que le moteur execute.
 *
 * Regle : une statistique que l'objet LIT est celle du build qu'il sert — il
 * la convertit, ou il l'exige pour s'activer. S'il n'en lit aucune, c'est
 * celle qu'il DONNE. Un baton qui convertit l'intelligence en force sert le
 * build Intelligence, pas le build Force.
 *
 * COUCHE : donnees. Aucun affichage, aucun etat de partie.
 */
import { LOOT_TABLES } from "./biome.js";
import { ITEMS } from "./item.js";

/** Les quatre statistiques dans lesquelles on investit, ordre d'affichage. */
export const STATS_DE_BUILD = Object.freeze([
  "vigor",
  "strength",
  "dexterity",
  "intelligence",
]);

/** Les seuls champs d'un objet que le moteur execute. */
const CROCHETS = Object.freeze([
  "applyFlat",
  "applyMult",
  "funcOnHit",
  "funcOnBeingHit",
]);

const cache = new Map();

const codeDe = (objet) =>
  CROCHETS.map((nom) =>
    typeof objet[nom] === "function" ? String(objet[nom]) : "",
  ).join("\n");

/**
 * Statistiques de build qu'un objet sert. Tableau vide pour un objet neutre
 * (armure pure, runes, resistances) : il sert tout le monde.
 */
export const affinitesObjet = (itemId) => {
  if (cache.has(itemId)) return cache.get(itemId);
  const objet = ITEMS[itemId];
  // Un malus n'est pas une affinite : « -25% de force » ne sert pas le build
  // Force. On retire ces ecritures avant de compter.
  const code = (objet ? codeDe(objet) : "").replace(
    /\.\w+\s*(?:-=|\*=\s*0?\.\d)/g,
    " ",
  );
  const lues = [];
  const donnees = [];
  for (const stat of STATS_DE_BUILD) {
    const mentions = code.match(new RegExp(`\\.${stat}\\b`, "g")) || [];
    if (!mentions.length) continue;
    // Une ecriture : « stats.force += », « *= », « = » (mais pas « == »).
    const ecritures =
      code.match(new RegExp(`\\.${stat}\\s*(?:[-+*/]=|=(?!=))`, "g")) || [];
    if (mentions.length > ecritures.length) lues.push(stat);
    else donnees.push(stat);
  }
  const resultat = Object.freeze(lues.length ? lues : donnees);
  cache.set(itemId, resultat);
  return resultat;
};

/**
 * Butin d'une zone, classe par build servi.
 *
 * @returns {{parStat: {stat: string, objets: number}[], neutres: number,
 *   total: number}} parStat est trie du build le mieux servi au moins bien.
 */
export const affinitesBiome = (biomeId) => {
  const ids = (LOOT_TABLES[biomeId] || [])
    .map((entree) => entree.id)
    .filter((id) => ITEMS[id]);
  const compte = new Map();
  let neutres = 0;
  for (const id of ids) {
    const stats = affinitesObjet(id);
    if (!stats.length) neutres += 1;
    for (const stat of stats) compte.set(stat, (compte.get(stat) || 0) + 1);
  }
  const parStat = STATS_DE_BUILD.filter((stat) => compte.has(stat))
    .map((stat) => ({ stat, objets: compte.get(stat) }))
    .sort((a, b) => b.objets - a.objets);
  return { parStat, neutres, total: ids.length };
};
