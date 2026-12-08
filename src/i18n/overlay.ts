// Remplace des textes du dictionnaire des fichiers (src/i18n/messages) par ceux de l'API du back-office
// (vue v_vitrine_message : une ligne par clé et par langue).
//
// Règle de sûreté : un texte de l'API ne remplace que ce qui EXISTE déjà dans le dictionnaire, avec la MÊME forme.
// Une clé inconnue, une valeur vide ou une forme différente est ignorée : le texte du fichier reste en place.
// Ainsi, une erreur dans la base ne peut pas casser une page.
//
// Format des clés (colonne « chemin » de l'API) : morceaux séparés par un point, les numéros de liste sont des morceaux :
//   home.heroText            → dictionnaire.home.heroText
//   pricing.plans.0.tag      → dictionnaire.pricing.plans[0].tag
// Une liste de simples textes (par exemple home.heroTitle = ["Les données", "entrent en jeu."]) est portée par UNE clé,
// avec un retour à la ligne entre les éléments ; le nombre d'éléments doit rester le même.

export type MessageEntry = { chemin: string; valeur: string | null };

export type OverlayResult<T> = {
  messages: T;
  /** Nombre de textes remplacés. */
  applied: number;
  /** Clés de l'API ignorées (clé inconnue, forme différente ou valeur vide). */
  ignored: string[];
};

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Enfant d'un nœud (objet ou liste), ou undefined s'il n'existe pas. Refuse « __proto__ », « constructor », etc. */
function child(node: unknown, seg: string): unknown {
  if (Array.isArray(node)) {
    if (!/^\d+$/.test(seg)) return undefined;
    const i = Number(seg);
    return i < node.length ? node[i] : undefined;
  }
  if (isRecord(node) && has(node, seg)) return node[seg];
  return undefined;
}

function assign(parent: unknown, seg: string, value: unknown): void {
  if (Array.isArray(parent)) parent[Number(seg)] = value;
  else if (isRecord(parent)) parent[seg] = value;
}

/** Valeur à écrire à la place de `target`, ou undefined si la forme ne convient pas. */
function shaped(target: unknown, valeur: string): string | string[] | undefined {
  // Un texte (ou une réponse encore à rédiger, null) devient le texte reçu.
  if (typeof target === "string" || target === null) return valeur;
  // Une liste de simples textes : une ligne par élément, même nombre d'éléments.
  if (Array.isArray(target) && target.length > 0 && target.every((x) => typeof x === "string")) {
    const parts = valeur.split(/\r?\n/);
    if (parts.length === target.length && parts.every((p) => p.trim() !== "")) return parts;
  }
  return undefined;
}

export function applyMessageOverlay<T extends object>(base: T, entries: readonly MessageEntry[]): OverlayResult<T> {
  const messages = structuredClone(base);
  let applied = 0;
  const ignored: string[] = [];

  for (const entry of entries) {
    const { chemin, valeur } = entry;
    if (typeof chemin !== "string" || chemin === "" || typeof valeur !== "string" || valeur.trim() === "") {
      ignored.push(String(chemin));
      continue;
    }
    const segs = chemin.split(".");
    let parent: unknown = messages;
    for (let i = 0; i < segs.length - 1 && parent !== undefined; i++) parent = child(parent, segs[i]);
    const last = segs[segs.length - 1];
    const next = parent === undefined ? undefined : shaped(child(parent, last), valeur);
    // child() renvoie undefined aussi pour « absent » : on revérifie que la clé existe vraiment.
    const exists = parent !== undefined && (Array.isArray(parent) ? /^\d+$/.test(last) && Number(last) < parent.length : isRecord(parent) && has(parent, last));
    if (next === undefined || !exists) {
      ignored.push(chemin);
      continue;
    }
    assign(parent, last, next);
    applied++;
  }
  return { messages, applied, ignored };
}
