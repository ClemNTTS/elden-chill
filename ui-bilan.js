/*
 * Panneau de fin d'expedition.
 *
 * Affiche l'instantane produit par bilan.js : comment la sortie s'est
 * terminee, ce que les runes sont devenues, ce qui a ete trouve, et quoi faire
 * ensuite. Aucun calcul ici — une ligne affichee est une valeur du bilan.
 *
 * Tout est construit par l'API du DOM, jamais par innerHTML : les noms
 * d'ennemis et d'objets viennent des donnees du jeu, mais ce panneau n'a
 * aucune raison de faire confiance a une chaine pour autant.
 *
 * Ce module n'importe rien du jeu. Le formateur de nombres, les libelles et
 * les actions lui sont passes, comme pour juice.js : ui.js l'importe, et
 * l'inverse ferait un cycle.
 */

const ID = "bilan-expedition";

const TITRES = Object.freeze({
  mort: "Expédition perdue",
  repli: "Repli réussi",
  objectif: "Objectif atteint",
});

const LIBELLE_STATUT = Object.freeze({
  equipe: () => "Équipé",
  nouveau: () => "Nouveau",
  niveau: (o) => `Niveau ${o.niveau}`,
  copie: () => "Copie",
  max: () => "Déjà au maximum",
});

const noeud = (balise, classe, texte) => {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  if (texte !== undefined && texte !== null) el.textContent = String(texte);
  return el;
};

/** « 1 min 12 s », « 48 s ». */
export const formaterDuree = (ms) => {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const secondes = total % 60;
  if (minutes === 0) return `${secondes} s`;
  return `${minutes} min ${String(secondes).padStart(2, "0")} s`;
};

const ligne = (libelle, valeur, ton = "") => {
  const el = noeud("div", `bilan__ligne${ton ? ` bilan__ligne--${ton}` : ""}`);
  el.append(noeud("dt", null, libelle), noeud("dd", null, valeur));
  return el;
};

/** Regroupe les objets identiques : trois copies ne font pas trois lignes. */
const regrouperObjets = (objets) => {
  const parId = new Map();
  for (const objet of objets) {
    const connu = parId.get(objet.id);
    // On garde le statut le plus parlant : nouveau > niveau > copie > max.
    const rang = { equipe: 4, nouveau: 3, niveau: 2, copie: 1, max: 0 };
    if (!connu || rang[objet.statut] > rang[connu.statut]) {
      parId.set(objet.id, { ...objet, fois: (connu?.fois || 0) + 1 });
    } else {
      connu.fois += 1;
      if (objet.statut === "niveau")
        connu.niveau = Math.max(connu.niveau, objet.niveau);
    }
  }
  return [...parId.values()];
};

export const fermerBilan = () => {
  const existant = document.getElementById(ID);
  if (!existant) return false;
  existant.remove();
  document.body.classList.remove("bilan-ouvert");
  return true;
};

/*
 * Pose la barre d'actions, le piege de focus et la fermeture par Echap, puis
 * affiche le panneau. Commun au bilan d'expedition et au retour d'absence.
 */
const ouvrirPanneau = (voile, carte, actions) => {
  const barre = noeud("div", "bilan__actions");
  let premier = null;
  for (const action of actions) {
    const bouton = noeud(
      "button",
      `bilan__bouton${action.principal ? " bilan__bouton--principal" : ""}`,
      action.libelle,
    );
    bouton.type = "button";
    bouton.dataset.action = action.cle;
    bouton.addEventListener("click", () => {
      fermerBilan();
      action.faire?.();
    });
    if (action.principal && !premier) premier = bouton;
    barre.append(bouton);
  }
  carte.append(barre);

  voile.append(carte);
  voile.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Escape") {
      evenement.preventDefault();
      fermerBilan();
      return;
    }
    // Piege de focus : Tab tourne dans le panneau, il ne part pas dessous.
    if (evenement.key !== "Tab") return;
    const boutons = [...barre.querySelectorAll("button")];
    if (!boutons.length) return;
    const debut = boutons[0];
    const fin = boutons[boutons.length - 1];
    if (evenement.shiftKey && document.activeElement === debut) {
      evenement.preventDefault();
      fin.focus();
    } else if (!evenement.shiftKey && document.activeElement === fin) {
      evenement.preventDefault();
      debut.focus();
    }
  });

  document.body.append(voile);
  document.body.classList.add("bilan-ouvert");
  (premier || barre.querySelector("button"))?.focus?.();
  return voile;
};
/**
 * @param {object} bilan            instantane de bilan.js
 * @param {object} options
 * @param {string} options.nomZone
 * @param {(n:number)=>string} options.format
 * @param {(id:string)=>string} options.nomObjet
 * @param {(id:string)=>string} options.nomCendre
 * @param {{cle:string,texte:string,action:string|null}[]} options.conseils
 * @param {{cle:string,libelle:string,principal?:boolean,faire:()=>void}[]} options.actions
 */
export const afficherBilan = (bilan, options = {}) => {
  if (!bilan || typeof document === "undefined" || !document.body?.append) {
    return null;
  }
  const {
    nomZone = "",
    format = String,
    nomObjet = (id) => id,
    nomCendre = (id) => id,
    conseils = [],
    actions = [],
  } = options;

  fermerBilan();
  const mort = bilan.issue === "mort";

  const voile = noeud("div", `bilan bilan--${bilan.issue}`);
  voile.id = ID;
  voile.setAttribute("role", "dialog");
  voile.setAttribute("aria-modal", "true");
  voile.setAttribute("aria-labelledby", `${ID}-titre`);

  const carte = noeud("section", "bilan__carte");

  /* --- En-tete ---------------------------------------------------- */
  const entete = noeud("header", "bilan__entete");
  const sceau = noeud("span", "bilan__sceau");
  sceau.setAttribute("aria-hidden", "true");
  entete.append(
    sceau,
    noeud(
      "p",
      "bilan__kicker",
      [nomZone, formaterDuree(bilan.dureeMs)].filter(Boolean).join(" · "),
    ),
  );
  const titre = noeud(
    "h2",
    "bilan__titre",
    TITRES[bilan.issue] || "Retour au camp",
  );
  titre.id = `${ID}-titre`;
  entete.append(titre);

  if (mort && bilan.bourreau) {
    const b = bilan.bourreau;
    const genre = b.boss ? "le boss " : b.elite ? "l'élite " : "";
    const reste =
      b.pvMax > 0
        ? ` Il lui restait ${format(b.pvRestants)} PV sur ${format(b.pvMax)}.`
        : "";
    entete.append(
      noeud(
        "p",
        "bilan__cause",
        `Vaincu par ${genre}${b.nom} (${format(b.attaque)} dégâts par coup).${reste}`,
      ),
    );
  } else if (!mort) {
    entete.append(
      noeud(
        "p",
        "bilan__cause",
        bilan.issue === "objectif"
          ? "Le nombre de cycles choisi est atteint : retour automatique au camp."
          : "Vous rentrez vivant : tout ce que vous portiez est au coffre.",
      ),
    );
  }
  carte.append(entete);

  /* --- Comptes ---------------------------------------------------- */
  const comptes = noeud("dl", "bilan__comptes");
  const detailEnnemis = [
    bilan.elites > 0
      ? `${bilan.elites} élite${bilan.elites > 1 ? "s" : ""}`
      : null,
    bilan.boss > 0 ? `${bilan.boss} boss` : null,
  ].filter(Boolean);
  comptes.append(
    ligne(
      "Ennemis vaincus",
      `${format(bilan.ennemis)}${detailEnnemis.length ? ` (dont ${detailEnnemis.join(", ")})` : ""}`,
    ),
    ligne("Runes obtenues", format(bilan.runesObtenues + bilan.runesEpargnees)),
  );
  if (bilan.runesAbri > 0 || !mort) {
    comptes.append(
      ligne("Mises au coffre", `+${format(bilan.runesAbri)}`, "gain"),
    );
  }
  if (bilan.runesEpargnees > 0) {
    comptes.append(
      ligne(
        "Épargnées par la Grâce",
        `+${format(bilan.runesEpargnees)}`,
        "gain",
      ),
    );
  }
  if (mort && bilan.runesEpargnees === 0) {
    comptes.append(
      ligne(
        bilan.ferveurPerdue > 0
          ? `Perdues (dont ${format(bilan.ferveurPerdue)} de Ferveur)`
          : "Perdues à la mort",
        `−${format(bilan.runesPerdues)}`,
        bilan.runesPerdues > 0 ? "perte" : "",
      ),
    );
  }
  comptes.append(
    ligne("Au coffre maintenant", format(bilan.runesCoffre), "total"),
  );
  carte.append(comptes);

  if (bilan.runesEpargnees > 0) {
    carte.append(
      noeud(
        "p",
        "bilan__note",
        "Première chute : la Grâce vous rend vos runes, une seule fois. À partir de maintenant, mourir fait perdre tout ce que vous portez.",
      ),
    );
  }

  /* --- Butin ------------------------------------------------------ */
  const objets = regrouperObjets(bilan.objets || []);
  if (objets.length || bilan.cendres?.length) {
    const butin = noeud("div", "bilan__butin");
    butin.append(noeud("h3", "bilan__sous-titre", "Butin conservé"));
    const liste = noeud("ul", "bilan__objets");
    for (const objet of objets) {
      const item = noeud("li", `bilan__objet bilan__objet--${objet.statut}`);
      item.append(
        noeud("span", "bilan__objet-nom", nomObjet(objet.id)),
        noeud(
          "span",
          "bilan__objet-statut",
          `${LIBELLE_STATUT[objet.statut]?.(objet) || ""}${objet.fois > 1 ? ` ×${objet.fois}` : ""}`,
        ),
      );
      liste.append(item);
    }
    for (const id of bilan.cendres || []) {
      const item = noeud("li", "bilan__objet bilan__objet--nouveau");
      item.append(
        noeud("span", "bilan__objet-nom", nomCendre(id)),
        noeud("span", "bilan__objet-statut", "Cendre de guerre"),
      );
      liste.append(item);
    }
    butin.append(liste);
    if (mort) {
      butin.append(
        noeud(
          "p",
          "bilan__note",
          "Les objets trouvés ne se perdent jamais, même à la mort.",
        ),
      );
    }
    carte.append(butin);
  }

  /* --- Conseils --------------------------------------------------- */
  if (conseils.length) {
    const bloc = noeud("div", "bilan__conseils");
    bloc.append(
      noeud(
        "h3",
        "bilan__sous-titre",
        mort ? "Pour aller plus loin" : "Et maintenant",
      ),
    );
    for (const conseil of conseils) {
      bloc.append(
        noeud(
          "p",
          `bilan__conseil bilan__conseil--${conseil.cle}`,
          conseil.texte,
        ),
      );
    }
    carte.append(bloc);
  }

  return ouvrirPanneau(voile, carte, actions);
};

/** « 2 h 15 », « 40 min » : une absence se lit en heures, pas en secondes. */
export const formaterAbsence = (secondes) => {
  const minutes = Math.floor(secondes / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
};

/*
 * Ecran de retour apres une absence.
 *
 * Il dit ce qui a ete gagne ET comment c'est calcule : un gain inexplique
 * ressemble a un bug, un gain explique donne envie de revenir.
 */
export const afficherRetour = (retour, options = {}) => {
  const {
    format = String,
    plafondS = 0,
    rendement = 0,
    actions = [],
  } = options;
  fermerBilan();

  const voile = noeud("div", "bilan bilan--retour");
  voile.id = ID;
  voile.setAttribute("role", "dialog");
  voile.setAttribute("aria-modal", "true");
  voile.setAttribute("aria-labelledby", `${ID}-titre`);

  const carte = noeud("section", "bilan__carte");
  const entete = noeud("header", "bilan__entete");
  const sceau = noeud("span", "bilan__sceau");
  sceau.setAttribute("aria-hidden", "true");
  const titre = noeud("h2", "bilan__titre", "Pendant votre absence");
  titre.id = `${ID}-titre`;
  entete.append(
    sceau,
    noeud("p", "bilan__kicker", `Absent ${formaterAbsence(retour.absenceS)}`),
    titre,
    noeud(
      "p",
      "bilan__cause",
      "Vos compagnons ont continue de glaner des runes autour du camp.",
    ),
  );
  carte.append(entete);

  const comptes = noeud("dl", "bilan__comptes");
  comptes.append(
    ligne("Runes rapportees", `+${format(retour.runes)}`, "gain"),
    ligne("Au coffre maintenant", format(retour.coffre), "total"),
  );
  carte.append(comptes);
  carte.append(
    noeud(
      "p",
      "bilan__note",
      `Calcul : ${Math.round(rendement * 100)} % du rythme de votre derniere expedition` +
        (retour.plafonnee
          ? `, compte sur ${formaterAbsence(plafondS)} au plus — au-dela, l'absence ne rapporte plus.`
          : `, jusqu'a ${formaterAbsence(plafondS)} d'absence.`),
    ),
  );
  return ouvrirPanneau(voile, carte, actions);
};
