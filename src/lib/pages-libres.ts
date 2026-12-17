import "server-only";
import { cache } from "react";
import { LOCALES, isOpen, type Locale } from "@/i18n/config";
import { lireVue } from "./api-vue";
import { buildBlocs, type BlocLu } from "./blocs";
import { getDetails } from "./details";
import { getElements } from "./elements";
import { lirePartage, type ImagePartage } from "./medias";
import { lignesDePages } from "./pages";
import { PAGES } from "./site";
import { parseTexteRiche } from "./texte-riche";

// Pages libres (étape 15.3) : les pages créées dans le back-office (écran « Pages du site » → « Nouvelle page »), en plus des 9 pages
// dessinées dans le code du site (lib/site.ts, PAGES). Une page libre a une clé (« partenaires »), une adresse d'un seul niveau
// (« /partenaires »), un titre et une description pour les moteurs de recherche, puis des SECTIONS (blocs) dont l'ordre et la présence
// se décident dans le back-office : un bandeau, un texte libre, des cartes, des chiffres, une FAQ, un appel à l'action.
//
// - Tout vient de l'API du back-office : la vue v_page (les pages publiées, une ligne par langue) et la vue v_bloc (les sections
//   publiées d'une page publiée), puis v_element, v_element_detail et v_bouton pour le contenu des sections.
// - Une page libre n'a PAS de texte de secours dans le code : sans réponse de l'API, elle n'existe pas (404). Ce n'est pas un
//   blocage : les 9 pages du code, elles, continuent de s'afficher avec leurs textes du code (lib/pages.ts, lib/blocs.ts).
// - Une page libre existe dans une LANGUE seulement si son titre pour les moteurs de recherche y est rédigé ET si au moins une de ses
//   sections publiées y a son texte principal (décision du 16/12/2026). Sinon : 404 dans cette langue, et la page est oubliée du menu,
//   du plan du site et du sélecteur de langue (qui mène alors à l'accueil de la langue choisie).
// - Chaque valeur est vérifiée avant d'être utilisée (clé, adresse, booléen, texte de longueur raisonnable) : une ligne refusée est
//   ignorée, et son motif est signalé une fois, sans jamais citer son contenu.

export type PageLibre = {
  /** La clé de la page (t_type_page.code) : « partenaires ». Jamais l'une des 9 clés du code. */
  cle: string;
  /** L'adresse, avec « / » devant et un seul niveau : « /partenaires ». */
  slug: string;
  /** true = les moteurs de recherche peuvent indexer la page (et elle figure dans le plan du site). */
  indexable: boolean;
  /** Titre pour les moteurs de recherche dans la langue demandée ; null = non rédigé dans cette langue. */
  titre: string | null;
  description: string | null;
  /** L'image de partage choisie dans le back-office (étape 14.3), si elle existe et est utilisable ; absente sinon (l'Accueil sert de repli). */
  partage?: ImagePartage;
};

const MAX_TITRE = 200;
const MAX_DESCRIPTION = 500;
const MAX_ADRESSE = 60;
const MIN_ADRESSE = 3;

// Les mêmes formes que le back-office et l'API (PagesLibres, DefaultCreationPageService) : une clé en minuscules avec « _ », une adresse
// en minuscules avec « - », un seul niveau.
const CLE = /^[a-z][a-z0-9_]{1,29}$/;
const ADRESSE = /^\/[a-z0-9]+(-[a-z0-9]+)*$/;

/** Les adresses qu'une page libre ne peut pas prendre : celles des 9 pages du code, les langues du site et quelques mots que le site réserve. */
export const ADRESSES_RESERVEES: readonly string[] = [
  ...Object.values(PAGES).filter((a) => a !== ""),
  ...LOCALES.map((l) => `/${l}`),
  "/api",
  "/admin",
  "/images",
  "/logo",
];

/** Vrai pour l'une des 9 clés des pages du code. */
export function estCleDuCode(cle: unknown): boolean {
  return typeof cle === "string" && Object.prototype.hasOwnProperty.call(PAGES, cle);
}

/** Une adresse de page libre acceptée : « /partenaires » (un niveau, minuscules, chiffres et « - »), pas une adresse réservée. */
export function adresseLibreValide(slug: unknown): slug is string {
  return typeof slug === "string" && slug.length >= MIN_ADRESSE && slug.length <= MAX_ADRESSE && ADRESSE.test(slug) && !ADRESSES_RESERVEES.includes(slug);
}

function texte(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  // Pas de retour à la ligne, de tabulation ni d'espaces multiples dans un titre ou une description de moteur de recherche. L'espace
  // insécable (celle d'avant « ? » ou « : » en français) est conservée telle quelle.
  const propre = value.replace(/[\p{Cc} ]+/gu, " ").trim();
  return propre.length > 0 && propre.length <= max ? propre : null;
}

/**
 * Construit la liste des pages libres publiées à partir des lignes de v_page (la langue demandée), triée par clé. Les lignes
 * inutilisables sont ignorées (et listées) ; les 9 pages du code n'y figurent jamais. Une page figure ici même quand son titre n'est
 * pas rédigé dans la langue (titre null) : c'est getDisponibles qui décide si elle s'affiche.
 */
export function buildPagesLibres(locale: Locale, rows: unknown[]): { pages: PageLibre[]; refusees: string[] } {
  const pages: PageLibre[] = [];
  const refusees: string[] = [];
  const cles = new Set<string>();
  const adresses = new Set<string>();
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { cle?: unknown; langue?: unknown; slug?: unknown; indexable?: unknown; seoTitre?: unknown; seoDescription?: unknown; partageFichier?: unknown; partageLargeur?: unknown; partageHauteur?: unknown };
    // Si l'API ignorait le filtre de langue, on ne garde que la bonne.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.cle !== "string" || estCleDuCode(r.cle)) continue;
    if (!CLE.test(r.cle)) {
      refusees.push("clé");
      continue;
    }
    if (cles.has(r.cle)) continue;
    if (!adresseLibreValide(r.slug)) {
      refusees.push(`${r.cle} (adresse)`);
      continue;
    }
    if (adresses.has(r.slug)) {
      refusees.push(`${r.cle} (adresse déjà prise)`);
      continue;
    }
    // Une valeur « indexable » qui n'est pas vrai/faux : la page n'est pas indexée (la prudence : on n'indexe jamais sur un doute).
    let indexable = false;
    if (typeof r.indexable === "boolean") indexable = r.indexable;
    else refusees.push(`${r.cle} (indexable)`);
    cles.add(r.cle);
    adresses.add(r.slug);
    const partage = lirePartage(r);
    pages.push({ cle: r.cle, slug: r.slug, indexable, titre: texte(r.seoTitre, MAX_TITRE), description: texte(r.seoDescription, MAX_DESCRIPTION), ...(partage ? { partage } : {}) });
  }
  pages.sort((a, b) => (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
  return { pages, refusees };
}

const signalees = new Set<string>();

/** Les pages libres publiées de la langue (titre rédigé ou non). [] si l'API ne répond pas ou n'en connaît aucune. */
export const getPagesLibres = cache(async (locale: Locale): Promise<PageLibre[]> => {
  const rows = await lignesDePages(locale);
  if (!rows) return [];
  const { pages, refusees } = buildPagesLibres(locale, rows);
  for (const r of refusees) {
    const cle = `${locale}/${r}`;
    if (signalees.has(cle)) continue;
    signalees.add(cle);
    console.warn(`[e-Fanamby] pages libres (${locale}) : ${r} refusée : la page est ignorée.`);
  }
  return pages;
});

// ---------- les sections (blocs) d'une page libre ----------

/**
 * Les familles de sections qu'une page libre accepte (copie de l'API : DefaultCreationBlocService.FAMILLES, et du back-office :
 * utils/sectionsLibres.ts). Un bloc d'un autre type n'est pas affiché.
 */
const TYPES_AFFICHES: readonly string[] = ["hero", "texte_riche", "cartes", "chiffres", "faq", "appel_action"];

/**
 * La section a-t-elle son texte principal dans la langue ? Un texte libre : son texte. Les autres familles : leur titre (un bandeau
 * sans titre, des cartes sans titre n'ont pas de sens). Une section sans ce texte n'est pas affichée dans cette langue.
 */
export function sectionAffichable(b: BlocLu): boolean {
  if (!TYPES_AFFICHES.includes(b.type)) return false;
  if (b.type === "texte_riche") return b.texte !== null && parseTexteRiche(b.texte).length > 0;
  return b.titre !== null;
}

/** Les sections à afficher dans la langue, dans l'ordre du back-office. */
export function sectionsAffichables(blocs: readonly BlocLu[] | null): BlocLu[] {
  return (blocs ?? []).filter(sectionAffichable);
}

const MAX_BLOCS = 500;
const SECOURS_BLOCS = "la page libre est traitée comme absente dans cette langue";

/** Les lignes de v_bloc d'une page libre dans une langue. null = échec ou aucun bloc. */
const lignesDeBlocs = cache((locale: Locale, pageCle: string): Promise<unknown[] | null> =>
  lireVue({
    route: "/vblocs/search",
    corps: { langue: locale, pageCle },
    taille: MAX_BLOCS,
    nom: "des blocs d'une page libre",
    secours: SECOURS_BLOCS,
    vide: "aucun bloc publié pour cette page libre",
    unite: "blocs",
  }),
);

/** Les blocs publiés d'une page libre dans la langue, triés par ordre ; [] si l'API ne répond pas ou n'en a aucun. */
export const getBlocsLibres = cache(async (locale: Locale, pageCle: string): Promise<BlocLu[]> => {
  const rows = await lignesDeBlocs(locale, pageCle);
  if (!rows) return [];
  const { blocs, refuses } = buildBlocs(locale, pageCle, rows);
  if (refuses > 0) {
    const cle = `${locale}/${pageCle}/${refuses}`;
    if (!signalees.has(cle)) {
      signalees.add(cle);
      console.warn(`[e-Fanamby] blocs de la page libre ${pageCle} (${locale}) : ${refuses} valeur(s) refusée(s) (type, ordre ou texte invalide).`);
    }
  }
  return blocs;
});

// ---------- quelles pages libres existent dans la langue ----------

/** Une page libre qui existe dans la langue : son titre est rédigé et elle a au moins une section à afficher. */
export type PageLibreDisponible = Omit<PageLibre, "titre"> & { titre: string };

/**
 * Les pages libres qui existent dans la langue, par clé. Pour chaque page dont le titre est rédigé, on lit ses sections (une requête
 * par page, mise en cache) : une page sans aucune section à afficher dans cette langue est traitée comme absente.
 */
export const getDisponibles = cache(async (locale: Locale): Promise<Map<string, PageLibreDisponible>> => {
  const pages = await getPagesLibres(locale);
  const candidates = pages.filter((p): p is PageLibre & { titre: string } => p.titre !== null);
  const blocs = await Promise.all(candidates.map((p) => getBlocsLibres(locale, p.cle)));
  const disponibles = new Map<string, PageLibreDisponible>();
  candidates.forEach((p, i) => {
    if (sectionsAffichables(blocs[i]).length > 0) disponibles.set(p.cle, p);
  });
  return disponibles;
});

/** Les langues ouvertes dans lesquelles chaque page libre existe : adresse (« /partenaires ») → langues. Sert au sélecteur de langue. */
export async function getLanguesDesPagesLibres(): Promise<Record<string, Locale[]>> {
  const ouvertes = LOCALES.filter(isOpen);
  const parLangue = await Promise.all(ouvertes.map((l) => getDisponibles(l)));
  const res: Record<string, Locale[]> = {};
  ouvertes.forEach((l, i) => {
    for (const p of parLangue[i].values()) (res[p.slug] ??= []).push(l);
  });
  return res;
}

/**
 * Les adresses des pages libres publiées, avec « true » quand la page existe dans la langue. Sert aux boutons : un bouton vers une page
 * libre publiée mais absente dans cette langue n'est pas affiché (le visiteur ne tombe jamais sur une erreur).
 */
export async function getLiensLibres(locale: Locale): Promise<Map<string, boolean>> {
  const [pages, disponibles] = await Promise.all([getPagesLibres(locale), getDisponibles(locale)]);
  return new Map(pages.map((p) => [p.slug, disponibles.has(p.cle)]));
}

// ---------- une page libre, prête à afficher ----------

export type PageLibreLue = { page: PageLibreDisponible; sections: BlocLu[] };

/** La page libre à cette adresse dans cette langue, avec ses sections à afficher, ou null (elle n'existe pas dans cette langue : 404). */
export async function getPageLibre(locale: Locale, slug: string): Promise<PageLibreLue | null> {
  if (!adresseLibreValide(slug)) return null;
  const page = (await getPagesLibres(locale)).find((p) => p.slug === slug);
  if (!page || page.titre === null) return null;
  const sections = sectionsAffichables(await getBlocsLibres(locale, page.cle));
  if (sections.length === 0) return null;
  return { page: { ...page, titre: page.titre }, sections };
}

// ---------- le contenu des sections ----------

export type CarteLibre = { key: number; title: string; text: string; details: string[]; icon: string | null };
export type ChiffreLibre = { valeur: string; titre: string; texte: string | null };
export type QuestionLibre = { q: string; a: string | null };

/** Une section prête à afficher. Les listes (cartes, chiffres, questions) ne sont jamais vides : une section sans rien à montrer est retirée. */
export type SectionLue =
  | { id: number; kind: "bandeau"; titre: string; accent: string | null; texte: string | null }
  | { id: number; kind: "texte"; titre: string | null; texte: string }
  | { id: number; kind: "cartes"; titre: string; accent: string | null; intro: string | null; items: CarteLibre[] }
  | { id: number; kind: "chiffres"; titre: string; items: ChiffreLibre[] }
  | { id: number; kind: "faq"; titre: string; accent: string | null; intro: string | null; items: QuestionLibre[] }
  | { id: number; kind: "appel"; titre: string };

/**
 * Lit le contenu d'une section (ses cartes, chiffres ou questions) dans la langue. null = la section n'a rien à montrer dans cette langue
 * (aucune carte, aucun chiffre, aucune question rédigée) : elle est retirée de la page.
 */
export async function lireSection(locale: Locale, b: BlocLu): Promise<SectionLue | null> {
  const titre = b.titre;
  switch (b.type) {
    case "hero":
      return titre === null ? null : { id: b.id, kind: "bandeau", titre, accent: b.accent, texte: b.texte };
    case "texte_riche":
      return b.texte === null ? null : { id: b.id, kind: "texte", titre, texte: b.texte };
    case "appel_action":
      return titre === null ? null : { id: b.id, kind: "appel", titre };
    case "cartes": {
      if (titre === null) return null;
      const [elements, details] = await Promise.all([getElements(locale, b.id), getDetails(locale, b.id)]);
      // Une carte sans titre dans cette langue (non traduite) n'est pas affichée : une carte vide n'a pas de sens.
      const items = (elements ?? [])
        .filter((e) => e.titre !== null)
        .map((e) => ({ key: e.id, title: e.titre as string, text: e.texte ?? "", details: details?.get(e.id) ?? [], icon: e.icone }));
      return items.length === 0 ? null : { id: b.id, kind: "cartes", titre, accent: b.accent, intro: b.texte, items };
    }
    case "chiffres": {
      if (titre === null) return null;
      const elements = await getElements(locale, b.id);
      // Un élément sans chiffre, ou sans légende dans cette langue, n'est pas affiché.
      const items = (elements ?? [])
        .filter((e) => e.chiffre !== null && e.titre !== null)
        .map((e) => ({ valeur: `${e.chiffre!.prefixe}${e.chiffre!.valeur}${e.chiffre!.suffixe}`, titre: e.titre as string, texte: e.texte }));
      return items.length === 0 ? null : { id: b.id, kind: "chiffres", titre, items };
    }
    case "faq": {
      if (titre === null) return null;
      const elements = await getElements(locale, b.id);
      // Une question sans texte dans cette langue (non traduite) n'est pas affichée.
      const items = (elements ?? []).filter((e) => e.titre !== null).map((e) => ({ q: e.titre as string, a: e.texte }));
      return items.length === 0 ? null : { id: b.id, kind: "faq", titre, accent: b.accent, intro: b.texte, items };
    }
    default:
      return null;
  }
}

/** Lit toutes les sections d'une page libre ; celles qui n'ont rien à montrer dans la langue sont retirées. */
export async function lireSections(locale: Locale, blocs: readonly BlocLu[]): Promise<SectionLue[]> {
  const lues = await Promise.all(blocs.map((b) => lireSection(locale, b)));
  return lues.filter((s): s is SectionLue => s !== null);
}
