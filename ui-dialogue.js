/*
 * Questions posees au joueur : confirmation et saisie.
 *
 * Elles remplacent confirm() et prompt() du navigateur, qui figeaient le jeu
 * entier (combat, musique, sauvegarde periodique) derriere une boite grise aux
 * couleurs du systeme, impossible a styler et coupee sur certains mobiles.
 *
 * On s'appuie sur l'element <dialog> : le navigateur gere lui-meme le piege de
 * focus, la touche Echap et le voile. Rien a reimplementer.
 *
 * `dialogue` est un objet, et non deux fonctions exportees, pour que les tests
 * puissent repondre a la place du joueur sans faux DOM.
 */
const noeud = (balise, classe, texte) => {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  if (texte != null) el.textContent = texte;
  return el;
};

const VALIDER = "oui";

/** Ouvre la boite et rend ce que le joueur a choisi a sa fermeture. */
const ouvrir = ({ texte, valider, annuler, danger, champ }) =>
  new Promise((resolve) => {
    const boite = noeud(
      "dialog",
      `dialogue${danger ? " dialogue--danger" : ""}`,
    );
    const formulaire = noeud("form", "dialogue__corps");
    formulaire.method = "dialog";
    formulaire.append(noeud("p", "dialogue__texte", texte));

    let saisie = null;
    if (champ) {
      saisie = noeud("input", "dialogue__champ");
      saisie.type = "text";
      saisie.value = champ.defaut ?? "";
      if (champ.max) saisie.maxLength = champ.max;
      saisie.setAttribute("aria-label", texte);
      formulaire.append(saisie);
    }

    const barre = noeud("div", "dialogue__actions");
    const non = noeud("button", "dialogue__bouton", annuler);
    non.value = "";
    // Annuler ne doit pas etre bloque par un champ vide ou invalide.
    non.formNoValidate = true;
    const oui = noeud(
      "button",
      "dialogue__bouton dialogue__bouton--principal",
      valider,
    );
    oui.value = VALIDER;
    barre.append(non, oui);
    formulaire.append(barre);
    boite.append(formulaire);

    boite.addEventListener("close", () => {
      const accepte = boite.returnValue === VALIDER;
      boite.remove();
      if (champ) resolve(accepte ? saisie.value : null);
      else resolve(accepte);
    });

    document.body.append(boite);
    boite.showModal();
    // Une action destructrice ne doit pas partir sur un Entree reflexe.
    (saisie || (danger ? non : oui)).focus();
    saisie?.select();
  });

/**
 * Boite a plusieurs reponses, toutes de meme poids : aucune n'est « la bonne ».
 * Rend la valeur choisie, ou null si le joueur ferme sans repondre (Echap).
 */
const ouvrirChoix = ({ texte, choix }) =>
  new Promise((resolve) => {
    const boite = noeud("dialog", "dialogue");
    const formulaire = noeud("form", "dialogue__corps");
    formulaire.method = "dialog";
    formulaire.append(noeud("p", "dialogue__texte", texte));
    const barre = noeud("div", "dialogue__actions dialogue__actions--choix");
    const boutons = choix.map(({ valeur, libelle }) => {
      const bouton = noeud(
        "button",
        "dialogue__bouton dialogue__bouton--principal",
        libelle,
      );
      bouton.value = valeur;
      return bouton;
    });
    barre.append(...boutons);
    formulaire.append(barre);
    boite.append(formulaire);
    boite.addEventListener("close", () => {
      const retenu = choix.find((c) => c.valeur === boite.returnValue);
      boite.remove();
      resolve(retenu ? retenu.valeur : null);
    });
    document.body.append(boite);
    boite.showModal();
    boutons[0]?.focus();
  });

export const dialogue = {
  /**
   * @param {string} texte
   * @param {{valeur: string, libelle: string}[]} choix
   * @returns {Promise<string|null>} null si le joueur ferme sans choisir.
   */
  choisir: (texte, choix) => ouvrirChoix({ texte, choix }),

  /**
   * @param {string} texte
   * @param {{valider?: string, annuler?: string, danger?: boolean}} [options]
   * @returns {Promise<boolean>}
   */
  demander: (texte, options = {}) =>
    ouvrir({
      texte,
      valider: options.valider || "Confirmer",
      annuler: options.annuler || "Annuler",
      danger: Boolean(options.danger),
    }),

  /**
   * @returns {Promise<string|null>} null si le joueur annule.
   */
  saisir: (texte, options = {}) =>
    ouvrir({
      texte,
      valider: options.valider || "Valider",
      annuler: options.annuler || "Annuler",
      champ: { defaut: options.defaut, max: options.max },
    }),
};
