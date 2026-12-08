import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { avertir, lireVue } from "./api-vue";
import { MAX_TEXTE_RICHE } from "./texte-riche";
import { PAGES, type PageKey } from "./site";

// Blocs des pages (étape 10.4.1) : le contenu d'une page décrit dans le back-office, bloc après bloc (T bloc : type, ordre, statut,
// textes). Les premières familles servies sont le « texte riche » des pages juridiques (10.4.1) et les questions fréquentes
// (10.4.2.1) ; les chiffres, les cartes, les images et les bandeaux suivent (10.4.2.2 à 10.4.4).
//
// - Tout vient de l'API du back-office (vue v_bloc, via POST /vblocs/search) : seuls les blocs PUBLIÉS des pages PUBLIÉES y figurent,
//   chacun avec ses textes dans la langue demandée (un texte non traduit dans cette langue arrive vide : le site garde alors son
//   texte de secours).
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal ou ne contient aucun bloc, la page garde
//   le texte du code (pour les pages juridiques : « Ce texte est en cours de rédaction »).
// - Chaque valeur est vérifiée avant d'être utilisée (type connu, ordre entier, texte de taille raisonnable) ; une valeur refusée est
//   ignorée sans jamais être écrite dans les journaux.

export type BlocLu = {
  id: number;
  ordre: number;
  type: string;
  /** Variante du bloc (type « cartes » : « probleme », « ligne_detail »…), ou null quand le type n'en a pas. */
  variante: string | null;
  titre: string | null;
  /** Fin de titre mise en couleur (page Références : « Foire aux » + « questions »). */
  accent: string | null;
  texte: string | null;
};

const MAX_BLOCS = 500;
const MAX_TITRE = 300;
const MAX_ACCENT = 100;
const MAX_VARIANTE = 40;

function isPageKey(value: unknown): value is PageKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PAGES, value);
}

function texteBrut(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  if (value.length > max) return null;
  return value.trim() === "" ? null : value;
}

/** Les blocs d'une page dans la langue demandée, triés par ordre. Les lignes inutilisables sont ignorées (et comptées). */
export function buildBlocs(locale: Locale, pageCle: PageKey, rows: unknown[]): { blocs: BlocLu[]; refuses: number } {
  const blocs: BlocLu[] = [];
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; pageCle?: unknown; ordre?: unknown; type?: unknown; variante?: unknown; langue?: unknown; titre?: unknown; accent?: unknown; texte?: unknown };
    // Si l'API ignorait un filtre, on ne garde que la bonne page et la bonne langue.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (!isPageKey(r.pageCle) || r.pageCle !== pageCle) continue;
    if (typeof r.type !== "string" || r.type.length === 0 || r.type.length > 40) {
      refuses++;
      continue;
    }
    if (typeof r.id !== "number" || !Number.isSafeInteger(r.id) || typeof r.ordre !== "number" || !Number.isSafeInteger(r.ordre)) {
      refuses++;
      continue;
    }
    const texte = texteBrut(r.texte, MAX_TEXTE_RICHE);
    // Un texte trop long est refusé (et non coupé : un texte juridique coupé au milieu serait pire que le texte de secours).
    if (typeof r.texte === "string" && r.texte.trim() !== "" && texte === null) refuses++;
    // Une variante absente ou invalide vaut « pas de variante » : un bloc sans variante reconnue n'est pas pris pour une variante précise.
    const variante = typeof r.variante === "string" && r.variante.length > 0 && r.variante.length <= MAX_VARIANTE ? r.variante : null;
    blocs.push({ id: r.id, ordre: r.ordre, type: r.type, variante, titre: texteBrut(r.titre, MAX_TITRE), accent: texteBrut(r.accent, MAX_ACCENT), texte });
  }
  blocs.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  return { blocs, refuses };
}

const SECOURS = "les textes du code sont utilisés";

/** Les lignes de v_bloc d'une page dans une langue. null = échec ou aucun bloc (la page garde alors ses textes du code). */
const fetchRows = cache((locale: Locale, pageCle: PageKey): Promise<unknown[] | null> =>
  lireVue({
    route: "/vblocs/search",
    corps: { langue: locale, pageCle },
    taille: MAX_BLOCS,
    nom: "des blocs",
    secours: SECOURS,
    vide: "aucun bloc publié dans la base",
    unite: "blocs",
  }),
);

const signales = new Set<string>();

/** Les blocs publiés d'une page, ou null si l'API ne répond pas avec au moins un bloc utilisable. */
export async function getBlocs(locale: Locale, pageCle: PageKey): Promise<BlocLu[] | null> {
  const rows = await fetchRows(locale, pageCle);
  if (!rows) return null;
  const { blocs, refuses } = buildBlocs(locale, pageCle, rows);
  if (refuses > 0) {
    const cle = `${locale}/${pageCle}/${refuses}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] blocs de la page ${pageCle} (${locale}) : ${refuses} valeur(s) refusée(s) (type, ordre ou texte invalide).`);
    }
  }
  if (blocs.length === 0) {
    avertir("des blocs", `aucun bloc utilisable pour ${pageCle}`, SECOURS);
    return null;
  }
  return blocs;
}

/** Le texte riche à afficher sur une page : celui du premier bloc « texte_riche » publié, ou null (la page garde son texte du code). */
export async function getTexteRiche(locale: Locale, pageCle: PageKey): Promise<string | null> {
  const blocs = await getBlocs(locale, pageCle);
  return blocs?.find((b) => b.type === "texte_riche" && b.texte !== null)?.texte ?? null;
}

/**
 * Le premier bloc publié d'un type donné sur une page (« faq », « cartes »…), ou null : la page garde alors ses textes du code.
 * Pour un type qui a des variantes (« cartes »), on précise la variante voulue : une page peut avoir plusieurs blocs « cartes ».
 */
export async function getBloc(locale: Locale, pageCle: PageKey, type: string, variante?: string): Promise<BlocLu | null> {
  const blocs = await getBlocs(locale, pageCle);
  return blocs?.find((b) => b.type === type && (variante === undefined || b.variante === variante)) ?? null;
}
