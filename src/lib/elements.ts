import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { avertir, lireVue } from "./api-vue";

// Éléments des blocs (étape 10.4.2) : les lignes d'une liste (T élément) : une question de FAQ (10.4.2.1), un chiffre (10.4.2.2), puis
// une carte… Chaque élément appartient à un bloc (voir lib/blocs.ts) et porte un titre et un texte dans la langue demandée, et, pour
// un chiffre, sa valeur (T chiffre : un entier, un préfixe comme « + », un suffixe).
//
// - Tout vient de l'API du back-office (vue v_element, via POST /velements/search) : seuls les éléments PUBLIÉS des blocs PUBLIÉS
//   des pages PUBLIÉES y figurent. Un élément en « brouillon » disparaît donc de la liste du site.
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal ou ne donne aucun élément, l'appelant
//   garde la liste du code (les fichiers de langue).
// - Chaque valeur est vérifiée avant d'être utilisée (identifiants entiers, textes de taille raisonnable) ; une ligne refusée est
//   ignorée, et le nombre de lignes refusées est signalé une fois, sans jamais citer leur contenu.

/** Le chiffre d'un élément (T chiffre). Identique dans toutes les langues. */
export type ChiffreLu = {
  valeur: number;
  prefixe: string;
  suffixe: string;
};

export type ElementLu = {
  id: number;
  ordre: number;
  titre: string | null;
  texte: string | null;
  /** Nom d'icône (colonne « icone » de T élément : « translate », « stats »…), ou null (absente ou de forme inattendue). Le site choisit lui-même l'icône correspondante. */
  icone: string | null;
  /** Code de style (colonne « style » de T élément : « sombre », « clair »…), ou null (absent ou de forme inattendue). Le site choisit lui-même l'aspect correspondant. */
  style: string | null;
  /** null : l'élément n'a pas de chiffre (une question de FAQ, par exemple). */
  chiffre: ChiffreLu | null;
};

const MAX_ELEMENTS = 200;
const MAX_TITRE = 300;
const MAX_TEXTE = 5000;
const MAX_VALEUR = 999_999_999;
const MAX_AFFIXE = 10;
// Un nom d'icône ou un code de style : minuscules, chiffres, « _ » et « - », 30 caractères au plus (la taille des colonnes). Autre forme : pas
// d'icône, pas de style (jamais un refus de la ligne).
const NOM_ICONE = /^[a-z][a-z0-9_-]{0,29}$/;

function texte(value: unknown, max: number): string | null | undefined {
  // undefined = valeur refusée (pas un texte, ou trop longue) ; null = pas de texte (absent, vide ou blancs).
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  if (value.trim() === "") return null;
  return value.length <= max ? value.trim() : undefined;
}

// Préfixe ou suffixe d'un chiffre (« + », « % », « k »). undefined = refusé (pas un texte, trop long, caractère de contrôle ou de
// mise en forme invisible) ; "" = pas de préfixe.
function affixe(value: unknown): string | undefined {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string" || value.length > MAX_AFFIXE || /[\p{C}\u2028\u2029]/u.test(value)) return undefined;
  return value;
}

function icone(value: unknown): string | null {
  return typeof value === "string" && NOM_ICONE.test(value) ? value : null;
}

// Un code de style (T style élément : « sombre », « clair », « violet », « contour ») a la même forme qu'un nom d'icône.
const style = icone;

// undefined = chiffre invalide (la ligne est refusée) ; null = pas de chiffre sur cet élément.
function chiffre(r: { chiffreCle?: unknown; chiffreValeur?: unknown; chiffrePrefixe?: unknown; chiffreSuffixe?: unknown }): ChiffreLu | null | undefined {
  if (r.chiffreCle === null || r.chiffreCle === undefined) return null;
  const { chiffreValeur: valeur } = r;
  if (typeof valeur !== "number" || !Number.isSafeInteger(valeur) || valeur < 0 || valeur > MAX_VALEUR) return undefined;
  const prefixe = affixe(r.chiffrePrefixe);
  const suffixe = affixe(r.chiffreSuffixe);
  if (prefixe === undefined || suffixe === undefined) return undefined;
  return { valeur, prefixe, suffixe };
}

/** Les éléments d'un bloc dans la langue demandée, triés par ordre. Les lignes inutilisables sont ignorées (et comptées). */
export function buildElements(locale: Locale, blocId: number, rows: unknown[]): { elements: ElementLu[]; refuses: number } {
  const elements: ElementLu[] = [];
  const vus = new Set<number>();
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as {
      id?: unknown; blocId?: unknown; ordre?: unknown; langue?: unknown; titre?: unknown; texte?: unknown; icone?: unknown; style?: unknown;
      chiffreCle?: unknown; chiffreValeur?: unknown; chiffrePrefixe?: unknown; chiffreSuffixe?: unknown;
    };
    // Si l'API ignorait un filtre, on ne garde que le bon bloc et la bonne langue.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.blocId === "number" && r.blocId !== blocId) continue;
    if (typeof r.id !== "number" || !Number.isSafeInteger(r.id) || typeof r.ordre !== "number" || !Number.isSafeInteger(r.ordre)) {
      refuses++;
      continue;
    }
    if (vus.has(r.id)) continue;
    const titre = texte(r.titre, MAX_TITRE);
    const corps = texte(r.texte, MAX_TEXTE);
    // Un texte trop long est refusé en entier (une réponse coupée au milieu serait pire que celle du code).
    const nombre = chiffre(r);
    if (titre === undefined || corps === undefined || nombre === undefined) {
      refuses++;
      continue;
    }
    vus.add(r.id);
    elements.push({ id: r.id, ordre: r.ordre, titre, texte: corps, icone: icone(r.icone), style: style(r.style), chiffre: nombre });
  }
  elements.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  return { elements, refuses };
}

const SECOURS = "les listes du code sont utilisées";

/** Les lignes de v_element d'un bloc dans une langue. null = échec ou aucun élément (la page garde alors sa liste du code). */
const fetchRows = cache((locale: Locale, blocId: number): Promise<unknown[] | null> =>
  lireVue({
    route: "/velements/search",
    corps: { blocId, langue: locale },
    taille: MAX_ELEMENTS,
    nom: "des éléments",
    secours: SECOURS,
    vide: "aucun élément publié dans la base",
    unite: "éléments",
  }),
);

const signales = new Set<string>();

/** Les éléments publiés d'un bloc, ou null si l'API ne répond pas avec au moins un élément utilisable. */
export async function getElements(locale: Locale, blocId: number): Promise<ElementLu[] | null> {
  const rows = await fetchRows(locale, blocId);
  if (!rows) return null;
  const { elements, refuses } = buildElements(locale, blocId, rows);
  if (refuses > 0) {
    const cle = `${locale}/${blocId}/${refuses}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] éléments du bloc ${blocId} (${locale}) : ${refuses} valeur(s) refusée(s) (identifiant, ordre, texte ou chiffre invalide).`);
    }
  }
  if (elements.length === 0) {
    avertir("des éléments", `aucun élément utilisable pour le bloc ${blocId}`, SECOURS);
    return null;
  }
  return elements;
}
