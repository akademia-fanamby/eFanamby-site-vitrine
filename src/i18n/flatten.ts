// Aplatit les dictionnaires du site (src/i18n/messages) en une liste de « clés » : c'est la liste des textes que le
// back-office peut modifier (colonne « chemin » de t_message_vitrine). Elle sert au script SQL de l'étape 06
// (scripts/export-messages-sql.ts) et à un test qui vérifie le contrat avec overlay.ts : ce qui est exporté revient
// à l'identique quand l'API le renvoie.
//
// Forme des clés (la même que dans overlay.ts) : morceaux séparés par un point, numéros de liste compris.
//   - un texte                                     → une clé            home.heroText
//   - une liste de lignes d'UN seul texte          → UNE clé, une ligne par élément   home.heroTitle
//     (titre sur deux lignes, liste à puces : features.items.0.details)
//   - une liste d'éléments indépendants            → une clé PAR élément  pricing.rows.1.cells.0
//     (cellules et en-têtes du tableau comparatif ; éléments qui contiennent eux-mêmes un retour à la ligne)
//
// Ne sont PAS exportées (elles restent dans les fichiers du site) :
//   - les valeurs techniques du tableau comparatif (« yes », « no », « empty », « yes:Compétition ») : ce sont des
//     codes, pas des textes à traduire ;
//   - les réponses encore à rédiger (null) et les textes vides.

export type FlatKey = { chemin: string; lines: boolean };
export type Skipped = { chemin: string; raison: string };
export type KeyPlan = { keys: FlatKey[]; skipped: Skipped[] };

/** Valeurs de codes du tableau comparatif (voir pricing.rows.*.cells) : jamais des textes. */
export const TECHNICAL_VALUE = /^(yes|no|empty)(:.*)?$/;

/** Listes dont les éléments sont indépendants (une clé par élément), même quand ce sont de simples textes. */
export const ITEMS_ARE_SEPARATE = [/^pricing\.tableHeads$/, /^pricing\.rows\.\d+\.cells$/];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Nœud du dictionnaire à un chemin donné (liste de morceaux), ou undefined. */
function at(node: unknown, segs: string[]): unknown {
  let cur = node;
  for (const s of segs) {
    if (Array.isArray(cur)) cur = /^\d+$/.test(s) ? cur[Number(s)] : undefined;
    else if (isRecord(cur) && Object.prototype.hasOwnProperty.call(cur, s)) cur = cur[s];
    else return undefined;
  }
  return cur;
}

/**
 * Liste des clés, décidée d'après la langue source (le français) ; les autres langues servent à vérifier qu'une liste
 * peut être écrite en une seule clé dans TOUTES les langues (même longueur, pas de retour à la ligne dans un élément).
 */
export function planKeys(source: unknown, others: readonly unknown[] = []): KeyPlan {
  const keys: FlatKey[] = [];
  const skipped: Skipped[] = [];

  const linesInAll = (segs: string[], list: readonly string[]) =>
    [source, ...others].every((d) => {
      const n = at(d, segs);
      return Array.isArray(n) && n.length === list.length && n.every((x) => isText(x) && !x.includes("\n") && !TECHNICAL_VALUE.test(x));
    });

  function walk(node: unknown, segs: string[]) {
    const chemin = segs.join(".");
    if (typeof node === "string") {
      if (TECHNICAL_VALUE.test(node)) skipped.push({ chemin, raison: "valeur technique du tableau" });
      else if (node.trim() === "") skipped.push({ chemin, raison: "texte vide" });
      else keys.push({ chemin, lines: false });
    } else if (node === null) {
      skipped.push({ chemin, raison: "réponse à rédiger (null)" });
    } else if (Array.isArray(node)) {
      const list = node as unknown[];
      const strings = list.length > 0 && list.every((x) => typeof x === "string");
      if (strings && !ITEMS_ARE_SEPARATE.some((r) => r.test(chemin)) && linesInAll(segs, list as string[])) {
        keys.push({ chemin, lines: true });
      } else {
        list.forEach((x, i) => walk(x, [...segs, String(i)]));
      }
    } else if (isRecord(node)) {
      for (const [k, v] of Object.entries(node)) {
        if (k === "" || k.includes(".")) skipped.push({ chemin: [...segs, k].join("."), raison: "nom de clé contenant un point ou vide" });
        else walk(v, [...segs, k]);
      }
    } else {
      skipped.push({ chemin, raison: `type non pris en charge (${typeof node})` });
    }
  }

  walk(source, []);
  return { keys, skipped };
}

/** Texte d'une clé dans un dictionnaire (une liste de lignes devient un texte à lignes séparées par « \n »), ou undefined. */
export function readKey(dict: unknown, key: FlatKey): string | undefined {
  const node = at(dict, key.chemin.split("."));
  if (key.lines) return Array.isArray(node) && node.every((x) => typeof x === "string") ? node.join("\n") : undefined;
  return typeof node === "string" ? node : undefined;
}
