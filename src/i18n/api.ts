import "server-only";
import { cache } from "react";
import type { Locale } from "./config";
import type { MessageEntry } from "./overlay";

// Lecture des textes du site dans l'API du back-office (vue v_vitrine_message, via POST /vvitrinemessages/search).
//
// - Désactivé tant que EFANAMBY_API_URL est vide : le site n'utilise alors que les fichiers de src/i18n/messages.
// - Jamais bloquant : si l'API est éteinte, lente ou répond mal, on renvoie une liste vide et les fichiers servent de secours.
// - EFANAMBY_API_REVALIDATE : durée en secondes pendant laquelle les pages gardent les textes reçus (défaut : 60 en production,
//   0 en développement).
//   Les pages restent pré-rendues (voir README) : on ne passe pas par cache: "no-store" ni par headers()/cookies().

// Clé du site (étape 07.5) : envoyée dans l'en-tête X-Api-Key. Elle vient de EFANAMBY_API_KEY, une variable SANS préfixe
// « NEXT_PUBLIC_ » : Next.js ne l'envoie donc jamais au navigateur, et ce fichier ("server-only") ne peut pas être importé côté navigateur.
const PAGE_SIZE = 500;
const MAX_PAGES = 10;
export const TIMEOUT_MS = 4000;

/** Adresse de l'API sans « / » final, ou null si le branchement est désactivé. */
export function apiBase(): string | null {
  const raw = process.env.EFANAMBY_API_URL?.trim();
  return raw ? raw.replace(/\/+$/, "") : null;
}

/** La clé de l'API, ou null si elle n'est pas renseignée (l'API répondra alors 401 et les fichiers serviront de secours). */
export function apiKey(): string | null {
  const raw = process.env.EFANAMBY_API_KEY?.trim();
  return raw ? raw : null;
}

/** Défaut : 60 s en production ; 0 en développement, pour voir tout de suite un texte modifié dans le back-office. */
function defaultRevalidate(): number {
  return process.env.NODE_ENV === "development" ? 0 : 60;
}

/** Durée de conservation (en secondes) des réponses de l'API ; réutilisée par la lecture du menu (lib/menu.ts). */
export function revalidateSeconds(): number {
  const raw = process.env.EFANAMBY_API_REVALIDATE?.trim();
  if (!raw) return defaultRevalidate();
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : defaultRevalidate();
}

let warned = false;
function warnOnce(reason: string) {
  if (warned) return;
  warned = true;
  console.warn(`[e-Fanamby] API des textes indisponible (${reason}) : les textes des fichiers sont utilisés.`);
}

type Page = { content: unknown[]; totalPages: number };

/** Une page de résultats. null = échec (API éteinte, erreur HTTP, réponse illisible) ; page vide = « rien trouvé » (l'API répond 404). */
async function fetchPage(base: string, locale: Locale, page: number): Promise<Page | null> {
  let res: Response;
  const key = apiKey();
  try {
    res = await fetch(`${base}/vvitrinemessages/search?page=${page}&size=${PAGE_SIZE}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(key ? { "X-Api-Key": key } : {}) },
      body: JSON.stringify({ langue: locale }),
      next: { revalidate: revalidateSeconds() },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    warnOnce(e instanceof Error ? e.message : "erreur réseau");
    return null;
  }
  // L'API répond 404 « No … found » quand aucune ligne ne correspond : ce n'est pas une panne.
  if (res.status === 404) return { content: [], totalPages: 0 };
  if (!res.ok) {
    // 401 = l'API refuse : clé absente (EFANAMBY_API_KEY vide) ou différente de celle de l'API. On ne dit jamais la clé.
    warnOnce(res.status === 401 || res.status === 403 ? `HTTP ${res.status} : EFANAMBY_API_KEY absente ou différente de celle de l'API` : `HTTP ${res.status}`);
    return null;
  }
  try {
    const json: unknown = await res.json();
    const data = (json as { data?: { content?: unknown; totalPages?: unknown; page?: { totalPages?: unknown } } } | null)?.data;
    if (!data || !Array.isArray(data.content)) {
      warnOnce("réponse inattendue");
      return null;
    }
    // L'API actuelle range le nombre de pages dans data.page.totalPages (vérifié en 07.5) ; on accepte aussi data.totalPages.
    const pages = typeof data.page?.totalPages === "number" ? data.page.totalPages : data.totalPages;
    return { content: data.content, totalPages: typeof pages === "number" ? pages : 1 };
  } catch {
    warnOnce("réponse illisible");
    return null;
  }
}

function toEntries(rows: unknown[], locale: Locale): MessageEntry[] {
  const out: MessageEntry[] = [];
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { chemin?: unknown; langue?: unknown; valeur?: unknown };
    if (typeof r.chemin !== "string") continue;
    // Si l'API ignorait le filtre de langue, on ne garde que la bonne.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    out.push({ chemin: r.chemin, valeur: typeof r.valeur === "string" ? r.valeur : null });
  }
  return out;
}

/** Textes de la langue demandée, tels que l'API les donne. Liste vide si le branchement est désactivé ou si l'API ne répond pas. */
export const getApiMessageEntries = cache(async (locale: Locale): Promise<MessageEntry[]> => {
  const base = apiBase();
  if (!base) return [];
  const entries: MessageEntry[] = [];
  const first = await fetchPage(base, locale, 0);
  if (!first) return [];
  entries.push(...toEntries(first.content, locale));
  const pages = Math.min(first.totalPages, MAX_PAGES);
  for (let p = 1; p < pages; p++) {
    const next = await fetchPage(base, locale, p);
    if (!next) return []; // une page manquante rendrait le résultat incohérent : on garde les fichiers
    entries.push(...toEntries(next.content, locale));
  }
  return entries;
});
