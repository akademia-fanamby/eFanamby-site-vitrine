import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { avertir, lireVue } from "./api-vue";

// Éléments des blocs (étape 10.4.2) : les lignes d'une liste (T élément) : une question de FAQ, puis un chiffre, une carte… Chaque
// élément appartient à un bloc (voir lib/blocs.ts) et porte un titre et un texte dans la langue demandée.
//
// - Tout vient de l'API du back-office (vue v_element, via POST /velements/search) : seuls les éléments PUBLIÉS des blocs PUBLIÉS
//   des pages PUBLIÉES y figurent. Un élément en « brouillon » disparaît donc de la liste du site.
// - Jamais bloquant : si EFANAMBY_API_URL est vide, si l'API est éteinte, lente, répond mal ou ne donne aucun élément, l'appelant
//   garde la liste du code (les fichiers de langue).
// - Chaque valeur est vérifiée avant d'être utilisée (identifiants entiers, textes de taille raisonnable) ; une ligne refusée est
//   ignorée, et le nombre de lignes refusées est signalé une fois, sans jamais citer leur contenu.

export type ElementLu = {
  id: number;
  ordre: number;
  titre: string | null;
  texte: string | null;
};

const MAX_ELEMENTS = 200;
const MAX_TITRE = 300;
const MAX_TEXTE = 5000;

function texte(value: unknown, max: number): string | null | undefined {
  // undefined = valeur refusée (pas un texte, ou trop longue) ; null = pas de texte (absent, vide ou blancs).
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  if (value.trim() === "") return null;
  return value.length <= max ? value.trim() : undefined;
}

/** Les éléments d'un bloc dans la langue demandée, triés par ordre. Les lignes inutilisables sont ignorées (et comptées). */
export function buildElements(locale: Locale, blocId: number, rows: unknown[]): { elements: ElementLu[]; refuses: number } {
  const elements: ElementLu[] = [];
  const vus = new Set<number>();
  let refuses = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; blocId?: unknown; ordre?: unknown; langue?: unknown; titre?: unknown; texte?: unknown };
    // Si l'API ignorait un filtre, on ne garde que le bon bloc et la bonne langue.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.blocId === "number" && r.blocId !== blocId) continue;
    if (typeof r.id !== "number" || !Number.isSafeInteger(r.id) || typeof r.ordre !== "number" || !Number.isSafeInteger(r.ordre)) {
      refuses++;
      continue;
    }
    if (vus.has(r.id)) continue;
    const titre = texte(r.titre, MAX_TITRE);
    const corps = texte(r.texte, MAX_TEXTE);
    // Un texte trop long est refusé en entier (une réponse coupée au milieu serait pire que celle du code).
    if (titre === undefined || corps === undefined) {
      refuses++;
      continue;
    }
    vus.add(r.id);
    elements.push({ id: r.id, ordre: r.ordre, titre, texte: corps });
  }
  elements.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  return { elements, refuses };
}

const SECOURS = "les listes du code sont utilisées";

/** Les lignes de v_element d'un bloc dans une langue. null = échec ou aucun élément (la page garde alors sa liste du code). */
const fetchRows = cache((locale: Locale, blocId: number): Promise<unknown[] | null> =>
  lireVue({
    route: "/velements/search",
    corps: { blocId, langue: locale },
    taille: MAX_ELEMENTS,
    nom: "des éléments",
    secours: SECOURS,
    vide: "aucun élément publié dans la base",
    unite: "éléments",
  }),
);

const signales = new Set<string>();

/** Les éléments publiés d'un bloc, ou null si l'API ne répond pas avec au moins un élément utilisable. */
export async function getElements(locale: Locale, blocId: number): Promise<ElementLu[] | null> {
  const rows = await fetchRows(locale, blocId);
  if (!rows) return null;
  const { elements, refuses } = buildElements(locale, blocId, rows);
  if (refuses > 0) {
    const cle = `${locale}/${blocId}/${refuses}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] éléments du bloc ${blocId} (${locale}) : ${refuses} valeur(s) refusée(s) (identifiant, ordre ou texte invalide).`);
    }
  }
  if (elements.length === 0) {
    avertir("des éléments", `aucun élément utilisable pour le bloc ${blocId}`, SECOURS);
    return null;
  }
  return elements;
}
