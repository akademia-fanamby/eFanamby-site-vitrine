// Contrôle des adresses saisies dans le back-office (menu, coordonnées…). Une adresse qui vient de la base est une donnée, jamais
// une instruction : on n'affiche un lien que s'il est d'un type connu et sans danger.

/** Une adresse vers un autre site : seulement https, http ou mailto (jamais javascript:, data:, ftp:…). Renvoie l'adresse nettoyée, ou null. */
export function safeExternal(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!/^(https?:\/\/|mailto:)/i.test(v)) return null;
  try {
    const u = new URL(v);
    return ["https:", "http:", "mailto:"].includes(u.protocol) ? v : null;
  } catch {
    return null;
  }
}

/** Une adresse de page web : seulement https ou http (pas mailto). */
export function safeWebUrl(value: unknown): string | null {
  const url = safeExternal(value);
  return url && /^https?:/i.test(url) ? url : null;
}
