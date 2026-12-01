import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/types";
import type { PageKey } from "./site";
import type { FormValues } from "./validation";

export type VitrinePage = {
  key: PageKey;
  slug: string;
  title: string | null;
  description: string | null;
  indexable: boolean;
};

export type VitrineContact = {
  id: number;
  emplacement: "contact" | "pied";
  type: "email" | "whatsapp" | "linkedin" | "facebook";
  libelle: string;
  lien: string | null;
};

export type VitrineMenuItem = { id: number; placement: string; label: string; href: string };
export type VitrineLanguage = { locale: string; label: string; open: boolean };
type VitrinePhoto = { src: string; width: number; height: number; alt: string | null };

type VitrineContent = {
  messages: Messages;
  pages: VitrinePage[];
  contacts: VitrineContact[];
  menu: VitrineMenuItem[];
  photos: Record<string, VitrinePhoto>;
  languages: VitrineLanguage[];
};

export function usesVitrineBackend(): boolean {
  return Boolean(process.env.VITRINE_BACKEND_URL);
}

function backendFetch(path: string, options?: RequestInit) {
  const token = process.env.VITRINE_API_TOKEN;
  const address = process.env.VITRINE_BACKEND_URL;
  if (!address || !token) throw new Error("Le backend vitrine n’est pas configuré.");
  return fetch(new URL(path, address), {
    ...options,
    cache: "no-store",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(7000),
  });
}

export const getVitrineContent = cache(async (locale: Locale): Promise<VitrineContent | null> => {
  const response = await backendFetch(`/content/${locale}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Contenu vitrine indisponible (${response.status}).`);
  return response.json();
});

export async function saveVitrineRequest(values: FormValues, locale: string, page: string): Promise<boolean> {
  const response = await backendFetch("/requests", {
    method: "POST",
    body: JSON.stringify({ ...values, locale, page }),
  });
  return response.status === 201;
}
