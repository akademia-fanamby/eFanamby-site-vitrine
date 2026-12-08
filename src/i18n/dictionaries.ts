import "server-only";
import { cache } from "react";
import type { Locale } from "./config";
import { getApiMessageEntries } from "./api";
import { applyMessageOverlay } from "./overlay";
import type { Messages } from "./types";

const dictionaries: Record<Locale, () => Promise<Messages>> = {
  fr: () => import("./messages/fr").then((m) => m.fr as unknown as Messages),
  en: () => import("./messages/en").then((m) => m.en),
  mg: () => import("./messages/mg").then((m) => m.mg),
  es: () => import("./messages/es").then((m) => m.es),
};

const reported = new Set<Locale>();

// Textes d'une langue : ceux des fichiers (src/i18n/messages), remplacés par ceux de l'API du back-office quand
// EFANAMBY_API_URL est renseignée et que l'API répond (voir api.ts et overlay.ts). Sans API : exactement les fichiers.
// « cache » (React) : le layout, la page et les métadonnées d'une même requête partagent le même résultat.
const buildMessages = cache(async (locale: Locale): Promise<Messages> => {
  const base = await dictionaries[locale]();
  const entries = await getApiMessageEntries(locale);
  if (entries.length === 0) return base;

  const { messages, applied, ignored } = applyMessageOverlay(base, entries);
  if (!reported.has(locale)) {
    reported.add(locale);
    const shown = ignored.slice(0, 5).join(", ");
    console.info(`[e-Fanamby] textes de l'API (${locale}) : ${applied} remplacés, ${ignored.length} ignorés${ignored.length ? ` (ex. ${shown})` : ""}.`);
  }
  return messages;
});

export function getMessages(locale: Locale): Promise<Messages> {
  return buildMessages(locale);
}
