import "server-only";
import { cache } from "react";
import { avertir, lireVue } from "./api-vue";
import { safeWebUrl } from "./liens";
import { CONTACT } from "./site";

// Coordonnées du site (étape 10.2) : e-mail, WhatsApp, LinkedIn, Facebook.
//
// - Elles viennent de 4 paramètres de la base (vue v_parametre, via POST /vparametres/search) : contact_email, contact_whatsapp,
//   contact_linkedin, contact_facebook. On les modifie dans le back-office (T contenu, texte du paramètre, une seule valeur).
// - Le lien WhatsApp et l'affichage de LinkedIn sont CALCULÉS à partir de ces valeurs : moins de saisies, moins d'erreurs.
// - Jamais bloquant : sans API, ou si une valeur est absente ou invalide, on garde la valeur du code (CONTACT, lib/site.ts).
// - Chaque valeur est contrôlée avant d'être affichée ou mise dans un lien : une adresse e-mail stricte (pas de « ? », de « & » ni de « % »
//   qui ajouteraient des champs au mailto:), un numéro de 8 à 15 chiffres, des adresses web en https ou http uniquement.
// - Le destinataire des formulaires de contact n'est PAS lu ici : il reste dans la configuration du serveur (MAIL_TO), pour que
//   personne ne puisse détourner les messages des visiteurs depuis le back-office.

export type Contact = {
  email: string;
  whatsappDisplay: string;
  whatsappHref: string;
  linkedinDisplay: string;
  linkedinHref: string;
  facebookDisplay: string;
  /** Vide = le nom « e-Fanamby » s'affiche sans lien. */
  facebookHref: string;
};

export const CLES = {
  email: "contact_email",
  whatsapp: "contact_whatsapp",
  linkedin: "contact_linkedin",
  facebook: "contact_facebook",
} as const;

/** Les coordonnées du code : celles d'avant l'étape 10.2, utilisées en secours. */
export function defaultContact(): Contact {
  return {
    email: CONTACT.email,
    whatsappDisplay: CONTACT.whatsappDisplay,
    whatsappHref: CONTACT.whatsappHref,
    linkedinDisplay: CONTACT.linkedinDisplay,
    linkedinHref: CONTACT.linkedinHref,
    facebookDisplay: CONTACT.facebookDisplay,
    facebookHref: CONTACT.facebookHref,
  };
}

const EMAIL = /^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?\.[A-Za-z]{2,24}$/;

function validEmail(v: string): string | null {
  return v.length <= 254 && EMAIL.test(v) && !v.includes("..") ? v : null;
}

function validWhatsapp(v: string): { display: string; href: string } | null {
  if (!/^\+?[0-9][0-9 ().-]{5,29}$/.test(v)) return null;
  const digits = v.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return { display: v, href: `https://wa.me/${digits}` };
}

/** « https://www.linkedin.com/company/e-Fanamby/?x=1 » → « linkedin.com/company/e-Fanamby ». */
function displayOf(url: string): string {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./i, "");
  const chemin = u.pathname.replace(/\/+$/, "");
  return `${host}${chemin}`;
}

/** Construit les coordonnées à partir des lignes de l'API. Une valeur absente ou invalide est remplacée par celle du code. */
export function buildContact(rows: unknown[]): { contact: Contact; invalides: string[]; trouvees: number } {
  // clé → valeur (celle de la langue « fr » de préférence : une coordonnée est la même dans les 4 langues).
  const valeurs = new Map<string, string>();
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { cle?: unknown; valeur?: unknown; langue?: unknown };
    if (typeof r.cle !== "string" || typeof r.valeur !== "string") continue;
    if (!valeurs.has(r.cle) || r.langue === "fr") valeurs.set(r.cle, r.valeur.trim());
  }
  const contact = defaultContact();
  const invalides: string[] = [];

  const email = valeurs.get(CLES.email);
  if (email !== undefined) {
    const ok = validEmail(email);
    if (ok) contact.email = ok;
    else invalides.push(CLES.email);
  }

  const wa = valeurs.get(CLES.whatsapp);
  if (wa !== undefined) {
    const ok = validWhatsapp(wa);
    if (ok) {
      contact.whatsappDisplay = ok.display;
      contact.whatsappHref = ok.href;
    } else invalides.push(CLES.whatsapp);
  }

  const li = valeurs.get(CLES.linkedin);
  if (li !== undefined) {
    const url = safeWebUrl(li);
    if (url) {
      contact.linkedinHref = url;
      contact.linkedinDisplay = displayOf(url);
    } else invalides.push(CLES.linkedin);
  }

  const fb = valeurs.get(CLES.facebook);
  if (fb !== undefined) {
    if (fb === "") {
      // Valeur volontairement vide : le nom s'affiche sans lien.
      contact.facebookHref = "";
    } else {
      const url = safeWebUrl(fb);
      if (url) contact.facebookHref = url;
      else invalides.push(CLES.facebook);
    }
  }
  const trouvees = Object.values(CLES).filter((k) => valeurs.has(k)).length;
  return { contact, invalides, trouvees };
}

const SECOURS = "les coordonnées du code sont utilisées";

/** Les lignes de v_parametre (langue française : la valeur est la même dans les 4 langues). null = échec. */
const fetchRows = cache(() =>
  lireVue({
    route: "/vparametres/search",
    corps: { langue: "fr" },
    taille: 200,
    nom: "des coordonnées",
    secours: SECOURS,
    vide: "aucun paramètre dans la base",
    unite: "paramètres",
  }),
);

let signale = false;
const invalidesSignalees = new Set<string>();

/** Les coordonnées du site : celles de la base si l'API répond, sinon celles du code. Ne lève jamais d'erreur. */
export async function getContact(): Promise<Contact> {
  const rows = await fetchRows();
  if (!rows) return defaultContact();
  const { contact, invalides, trouvees } = buildContact(rows);
  if (trouvees === 0) {
    avertir("des coordonnées", "aucune coordonnée (contact_*) dans la base", SECOURS);
    return contact;
  }
  for (const cle of invalides) {
    if (invalidesSignalees.has(cle)) continue;
    invalidesSignalees.add(cle);
    console.warn(`[e-Fanamby] coordonnées : la valeur de ${cle} est invalide (e-mail, numéro ou adresse https attendus) : celle du code est utilisée.`);
  }
  if (!signale) {
    signale = true;
    console.info(`[e-Fanamby] coordonnées de l'API : ${trouvees - invalides.length} sur 4 utilisées.`);
  }
  return contact;
}
