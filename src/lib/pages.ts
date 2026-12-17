import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { avertir, lireVue } from "./api-vue";
import { lirePartage, type ImagePartage } from "./medias";
import { PAGES, type PageKey } from "./site";

// Pages du site (étape 10.3) : quelles pages sont publiées, lesquelles les moteurs de recherche peuvent indexer, et le titre et la
// description pour les moteurs de recherche.
//
// - Tout vient de l'API du back-office (vue v_page, via POST /vpages/search) : T page (statut, case « indexable ») et T contenu (les
//   textes de titre et de description).
// - L'ADRESSE d'une page reste décidée par le code du site (lib/site.ts, PAGES), comme pour le menu : une page est désignée par sa clé
//   (« pricing »), jamais par une adresse saisie à la main. Si la colonne « slug » de T page est modifiée, le site garde son adresse et
//   le signale une fois dans ses journaux (changer une adresse suppose de déplacer le dossier de la page dans le code).
// - Page « publiée » = présente dans v_page. Une page en brouillon ou archivée y est absente : le site répond alors 404 pour cette page
//   (et le menu et le plan du site l'oublient aussi). L'ACCUEIL fait exception : le site ne reste jamais sans page d'accueil.
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal ou ne contient aucune page, TOUTES les
//   pages restent affichées avec les titres et les réglages du code (les pages juridiques non indexables comme avant).
// - Chaque valeur est vérifiée avant d'être utilisée (clé connue, booléen, texte de longueur raisonnable) : une valeur refusée est
//   remplacée par celle du code, sans jamais être écrite dans les journaux.

export type PageInfo = {
  cle: PageKey;
  /** true = les moteurs de recherche peuvent indexer la page (et elle figure dans le plan du site). */
  indexable: boolean;
  /** Titre pour les moteurs de recherche dans la langue demandée ; null = on garde celui des fichiers de langue. */
  titre: string | null;
  description: string | null;
  /** L'image de partage choisie dans le back-office (étape 14.3), si elle existe et est utilisable ; absente sinon (l'Accueil sert de repli). */
  partage?: ImagePartage;
};

/** Les pages publiées, par clé. null = l'API n'a rien donné d'utilisable : le site garde ses réglages (toutes les pages affichées). */
export type Pages = Map<PageKey, PageInfo>;

/** Pages que le site ne laisse pas indexer tant que la base ne dit rien d'autre (leur texte juridique est en attente de relecture). */
export const NON_INDEXABLES_PAR_DEFAUT: readonly PageKey[] = ["legal", "terms", "privacy"];

const MAX_PAGES = 100;
const MAX_TITRE = 200;
const MAX_DESCRIPTION = 500;

function isPageKey(value: unknown): value is PageKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PAGES, value);
}

function texte(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  // Les retours à la ligne, tabulations et espaces multiples n'ont pas leur place dans un titre ou une description de moteur de
  // recherche. L'espace insécable (celle d'avant « ? » ou « : » en français) est conservée telle quelle.
  const clean = value.replace(/[\u0000-\u0020]+/g, " ").trim();
  return clean.length > 0 && clean.length <= max ? clean : null;
}

/** Ce que le site retient d'une page quand l'API n'en dit rien : indexable sauf les pages juridiques. */
export function indexableParDefaut(cle: PageKey): boolean {
  return !NON_INDEXABLES_PAR_DEFAUT.includes(cle);
}

/** Construit la liste des pages publiées à partir des lignes de l'API (la langue demandée). Les lignes inutilisables sont ignorées. */
export function buildPages(locale: Locale, rows: unknown[]): { pages: Pages; refusees: string[]; adresses: string[] } {
  const pages: Pages = new Map();
  const refusees: string[] = [];
  const adresses: string[] = [];
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { cle?: unknown; langue?: unknown; slug?: unknown; indexable?: unknown; seoTitre?: unknown; seoDescription?: unknown; partageFichier?: unknown; partageLargeur?: unknown; partageHauteur?: unknown };
    // Si l'API ignorait le filtre de langue, on ne garde que la bonne.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (!isPageKey(r.cle)) continue;
    if (pages.has(r.cle)) continue;
    // L'adresse de la base (« / » pour l'accueil) doit être celle du code : sinon on le signale, le site garde la sienne.
    if (typeof r.slug === "string" && r.slug !== (PAGES[r.cle] || "/")) adresses.push(r.cle);
    // Une valeur « indexable » qui n'est pas vrai/faux est refusée : on prend le réglage du code pour cette page.
    let indexable = indexableParDefaut(r.cle);
    if (typeof r.indexable === "boolean") indexable = r.indexable;
    else refusees.push(`${r.cle} (indexable)`);
    const partage = lirePartage(r);
    pages.set(r.cle, {
      cle: r.cle,
      indexable,
      titre: texte(r.seoTitre, MAX_TITRE),
      description: texte(r.seoDescription, MAX_DESCRIPTION),
      ...(partage ? { partage } : {}),
    });
  }
  return { pages, refusees, adresses };
}

const SECOURS = "toutes les pages restent affichées avec les réglages du code";
const warnOnce = (raison: string) => avertir("des pages", raison, SECOURS);

/** Les lignes de v_page dans la langue demandée. null = échec ou aucune page (le site garde alors ses réglages). */
const fetchRows = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/vpages/search",
    corps: { langue: locale },
    taille: MAX_PAGES,
    nom: "des pages",
    secours: SECOURS,
    vide: "aucune page publiée dans la base",
    unite: "pages",
  }),
);

/** Les lignes brutes de v_page dans la langue (partagées avec lib/pages-libres.ts : une seule lecture par langue et par requête). */
export const lignesDePages = fetchRows;

const reported = new Set<Locale>();
const refuseesSignalees = new Set<string>();
const adressesSignalees = new Set<string>();

/** Les pages publiées de la langue, ou null si l'API ne répond pas avec au moins une page utilisable. */
export async function getPages(locale: Locale): Promise<Pages | null> {
  const rows = await fetchRows(locale);
  if (!rows) return null;
  const { pages, refusees, adresses } = buildPages(locale, rows);
  if (pages.size === 0) {
    warnOnce("aucune page utilisable");
    return null;
  }
  for (const r of refusees) {
    if (refuseesSignalees.has(r)) continue;
    refuseesSignalees.add(r);
    console.warn(`[e-Fanamby] pages : la valeur de ${r} est invalide : celle du code est utilisée.`);
  }
  for (const cle of adresses) {
    if (adressesSignalees.has(cle)) continue;
    adressesSignalees.add(cle);
    console.warn(`[e-Fanamby] pages : l'adresse de la page ${cle} a été modifiée dans la base, mais l'adresse du site reste celle du code.`);
  }
  if (!reported.has(locale)) {
    reported.add(locale);
    const indexables = [...pages.values()].filter((p) => p.indexable).length;
    console.info(`[e-Fanamby] pages de l'API (${locale}) : ${pages.size} publiées, ${indexables} indexables.`);
  }
  return pages;
}

/**
 * Faut-il montrer cette page ? Oui si l'API ne dit rien (null) ou si la page est publiée. Non si l'API répond et que la page n'y est pas
 * (brouillon, archivée ou retirée). L'accueil est toujours montré.
 */
export function estPubliee(pages: Pages | null, cle: PageKey): boolean {
  if (pages === null || cle === "home") return true;
  return pages.has(cle);
}

/** La page peut-elle être indexée ? Le réglage de la base si l'API répond avec cette page, sinon celui du code. */
export function estIndexable(pages: Pages | null, cle: PageKey): boolean {
  return pages?.get(cle)?.indexable ?? indexableParDefaut(cle);
}
