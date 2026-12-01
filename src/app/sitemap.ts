import type { MetadataRoute } from "next";
import { LIVE_LOCALES } from "@/i18n/config";
import { getVitrineContent, usesVitrineBackend } from "@/lib/vitrine-backend";
import { PAGES, SITE_URL, type PageKey } from "@/lib/site";

// Pages à indexer : les six pages principales, dans les langues relues. Les pages juridiques (texte en attente) en sont exclues.
const INDEXED: PageKey[] = ["home", "features", "pricing", "references", "contact", "trial"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (usesVitrineBackend()) {
    const locales = await Promise.all(LIVE_LOCALES.map(async (lang) => ({ lang, content: await getVitrineContent(lang) })));
    return INDEXED.flatMap((key) => {
      const active = locales.filter(({ content }) => content?.pages.some((page) => page.key === key && page.indexable));
      const languages = Object.fromEntries(active.map(({ lang }) => [lang, `${SITE_URL}/${lang}${PAGES[key]}`]));
      return active.map(({ lang }) => ({
        url: languages[lang], changeFrequency: "monthly" as const, priority: key === "home" ? 1 : 0.7,
        alternates: { languages },
      }));
    });
  }
  return INDEXED.flatMap((page) =>
    LIVE_LOCALES.map((lang) => ({
      url: `${SITE_URL}/${lang}${PAGES[page]}`,
      changeFrequency: "monthly" as const,
      priority: page === "home" ? 1 : 0.7,
      alternates: { languages: Object.fromEntries(LIVE_LOCALES.map((l) => [l, `${SITE_URL}/${l}${PAGES[page]}`])) },
    })),
  );
}
