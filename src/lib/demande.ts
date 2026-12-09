import "server-only";
import { LOCALES } from "@/i18n/config";
import { apiBase, apiKey } from "@/i18n/api";
import { avertir } from "@/lib/api-vue";
import type { FormKind, FormValues } from "@/lib/validation";

// Dépôt d'une demande de visiteur dans le back-office (étape 10.6.2) : POST /tdemandes/deposer de l'API, avec la clé du site.
// Règles :
// - désactivé tant que EFANAMBY_API_URL ou EFANAMBY_API_KEY est vide (le formulaire n'envoie alors que l'e-mail, comme avant) ;
// - jamais bloquant et jamais bruyant pour la personne : en cas d'échec on renvoie « failed » avec un motif court, et l'appelant
//   (send-form.ts) décide : la demande est réussie si l'e-mail OU le dépôt a réussi ;
// - jamais de nouvel essai : si l'API a répondu trop lentement, la demande est peut-être enregistrée, et un second envoi ferait un doublon ;
// - le motif ne contient JAMAIS la clé ni ce que la personne a écrit (l'API ne cite que le nom des champs refusés).

/** Attente maximale de l'API. Plus longue que pour une lecture (4 s) : l'hébergement gratuit de l'API peut se réveiller lentement. */
export const DEPOT_TIMEOUT_MS = 8000;

/** Le site dit « trial », la base (table des types de demande) dit « essai » ; « contact » et « demo » sont identiques. */
export const TYPE_DEMANDE: Record<FormKind, string> = { contact: "contact", trial: "essai", demo: "demo" };

export type DepotResult = { status: "ok" } | { status: "disabled" } | { status: "failed"; detail: string };

/**
 * Ce que le site envoie : uniquement ce que la personne a écrit ou accepté. Le statut, la date et la version du consentement sont fixés
 * par l'API, jamais par le site.
 */
export function corpsDepot(values: FormValues, meta: { locale: string; page: string }): Record<string, unknown> {
  return {
    type: TYPE_DEMANDE[values.kind],
    nom: values.name,
    ...(values.structure ? { structure: values.structure } : {}),
    email: values.email,
    ...(values.message ? { message: values.message } : {}),
    // Une langue inconnue est simplement omise : l'API prend alors la langue par défaut.
    ...((LOCALES as readonly string[]).includes(meta.locale) ? { langue: meta.locale } : {}),
    ...(meta.page ? { pageOrigine: meta.page } : {}),
    consentement: values.consent,
  };
}

/** Motif court d'un refus de l'API, sans donnée personnelle. */
async function motif(res: Response): Promise<string> {
  if (res.status === 401 || res.status === 403) {
    return `HTTP ${res.status} : EFANAMBY_API_KEY absente ou différente de celle de l'API, ou API pas à jour (route /tdemandes/deposer absente)`;
  }
  if (res.status === 429) return "HTTP 429 : plafond de dépôts par heure atteint côté API";
  if (res.status === 400) {
    // « Demande invalide : email » : l'API ne cite que le nom des champs refusés.
    try {
      const json: unknown = await res.json();
      const message = (json as { message?: unknown } | null)?.message;
      if (typeof message === "string") return `HTTP 400 : ${message.replace(/[\u0000-\u001F\u007F]/g, " ").slice(0, 120)}`;
    } catch {
      // réponse illisible : on garde le code seul
    }
  }
  return `HTTP ${res.status}`;
}

export async function deposerDemande(values: FormValues, meta: { locale: string; page: string }): Promise<DepotResult> {
  const base = apiBase();
  if (!base) return { status: "disabled" };
  const key = apiKey();
  if (!key) {
    avertir("des demandes", "EFANAMBY_API_KEY absente", "les demandes ne sont pas enregistrées dans le back-office (l'e-mail à l'équipe part toujours)");
    return { status: "disabled" };
  }
  let res: Response;
  try {
    res = await fetch(`${base}/tdemandes/deposer`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "X-Api-Key": key },
      body: JSON.stringify(corpsDepot(values, meta)),
      cache: "no-store",
      signal: AbortSignal.timeout(DEPOT_TIMEOUT_MS),
    });
  } catch (e) {
    return { status: "failed", detail: e instanceof Error ? e.message : "erreur réseau" };
  }
  if (res.ok) return { status: "ok" };
  return { status: "failed", detail: await motif(res) };
}
