import "server-only";
import { notFound } from "next/navigation";
import { getVitrineContent, usesVitrineBackend } from "@/lib/vitrine-backend";
import type { Locale } from "./config";
import type { Messages } from "./types";

const dictionaries: Record<Locale, () => Promise<Messages>> = {
  fr: () => import("./messages/fr").then((m) => m.fr as unknown as Messages),
  en: () => import("./messages/en").then((m) => m.en),
  mg: () => import("./messages/mg").then((m) => m.mg),
  es: () => import("./messages/es").then((m) => m.es),
};

export async function getStaticMessages(locale: Locale): Promise<Messages> {
  return dictionaries[locale]();
}

export async function getMessages(locale: Locale): Promise<Messages> {
  if (!usesVitrineBackend()) return getStaticMessages(locale);
  const content = await getVitrineContent(locale);
  if (!content) notFound();
  return content.messages;
}
