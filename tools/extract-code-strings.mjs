// Inventorie les textes francais construits DANS le code.
//
// extract-strings.mjs lit les tables de donnees et index.html. Il ne voit pas
// ce que ui.js, core.js ou combat.js ecrivent a l'ecran : journal de combat,
// libelles dynamiques, infobulles. Ce second inventaire les collecte.
//
// UNITE = LE FRAGMENT DE TEXTE, pas le litteral. La traduction s'applique aux
// noeuds de texte de la page (voir i18n.js). Or un litteral
// `<strong>${nom}</strong> frappe ${n} degats` donne deux noeuds : le nom, et
// " frappe 5 degats". On coupe donc chaque litteral sur ses balises, et chaque
// `${...}` devient un trou numerote : " frappe {1} degats".
//
// Le filtre est volontairement large : un fragment de trop se laisse sans
// traduction, un fragment manquant ne se voit qu'en jeu.
//
//   node tools/extract-code-strings.mjs            compte
//   node tools/extract-code-strings.mjs --ecrire   produit locales/code-fr.json

import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const NL = String.fromCharCode(10);
const TROU = String.fromCharCode(1);

/* Tables de donnees deja couvertes champ par champ : on n'y garde que ce qui
 * n'est pas dans le catalogue (messages d'effet, journaux). */
const DEJA = new Set(
  Object.values(JSON.parse(readFileSync("locales/fr.json", "utf8"))).flatMap(
    (v) =>
      // Une description est coupee par ses balises <em> : on ecarte aussi
      // ses morceaux, deja traduits a la source avec le champ entier.
      [String(v), ...String(v).split(/<[^>]*>/)].map((t) =>
        t.replace(/\s+/g, " ").trim(),
      ),
  ),
);

const fichiers = [
  ...readdirSync(".").filter((f) => f.endsWith(".js")),
  ...readdirSync("items").map((f) => `items/${f}`),
  ...readdirSync("monsters").map((f) => `monsters/${f}`),
  ...readdirSync("shared").map((f) => `shared/${f}`),
].filter((f) => f.endsWith(".js") && !f.startsWith("biome.config"));

/**
 * Parcourt une source et rend ses litteraux de chaine.
 *
 * Un gabarit rend son texte avec un TROU par `${...}` ; l'expression du trou
 * est parcourue a son tour, car elle contient souvent d'autres litteraux
 * (`${ok ? "Actif" : "Inactif"}`).
 *
 * Une concatenation `"Le decret tombe (x" + n + ")."` est recollee en un seul
 * texte a trou : a l'ecran c'est UN noeud, et le traduire par morceaux ne
 * correspondrait a rien.
 */
const litteraux = (src) => {
  const sortie = [];
  let i = 0;
  const blanc = (j) => {
    let k = j;
    while (k < src.length && /\s/.test(src[k])) k += 1;
    return k;
  };
  const guillemet = (c) => c === '"' || c === "'" || c === "`";

  /* Lit le litteral qui commence en i et rend son texte. */
  const lire = () => {
    const c = src[i];
    let texte = "";
    i += 1;
    while (i < src.length && src[i] !== c && (c === "`" || src[i] !== NL)) {
      if (src[i] === "\\") {
        texte += src[i + 1] === "n" ? " " : src[i + 1];
        i += 2;
      } else if (c === "`" && src[i] === "$" && src[i + 1] === "{") {
        i += 2;
        expression("}");
        texte += TROU;
      } else {
        texte += src[i];
        i += 1;
      }
    }
    i += 1;
    return texte;
  };

  /*
   * Apres un litteral : y a-t-il `+ expr + "suite"` ou `+ "suite"` ?
   * Rend la position du litteral suivant, ou la fin de la chaine de `+`.
   */
  const suite = () => {
    let j = blanc(i);
    if (src[j] !== "+" || src[j + 1] === "+" || src[j + 1] === "=") return null;
    j = blanc(j + 1);
    if (guillemet(src[j])) return { position: j, trou: false, entre: "" };
    const debut = j;
    let profondeur = 0;
    while (j < src.length) {
      const c = src[j];
      if (guillemet(c)) {
        // Litteral imbrique dans l'expression : on le saute tel quel.
        const fin = src.indexOf(c, j + 1);
        j = fin < 0 ? src.length : fin + 1;
        continue;
      }
      if ("([{".includes(c)) profondeur += 1;
      else if (")]}".includes(c)) {
        if (profondeur === 0) break;
        profondeur -= 1;
      } else if (profondeur === 0 && ";,:?".includes(c)) break;
      else if (profondeur === 0 && c === "+" && src[j + 1] !== "+") {
        const k = blanc(j + 1);
        if (guillemet(src[k]))
          return { position: k, trou: true, entre: src.slice(debut, j) };
      }
      j += 1;
    }
    return { position: -1, trou: true, entre: "" };
  };

  const expression = (fin) => {
    let profondeur = 0;
    while (i < src.length) {
      const c = src[i];
      const d = src[i + 1];
      if (c === "/" && d === "/") {
        while (i < src.length && src[i] !== NL) i += 1;
      } else if (c === "/" && d === "*") {
        i = src.indexOf("*/", i + 2);
        i = i < 0 ? src.length : i + 2;
      } else if (guillemet(c)) {
        const debut = i;
        let texte = lire();
        for (let s = suite(); s; s = suite()) {
          if (s.trou) texte += TROU;
          if (s.position < 0) break;
          if (s.entre) sortie.push(...litteraux(s.entre));
          i = s.position;
          texte += lire();
        }
        sortie.push({
          texte,
          avant: src.slice(Math.max(0, debut - 40), debut),
        });
      } else if (c === "{" && fin === "}") {
        profondeur += 1;
        i += 1;
      } else if (c === "}" && fin === "}") {
        if (profondeur === 0) {
          i += 1;
          return;
        }
        profondeur -= 1;
        i += 1;
      } else {
        i += 1;
      }
    }
  };

  expression(null);
  return sortie;
};

/* Messages pour le developpeur, jamais affiches au joueur. */
const TECHNIQUE =
  /(console\.\w+\(\s*|new Error\(\s*|from\s+|import\(\s*|import\s+|querySelector(All)?\(\s*|getElementById\(\s*|classList\.\w+\(\s*|addEventListener\(\s*|createElement\(\s*|getPropertyValue\(\s*|setProperty\(\s*|\.dataset\.\w+\s*===?\s*|suivre\(\s*)$/;

const numeroter = (fragment) => {
  let n = 0;
  return fragment.replaceAll(TROU, () => {
    n += 1;
    return `{${n}}`;
  });
};

const estDuTexte = (fragment) => {
  const nu = fragment.replace(/\{\d+\}/g, " ").trim();
  if (!/[a-zA-ZÀ-ÿ]{3,}/.test(nu)) return false;
  // CSS, selecteurs, chemins, code.
  if (
    /[{};=]|=>|\bpx\b|rgba?\(|var\(--|^\.|^#|\.(png|js|mp3|json)\b|^https?:/.test(
      nu,
    )
  )
    return false;
  if (
    /\b(translate|rotate|scale|cubic-bezier|url|steps)\(|^\(.*:.*\)$/.test(nu)
  )
    return false;
  const mots = nu.split(/\s+/);
  const technique = (m) => /^[a-z0-9]+([-_.:][a-zA-Z0-9]+)+$/.test(m);
  // Identifiant de constante : GELMIR_DRAGON, TOWER.
  if (/^[A-Z0-9_]+$/.test(nu)) return false;
  if (mots.length === 1) {
    // Un mot seul : libelle si majuscule initiale ou accent, sinon identifiant.
    return /^[A-ZÀ-Ý]/.test(nu) || /[à-ÿ]/.test(nu) ? !technique(nu) : false;
  }
  // Liste de classes CSS : que des mots en minuscules dont un a trait d'union.
  if (mots.every((m) => /^[a-z0-9_:-]+$/.test(m)) && mots.some(technique))
    return false;
  // camelCase ou appel de fonction : du code.
  if (mots.every((m) => /^[a-z]+[A-Z]\w*$|^\w+\(.*\)$/.test(m))) return false;
  return true;
};

const fragments = new Map();
for (const fichier of fichiers) {
  for (const { texte, avant } of litteraux(readFileSync(fichier, "utf8"))) {
    if (TECHNIQUE.test(avant)) continue;
    for (const brut of texte.split(/<[^>]*>/)) {
      const fragment = numeroter(brut.replace(/&nbsp;/g, " "))
        .replace(/\s+/g, " ")
        .trim();
      if (!fragment || DEJA.has(fragment) || !estDuTexte(fragment)) continue;
      if (!fragments.has(fragment)) fragments.set(fragment, fichier);
    }
  }
}

const liste = [...fragments.keys()];
const parFichier = {};
for (const f of fragments.values()) parFichier[f] = (parFichier[f] || 0) + 1;

console.log(`${liste.length} fragments de texte dans le code`);
console.log(
  `${liste.filter((f) => f.includes("{1}")).length} contiennent une valeur calculee`,
);
console.log(`${liste.join("").length} signes`);
for (const [f, n] of Object.entries(parFichier).sort((a, b) => b[1] - a[1]))
  console.log(`  ${String(n).padStart(4)}  ${f}`);

if (process.argv.includes("--ecrire")) {
  writeFileSync(
    "locales/code-fr.json",
    `${JSON.stringify(liste, null, 2)}${NL}`,
  );
  console.log(`${NL}locales/code-fr.json ecrit.`);
}
