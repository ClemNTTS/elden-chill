import assert from "node:assert/strict";
/*
 * Chargement de la page.
 *
 * Sans outil de build, le navigateur decouvre les modules un etage a la fois :
 * game.js, puis ses imports, puis les leurs. Les <link rel="modulepreload">
 * d'index.html lui donnent toute la liste d'emblee, et il les telecharge en
 * parallele. Ce test tient la liste a jour : il echoue des qu'un module est
 * ajoute ou retire sans que la page suive, et dit lequel.
 */
import { readFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const racine = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENTREE = "game.js";

/** Imports statiques d'un module. Les import() dynamiques sont voulus tardifs. */
const importsDe = (fichier) => {
  const source = readFileSync(join(racine, fichier), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  const trouves = [];
  const motif =
    /(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']/g;
  for (const m of source.matchAll(motif)) {
    const cible = m[1] || m[2];
    if (!cible.startsWith(".")) continue;
    const absolu = resolve(join(racine, dirname(fichier)), cible);
    trouves.push(relative(racine, absolu).split("\\").join(posix.sep));
  }
  return trouves;
};

const grapheStatique = () => {
  const vus = new Set();
  const pile = [ENTREE];
  while (pile.length) {
    const courant = pile.pop();
    if (vus.has(courant)) continue;
    vus.add(courant);
    pile.push(...importsDe(courant));
  }
  vus.delete(ENTREE);
  return [...vus].sort();
};

const html = readFileSync(join(racine, "index.html"), "utf8");

test("index.html precharge exactement les modules que le jeu importe", () => {
  const declares = [
    ...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g),
  ]
    .map((m) => m[1])
    .sort();
  const attendus = grapheStatique();
  const manquants = attendus.filter((f) => !declares.includes(f));
  const enTrop = declares.filter((f) => !attendus.includes(f));
  assert.deepEqual(
    { manquants, enTrop },
    { manquants: [], enTrop: [] },
    "liste modulepreload d'index.html a mettre a jour",
  );
});

test("aucun script tiers ne bloque l'affichage", () => {
  const bloquants = [
    ...html.matchAll(/<script\b([^>]*)\bsrc="(https?:[^"]+)"/g),
  ]
    .filter((m) => !/\b(async|defer)\b/.test(m[1]))
    .map((m) => m[2]);
  assert.deepEqual(bloquants, []);
});

test("la page n'appelle aucun service de mesure d'audience", () => {
  assert.doesNotMatch(html, /googletagmanager|google-analytics|gtag\(/);
});
