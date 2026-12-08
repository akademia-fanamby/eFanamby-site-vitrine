import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { avertir, lireVue } from "./api-vue";

// Lignes de détail des éléments d'un bloc (étape 10.4.2.3.2) : les puces qui se déplient sous une carte de la page Fonctionnalités
// (T élément détail). Chaque ligne appartient à un élément (voir lib/elements.ts) et porte un texte dans la langue demandée.
// Ce texte peut contenir plusieurs lignes : UNE PUCE PAR LIGNE (un retour à la ligne entre deux puces).
//
// - Tout vient de l'API du back-office (vue v_element_detail, via POST /velementdetails/search) : seules les lignes des éléments
//   PUBLIÉS des blocs PUBLIÉS des pages PUBLIÉES y figurent.
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal ou ne donne aucune ligne, l'appelant
//   garde le contenu du code (les fichiers de langue).
// - Chaque valeur est vérifiée avant d'être utilisée (identifiants entiers, textes de taille raisonnable) ; une ligne refusée est
//   ignorée, et le nombre de lignes refusées est signalé une fois, sans jamais citer leur contenu.

/** Les puces de chaque élément du bloc : numéro de l'élément (T élément) → puces, dans l'ordre. */
export type DetailsLus = Map<number, string[]>;

const MAX_LIGNES = 500;
const MAX_TEXTE = 5000;
const MAX_PUCE = 300;

/** Découpe un texte en puces : une par ligne, sans blancs autour, sans ligne vide. undefined = une puce trop longue (le texte est refusé en entier). */
function puces(texte: string): string[] | undefined {
  const lignes = texte.split(/\r\n|\r|\n/).map((l) => l.trim()).filter((l) => l !== "");
  return lignes.every((l) => l.length <= MAX_PUCE) ? lignes : undefined;
}

/** Les puces de chaque élément du bloc, dans la langue demandée. Les lignes inutilisables sont ignorées (et comptées). */
export function buildDetails(locale: Locale, blocId: number, rows: unknown[]): { details: DetailsLus; refuses: number } {
  const lus: { elementId: number; ordre: number; id: number; puces: string[] }[] = [];
  const vus = new Set<number>();
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; elementId?: unknown; blocId?: unknown; ordre?: unknown; langue?: unknown; texte?: unknown };
    // Si l'API ignorait un filtre, on ne garde que le bon bloc et la bonne langue.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.blocId === "number" && r.blocId !== blocId) continue;
    if (
      typeof r.id !== "number" || !Number.isSafeInteger(r.id) ||
      typeof r.elementId !== "number" || !Number.isSafeInteger(r.elementId) ||
      typeof r.ordre !== "number" || !Number.isSafeInteger(r.ordre)
    ) {
      refuses++;
      continue;
    }
    if (vus.has(r.id)) continue;
    // Pas de texte dans cette langue (non traduit) : rien à afficher, ce n'est pas une erreur.
    if (r.texte === null || r.texte === undefined) continue;
    // Un texte trop long ou une puce trop longue est refusé en entier (une liste coupée au milieu serait pire que celle du code).
    const liste = typeof r.texte === "string" && r.texte.length <= MAX_TEXTE ? puces(r.texte) : undefined;
    if (liste === undefined) {
      refuses++;
      continue;
    }
    vus.add(r.id);
    lus.push({ elementId: r.elementId, ordre: r.ordre, id: r.id, puces: liste });
  }
  lus.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  const details: DetailsLus = new Map();
  for (const l of lus) details.set(l.elementId, [...(details.get(l.elementId) ?? []), ...l.puces]);
  return { details, refuses };
}

const SECOURS = "les puces du code sont utilisées";

/** Les lignes de v_element_detail d'un bloc dans une langue. null = échec ou aucune ligne (la page garde alors son contenu du code). */
const fetchRows = cache((locale: Locale, blocId: number): Promise<unknown[] | null> =>
  lireVue({
    route: "/velementdetails/search",
    corps: { blocId, langue: locale },
    taille: MAX_LIGNES,
    nom: "des lignes de détail",
    secours: SECOURS,
    vide: "aucune ligne de détail publiée dans la base",
    unite: "lignes de détail",
  }),
);

const signales = new Set<string>();

/** Les puces des éléments d'un bloc, ou null si l'API ne répond pas avec au moins une ligne utilisable. */
export async function getDetails(locale: Locale, blocId: number): Promise<DetailsLus | null> {
  const rows = await fetchRows(locale, blocId);
  if (!rows) return null;
  const { details, refuses } = buildDetails(locale, blocId, rows);
  if (refuses > 0) {
    const cle = `${locale}/${blocId}/${refuses}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] lignes de détail du bloc ${blocId} (${locale}) : ${refuses} valeur(s) refusée(s) (identifiant, ordre ou texte invalide).`);
    }
  }
  if (details.size === 0) {
    avertir("des lignes de détail", `aucune ligne utilisable pour le bloc ${blocId}`, SECOURS);
    return null;
  }
  return details;
}
