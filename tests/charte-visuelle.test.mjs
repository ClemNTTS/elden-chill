import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
/*
 * Charte visuelle : surfaces, textes, tailles et rayons.
 *
 * Le jeu avait 34 tailles de police, des surfaces separees par un contraste
 * de 1,02 et des textes a 2,7:1. Rien de tout cela ne cassait un test ni ne
 * levait d'erreur : la derive se faisait une valeur a la fois. Ces controles
 * la rendent visible.
 */
import test from "node:test";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

const jeton = (nom) => {
  const trouve = css.match(new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})\\b`));
  assert.ok(trouve, `jeton --${nom} introuvable ou pas en hexadecimal`);
  return trouve[1];
};

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contraste = (a, b) => {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
};

/** Ecart minimal entre deux niveaux de surface pour se lire sans bordure. */
const ECART_SURFACES = 1.2;
/** Seuil AA du WCAG pour un texte courant. */
const CONTRASTE_TEXTE = 4.5;

test("les trois niveaux de surface se distinguent sans bordure", () => {
  const fond = jeton("bg");
  const panneau = jeton("surface-strong");
  const carte = jeton("surface-muted");
  assert.ok(
    contraste(fond, panneau) >= ECART_SURFACES,
    `fond/panneau : ${contraste(fond, panneau).toFixed(2)}`,
  );
  assert.ok(
    contraste(panneau, carte) >= ECART_SURFACES,
    `panneau/carte : ${contraste(panneau, carte).toFixed(2)}`,
  );
  assert.ok(luminance(carte) > luminance(panneau));
  assert.ok(luminance(panneau) > luminance(fond));
});

test("tout texte reste lisible sur la surface la plus claire", () => {
  const carte = jeton("surface-muted");
  for (const nom of [
    "text",
    "text-soft",
    "text-faint",
    "accent",
    "danger",
    "success",
    "info",
  ]) {
    const mesure = contraste(jeton(nom), carte);
    assert.ok(
      mesure >= CONTRASTE_TEXTE,
      `--${nom} sur une carte : ${mesure.toFixed(2)}:1`,
    );
  }
});

test("aucune taille de police n'est ecrite en dur", () => {
  const tailles = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) =>
    m[1].trim(),
  );
  const hors = tailles.filter(
    (t) => !/^var\(--t-[a-z]+\)$/.test(t) && t !== "0",
  );
  assert.deepEqual([...new Set(hors)], []);
  const crans = new Set(tailles.filter((t) => t !== "0"));
  assert.ok(crans.size <= 7, `${crans.size} crans utilises`);
});

test("aucun rayon n'est ecrit en pixels", () => {
  const rayons = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((m) =>
    m[1].trim(),
  );
  const hors = rayons.filter((r) => /\dpx/.test(r.replace(/999px/g, "")));
  // Deux replis historiques « var(--radius-sm, 6px) » : le jeton existe, la
  // valeur de secours ne s'applique jamais.
  assert.deepEqual(
    [...new Set(hors)].filter((r) => !r.startsWith("var(")),
    [],
  );
});
