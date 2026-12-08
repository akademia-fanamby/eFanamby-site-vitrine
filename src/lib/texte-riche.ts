import { safeExternal } from "./liens";

// « Texte riche » des blocs (étape 10.4.1) : un petit format de texte que l'on rédige dans le back-office (T contenu) et que le site
// transforme en titres, paragraphes, listes, gras, italique et liens.
//
//   ## Titre              un titre de partie (une seule # fait la même chose ; ### un sous-titre)
//   un paragraphe         les paragraphes sont séparés par une ligne vide ; un simple retour à la ligne reste un retour à la ligne
//   - élément             liste à puces (aussi avec * ou +), un élément par ligne
//   1. élément            liste numérotée (aussi 1) )
//   **gras**   *italique*   [texte du lien](https://exemple.mg)   (liens https, http et mailto seulement)
//   \*                    un caractère spécial écrit tel quel : \\ \* \[ \] \( \) \# \- \+
//
// SÉCURITÉ : ce texte vient du back-office, donc d'un humain qui peut se tromper ou être piégé. Le résultat de cette fonction est un
// ARBRE (voir les types ci-dessous), jamais du HTML : le site l'affiche par des éléments React, qui échappent tout le texte. Un texte
// comme « <script>… » s'affiche donc tel quel, sans rien exécuter. Seuls les liens https, http et mailto sont acceptés (même contrôle
// que le menu : lib/liens.ts) ; un autre lien (javascript:, data:…) est remplacé par son seul texte. La fonction ne lève jamais d'erreur
// et son temps de calcul reste proportionnel à la taille du texte (essayé avec des textes piégés de 100 000 caractères).

export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "link"; href: string; c: Inline[] }
  | { t: "br" };

export type BlocTexte = { t: "h2" | "h3" | "p"; c: Inline[] } | { t: "ul" | "ol"; items: Inline[][] };

/** Taille maximale d'un texte riche (un texte juridique complet fait environ 10 000 à 30 000 caractères). */
export const MAX_TEXTE_RICHE = 100_000;

const MAX_PROFONDEUR = 3;
const MAX_ADRESSE = 2000;
const ECHAPPABLES = "\\*[]()#-+";

/** Retire les caractères de contrôle (sauf retour à la ligne et tabulation) et les marques d'inversion du sens de lecture. */
function nettoyer(source: string): string {
  return source
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F‪-‮⁦-⁩]/g, "");
}

const estBlanc = (c: string | undefined) => c === undefined || /\s/.test(c);

/** Position de la fermeture d'un marqueur de gras (**) ou d'italique (*) à partir de « debut », ou -1. Saute les caractères échappés. */
function fermeture(s: string, debut: number, gras: boolean): number {
  for (let k = debut; k < s.length; k++) {
    const c = s[k];
    if (c === "\\") {
      k++;
      continue;
    }
    if (c !== "*") continue;
    if (gras) {
      // Une fermeture de gras est « ** » précédé d'un caractère qui n'est pas un espace.
      if (s[k + 1] === "*" && !estBlanc(s[k - 1])) return k;
      if (s[k + 1] === "*") k++;
    } else {
      // Une fermeture d'italique est un « * » seul (pas un « ** »), précédé d'un caractère qui n'est pas un espace.
      if (s[k + 1] === "*") {
        k++;
        continue;
      }
      if (!estBlanc(s[k - 1])) return k;
    }
  }
  return -1;
}

/** Position du « ] » qui ferme un libellé de lien à partir de « debut », ou -1. Saute les caractères échappés. */
function fermetureCrochet(s: string, debut: number): number {
  for (let k = debut; k < s.length; k++) {
    if (s[k] === "\\") k++;
    else if (s[k] === "]") return k;
  }
  return -1;
}

/** Position du « ) » qui ferme l'adresse d'un lien à partir de « debut », ou -1. Les parenthèses par paires font partie de l'adresse. */
function fermetureParenthese(s: string, debut: number): number {
  let profondeur = 0;
  for (let k = debut; k < s.length && k - debut <= MAX_ADRESSE; k++) {
    const c = s[k];
    if (c === "(") profondeur++;
    else if (c === ")") {
      if (profondeur === 0) return k;
      profondeur--;
    }
  }
  return -1;
}

function parseInline(s: string, profondeur: number, dansLien: boolean): Inline[] {
  const out: Inline[] = [];
  let tampon = "";
  const vider = () => {
    if (tampon) {
      out.push({ t: "text", v: tampon });
      tampon = "";
    }
  };
  // Quand un marqueur n'a plus de fermeture plus loin, il n'en aura pas non plus pour les marqueurs suivants : on arrête de la chercher
  // (c'est ce qui garde le temps de calcul proportionnel à la taille du texte, même avec un texte piégé).
  let plusDeGras = false;
  let plusDItalique = false;
  let plusDeLien = false;
  let crochet = -2; // dernier « ] » trouvé : valable pour tous les « [ » placés avant lui
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\" && i + 1 < s.length && ECHAPPABLES.includes(s[i + 1])) {
      tampon += s[i + 1];
      i += 2;
      continue;
    }
    if (profondeur < MAX_PROFONDEUR) {
      if (c === "*" && s[i + 1] === "*" && !plusDeGras && !estBlanc(s[i + 2])) {
        const j = fermeture(s, i + 2, true);
        if (j === -1) plusDeGras = true;
        else if (j > i + 2) {
          vider();
          out.push({ t: "strong", c: parseInline(s.slice(i + 2, j), profondeur + 1, dansLien) });
          i = j + 2;
          continue;
        }
      } else if (c === "*" && s[i + 1] !== "*" && !plusDItalique && !estBlanc(s[i + 1])) {
        const j = fermeture(s, i + 1, false);
        if (j === -1) plusDItalique = true;
        else if (j > i + 1) {
          vider();
          out.push({ t: "em", c: parseInline(s.slice(i + 1, j), profondeur + 1, dansLien) });
          i = j + 1;
          continue;
        }
      } else if (c === "[" && !dansLien && !plusDeLien) {
        if (crochet < i + 1) crochet = fermetureCrochet(s, i + 1);
        if (crochet === -1) {
          plusDeLien = true;
        } else if (s[crochet + 1] === "(") {
          const fin = fermetureParenthese(s, crochet + 2);
          if (fin === -1) {
            plusDeLien = true;
          } else {
            const adresse = s.slice(crochet + 2, fin).trim();
            const libelle = parseInline(s.slice(i + 1, crochet), profondeur + 1, true);
            // Une adresse avec un espace ou un guillemet, ou d'un type inconnu (javascript:, data:…) : on garde seulement le texte.
            const href = adresse.length > MAX_ADRESSE || /[\s"'<>`\\]/.test(adresse) ? null : safeExternal(adresse);
            vider();
            if (href) out.push({ t: "link", href, c: libelle });
            else out.push(...libelle);
            i = fin + 1;
            continue;
          }
        }
      }
    }
    tampon += c;
    i++;
  }
  vider();
  return out;
}

const TITRE = /^ {0,3}(#{1,6})[ \t]+(\S.*)$/;
const PUCE = /^ {0,3}[-*+][ \t]+(\S.*)$/;
const NUMERO = /^ {0,3}\d{1,3}[.)][ \t]+(\S.*)$/;

/** Transforme un texte riche en arbre. Un texte vide (ou sans rien d'affichable) donne une liste vide. */
export function parseTexteRiche(source: string): BlocTexte[] {
  const blocs: BlocTexte[] = [];
  let paragraphe: Inline[] | null = null;
  let liste: { t: "ul" | "ol"; items: Inline[][] } | null = null;

  for (const brut of nettoyer(source).split("\n")) {
    const ligne = brut.trimEnd();
    if (ligne.trim() === "") {
      paragraphe = null;
      liste = null;
      continue;
    }
    const titre = TITRE.exec(ligne);
    if (titre) {
      paragraphe = null;
      liste = null;
      blocs.push({ t: titre[1].length >= 3 ? "h3" : "h2", c: parseInline(titre[2].trim(), 0, false) });
      continue;
    }
    const puce = PUCE.exec(ligne);
    const numero = puce ? null : NUMERO.exec(ligne);
    if (puce || numero) {
      const type = puce ? "ul" : "ol";
      paragraphe = null;
      if (!liste || liste.t !== type) {
        liste = { t: type, items: [] };
        blocs.push(liste);
      }
      liste.items.push(parseInline(((puce ?? numero) as RegExpExecArray)[1].trim(), 0, false));
      continue;
    }
    liste = null;
    const contenu = parseInline(ligne.trim(), 0, false);
    if (paragraphe) {
      paragraphe.push({ t: "br" }, ...contenu);
    } else {
      paragraphe = contenu;
      blocs.push({ t: "p", c: paragraphe });
    }
  }
  return blocs;
}
