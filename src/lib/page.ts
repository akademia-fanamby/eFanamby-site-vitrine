import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LIVE_LOCALES, LOCALE_INFO, hasLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import type { Messages } from "@/i18n/types";
import { estIndexable, estPubliee, getPages } from "./pages";
import type { ImagePartage } from "./medias";
import { getDisponibles, type PageLibreDisponible } from "./pages-libres";
import { PAGES, SITE_NAME, type PageKey } from "./site";

export type PageProps = { params: Promise<{ lang: string }> };

/**
 * L'image de partage d'une page (étape 14.3) : celle qui s'affiche dans WhatsApp, LinkedIn, Facebook… quand on colle l'adresse. Sans image
 * (ou sans réponse de l'API), la balise est simplement absente. « src » est un chemin du site (« /medias/… » ou « /images/… ») : Next le
 * rend absolu avec « metadataBase » (l'adresse publique du site).
 */
export function metadonneesPartage(
  image: ImagePartage | undefined,
  titre: string,
  description: string | undefined,
): { images?: { url: string; width: number; height: number }[]; twitter?: Metadata["twitter"] } {
  if (!image) return {};
  return {
    images: [{ url: image.src, width: image.width, height: image.height }],
    twitter: { card: "summary_large_image", title: titre, description, images: [image.src] },
  };
}

/**
 * Langue et textes de la page. 404 si la langue est inconnue et, depuis l'étape 10.3, si la base dit que cette page n'est pas publiée
 * (brouillon, archivée, retirée) : voir lib/pages.ts. Sans réponse de l'API, la page est affichée comme avant.
 */
export async function loadPage(params: PageProps["params"], page: PageKey): Promise<{ lang: Locale; t: Messages }> {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  if (!estPubliee(await getPages(lang), page)) notFound();
  return { lang, t: await getMessages(lang) };
}

/**
 * Titre, description, adresse canonique et alternatives de langue (hreflang : langues relues seulement).
 * Depuis l'étape 10.3, le titre et la description de la base remplacent ceux des fichiers de langue quand ils existent, et une page
 * non indexable (T page, case « indexable » décochée) reçoit « noindex » : seo = le secours du code.
 */
export async function buildMetadata(params: PageProps["params"], page: PageKey, seo: { title: string; description?: string }): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const pages = await getPages(lang);
  const info = pages?.get(page);
  const seoTitle = info?.titre ?? seo.title;
  const seoDescription = info?.description ?? seo.description;
  const languages: Record<string, string> = Object.fromEntries(LIVE_LOCALES.map((l) => [l, `/${l}${PAGES[page]}`]));
  languages["x-default"] = `/fr${PAGES[page]}`;
  const title = page === "home" ? { absolute: seoTitle } : seoTitle;
  // Image de partage : celle de la page, sinon celle de l'Accueil, sinon aucune (étape 14.3).
  const partage = metadonneesPartage(info?.partage ?? pages?.get("home")?.partage, seoTitle, seoDescription);
  return {
    title,
    description: seoDescription,
    alternates: { canonical: `/${lang}${PAGES[page]}`, languages },
    // Page non indexable : les moteurs ne l'indexent pas mais suivent ses liens (comme les pages juridiques d'avant l'étape 10.3).
    ...(estIndexable(pages, page) ? {} : { robots: { index: false, follow: true } }),
    // Une page qui définit « openGraph » remplace celui du layout : on répète donc le nom du site, la langue et le type.
    openGraph: { title: seoTitle, description: seoDescription, url: `/${lang}${PAGES[page]}`, siteName: SITE_NAME, locale: LOCALE_INFO[lang].ogLocale, type: "website", ...(partage.images ? { images: partage.images } : {}) },
    ...(partage.twitter ? { twitter: partage.twitter } : {}),
  };
}

/**
 * Titre, description, adresse canonique et alternatives de langue d'une page libre (étape 15.3). « langues » : les langues relues où la
 * page existe (une page libre n'est pas toujours rédigée partout : on n'annonce aux moteurs que les langues où elle existe).
 * « x-default » : le français quand la page y existe, sinon la première langue où elle existe. Une page non indexable reçoit « noindex ».
 */
export function metadataLibre(lang: Locale, page: PageLibreDisponible, langues: readonly Locale[], partageAccueil?: ImagePartage): Metadata {
  const adresse = `/${lang}${page.slug}`;
  const languages: Record<string, string> = Object.fromEntries(langues.map((l) => [l, `/${l}${page.slug}`]));
  const parDefaut = langues.includes("fr") ? "fr" : langues[0];
  if (parDefaut) languages["x-default"] = `/${parDefaut}${page.slug}`;
  const description = page.description ?? undefined;
  // Image de partage : celle de la page, sinon celle de l'Accueil (« partageAccueil »), sinon aucune (étape 14.3).
  const partage = metadonneesPartage(page.partage ?? partageAccueil, page.titre, description);
  return {
    title: page.titre,
    description,
    alternates: { canonical: adresse, languages },
    ...(page.indexable ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title: page.titre, description, url: adresse, siteName: SITE_NAME, locale: LOCALE_INFO[lang].ogLocale, type: "website", ...(partage.images ? { images: partage.images } : {}) },
    ...(partage.twitter ? { twitter: partage.twitter } : {}),
  };
}

/** Les langues relues dans lesquelles la page libre existe. */
export async function languesDeLaPageLibre(cle: string): Promise<Locale[]> {
  const parLangue = await Promise.all(LIVE_LOCALES.map((l) => getDisponibles(l)));
  return LIVE_LOCALES.filter((_, i) => parLangue[i].has(cle));
}
