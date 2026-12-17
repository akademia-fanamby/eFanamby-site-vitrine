import "server-only";
import { TIMEOUT_MS, apiBase, apiKey, revalidateSeconds } from "@/i18n/api";

// Lecture d'une vue du back-office par le serveur du site (étape 10.2 : partagé par le menu et les coordonnées, puis par les familles
// suivantes). Règles communes :
// - désactivé tant que EFANAMBY_API_URL est vide ;
// - jamais bloquant : en cas d'échec on renvoie null et l'appelant garde les valeurs du code ;
// - la clé du site (EFANAMBY_API_KEY, variable SANS préfixe NEXT_PUBLIC_) part dans l'en-tête X-Api-Key, et n'est jamais écrite
//   dans les journaux ;
// - un seul avertissement par famille, pour ne pas remplir les journaux à chaque page ;
// - même durée de cache que les textes (EFANAMBY_API_REVALIDATE : 60 s en production, 0 en développement).

const avertis = new Set<string>();

/** Écrit UN seul avertissement par famille (« du menu », « des coordonnées »…). */
export function avertir(nom: string, raison: string, secours: string): void {
  if (avertis.has(nom)) return;
  avertis.add(nom);
  console.warn(`[e-Fanamby] API ${nom} indisponible (${raison}) : ${secours}.`);
}

type Lecture = {
  /** Adresse de la route de recherche, sans le préfixe de l'API : « /vmenus/search ». Doit être une des routes de CleSiteFiltre.ROUTES. */
  route: string;
  /** Filtre envoyé à l'API, par exemple { langue: "fr" }. */
  corps: unknown;
  /** Nombre de lignes demandées (une seule page). */
  taille: number;
  /** Pour les avertissements : « du menu », « des coordonnées ». */
  nom: string;
  /** Ce que le site utilise à la place : « le menu du code est utilisé ». */
  secours: string;
  /** Message quand l'API répond 404 (aucune ligne). */
  vide: string;
  /** Pour le message « plus de N … » quand la réponse a plusieurs pages. */
  unite: string;
  /** true = « aucune ligne » est le cas normal (par exemple aucune galerie d'images) : l'API répond 404, on rend [] sans avertissement. */
  videNormal?: boolean;
};

/** Les lignes renvoyées par l'API, ou null si la lecture a échoué (le motif est alors signalé une fois). */
export async function lireVue(o: Lecture): Promise<unknown[] | null> {
  const base = apiBase();
  if (!base) return null;
  const key = apiKey();
  let res: Response;
  try {
    res = await fetch(`${base}${o.route}?page=0&size=${o.taille}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(key ? { "X-Api-Key": key } : {}) },
      body: JSON.stringify(o.corps),
      next: { revalidate: revalidateSeconds() },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    avertir(o.nom, e instanceof Error ? e.message : "erreur réseau", o.secours);
    return null;
  }
  // L'API répond 404 « No … found » quand aucune ligne ne correspond.
  if (res.status === 404) {
    if (o.videNormal) return [];
    avertir(o.nom, o.vide, o.secours);
    return null;
  }
  if (!res.ok) {
    // 401 = l'API refuse : clé absente (EFANAMBY_API_KEY vide) ou différente de celle de l'API. On ne dit jamais la clé.
    avertir(o.nom, res.status === 401 || res.status === 403 ? `HTTP ${res.status} : EFANAMBY_API_KEY absente ou différente de celle de l'API` : `HTTP ${res.status}`, o.secours);
    return null;
  }
  try {
    const json: unknown = await res.json();
    const data = (json as { data?: { content?: unknown; totalPages?: unknown; page?: { totalPages?: unknown } } } | null)?.data;
    if (!data || !Array.isArray(data.content)) {
      avertir(o.nom, "réponse inattendue", o.secours);
      return null;
    }
    const pages = typeof data.page?.totalPages === "number" ? data.page.totalPages : data.totalPages;
    if (typeof pages === "number" && pages > 1) {
      // Une page manquante rendrait le résultat incohérent : on garde les valeurs du code.
      avertir(o.nom, `plus de ${o.taille} ${o.unite}`, o.secours);
      return null;
    }
    return data.content;
  } catch {
    avertir(o.nom, "réponse illisible", o.secours);
    return null;
  }
}
