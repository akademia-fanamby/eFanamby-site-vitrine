import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { lireVue } from "./api-vue";
import type { BlocLu } from "./blocs";
import { safeExternal } from "./liens";
import { estPubliee, getPages, type Pages } from "./pages";
import { adresseLibreValide, getLiensLibres } from "./pages-libres";
import { path } from "./paths";
import { PAGES, type PageKey } from "./site";

// Boutons et liens d'appel à l'action des pages (étape 10.4.4) : « Essai gratuit », « Voir une démo », « Voir nos références »,
// « Nous contacter »… Chacun est une ligne de T bouton (rattachée à un bloc de la page) avec son libellé (un texte de T contenu), son
// adresse, son style (plein, contour, violet, menthe, violet_degrade, lien) et son icône.
//
// - Tout vient de l'API du back-office (vue v_bouton, via POST /vboutons/search) : seuls les boutons des blocs PUBLIÉS des pages
//   PUBLIÉES y figurent, une ligne par bouton et par langue. Une seule requête par langue : les boutons de toutes les pages ;
//   chaque page retient ceux de SON bloc (par l'identifiant du bloc, voir lib/blocs.ts).
// - L'adresse d'un bouton vers une page du site s'écrit SANS la langue (« /tarifs », « /essai-gratuit?formule=demo »,
//   « /references#faq ») : le site la complète (« /fr/tarifs »). Elle doit être exactement l'adresse d'une page du code (lib/site.ts,
//   PAGES) : ailleurs, ou avec une langue, elle est refusée. Une adresse vers un autre site commence par https:// (ou mailto:).
//   Un bouton qui pointe vers une page non publiée (brouillon, archivée) n'est pas affiché : le visiteur ne tombe jamais sur une erreur.
// - Masquer un bouton = supprimer sa ligne de T bouton. Une page qui lit les boutons de son bloc et n'en trouve aucun n'en affiche
//   pas. Mais si l'API ne répond pas, si le bloc de la page est absent ou en brouillon, ou si TOUS les boutons du bloc sont
//   inutilisables, la page garde ses boutons du code (les fichiers de langue), comme avant.
// - Chaque valeur est vérifiée avant d'être utilisée (identifiants entiers, libellé de taille raisonnable, adresse sûre, style et icône
//   connus) ; une ligne refusée est ignorée, et son motif est signalé une fois (le numéro du bouton, jamais son contenu).

export const STYLES = ["plein", "contour", "violet", "menthe", "violet_degrade", "lien"] as const;
export type StyleBouton = (typeof STYLES)[number];

export const ICONES = ["arrow-box", "play", "arrow-right"] as const;
export type IconeBouton = (typeof ICONES)[number];

/** Un bouton prêt à afficher. */
export type BoutonLu = {
  /** Pour la clé React : « 12 » pour un bouton de la base, « code-0 » pour un bouton du code. */
  cle: string;
  ordre: number;
  libelle: string;
  /** Adresse complète : « /fr/tarifs#faq », « https://… », « mailto:… ». */
  href: string;
  /** true = autre site (s'ouvre dans un nouvel onglet). */
  externe: boolean;
  style: StyleBouton;
  icone: IconeBouton | null;
};

const MAX_BOUTONS = 500;
const MAX_LIBELLE = 80;
const MAX_LIEN = 300;
/** Une adresse de requête : « ?formule=demo ». Seulement des caractères sans danger. */
const REQUETE = /^\?[A-Za-z0-9_.~%=&+-]*$/;
/** Une ancre : « #faq ». */
const ANCRE = /^#[A-Za-z0-9_-]+$/;

const STYLES_CONNUS: readonly string[] = STYLES;
const ICONES_CONNUES: readonly string[] = ICONES;

/** Un bouton du code (celui d'avant l'étape 10.4.4), qui sert de secours quand l'API ne répond pas. */
export function boutonDuCode(cle: string, libelle: string, href: string, style: StyleBouton, icone: IconeBouton | null = null): BoutonLu {
  return { cle: `code-${cle}`, ordre: 0, libelle, href, externe: false, style, icone };
}

function cleDePage(chemin: string): PageKey | null {
  if (chemin === "/") return "home";
  for (const cle of Object.keys(PAGES) as PageKey[]) {
    if (cle !== "home" && PAGES[cle] === chemin) return cle;
  }
  return null;
}

/**
 * L'adresse complète d'un bouton, « cachee » si elle pointe vers une page non publiée, ou null si elle est refusée.
 * « /tarifs » devient « /fr/tarifs » ; « /essai-gratuit?formule=demo » et « /references#faq » gardent leur requête et leur ancre.
 * « libres » (étape 15.3) : les pages libres publiées, par adresse (« /partenaires »), avec « true » quand la page existe dans la langue
 * (lib/pages-libres.ts). Un bouton vers une page libre absente de la langue est caché ; vers une adresse inconnue, il est refusé. Sans ce
 * paramètre, seules les 9 pages du code sont reconnues (comme avant l'étape 15.3).
 */
export function resoudreLien(
  locale: Locale,
  lien: unknown,
  pages: Pages | null,
  libres?: ReadonlyMap<string, boolean>,
): { href: string; externe: boolean } | "cachee" | null {
  if (typeof lien !== "string") return null;
  const v = lien.trim();
  if (v === "" || v.length > MAX_LIEN) return null;
  if (!v.startsWith("/")) {
    const url = safeExternal(v);
    return url ? { href: url, externe: true } : null;
  }
  // Une adresse du site : « //autre-site.com » (même protocole) et les barres obliques inverses sont refusées.
  if (v.startsWith("//") || v.includes("\\")) return null;
  let reste = v;
  let ancre = "";
  const h = reste.indexOf("#");
  if (h >= 0) {
    ancre = reste.slice(h);
    reste = reste.slice(0, h);
  }
  let requete = "";
  const q = reste.indexOf("?");
  if (q >= 0) {
    requete = reste.slice(q);
    reste = reste.slice(0, q);
  }
  if (ancre !== "" && !ANCRE.test(ancre)) return null;
  if (requete !== "" && !REQUETE.test(requete)) return null;
  const chemin = reste.length > 1 ? reste.replace(/\/+$/, "") : reste;
  const cle = cleDePage(chemin);
  if (cle === null) {
    const dispo = libres?.get(chemin);
    if (dispo === undefined) return null;
    return dispo ? { href: `/${locale}${chemin}${requete}${ancre}`, externe: false } : "cachee";
  }
  if (!estPubliee(pages, cle)) return "cachee";
  return { href: `${path(locale, cle)}${requete}${ancre}`, externe: false };
}

/** Vrai si l'adresse d'un bouton a la forme d'une page libre (« /partenaires », avec ou sans requête ni ancre) qui n'est pas l'une des 9 pages du code. */
export function viseUnePageLibre(lien: unknown): boolean {
  if (typeof lien !== "string") return false;
  let chemin = lien.trim();
  if (!chemin.startsWith("/") || chemin.startsWith("//")) return false;
  chemin = chemin.split("#")[0].split("?")[0];
  if (chemin.length > 1) chemin = chemin.replace(/\/+$/, "");
  return cleDePage(chemin) === null && adresseLibreValide(chemin);
}

export type ResultatBoutons = {
  boutons: BoutonLu[];
  /** Les lignes refusées : « 12 (lien) » (numéro du bouton et motif), sans jamais citer le contenu. */
  refuses: string[];
  /** Nombre de lignes du bloc dans cette langue (acceptées, refusées ou cachées). */
  vus: number;
  /** Nombre de boutons non affichés parce que leur page est non publiée. */
  caches: number;
};

/** Les boutons d'un bloc dans la langue demandée, triés par ordre. Les lignes inutilisables sont ignorées (et listées). */
export function buildBoutons(locale: Locale, blocId: number, rows: unknown[], pages: Pages | null, libres?: ReadonlyMap<string, boolean>): ResultatBoutons {
  const boutons: BoutonLu[] = [];
  const refuses: string[] = [];
  let vus = 0;
  let caches = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; blocId?: unknown; ordre?: unknown; langue?: unknown; libelle?: unknown; lien?: unknown; style?: unknown; icone?: unknown };
    // Si l'API ignorait un filtre, on ne garde que la bonne langue et le bon bloc.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.blocId !== "number" || r.blocId !== blocId) continue;
    vus++;
    if (typeof r.id !== "number" || !Number.isSafeInteger(r.id) || typeof r.ordre !== "number" || !Number.isSafeInteger(r.ordre)) {
      refuses.push(`${typeof r.id === "number" ? r.id : "?"} (identifiant ou ordre)`);
      continue;
    }
    // Un libellé non traduit dans cette langue arrive vide : le bouton n'a rien à dire, on ne l'affiche pas.
    const libelle = typeof r.libelle === "string" ? r.libelle.trim() : "";
    if (libelle === "" || libelle.length > MAX_LIBELLE) {
      refuses.push(`${r.id} (libellé ${libelle === "" ? "vide dans cette langue" : "trop long"})`);
      continue;
    }
    const adresse = resoudreLien(locale, r.lien, pages, libres);
    if (adresse === "cachee") {
      caches++;
      continue;
    }
    if (adresse === null) {
      refuses.push(`${r.id} (adresse)`);
      continue;
    }
    // Un style ou une icône inconnus (ajoutés dans la base mais pas dans le code) ne cachent pas le bouton : style « plein », sans icône.
    let style: StyleBouton = "plein";
    if (typeof r.style === "string" && STYLES_CONNUS.includes(r.style)) style = r.style as StyleBouton;
    else refuses.push(`${r.id} (style inconnu : « plein » utilisé)`);
    let icone: IconeBouton | null = null;
    if (typeof r.icone === "string" && r.icone.trim() !== "") {
      if (ICONES_CONNUES.includes(r.icone)) icone = r.icone as IconeBouton;
      else refuses.push(`${r.id} (icône inconnue : aucune utilisée)`);
    }
    boutons.push({ cle: String(r.id), ordre: r.ordre, libelle, href: adresse.href, externe: adresse.externe, style, icone });
  }
  boutons.sort((a, b) => a.ordre - b.ordre || Number(a.cle) - Number(b.cle));
  return { boutons, refuses, vus, caches };
}

const SECOURS = "les boutons du code sont utilisés";

/** Les lignes de v_bouton dans une langue (les boutons de toutes les pages). null = échec ou aucun bouton (les pages gardent ceux du code). */
const fetchRows = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/vboutons/search",
    corps: { langue: locale },
    taille: MAX_BOUTONS,
    nom: "des boutons",
    secours: SECOURS,
    vide: "aucun bouton publié dans la base",
    unite: "boutons",
  }),
);

const signales = new Set<string>();

/**
 * Les boutons à afficher pour un bloc de la page.
 * - « bloc » est celui que la page a lu (getBloc) : sans bloc (absent, en brouillon, API éteinte), on rend « secours » (les boutons du code).
 * - Si l'API répond, ce sont les boutons de la base, dans l'ordre : une liste vide veut dire « aucun bouton » (la ligne a été supprimée
 *   exprès), SAUF si le bloc a des lignes et qu'aucune n'est utilisable : on rend alors « secours » plutôt que de retirer l'appel à l'action
 *   à cause d'une faute de frappe.
 */
export async function getBoutons(locale: Locale, bloc: BlocLu | null, secours: readonly BoutonLu[]): Promise<readonly BoutonLu[]> {
  if (!bloc) return secours;
  const rows = await fetchRows(locale);
  if (!rows) return secours;
  const aDesLiensLibres = rows.some((r) => typeof r === "object" && r !== null && (r as { blocId?: unknown }).blocId === bloc.id && viseUnePageLibre((r as { lien?: unknown }).lien));
  // Les pages libres ne sont lues que si un bouton du bloc vise l'une d'elles : sinon, aucune requête de plus qu'avant l'étape 15.3.
  const [pages, libres] = await Promise.all([getPages(locale), aDesLiensLibres ? getLiensLibres(locale) : undefined]);
  const { boutons, refuses, vus, caches } = buildBoutons(locale, bloc.id, rows, pages, libres);
  if (refuses.length > 0) {
    const cle = `${locale}/${bloc.id}/${refuses.join(",")}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] boutons du bloc ${bloc.id} (${locale}) : ${refuses.length} valeur(s) refusée(s) : ${refuses.join(" ; ")}.`);
    }
  }
  if (boutons.length === 0 && caches === 0 && vus > 0) return secours;
  return boutons;
}
