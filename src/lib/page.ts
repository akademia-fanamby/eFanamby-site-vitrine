import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LIVE_LOCALES, LOCALE_INFO, hasLocale, type Locale } from "@/i18n/config";
import { getStaticMessages } from "@/i18n/dictionaries";
import type { Messages } from "@/i18n/types";
import { PAGES, SITE_NAME, type PageKey } from "./site";
import { getVitrineContent, usesVitrineBackend, type VitrineContact } from "./vitrine-backend";

export type PageProps = { params: Promise<{ lang: string }> };

/** Langue et textes de la page (404 si la langue est inconnue). */
export async function loadPage(params: PageProps["params"], page?: PageKey): Promise<{ lang: Locale; t: Messages; contacts?: VitrineContact[] }> {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  if (!usesVitrineBackend()) return { lang, t: await getStaticMessages(lang) };
  const content = await getVitrineContent(lang);
  if (!content || (page && !content.pages.some(({ key }) => key === page))) notFound();
  return { lang, t: content.messages, contacts: content.contacts };
}

/** Titre, description, adresse canonique et alternatives de langue (hreflang : langues relues seulement). */
export async function buildMetadata(params: PageProps["params"], page: PageKey, seo: { title: string; description?: string }): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const content = usesVitrineBackend() ? await getVitrineContent(lang) : null;
  const openLocales = LIVE_LOCALES.filter((locale) => !content || content.languages.some((item) => item.locale === locale && item.open));
  const languages: Record<string, string> = Object.fromEntries(openLocales.map((l) => [l, `/${l}${PAGES[page]}`]));
  if (openLocales.includes("fr")) languages["x-default"] = `/fr${PAGES[page]}`;
  const databasePage = content?.pages.find(({ key }) => key === page);
  const seoTitle = databasePage?.title ?? seo.title;
  const description = databasePage ? databasePage.description ?? undefined : seo.description;
  const title = page === "home" ? { absolute: seoTitle } : seoTitle;
  return {
    title,
    description,
    robots: databasePage?.indexable === false ? { index: false, follow: false } : undefined,
    alternates: { canonical: `/${lang}${PAGES[page]}`, languages },
    // Une page qui définit « openGraph » remplace celui du layout : on répète donc le nom du site, la langue et le type.
    openGraph: { title: seoTitle, description, url: `/${lang}${PAGES[page]}`, siteName: SITE_NAME, locale: LOCALE_INFO[lang].ogLocale, type: "website" },
  };
}
