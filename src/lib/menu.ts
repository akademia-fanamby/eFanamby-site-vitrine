import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/types";
import { avertir, lireVue } from "./api-vue";
import { safeExternal } from "./liens";
import { getDisponibles, type PageLibreDisponible } from "./pages-libres";
import { path } from "./paths";
import { NAV_KEYS, PAGES, type PageKey } from "./site";

// Menu du site (étape 10.1) : les liens de l'en-tête, le bouton « Essai gratuit », les liens du pied de page et les liens légaux.
//
// - Ils viennent de l'API du back-office (vue v_menu, via POST /vmenus/search) : on y choisit quelles pages, dans quel ordre,
//   avec quel libellé, et si un lien est visible.
// - L'ADRESSE d'une page, elle, reste décidée par le code du site (lib/site.ts, PAGES) : le menu désigne une page par sa clé
//   (« pricing »), jamais par une adresse saisie à la main. Un lien vers une page qui n'existe pas dans le code est ignoré.
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal ou ne contient aucun lien, on garde
//   le menu d'avant (celui du code, avec les textes des fichiers de langue).
// - Même règle de cache que les textes : EFANAMBY_API_REVALIDATE (défaut 60 s en production, 0 en développement).

export type MenuLink = { href: string; label: string; external: boolean };
export type Menu = { header: MenuLink[]; button: MenuLink | null; footer: MenuLink[]; legal: MenuLink[] };

/** Les emplacements de la base (table t_emplacement) que le site utilise pour le menu. */
const EMPLACEMENT = { header: "entete", button: "entete_bouton", footer: "pied", legal: "pied_legal" } as const;

const FOOTER_KEYS: readonly PageKey[] = ["features", "pricing", "references", "contact"];
const LEGAL_KEYS: readonly PageKey[] = ["legal", "terms", "privacy"];
const MAX_LIENS = 200;

/** Libellé d'une page dans la langue, tel que le site le lit dans ses fichiers de langue (secours). */
function labelOf(t: Messages, key: PageKey): string {
  const labels: Record<PageKey, string> = {
    home: t.nav.home,
    features: t.nav.features,
    pricing: t.nav.pricing,
    references: t.nav.references,
    contact: t.nav.contact,
    trial: t.common.trial,
    legal: t.footer.legal,
    terms: t.footer.terms,
    privacy: t.footer.privacy,
  };
  return labels[key];
}

function internal(locale: Locale, t: Messages, key: PageKey, label?: string): MenuLink {
  return { href: path(locale, key), label: label || labelOf(t, key), external: false };
}

/** Le menu d'avant l'étape 10.1 : celui du code. Sert de secours quand l'API ne répond pas. */
export function defaultMenu(locale: Locale, t: Messages): Menu {
  return {
    header: NAV_KEYS.map((key) => internal(locale, t, key)),
    button: internal(locale, t, "trial"),
    footer: FOOTER_KEYS.map((key) => internal(locale, t, key)),
    legal: LEGAL_KEYS.map((key) => internal(locale, t, key)),
  };
}

function isPageKey(value: unknown): value is PageKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(PAGES, value);
}

/** Vrai si une ligne du menu vise une page qui n'est pas l'une des 9 du code (donc une page libre, ou une ligne à ignorer). */
export function aDesPagesLibres(rows: readonly unknown[]): boolean {
  return rows.some((row) => {
    const cle = typeof row === "object" && row !== null ? (row as { pageCle?: unknown }).pageCle : undefined;
    return typeof cle === "string" && !isPageKey(cle);
  });
}

/**
 * Construit le menu à partir des lignes de l'API (la langue demandée). Les lignes inutilisables sont ignorées.
 * « libres » (étape 15.3) : les pages libres qui existent dans la langue, par clé (lib/pages-libres.ts). Un lien vers une page libre n'est
 * gardé que si elle y figure : une page libre sans titre ou sans section dans la langue disparaît du menu de cette langue. Sans ce
 * paramètre, les liens vers des pages libres sont ignorés (comme avant l'étape 15.3).
 */
export function buildMenu(locale: Locale, t: Messages, rows: unknown[], libres?: ReadonlyMap<string, PageLibreDisponible>): Menu {
  const groups = new Map<string, { ordre: number; link: MenuLink }[]>();
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { emplacement?: unknown; ordre?: unknown; langue?: unknown; libelle?: unknown; pageCle?: unknown; lienExterne?: unknown };
    // Si l'API ignorait le filtre de langue, on ne garde que la bonne.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.emplacement !== "string" || !(Object.values(EMPLACEMENT) as string[]).includes(r.emplacement)) continue;
    const libelle = typeof r.libelle === "string" ? r.libelle.trim() : "";
    let link: MenuLink | null = null;
    if (isPageKey(r.pageCle)) {
      link = internal(locale, t, r.pageCle, libelle);
    } else if (typeof r.pageCle === "string" && libres?.has(r.pageCle)) {
      const libre = libres.get(r.pageCle)!;
      // Sans libellé dans cette langue, le titre de la page (celui des moteurs de recherche) sert de libellé.
      link = { href: `/${locale}${libre.slug}`, label: libelle || libre.titre, external: false };
    } else {
      const url = safeExternal(r.lienExterne);
      // Un lien vers un autre site n'a pas de libellé de secours : sans libellé, on l'ignore.
      if (url && libelle) link = { href: url, label: libelle, external: true };
    }
    if (!link) continue;
    const ordre = typeof r.ordre === "number" && Number.isFinite(r.ordre) ? r.ordre : 0;
    const list = groups.get(r.emplacement) ?? [];
    list.push({ ordre, link });
    groups.set(r.emplacement, list);
  }
  const links = (emplacement: string): MenuLink[] =>
    (groups.get(emplacement) ?? []).sort((a, b) => a.ordre - b.ordre).map((x) => x.link);
  return {
    header: links(EMPLACEMENT.header),
    button: links(EMPLACEMENT.button)[0] ?? null,
    footer: links(EMPLACEMENT.footer),
    legal: links(EMPLACEMENT.legal),
  };
}

const SECOURS = "le menu du code est utilisé";
const warnOnce = (raison: string) => avertir("du menu", raison, SECOURS);

/** Les lignes du menu dans la langue demandée. null = échec ou aucun lien (le menu du code sert alors). */
const fetchRows = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/vmenus/search",
    corps: { langue: locale },
    taille: MAX_LIENS,
    nom: "du menu",
    secours: SECOURS,
    vide: "aucun lien de menu dans la base",
    unite: "liens",
  }),
);

const reported = new Set<Locale>();

/** Le menu de la langue : celui de l'API si elle répond avec au moins un lien utilisable, sinon celui du code. */
export async function getMenu(locale: Locale, t: Messages): Promise<Menu> {
  const rows = await fetchRows(locale);
  if (!rows) return defaultMenu(locale, t);
  // Les pages libres ne sont lues que si le menu a un lien vers l'une d'elles : sans cela, le menu coûte une seule requête, comme avant l'étape 15.3.
  const libres = aDesPagesLibres(rows) ? await getDisponibles(locale) : undefined;
  const menu = buildMenu(locale, t, rows, libres);
  const total = menu.header.length + (menu.button ? 1 : 0) + menu.footer.length + menu.legal.length;
  // Des lignes reçues mais aucune utilisable : le menu de l'API est inutilisable, on ne laisse pas le site sans navigation.
  if (total === 0) {
    warnOnce("aucun lien utilisable");
    return defaultMenu(locale, t);
  }
  if (!reported.has(locale)) {
    reported.add(locale);
    console.info(`[e-Fanamby] menu de l'API (${locale}) : ${total} liens.`);
  }
  return menu;
}
