/*
 * Scene de combat : decor, deplacement, mort des creatures.
 *
 * POURQUOI : les deux combattants tenaient dans soixante pixels de haut, a six
 * cents pixels l'un de l'autre, sur un fond uni. A l'ecran comme en video, on
 * regardait un tableau de chiffres. La scene donne un lieu (un decor par
 * zone), une distance (le heros marche d'un combat au suivant) et une fin aux
 * combats (la creature tombe et se disperse, au lieu de rester figee au sol).
 *
 * Tout ici est cosmetique : rien n'attend la fin d'une animation, le moteur ne
 * sait pas que ce module existe. Sans DOM (tests) chaque fonction ne fait rien.
 */
import { decorDeZone, fichierDeFond, tirage } from "./decors.js";

/** Les sprites de combat sont dessines deux fois plus grands qu'avant. */
export const ECHELLE_SCENE = 2;

/* ------------------------------------------------------------------ */
/* Dessin du decor                                                    */
/* ------------------------------------------------------------------ */

/** Tuile logique d'un calque. Affichee agrandie, pixels nets. */
const L = 320;
const H = 120;
/** Hauteur du sol dans la tuile : les combattants ont les pieds dessus. */
const SOL = 100;
/** Part de la hauteur de scene sous les pieds. Lue aussi par le CSS. */
export const PART_DU_SOL = (H - SOL) / H;

const toile = () => {
  const c = document.createElement("canvas");
  c.width = L;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
};

const rvb = (hex) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const hex = ([r, g, b]) =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** Melange de deux teintes : `part` de la seconde. */
const meler = (a, b, part) => {
  const [x, y] = [rvb(a), rvb(b)];
  return hex(x.map((v, i) => v + (y[i] - v) * part));
};

const entier = (rng, min, max) => Math.floor(min + rng() * (max - min + 1));

/*
 * Relief continu. Les frequences sont ENTIERES : la courbe revient a sa valeur
 * de depart au bout de la tuile, et le calque se repete sans couture.
 */
const relief = (ctx, rng, { base, amplitude, pointu = false }) => {
  const ondes = [1, 2, 3, 5].map((f) => ({
    f,
    phase: rng() * Math.PI * 2,
    poids: (0.5 + rng()) / f,
  }));
  const total = ondes.reduce((s, o) => s + o.poids, 0);
  for (let x = 0; x < L; x += 1) {
    let v = 0;
    for (const o of ondes) {
      const s = Math.sin((x / L) * Math.PI * 2 * o.f + o.phase);
      // Un pic est une onde repliee : memes proprietes, aretes vives.
      v += (pointu ? 1 - 2 * Math.abs(s) : s) * o.poids;
    }
    const y = Math.round(base - (v / total) * amplitude);
    ctx.fillRect(x, y, 1, H - y);
  }
};

/* Chaque forme se dessine a l'interieur de la tuile : rien ne coupe le bord. */
const FORMES = {
  collines: (ctx, rng, y) => relief(ctx, rng, { base: y, amplitude: 9 }),
  pics: (ctx, rng, y) =>
    relief(ctx, rng, { base: y, amplitude: 22, pointu: true }),

  tours: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 3, 5); i < n; i += 1) {
      const l = entier(rng, 9, 18);
      const h = entier(rng, 22, 52);
      const x = entier(rng, 6, L - l - 6);
      ctx.fillRect(x, y - h, l, h + 30);
      // Creneaux : un pixel sur deux en haut du mur.
      for (let c = 0; c < l; c += 3) ctx.fillRect(x + c, y - h - 2, 2, 2);
      if (rng() < 0.5) ctx.fillRect(x + (l >> 1) - 1, y - h - 9, 3, 9);
    }
  },

  fleches: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 3, 6); i < n; i += 1) {
      const h = entier(rng, 28, 60);
      const demi = entier(rng, 3, 6);
      const x = entier(rng, 10, L - 10);
      for (let r = 0; r < h; r += 1) {
        const l = Math.max(1, Math.round((r / h) * demi * 2));
        ctx.fillRect(x - (l >> 1), y - h + r, l, 1);
      }
      ctx.fillRect(x - demi, y, demi * 2, 30);
    }
  },

  colonnes: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 4, 7); i < n; i += 1) {
      const l = entier(rng, 5, 8);
      const h = entier(rng, 16, 44);
      const x = entier(rng, 6, L - l - 6);
      ctx.fillRect(x, y - h, l, h + 30);
      ctx.fillRect(x - 1, y - 2, l + 2, 2);
      // Sommet brise ou chapiteau, au hasard.
      if (rng() < 0.5) ctx.fillRect(x - 1, y - h - 2, l + 2, 2);
      else
        ctx.clearRect(x + entier(rng, 1, l - 2), y - h, l, entier(rng, 2, 5));
    }
  },

  murs: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 2, 3); i < n; i += 1) {
      const l = entier(rng, 26, 54);
      const h = entier(rng, 10, 22);
      const x = entier(rng, 6, L - l - 6);
      ctx.fillRect(x, y - h, l, h + 30);
      // Arete effondree : des marches irregulieres.
      for (let c = 0; c < l; c += entier(rng, 3, 7)) {
        ctx.clearRect(x + c, y - h, entier(rng, 2, 5), entier(rng, 1, 6));
      }
    }
  },

  arbres: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 5, 8); i < n; i += 1) {
      const x = entier(rng, 14, L - 14);
      const h = entier(rng, 14, 28);
      ctx.fillRect(x, y - h, 2, h + 30);
      for (let b = 0, m = entier(rng, 3, 5); b < m; b += 1) {
        const r = entier(rng, 4, 8);
        const cx = x + entier(rng, -7, 7);
        const cy = y - h + entier(rng, -5, 4);
        for (let dy = -r; dy <= r; dy += 1) {
          const demi = Math.round(Math.sqrt(r * r - dy * dy));
          ctx.fillRect(cx - demi, cy + dy, demi * 2, 1);
        }
      }
    }
  },

  arbresMorts: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 4, 7); i < n; i += 1) {
      const x = entier(rng, 16, L - 16);
      const h = entier(rng, 18, 36);
      ctx.fillRect(x, y - h, 2, h + 30);
      for (let b = 0, m = entier(rng, 2, 4); b < m; b += 1) {
        const depart = y - entier(rng, Math.round(h * 0.4), h);
        const sens = rng() < 0.5 ? -1 : 1;
        for (let p = 0, long = entier(rng, 5, 12); p < long; p += 1) {
          ctx.fillRect(x + sens * p, depart - Math.round(p * 0.7), 1, 1);
        }
      }
    }
  },

  sapins: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 6, 10); i < n; i += 1) {
      const x = entier(rng, 12, L - 12);
      const h = entier(rng, 16, 34);
      for (let r = 0; r < h; r += 1) {
        // Etages : la largeur retombe tous les six pixels.
        const l = 1 + Math.round(((r % 6) + r * 0.35) * 0.7);
        ctx.fillRect(x - l, y - h + r, l * 2, 1);
      }
      ctx.fillRect(x - 1, y, 2, 30);
    }
  },

  roseaux: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 26, 40); i < n; i += 1) {
      const x = entier(rng, 2, L - 3);
      const h = entier(rng, 5, 13);
      ctx.fillRect(x, y - h, 1, h + 30);
      if (rng() < 0.4) ctx.fillRect(x - 1, y - h - 2, 2, 3);
    }
  },

  stalagmites: (ctx, rng, y) => {
    for (let i = 0, n = entier(rng, 7, 11); i < n; i += 1) {
      const x = entier(rng, 8, L - 8);
      const h = entier(rng, 8, 30);
      const demi = entier(rng, 2, 5);
      for (let r = 0; r < h; r += 1) {
        const l = Math.max(1, Math.round((r / h) * demi * 2));
        ctx.fillRect(x - (l >> 1), y - h + r, l, 1);
      }
    }
    ctx.fillRect(0, y, L, H - y);
  },

  stalactites: (ctx, rng) => {
    ctx.fillRect(0, 0, L, 6);
    for (let i = 0, n = entier(rng, 9, 14); i < n; i += 1) {
      const x = entier(rng, 8, L - 8);
      const h = entier(rng, 8, 34);
      const demi = entier(rng, 2, 5);
      for (let r = 0; r < h; r += 1) {
        const l = Math.max(1, Math.round((1 - r / h) * demi * 2));
        ctx.fillRect(x - (l >> 1), 6 + r, l, 1);
      }
    }
  },
};

/** Noms des formes dessinables, pour le test qui les compare aux recettes. */
export const FORMES_DESSINEES = Object.freeze(Object.keys(FORMES));

/*
 * Donne du volume a une silhouette : arete eclairee par le ciel, base qui
 * s'enfonce dans la brume. Sans cela un calque est un aplat, et trois aplats
 * empiles ne font pas un paysage.
 */
const modeler = (ctx, couleur, lumiere, brume) => {
  const image = ctx.getImageData(0, 0, L, H);
  const px = image.data;
  const plein = (x, y) => y >= 0 && px[(y * L + ((x + L) % L)) * 4 + 3] > 0;
  const base = rvb(couleur);
  const clair = rvb(meler(couleur, lumiere, 0.45));
  const mi = rvb(meler(couleur, lumiere, 0.18));
  const voile = rvb(brume);
  for (let y = 0; y < H; y += 1) {
    // La brume monte du sol : nulle en haut des reliefs, dense a leur pied.
    const fond = Math.max(0, (y - 70) / 36) * 0.22;
    for (let x = 0; x < L; x += 1) {
      const o = (y * L + x) * 4;
      if (!px[o + 3]) continue;
      let teinte = base;
      if (!plein(x, y - 1)) teinte = clair;
      else if (!plein(x, y - 2) || !plein(x - 1, y)) teinte = mi;
      for (let c = 0; c < 3; c += 1) {
        px[o + c] = teinte[c] + (voile[c] - teinte[c]) * fond;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
};

const calque = (recette, rng, ligne, { lumiere, brume }) => {
  const [c, ctx] = toile();
  ctx.fillStyle = recette.couleur;
  for (const forme of recette.formes) FORMES[forme]?.(ctx, rng, ligne);
  ctx.fillRect(0, ligne + 6, L, H);
  modeler(ctx, recette.couleur, lumiere, brume);
  return c;
};

/* Matrice de Bayer : la trame ordonnee qui fond deux teintes sans flou. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/* Ciel : un degrade trame pixel par pixel, des nuages, un astre et son halo. */
const ciel = (decor, rng) => {
  const [c, ctx] = toile();
  // Douze teintes tirees des quatre de la recette : des bandes fines, et la
  // trame seulement sur la jointure entre deux bandes. Tramer tout le ciel
  // donnait un grain permanent, illisible derriere les combattants.
  const BANDES = 12;
  const base = decor.ciel;
  const teintes = Array.from({ length: BANDES }, (_, i) => {
    const f = (i / (BANDES - 1)) * (base.length - 1);
    const j = Math.min(base.length - 2, Math.floor(f));
    return meler(base[j], base[j + 1], f - j);
  });
  for (let y = 0; y < H; y += 1) {
    const f = Math.min(0.999, y / SOL) * (BANDES - 1);
    const i = Math.floor(f);
    const part = f - i;
    for (let x = 0; x < L; x += 1) {
      const seuil = (BAYER[y % 4][x % 4] + 0.5) / 16;
      // Jointure : le dernier quart de la bande se mele a la suivante.
      const suivante = part > 0.75 && (part - 0.75) * 4 > seuil;
      ctx.fillStyle = teintes[suivante ? i + 1 : i];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  if (decor.etoiles) {
    for (let i = 0; i < decor.etoiles; i += 1) {
      ctx.fillStyle = rng() < 0.2 ? "#ffffff" : "#a9a4d6";
      ctx.fillRect(entier(rng, 0, L - 1), entier(rng, 0, SOL - 20), 1, 1);
    }
  }
  const lumiere = base[base.length - 1];
  if (decor.astre) {
    const { couleur, halo, x, y, rayon } = decor.astre;
    const cx = Math.round(x * L);
    const cy = Math.round(y * H);
    const disque = (r, teinte, densite) => {
      ctx.fillStyle = teinte;
      for (let dy = -r; dy <= r; dy += 1) {
        const demi = Math.round(Math.sqrt(r * r - dy * dy));
        for (let dx = -demi; dx <= demi; dx += 1) {
          const px = cx + dx;
          const py = cy + dy;
          const seuil =
            (BAYER[((py % 4) + 4) % 4][((px % 4) + 4) % 4] + 0.5) / 16;
          if (densite > seuil) ctx.fillRect(px, py, 1, 1);
        }
      }
    };
    // Trois couronnes de plus en plus denses : la lueur se fond dans le ciel.
    disque(rayon + 9, halo, 0.2);
    disque(rayon + 4, halo, 0.55);
    disque(rayon, couleur, 1);
  }
  if (!decor.etoiles) {
    // Nuages : des bancs plats, eclaires par en dessous.
    for (let i = 0, n = entier(rng, 4, 6); i < n; i += 1) {
      const x = entier(rng, 0, L);
      const y = entier(rng, 8, SOL - 44);
      const l = entier(rng, 34, 80);
      const corps = meler(
        base[Math.min(base.length - 1, 1 + (y > 34))],
        lumiere,
        0.22,
      );
      for (let r = 0, h = entier(rng, 3, 5); r < h; r += 1) {
        const retrait = Math.abs(r - (h >> 1)) * entier(rng, 5, 9);
        ctx.fillStyle = r === h - 1 ? meler(corps, lumiere, 0.4) : corps;
        // Repris de l'autre cote de la tuile : le banc ne se coupe pas au bord.
        for (const dx of [0, -L]) {
          ctx.fillRect(
            x + retrait + dx,
            y + r,
            Math.max(4, l - retrait * 2),
            1,
          );
        }
      }
    }
  }
  return c;
};

const sol = (decor, rng) => {
  const [c, ctx] = toile();
  const { couleur, clair, detail } = decor.sol;
  const lumiere = decor.ciel[decor.ciel.length - 1];
  // Le sol fonce vers le spectateur : trois teintes tramees, pas un aplat.
  const sombre = meler(couleur, "#000000", 0.55);
  const haut = meler(couleur, clair, 0.3);
  for (let y = SOL; y < H; y += 1) {
    const f = (y - SOL) / (H - SOL);
    for (let x = 0; x < L; x += 1) {
      const seuil = (BAYER[y % 4][x % 4] + 0.5) / 16;
      ctx.fillStyle =
        f < 0.35
          ? f / 0.35 > seuil
            ? couleur
            : haut
          : (f - 0.35) / 0.65 > seuil
            ? sombre
            : couleur;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = clair;
  // Arete eclairee : c'est elle qui dessine la ligne ou l'on marche.
  ctx.fillRect(0, SOL, L, 1);
  for (let x = 0; x < L; x += 1)
    if (rng() < 0.45) ctx.fillRect(x, SOL + 1, 1, 1);

  const semer = (n, dessiner) => {
    for (let i = 0; i < n; i += 1) {
      dessiner(entier(rng, 2, L - 4), entier(rng, SOL + 2, H - 3));
    }
  };
  if (detail === "herbe") {
    for (let i = 0; i < 46; i += 1) {
      const x = entier(rng, 1, L - 2);
      ctx.fillRect(x, SOL - entier(rng, 1, 4), 1, 4);
    }
    semer(30, (x, y) => ctx.fillRect(x, y, 2, 1));
  } else if (detail === "paves") {
    for (let y = SOL + 4; y < H; y += 5) {
      for (let x = (y % 10) * 2; x < L; x += entier(rng, 12, 20)) {
        ctx.fillRect(x, y, entier(rng, 5, 10), 1);
      }
    }
  } else if (detail === "eau") {
    semer(40, (x, y) => ctx.fillRect(x, y, entier(rng, 4, 12), 1));
  } else if (detail === "neige") {
    ctx.fillRect(0, SOL, L, 3);
    semer(34, (x, y) => ctx.fillRect(x, y, entier(rng, 2, 6), 1));
  } else if (detail === "braises" || detail === "cristaux") {
    semer(26, (x, y) => ctx.fillRect(x, y, 1, 1));
    for (let i = 0; i < 9; i += 1) {
      const x = entier(rng, 4, L - 6);
      const h = entier(rng, 2, 5);
      ctx.fillRect(x, SOL - h, 1, h);
      ctx.fillRect(x + 1, SOL - h + 1, 1, h - 1);
    }
  }
  return c;
};

/*
 * Premier plan : quelques touffes et pierres DEVANT les combattants. Elles
 * defilent plus vite que le sol, et c'est cet ecart qui donne la profondeur.
 * Volontairement clairseme et bas : il ne doit jamais cacher un sprite.
 */
const avant = (decor, rng) => {
  const [c, ctx] = toile();
  // Un ton au-dessus du bas du sol, qui est presque noir : sinon on ne les
  // distingue pas.
  const teinte = meler(decor.sol.couleur, decor.sol.clair, 0.14);
  const reflet = meler(decor.sol.couleur, decor.sol.clair, 0.35);
  const dome = (x, r, aplati) => {
    for (let dy = 0; dy <= r; dy += 1) {
      const demi = Math.round(Math.sqrt(r * r - (r - dy) * (r - dy)) * aplati);
      ctx.fillStyle = dy <= 1 ? reflet : teinte;
      ctx.fillRect(x - demi, H - r + dy, demi * 2, 1);
    }
  };
  for (let i = 0, n = entier(rng, 3, 5); i < n; i += 1) {
    const x = entier(rng, 20, L - 40);
    if (rng() < 0.5) {
      // Buisson : deux ou trois domes qui se chevauchent.
      for (let d = 0, m = entier(rng, 2, 3); d < m; d += 1) {
        dome(x + d * entier(rng, 6, 9), entier(rng, 6, 11), 1.1);
      }
    } else {
      // Pierre : un dome bas et large.
      dome(x, entier(rng, 4, 8), 1.8);
    }
  }
  return c;
};

/** Dessine les calques d'une zone. Une seule fois par zone. */
const dessiner = (zoneId) => {
  const decor = decorDeZone(zoneId);
  const rng = tirage(decor.graine);
  const teintes = decor.ciel;
  const lumiere = teintes[teintes.length - 1];
  const brume = teintes[teintes.length - 2];
  // Plan le plus lointain : le relief seul, presque fondu dans le ciel.
  const fond = {
    couleur: meler(decor.lointain.couleur, brume, 0.55),
    formes: [decor.lointain.formes.includes("pics") ? "pics" : "collines"],
  };
  return {
    ciel: ciel(decor, rng),
    fond: calque(fond, rng, 66, { lumiere, brume }),
    lointain: calque(decor.lointain, rng, 80, { lumiere, brume }),
    moyen: calque(decor.moyen, rng, 93, { lumiere, brume }),
    sol: sol(decor, rng),
    avant: avant(decor, rng),
  };
};

/* ------------------------------------------------------------------ */
/* Montage dans la page                                               */
/* ------------------------------------------------------------------ */

/** Vitesse de chaque calque quand le heros avance : le lointain suit a peine. */
const PARALLAXE = {
  fond: 0.05,
  lointain: 0.14,
  moyen: 0.4,
  sol: 1,
  avant: 1.6,
};

/** Le premier plan vit hors de la scene, par-dessus les combattants. */
const calqueDe = (scene, nom) =>
  scene.querySelector(`.scene-decor__${nom}`) ||
  scene.parentElement?.querySelector?.(`.scene-decor__${nom}`) ||
  null;

const racine = () =>
  typeof document === "undefined"
    ? null
    : document.getElementById("scene-decor");

const mouvementReduit = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

let zoneAffichee = null;
const decalages = { fond: 0, lointain: 0, moyen: 0, sol: 0, avant: 0 };

/** Pose le decor de la zone. Sans effet si c'est deja le bon. */
export const poserDecor = (zoneId) => {
  const scene = racine();
  if (!scene || !zoneId || zoneAffichee === zoneId) return;
  let calques;
  try {
    calques = dessiner(zoneId);
  } catch (erreur) {
    // Un canvas indisponible ne doit pas empecher le combat de s'afficher.
    console.warn("[scene] decor impossible :", erreur);
    return;
  }
  zoneAffichee = zoneId;
  const decor = decorDeZone(zoneId);
  for (const [nom, image] of Object.entries(calques)) {
    const el = calqueDe(scene, nom);
    if (!el) continue;
    const dessine = `url(${image.toDataURL()})`;
    /*
     * Fond illustre, s'il est livre pour cette famille. Le dessin du code
     * reste dessous : il s'affiche le temps du chargement, et pour de bon si
     * le fichier manque. Le ciel illustre est opaque, il le recouvre ; pour
     * les autres calques le fichier REMPLACE le dessin, sinon les deux
     * reliefs se liraient l'un a travers l'autre.
     */
    const fichier = fichierDeFond(decor.famille, nom);
    if (!fichier) {
      el.style.backgroundImage = dessine;
      continue;
    }
    el.style.backgroundImage = dessine;
    const illustre = new Image();
    illustre.onload = () => {
      if (zoneAffichee === zoneId) el.style.backgroundImage = `url(${fichier})`;
    };
    illustre.src = fichier;
  }
  scene.dataset.famille = decor.famille;
  animerAmbiance(scene, decor.ambiance);
};

/*
 * La taille des sprites suit celle de la scene.
 *
 * Une scene de 360 px de haut montre les sprites a leur taille de dessin. Plus
 * petite ou plus etroite (telephone), ils reduisent d'autant : un boss ne doit
 * ni crever le plafond ni sortir par le cote.
 */
const HAUTEUR_DE_REFERENCE = 360;
const LARGEUR_DE_REFERENCE = 780;
const ZOOM_MIN = 0.36;

const ajusterZoom = (scene) => {
  const { clientWidth: l, clientHeight: h } = scene;
  if (!l || !h) return;
  const zoom = Math.max(
    ZOOM_MIN,
    Math.min(1, h / HAUTEUR_DE_REFERENCE, l / LARGEUR_DE_REFERENCE),
  );
  scene.parentElement?.style?.setProperty?.("--zoom-scene", zoom.toFixed(3));
};

let observee = false;
export const preparerScene = () => {
  const scene = racine();
  // La boucle d'ambiance s'arrete quand la scene est masquee : on la relance.
  if (scene && ambianceEnCours && !boucle && scene.offsetParent) {
    boucle = requestAnimationFrame(peindreParticules);
  }
  if (!scene || observee) return;
  observee = true;
  ajusterZoom(scene);
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => ajusterZoom(scene)).observe(scene);
  }
};

/** Fait defiler le decor comme si le heros avancait de `distance` pixels. */
const avancer = (scene, distance, duree) => {
  for (const [nom, facteur] of Object.entries(PARALLAXE)) {
    const el = calqueDe(scene, nom);
    if (!el) continue;
    const depart = decalages[nom];
    const arrivee = depart - distance * facteur;
    decalages[nom] = arrivee;
    el.style.backgroundPositionX = `${arrivee}px`;
    el.animate?.(
      [
        { backgroundPositionX: `${depart}px` },
        { backgroundPositionX: `${arrivee}px` },
      ],
      { duration: duree, easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
    );
  }
};

/** Duree de la marche entre deux creatures. Lue par ui.js pour le heros. */
export const DUREE_MARCHE_MS = 620;
const DISTANCE_MARCHE_PX = 260;

/**
 * Une creature se presente : le heros avance, le decor defile, elle entre par
 * la droite.
 *
 * @param {HTMLElement|null} cadreEnnemi socle du sprite ennemi
 * @returns {boolean} vrai si la marche est jouee (faux : rien a animer)
 */
export const entreeEnnemi = (cadreEnnemi) => {
  const scene = racine();
  if (!scene || document.hidden || mouvementReduit()) return false;
  avancer(scene, DISTANCE_MARCHE_PX, DUREE_MARCHE_MS);
  cadreEnnemi?.animate?.(
    [
      { transform: "translateX(70%)", opacity: 0 },
      { opacity: 1, offset: 0.35 },
      { transform: "translateX(0)", opacity: 1 },
    ],
    { duration: DUREE_MARCHE_MS, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
  );
  return true;
};

/* ------------------------------------------------------------------ */
/* Mort d'une creature                                                */
/* ------------------------------------------------------------------ */

/*
 * La creature mourait en six images, sur place, puis restait figee au sol
 * jusqu'a ce que la suivante la remplace d'un coup.
 *
 * Elle est maintenant projetee par le coup, retombe, et se DISPERSE : chaque
 * particule part d'un pixel reel du sprite, avec sa couleur, puis vire a la
 * braise en montant. Le tout se joue sur une copie du sprite, pour que la
 * creature suivante puisse entrer sans attendre la fin.
 */
const MORT = Object.freeze({
  DUREE_MS: 760,
  /** Moment ou le corps se disperse, en part de la duree. */
  DISPERSION: 0.5,
  PARTICULES: 150,
  PARTICULES_BOSS: 320,
  /** Teinte vers laquelle virent les particules en fin de vie. */
  BRAISE: [255, 214, 130],
});

const particules = [];
let boucle = null;

/*
 * Ambiance : quelques grains qui derivent en permanence (lucioles, braises,
 * neige, poussiere). Un decor immobile a l'air peint ; il suffit de peu de
 * mouvement pour qu'il ait l'air habite.
 */
const AMBIANCES = Object.freeze({
  lucioles: {
    n: 16,
    teinte: [250, 226, 140],
    vx: [-6, 6],
    vy: [-5, 3],
    taille: 2,
    pulse: true,
  },
  braises: {
    n: 26,
    teinte: [255, 140, 60],
    vx: [4, 22],
    vy: [-34, -12],
    taille: 2,
    pulse: true,
  },
  neige: {
    n: 46,
    teinte: [240, 246, 255],
    vx: [-16, -4],
    vy: [18, 40],
    taille: 2,
    pulse: false,
  },
  poussiere: {
    n: 22,
    teinte: [170, 160, 220],
    vx: [-5, 5],
    vy: [-6, 2],
    taille: 1,
    pulse: true,
  },
});
let grains = [];
let ambianceEnCours = null;
let sceneAmbiance = null;

const entre = ([a, b]) => a + Math.random() * (b - a);

const animerAmbiance = (scene, nom) => {
  sceneAmbiance = scene;
  ambianceEnCours = mouvementReduit() ? null : AMBIANCES[nom] || null;
  grains = [];
  if (!ambianceEnCours) return;
  for (let i = 0; i < ambianceEnCours.n; i += 1) {
    grains.push({
      x: Math.random(),
      y: Math.random(),
      vx: entre(ambianceEnCours.vx),
      vy: entre(ambianceEnCours.vy),
      phase: Math.random() * 6.28,
    });
  }
  if (!boucle) boucle = requestAnimationFrame(peindreParticules);
};

let dernierTemps = 0;
const peindreAmbiance = (ctx, toileFx, temps) => {
  const dt = Math.min(0.05, (temps - dernierTemps) / 1000 || 0);
  dernierTemps = temps;
  const a = ambianceEnCours;
  const [r, g, b] = a.teinte;
  for (const p of grains) {
    p.x += ((p.vx + Math.sin(temps / 900 + p.phase) * 6) * dt) / toileFx.width;
    p.y += (p.vy * dt) / toileFx.height;
    // Sorti d'un bord, le grain revient par l'autre.
    p.x = (p.x + 1) % 1;
    p.y = (p.y + 1) % 1;
    const eclat = a.pulse
      ? 0.35 + 0.65 * Math.abs(Math.sin(temps / 700 + p.phase))
      : 0.8;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${eclat.toFixed(2)})`;
    ctx.fillRect(
      Math.round(p.x * toileFx.width),
      Math.round(p.y * toileFx.height * 0.86),
      a.taille,
      a.taille,
    );
  }
};

const peindreParticules = (temps) => {
  const toileFx = document.getElementById("scene-fx");
  const ctx = toileFx?.getContext("2d");
  if (!ctx) {
    particules.length = 0;
    boucle = null;
    return;
  }
  // La toile suit la taille de la scene (rotation du telephone, fenetre).
  const scene = sceneAmbiance || racine();
  if (scene?.clientWidth && toileFx.width !== scene.clientWidth) {
    toileFx.width = scene.clientWidth;
    toileFx.height = scene.clientHeight;
  }
  ctx.clearRect(0, 0, toileFx.width, toileFx.height);
  // Scene masquee (retour au camp) : on ne dessine rien et la boucle s'arrete.
  const visible = !!scene?.offsetParent && !document.hidden;
  if (visible && ambianceEnCours) peindreAmbiance(ctx, toileFx, temps);
  for (let i = particules.length - 1; i >= 0; i -= 1) {
    const p = particules[i];
    const age = (temps - p.naissance) / p.vie;
    if (age >= 1) {
      particules.splice(i, 1);
      continue;
    }
    if (age < 0) continue;
    const dt = (temps - p.dernier) / 1000;
    p.dernier = temps;
    // Elles montent en ralentissant et derivent : de la cendre, pas des eclats.
    p.vy -= 60 * dt;
    p.vx *= 1 - 1.2 * dt;
    p.x += (p.vx + Math.sin(temps / 260 + p.phase) * 14) * dt;
    p.y += p.vy * dt;
    // La braise prend vite : le nuage se lit meme sur une creature sombre.
    const k = Math.min(1, 0.25 + age * 2.2);
    const [br, bg, bb] = MORT.BRAISE;
    const r = Math.round(p.r + (br - p.r) * k);
    const g = Math.round(p.g + (bg - p.g) * k);
    const b = Math.round(p.b + (bb - p.b) * k);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(1 - age) ** 1.5})`;
    const t = Math.max(1, Math.round(p.taille * (1 - age * 0.5)));
    ctx.fillRect(Math.round(p.x), Math.round(p.y), t, t);
  }
  boucle =
    particules.length || (visible && ambianceEnCours)
      ? requestAnimationFrame(peindreParticules)
      : null;
};

/** Transforme ce que montre `source` en particules, a l'endroit ou il est. */
const disperser = (source, nombre) => {
  const scene = racine();
  const toileFx = document.getElementById("scene-fx");
  if (!scene || !toileFx || !source.width) return;
  const cadre = scene.getBoundingClientRect();
  if (toileFx.width !== scene.clientWidth) toileFx.width = scene.clientWidth;
  if (toileFx.height !== scene.clientHeight)
    toileFx.height = scene.clientHeight;

  let pixels;
  try {
    pixels = source
      .getContext("2d")
      .getImageData(0, 0, source.width, source.height).data;
  } catch {
    return;
  }
  const pleins = [];
  const pas = 3;
  for (let y = 0; y < source.height; y += pas) {
    for (let x = 0; x < source.width; x += pas) {
      if (pixels[(y * source.width + x) * 4 + 3] > 40) pleins.push([x, y]);
    }
  }
  if (!pleins.length) return;

  const boite = source.getBoundingClientRect();
  const echelleX = boite.width / source.width;
  const echelleY = boite.height / source.height;
  // Le sprite ennemi est retourne : ses pixels aussi.
  const retourne = source.dataset.retourne === "1";
  const maintenant = performance.now();
  const saut = Math.max(1, Math.floor(pleins.length / nombre));
  for (let i = 0; i < pleins.length; i += saut) {
    const [x, y] = pleins[i];
    const o = (y * source.width + x) * 4;
    const sx = retourne ? source.width - x : x;
    particules.push({
      x: boite.left - cadre.left + sx * echelleX,
      y: boite.top - cadre.top + y * echelleY,
      vx: 20 + Math.random() * 70,
      vy: -10 - Math.random() * 50,
      r: pixels[o],
      g: pixels[o + 1],
      b: pixels[o + 2],
      taille: 3 + Math.random() * 4,
      phase: Math.random() * 6.28,
      naissance: maintenant + Math.random() * 160,
      dernier: maintenant,
      vie: 520 + Math.random() * 620,
    });
  }
  if (!boucle) boucle = requestAnimationFrame(peindreParticules);
};

/**
 * Joue la mort sur `fantome`, copie du sprite deja posee au meme endroit et
 * qui deroule l'animation de mort de la planche. Le fantome est retire a la fin.
 */
export const jouerMort = (fantome, { boss = false } = {}) => {
  if (!fantome) return;
  const retirer = () => fantome.remove();
  if (document.hidden || mouvementReduit() || !fantome.animate) {
    setTimeout(retirer, 220);
    return;
  }
  const duree = MORT.DUREE_MS * (boss ? 1.7 : 1);
  // Le sprite ennemi regarde a gauche : le retournement fait partie de chaque
  // etape, sinon l'animation le remettrait a l'endroit.
  const m = "scaleX(-1)";
  const recul = boss ? 26 : 54;
  const animation = fantome.animate(
    [
      {
        transform: `translate(0, 0) rotate(0) ${m}`,
        filter: "brightness(3.4) saturate(0)",
        opacity: 1,
      },
      // Arret sur image : c'est lui qui donne du poids au coup fatal.
      {
        transform: `translate(0, 0) rotate(0) ${m}`,
        filter: "brightness(3.4) saturate(0)",
        opacity: 1,
        offset: 0.1,
      },
      {
        transform: `translate(${recul * 0.6}px, -${boss ? 6 : 22}px) rotate(${boss ? 2 : 9}deg) ${m}`,
        filter: "brightness(1.5)",
        opacity: 1,
        offset: 0.3,
        easing: "ease-in",
      },
      {
        transform: `translate(${recul}px, 0) rotate(${boss ? 4 : 14}deg) ${m}`,
        filter: "none",
        opacity: 1,
        offset: MORT.DISPERSION,
      },
      {
        transform: `translate(${recul + 10}px, -8px) rotate(${boss ? 4 : 14}deg) ${m}`,
        filter: "brightness(2)",
        opacity: 0,
      },
    ],
    { duration: duree, easing: "ease-out", fill: "forwards" },
  );
  setTimeout(
    () => disperser(fantome, boss ? MORT.PARTICULES_BOSS : MORT.PARTICULES),
    duree * MORT.DISPERSION,
  );
  animation.onfinish = retirer;
  animation.oncancel = retirer;
};
