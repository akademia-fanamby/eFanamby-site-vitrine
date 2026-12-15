// Remarque R4 de la revue du 11/12 : dans le mail à l'équipe, dire si la personne a déjà écrit.
// Ce fichier ne contient que de la logique pure (aucun accès réseau, aucun mail) : lire ce que l'API répond au dépôt d'une demande, puis écrire la phrase.
// Il n'est pas marqué « server-only » pour pouvoir être essayé tel quel par les tests.

/**
 * Ce que l'API répond (champ « data ») quand une demande est déposée : ce que la MÊME adresse e-mail avait déjà demandé AVANT cette demande.
 * Même règle d'adresse que l'essai gratuit : espaces de bord ignorés, casse comptée. Aucune donnée personnelle dedans.
 */
export type Historique = {
  /** Nombre de demandes déjà reçues de cette adresse, tous types confondus (0 = première demande). */
  total: number;
  /** Ce nombre pour chaque type de la base : « contact », « demo », « essai » (le code « essai » est celui de la base, le site, lui, dit « trial »). */
  parType: Record<string, number>;
  /** Type de la demande la plus récente déjà reçue (null pour une première demande). */
  dernierType: string | null;
  /** Date de cette demande la plus récente, au format aaaa-mm-jj (null pour une première demande). */
  derniereDate: string | null;
};

/** Ce que le mail dit : un historique connu, ou « indisponible » (le dépôt ou son calcul n'a pas abouti). Rien du tout (undefined) quand le dépôt est désactivé. */
export type HistoriqueMail = Historique | "indisponible";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function nombre(valeur: unknown): number | null {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 0 ? valeur : null;
}

/**
 * Lit le corps JSON de la réponse de l'API (« { status, message, data } »). Tout ce qui n'a pas exactement la forme attendue donne « undefined » :
 * le mail dira alors « indisponible » au lieu d'afficher un chiffre faux. Une ancienne API (qui répond « data: null ») donne aussi « undefined ».
 */
export function lireHistorique(corps: unknown): Historique | undefined {
  const data = (corps as { data?: unknown } | null | undefined)?.data;
  if (typeof data !== "object" || data === null) return undefined;
  const d = data as Record<string, unknown>;
  const total = nombre(d.total);
  if (total === null) return undefined;
  const brut = d.parType;
  if (typeof brut !== "object" || brut === null || Array.isArray(brut)) return undefined;
  const parType: Record<string, number> = {};
  for (const [code, n] of Object.entries(brut)) {
    const valeur = nombre(n);
    if (valeur === null) return undefined;
    parType[code] = valeur;
  }
  const dernierType = typeof d.dernierType === "string" && d.dernierType !== "" ? d.dernierType : null;
  const derniereDate = typeof d.derniereDate === "string" && DATE.test(d.derniereDate) ? d.derniereDate : null;
  return { total, parType, dernierType, derniereDate };
}

/** Nom d'un type de demande dans le mail (le mail à l'équipe est toujours en français), au singulier et au pluriel. */
const NOMS: Record<string, { un: string; plusieurs: string }> = {
  essai: { un: "essai gratuit", plusieurs: "essais gratuits" },
  demo: { un: "démo", plusieurs: "démos" },
  contact: { un: "message Contact", plusieurs: "messages Contact" },
};
/** Ordre d'écriture : les types connus d'abord, les types ajoutés plus tard à la base ensuite, par ordre alphabétique. */
const ORDRE = ["essai", "demo", "contact"];

function nom(code: string, n: number): string {
  const connu = NOMS[code];
  if (connu) return n === 1 ? connu.un : connu.plusieurs;
  return code;
}

/** « 2026-12-10 » devient « 10/12/2026 ». */
function dateFrancaise(iso: string): string {
  const [annee, mois, jour] = iso.split("-");
  return `${jour}/${mois}/${annee}`;
}

/**
 * La ligne placée en tête du mail à l'équipe. Exemples :
 *  - « Historique de cette adresse : première demande. »
 *  - « Historique de cette adresse : 3 demandes déjà reçues (1 essai gratuit, 2 démos). Dernière : démo, le 10/12/2026. »
 *  - « Historique de cette adresse : indisponible (le back-office n'a pas pu le calculer). »
 */
export function ligneHistorique(historique: HistoriqueMail): string {
  const debut = "Historique de cette adresse : ";
  if (historique === "indisponible") return `${debut}indisponible (le back-office n'a pas pu le calculer).`;
  if (historique.total === 0) return `${debut}première demande.`;
  const codes = Object.keys(historique.parType)
    .filter((code) => (historique.parType[code] ?? 0) > 0)
    .sort((a, b) => {
      const ia = ORDRE.indexOf(a);
      const ib = ORDRE.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? ORDRE.length : ia) - (ib === -1 ? ORDRE.length : ib);
      return a.localeCompare(b);
    });
  const detail = codes.map((code) => `${historique.parType[code]} ${nom(code, historique.parType[code] ?? 0)}`).join(", ");
  const compte = `${historique.total} ${historique.total === 1 ? "demande déjà reçue" : "demandes déjà reçues"}`;
  const derniere =
    historique.dernierType && historique.derniereDate ? ` Dernière : ${nom(historique.dernierType, 1)}, le ${dateFrancaise(historique.derniereDate)}.` : "";
  return `${debut}${compte}${detail ? ` (${detail})` : ""}.${derniere}`;
}
