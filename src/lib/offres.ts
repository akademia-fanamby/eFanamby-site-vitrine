import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { avertir, lireVue } from "./api-vue";
import { getBloc } from "./blocs";

// Offres et tableau comparatif de la page Tarifs (étape 10.5.3) : les cartes des offres (nom, prix, unité, type d'offre, liste de
// fonctionnalités) et le tableau qui les compare, lus dans le back-office (T offre, T offre fonctionnalité, T tableau ligne, T tableau
// cellule), avec leur bloc « offres » et « tableau_offres » de la page (voir lib/blocs.ts).
//
// - Tout vient de l'API du back-office, par trois vues : v_vitrine_offre (POST /vvitrineoffres/search), v_offre_fonctionnalite
//   (POST /voffrefonctionnalites/search) et v_vitrine_tableau (POST /vvitrinetableaus/search). Seules les offres PUBLIÉES y figurent :
//   une offre en « brouillon » disparaît à la fois de sa carte et de sa colonne du tableau.
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal, si le bloc de la page est absent ou en
//   brouillon, ou si rien n'est utilisable, la page garde ses offres et son tableau du code (les fichiers de langue), comme avant.
//   Les cartes et le tableau ont chacun leur bloc : retirer l'un (T bloc, brouillon) ne retire pas l'autre.
// - Chaque valeur est vérifiée avant d'être utilisée (identifiants entiers, textes de taille raisonnable, types de cellule connus) ; une
//   ligne refusée est ignorée, et le nombre de lignes refusées est signalé une fois, sans jamais citer leur contenu.
// - La mise en page compte quatre colonnes : au-delà de quatre offres publiées, seules les quatre premières (par ordre) sont affichées,
//   dans les cartes comme dans le tableau.

/** La mise en page de la page Tarifs compte quatre colonnes (cartes et tableau). */
export const MAX_OFFRES = 4;
/** Le tableau ne montre pas plus de lignes (au-delà il ne se lirait plus). */
export const MAX_LIGNES = 60;

const MAX_OFFRES_LUES = 100;
const MAX_LIGNES_TABLEAU = 1000;
const MAX_LIGNES_FONCTIONNALITES = 1000;
const MAX_NOM = 100;
const MAX_PRIX = 40;
const MAX_UNITE = 40;
const MAX_TYPE = 150;
const MAX_TEXTE_FONCTIONNALITE = 5000;
const MAX_FONCTIONNALITE = 300;
const MAX_LIBELLE = 200;
const MAX_CELLULE = 300;
const CLE_OFFRE = /^[a-z0-9_]{1,40}$/;

/** Une carte d'offre, avec les mêmes noms que les fichiers de langue (pricing.plans). */
export type PlanLu = {
  /** Clé de l'offre dans la base (« club_coach »), ou null pour une carte du code. */
  cle: string | null;
  tag: string;
  price: string;
  unit: string;
  offer: string;
  features: string[];
};

export type TypeCellule = "texte" | "oui" | "non" | "vide" | "oui_texte";

/** Une cellule du tableau : un texte, une coche, un tiret (« non inclus »), un tiret « non précisé », ou une coche accompagnée d'un mot. */
export type CelluleLue = { type: TypeCellule; texte: string };

export type LigneLue = { label: string; cells: CelluleLue[] };

export type OffresLues = {
  /** Texte du bloc « offres » (« Fonctionnalités : »), ou null (la page garde celui des fichiers de langue). */
  etiquette: string | null;
  plans: PlanLu[];
};

export type TableauLu = {
  /** Titre du bloc « tableau_offres », ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  /** Les en-têtes de colonnes : le nom de chaque offre affichée, dans l'ordre des cartes. */
  tetes: string[];
  lignes: LigneLue[];
};

const TYPES: readonly string[] = ["texte", "oui", "non", "vide", "oui_texte"];
const VIDE: CelluleLue = { type: "vide", texte: "" };

/**
 * Une cellule telle qu'elle est écrite dans les fichiers de langue (le secours du code) : « yes » (coche), « no » (tiret), « empty » (tiret
 * « non précisé »), « yes:mot » (coche et mot), ou un texte. Seul le CODE utilise cette écriture : un texte venu de la base n'est
 * jamais interprété (une cellule « texte » qui vaut « yes » reste le mot « yes »).
 */
export function celluleDuCode(valeur: string): CelluleLue {
  if (valeur === "yes") return { type: "oui", texte: "" };
  if (valeur === "no") return { type: "non", texte: "" };
  if (valeur === "empty") return VIDE;
  if (valeur.startsWith("yes:")) return { type: "oui_texte", texte: valeur.slice(4) };
  return { type: "texte", texte: valeur };
}

function texte(value: unknown, max: number): string | null | undefined {
  // undefined = valeur refusée (pas un texte, ou trop longue) ; null = pas de texte (absent, vide ou blancs : non traduit dans cette langue).
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  if (value.trim() === "") return null;
  return value.length <= max ? value.trim() : undefined;
}

const entier = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);

// ---------------------------------------------------------------------------------------------------------------------------------
// Les offres
// ---------------------------------------------------------------------------------------------------------------------------------

type OffreLue = { id: number; cle: string; ordre: number; nom: string; prix: string; unite: string; type: string };

/** Les offres publiées dans la langue demandée, triées par ordre. Une offre sans nom ou sans prix dans cette langue n'est pas affichée. */
export function buildOffres(locale: Locale, rows: unknown[]): { offres: OffreLue[]; refuses: number } {
  const offres: OffreLue[] = [];
  const vues = new Set<string>();
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; cle?: unknown; ordre?: unknown; langue?: unknown; nom?: unknown; prixAffiche?: unknown; unite?: unknown; typeOffre?: unknown };
    // Si l'API ignorait un filtre, on ne garde que la bonne langue.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (!entier(r.id) || !entier(r.ordre) || typeof r.cle !== "string" || !CLE_OFFRE.test(r.cle)) {
      refuses++;
      continue;
    }
    if (vues.has(r.cle)) continue;
    const nom = texte(r.nom, MAX_NOM);
    const prix = texte(r.prixAffiche, MAX_PRIX);
    const unite = texte(r.unite, MAX_UNITE);
    const type = texte(r.typeOffre, MAX_TYPE);
    if (nom === undefined || prix === undefined || unite === undefined || type === undefined) {
      refuses++;
      continue;
    }
    // Pas de nom ou pas de prix dans cette langue (non traduit) : une carte sans nom ou sans prix n'a pas de sens, on ne l'affiche pas.
    if (nom === null || prix === null) continue;
    vues.add(r.cle);
    offres.push({ id: r.id, cle: r.cle, ordre: r.ordre, nom, prix, unite: unite ?? "", type: type ?? "" });
  }
  offres.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  return { offres, refuses };
}

const signales = new Set<string>();

function signaler(famille: string, locale: Locale, refuses: number, detail: string): void {
  if (refuses <= 0) return;
  const cle = `${famille}/${locale}/${refuses}`;
  if (signales.has(cle)) return;
  signales.add(cle);
  console.warn(`[e-Fanamby] ${famille} (${locale}) : ${refuses} valeur(s) refusée(s) (${detail}).`);
}

const SECOURS_OFFRES = "les offres du code sont utilisées";
const SECOURS_TABLEAU = "le tableau du code est utilisé";

const fetchOffres = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/vvitrineoffres/search",
    corps: { langue: locale },
    taille: MAX_OFFRES_LUES,
    nom: "des offres",
    secours: SECOURS_OFFRES,
    vide: "aucune offre publiée dans la base",
    unite: "offres",
  }),
);

/** Les offres publiées (quatre au plus), ou null si l'API ne répond pas avec au moins une offre utilisable. */
const getOffresPubliees = cache(async (locale: Locale): Promise<OffreLue[] | null> => {
  const rows = await fetchOffres(locale);
  if (!rows) return null;
  const { offres, refuses } = buildOffres(locale, rows);
  signaler("offres", locale, refuses, "identifiant, clé, ordre ou texte invalide");
  if (offres.length === 0) {
    avertir("des offres", "aucune offre utilisable", SECOURS_OFFRES);
    return null;
  }
  if (offres.length > MAX_OFFRES) {
    const cle = `trop/${locale}/${offres.length}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] offres (${locale}) : ${offres.length} offres publiées, la page n'en affiche que ${MAX_OFFRES} (les premières, par ordre).`);
    }
  }
  return offres.slice(0, MAX_OFFRES);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// Les fonctionnalités de chaque offre
// ---------------------------------------------------------------------------------------------------------------------------------

/** Découpe un texte en fonctionnalités : une par ligne, sans blancs autour, sans ligne vide. undefined = une ligne trop longue (le texte est refusé en entier). */
function lignes(valeur: string): string[] | undefined {
  const liste = valeur.split(/\r\n|\r|\n/).map((l) => l.trim()).filter((l) => l !== "");
  return liste.every((l) => l.length <= MAX_FONCTIONNALITE) ? liste : undefined;
}

/** Les fonctionnalités de chaque offre (clé de l'offre → liste, dans l'ordre), dans la langue demandée. */
export function buildFonctionnalites(locale: Locale, rows: unknown[]): { parOffre: Map<string, string[]>; refuses: number } {
  const lus: { offreCle: string; ordre: number; id: number; lignes: string[] }[] = [];
  const vus = new Set<number>();
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; offreCle?: unknown; ordre?: unknown; langue?: unknown; texte?: unknown };
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (!entier(r.id) || !entier(r.ordre) || typeof r.offreCle !== "string" || !CLE_OFFRE.test(r.offreCle)) {
      refuses++;
      continue;
    }
    if (vus.has(r.id)) continue;
    // Pas de texte dans cette langue (non traduit) : rien à afficher, ce n'est pas une erreur.
    if (r.texte === null || r.texte === undefined) continue;
    // Un texte trop long ou une ligne trop longue est refusé en entier (une liste coupée au milieu serait pire que celle du code).
    const liste = typeof r.texte === "string" && r.texte.length <= MAX_TEXTE_FONCTIONNALITE ? lignes(r.texte) : undefined;
    if (liste === undefined) {
      refuses++;
      continue;
    }
    vus.add(r.id);
    lus.push({ offreCle: r.offreCle, ordre: r.ordre, id: r.id, lignes: liste });
  }
  lus.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  const parOffre = new Map<string, string[]>();
  for (const l of lus) parOffre.set(l.offreCle, [...(parOffre.get(l.offreCle) ?? []), ...l.lignes]);
  return { parOffre, refuses };
}

const fetchFonctionnalites = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/voffrefonctionnalites/search",
    corps: { langue: locale },
    taille: MAX_LIGNES_FONCTIONNALITES,
    nom: "des fonctionnalités des offres",
    secours: SECOURS_OFFRES,
    vide: "aucune fonctionnalité d'offre publiée dans la base",
    unite: "fonctionnalités",
  }),
);

/**
 * Les cartes des offres publiées dans une langue, ou null (l'API ne répond pas, bloc « offres » absent ou en brouillon, aucune offre
 * utilisable, aucune fonctionnalité lisible : la page garde ses offres du code).
 */
export async function getOffres(locale: Locale): Promise<OffresLues | null> {
  const bloc = await getBloc(locale, "pricing", "offres");
  if (!bloc) return null;
  const offres = await getOffresPubliees(locale);
  if (!offres) return null;
  const rows = await fetchFonctionnalites(locale);
  if (!rows) return null;
  const { parOffre, refuses } = buildFonctionnalites(locale, rows);
  signaler("fonctionnalités des offres", locale, refuses, "identifiant, clé, ordre ou texte invalide");
  if (parOffre.size === 0) {
    avertir("des fonctionnalités des offres", "aucune fonctionnalité utilisable", SECOURS_OFFRES);
    return null;
  }
  const plans = offres.map((o) => ({ cle: o.cle, tag: o.nom, price: o.prix, unit: o.unite, offer: o.type, features: parOffre.get(o.cle) ?? [] }));
  return { etiquette: bloc.texte, plans };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Le tableau comparatif
// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Les lignes du tableau d'un bloc : une cellule par offre affichée, dans l'ordre des cartes. Une ligne sans libellé dans cette langue
 * (non traduite) n'est pas affichée ; une cellule absente, d'un type inconnu de la base ou d'un texte non traduit s'affiche en tiret
 * « non précisé » ; une coche accompagnée d'un mot non traduit s'affiche en simple coche.
 */
export function buildTableau(locale: Locale, blocId: number, cles: string[], rows: unknown[]): { lignes: LigneLue[]; refuses: number } {
  type Brouillon = { ordre: number; id: number; label: string; cellules: Map<string, CelluleLue> };
  const parLigne = new Map<number, Brouillon>();
  const affichees = new Set(cles);
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { blocId?: unknown; ligneId?: unknown; ligneOrdre?: unknown; langue?: unknown; libelle?: unknown; offreCle?: unknown; type?: unknown; texte?: unknown };
    // Si l'API ignorait un filtre, on ne garde que le bon bloc et la bonne langue.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.blocId === "number" && r.blocId !== blocId) continue;
    if (!entier(r.ligneId) || !entier(r.ligneOrdre) || typeof r.offreCle !== "string") {
      refuses++;
      continue;
    }
    // Une offre masquée (ou au-delà des quatre colonnes) n'a pas de colonne.
    if (!affichees.has(r.offreCle)) continue;
    if (r.type !== null && r.type !== undefined && (typeof r.type !== "string" || !TYPES.includes(r.type))) {
      refuses++;
      continue;
    }
    const label = texte(r.libelle, MAX_LIBELLE);
    const mot = texte(r.texte, MAX_CELLULE);
    if (label === undefined || mot === undefined) {
      refuses++;
      continue;
    }
    // Pas de libellé dans cette langue : la ligne n'est pas affichée (mais ses autres langues restent à leur place).
    if (label === null) continue;
    let ligne = parLigne.get(r.ligneId);
    if (!ligne) {
      ligne = { ordre: r.ligneOrdre, id: r.ligneId, label, cellules: new Map() };
      parLigne.set(r.ligneId, ligne);
    }
    const type = r.type as TypeCellule | null | undefined;
    let cellule: CelluleLue;
    if (type === "texte") cellule = mot === null ? VIDE : { type: "texte", texte: mot };
    else if (type === "oui_texte") cellule = mot === null ? { type: "oui", texte: "" } : { type: "oui_texte", texte: mot };
    else if (type === "oui" || type === "non" || type === "vide") cellule = { type, texte: "" };
    else cellule = VIDE;
    ligne.cellules.set(r.offreCle, cellule);
  }
  const lignes = [...parLigne.values()]
    .sort((a, b) => a.ordre - b.ordre || a.id - b.id)
    .slice(0, MAX_LIGNES)
    .map((l) => ({ label: l.label, cells: cles.map((c) => l.cellules.get(c) ?? VIDE) }));
  return { lignes, refuses };
}

const fetchTableau = cache((locale: Locale, blocId: number): Promise<unknown[] | null> =>
  lireVue({
    route: "/vvitrinetableaus/search",
    corps: { blocId, langue: locale },
    taille: MAX_LIGNES_TABLEAU,
    nom: "du tableau comparatif",
    secours: SECOURS_TABLEAU,
    vide: "aucune ligne de tableau publiée dans la base",
    unite: "lignes de tableau",
  }),
);

/**
 * Le tableau comparatif publié dans une langue, ou null (l'API ne répond pas, bloc « tableau_offres » absent ou en brouillon, aucune offre
 * ou aucune ligne utilisable : la page garde son tableau du code).
 */
export async function getTableau(locale: Locale): Promise<TableauLu | null> {
  const bloc = await getBloc(locale, "pricing", "tableau_offres");
  if (!bloc) return null;
  const offres = await getOffresPubliees(locale);
  if (!offres) return null;
  const rows = await fetchTableau(locale, bloc.id);
  if (!rows) return null;
  const { lignes: liste, refuses } = buildTableau(locale, bloc.id, offres.map((o) => o.cle), rows);
  signaler("tableau comparatif", locale, refuses, "identifiant, type de cellule ou texte invalide");
  if (liste.length === 0) {
    avertir("du tableau comparatif", "aucune ligne utilisable", SECOURS_TABLEAU);
    return null;
  }
  return { titre: bloc.titre, tetes: offres.map((o) => o.nom), lignes: liste };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Les repères {prix:cle} des textes (étape 10.5.4)
// ---------------------------------------------------------------------------------------------------------------------------------

/** Les clés des quatre offres du code, dans l'ordre de `pricing.plans` (ce sont aussi les clés des offres de la base). */
export const CLES_OFFRES_CODE: readonly string[] = ["club_coach", "medias", "federations", "scouting"];

/**
 * Les prix tels qu'ils s'affichent (« 150.000 Ar »), par clé d'offre, pour les repères {prix:cle} des textes : une réponse de FAQ peut citer le
 * prix d'une offre sans l'écrire en dur, il suit alors celui de T offre.
 * On part des quatre prix du CODE (le secours : un prix reste toujours affichable), puis les offres lues dans la base les remplacent.
 */
export function prixParCle(plansCode: readonly { price: string }[], plansLus: readonly PlanLu[] | null): Map<string, string> {
  const prix = new Map<string, string>();
  CLES_OFFRES_CODE.forEach((cle, i) => {
    const plan = plansCode[i];
    if (plan) prix.set(cle, plan.price);
  });
  for (const plan of plansLus ?? []) if (plan.cle !== null) prix.set(plan.cle, plan.price);
  return prix;
}

const REPERE_PRIX = /\{prix:([a-z0-9_]{1,40})\}/g;
const reperesSignales = new Set<string>();

/**
 * Remplace chaque repère {prix:cle} du texte par le prix de l'offre. Un repère dont la clé est inconnue est laissé tel quel (visible, donc facile
 * à corriger dans le back-office) et signalé UNE fois dans le terminal. Le prix est inséré comme du texte : jamais interprété.
 */
export function appliquerPrix(texte: string, prix: ReadonlyMap<string, string>): string {
  if (!texte.includes("{prix:")) return texte;
  return texte.replace(REPERE_PRIX, (repere, cle: string) => {
    const valeur = prix.get(cle);
    if (valeur !== undefined) return valeur;
    if (!reperesSignales.has(cle)) {
      reperesSignales.add(cle);
      console.warn(`[e-Fanamby] un texte cite le prix d'une offre inconnue (${cle}) : le repère est laissé tel quel.`);
    }
    return repere;
  });
}
