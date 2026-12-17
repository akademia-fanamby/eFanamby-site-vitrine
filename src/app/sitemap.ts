import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, LIVE_LOCALES } from "@/i18n/config";
import { estIndexable, estPubliee, getPages } from "@/lib/pages";
import { getDisponibles } from "@/lib/pages-libres";
import { PAGES, SITE_URL, type PageKey } from "@/lib/site";

// Pages du plan du site : les six pages principales, dans les langues relues. Les pages juridiques (texte en attente) en sont exclues.
// C'est la liste du code, utilisée telle quelle quand l'API ne répond pas.
const INDEXED: PageKey[] = ["home", "features", "pricing", "references", "contact", "trial"];
const ALL_PAGES = Object.keys(PAGES) as PageKey[];

// Depuis l'étape 10.3, la base décide : une page figure dans le plan du site si elle est publiée ET indexable (T page : statut
// « publié », case « indexable » cochée). Publication et indexation ne dépendent pas de la langue : on lit celles de la langue source.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = await getPages(DEFAULT_LOCALE);
  const retenues = pages ? ALL_PAGES.filter((page) => estPubliee(pages, page) && estIndexable(pages, page)) : INDEXED;
  const duCode = retenues.flatMap((page) =>
    LIVE_LOCALES.map((lang) => ({
      url: `${SITE_URL}/${lang}${PAGES[page]}`,
      changeFrequency: "monthly" as const,
      priority: page === "home" ? 1 : 0.7,
      alternates: { languages: Object.fromEntries(LIVE_LOCALES.map((l) => [l, `${SITE_URL}/${l}${PAGES[page]}`])) },
    })),
  );

  // Étape 15.3 : les pages libres publiées ET indexables, dans les seules langues relues où elles existent (titre et sections rédigés).
  // Elles viennent après les pages du code ; une page libre qui n'existe pas dans une langue n'y a pas d'adresse dans le plan du site.
  const parLangue = await Promise.all(LIVE_LOCALES.map((l) => getDisponibles(l)));
  const cles = [...new Set(parLangue.flatMap((m) => [...m.values()].filter((p) => p.indexable).map((p) => p.cle)))].sort();
  const libres = cles.flatMap((cle) => {
    const langues = LIVE_LOCALES.filter((_, i) => parLangue[i].get(cle)?.indexable);
    // L'adresse est la même dans toutes les langues ; on la lit dans la première langue où la page existe.
    const slug = parLangue[LIVE_LOCALES.indexOf(langues[0])].get(cle)!.slug;
    return langues.map((lang) => ({
      url: `${SITE_URL}/${lang}${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
      alternates: { languages: Object.fromEntries(langues.map((l) => [l, `${SITE_URL}/${l}${slug}`])) },
    }));
  });
  return [...duCode, ...libres];
}
