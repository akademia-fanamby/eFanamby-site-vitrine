"use server";

import { headers } from "next/headers";
import { deposerDemande, type DepotResult } from "@/lib/demande";
import type { HistoriqueMail } from "@/lib/historique";
import { sendConfirmationMail, sendFormMail } from "@/lib/mail";
import { FORM_RECIPIENT } from "@/lib/site";
import { CONFIRMED_KINDS, HONEYPOT_FIELD, parseForm, validate, type FieldErrors, type FormValues } from "@/lib/validation";

export type FormState =
  | { status: "idle" }
  | { status: "success"; confirmation?: boolean; devNote?: DevNote }
  | { status: "error"; code: "invalid"; errors: FieldErrors; values: FormValues }
  | { status: "error"; code: "failed"; values: FormValues }
  // Remarque R2 : cette adresse e-mail a déjà fait une demande d'essai gratuit (l'API l'a refusée). Rien n'est envoyé ni enregistré.
  | { status: "error"; code: "used"; values: FormValues }
  // Remarque R3 : le nom, la structure ou le message contient un mot de la liste des mots interdits (que seule l'API connaît ; elle a refusé la demande). Rien n'est envoyé ni enregistré.
  | { status: "error"; code: "forbidden"; values: FormValues };

/** Aide au développement (jamais renvoyée en production) : pourquoi « Succès » s'affiche sans qu'aucun e-mail ne parte. */
export type DevNote = "dry-run" | "robot-trap" | "too-fast";
const DEV = process.env.NODE_ENV === "development";

// Limite d'envois par adresse (mémoire de l'instance : suffisant contre un envoi en boucle simple, pas une protection absolue).
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function tooMany(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

// Confirmation : au plus 2 par adresse et par heure, pour que le formulaire ne serve pas à inonder la boîte de quelqu'un d'autre.
const CONFIRM_WINDOW_MS = 60 * 60_000;
const CONFIRM_MAX = 2;
const confirmed = new Map<string, number[]>();

function mayConfirm(email: string): boolean {
  const key = email.toLowerCase();
  const now = Date.now();
  const recent = (confirmed.get(key) ?? []).filter((t) => now - t < CONFIRM_WINDOW_MS);
  if (recent.length >= CONFIRM_MAX) {
    confirmed.set(key, recent);
    return false;
  }
  recent.push(now);
  confirmed.set(key, recent);
  if (confirmed.size > 5000) confirmed.clear();
  return true;
}

/** « v***@yahoo.com » : pour les journaux, sans écrire l'adresse en entier. */
function maskEmail(email: string): string {
  const [name = "", domain = ""] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
}

/**
 * Ce que le mail à l'équipe dit de l'historique de l'adresse (R4) : l'historique renvoyé par l'API ; « indisponible » si le dépôt a échoué ou si l'API n'a pas pu le calculer ;
 * rien du tout si le dépôt est désactivé (pas d'API configurée : il n'y a pas de base à interroger).
 */
function historiquePourLeMail(depot: DepotResult): HistoriqueMail | undefined {
  if (depot.status === "ok") return depot.historique ?? "indisponible";
  if (depot.status === "failed") return "indisponible";
  return undefined;
}

export async function sendForm(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = parseForm(formData);

  // Piège à robots n°1 : champ invisible pour les humains (nom volontairement banal, pour que l'autocomplétion du navigateur ne le remplisse pas).
  // On répond « succès » pour ne rien apprendre au robot.
  const honeypot = formData.get(HONEYPOT_FIELD);
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    console.info("[form] ignoré : le champ piège anti-robot était rempli. Aucun e-mail envoyé.");
    return DEV ? { status: "success", devNote: "robot-trap" } : { status: "success" };
  }

  // Piège à robots n°2 : formulaire envoyé en moins de 2 secondes. (Sans JavaScript, l'horodatage est absent : on laisse passer.)
  const ts = Number(formData.get("ts"));
  if (Number.isFinite(ts) && ts > 0 && Date.now() - ts < 2000) {
    console.info("[form] ignoré : formulaire envoyé en moins de 2 secondes (anti-robot). Aucun e-mail envoyé.");
    return DEV ? { status: "success", devNote: "too-fast" } : { status: "success" };
  }

  const errors = validate(values);
  if (Object.keys(errors).length > 0) return { status: "error", code: "invalid", errors, values };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (tooMany(ip)) return { status: "error", code: "failed", values };

  const locale = String(formData.get("locale") ?? "fr").slice(0, 5);
  const page = String(formData.get("page") ?? "").slice(0, 200);
  // Deux copies de la demande : l'enregistrement dans le back-office (page « Demandes », étape 10.6) et l'e-mail à l'équipe. Elles sont indépendantes :
  // la demande est réussie si AU MOINS UNE a réussi. Mais le dépôt se fait TOUJOURS EN PREMIER, pour deux raisons :
  //  - R2 (un seul essai gratuit par adresse e-mail) : pour un ESSAI l'API peut répondre « cette adresse a déjà eu son essai » ; dans ce cas rien ne part à l'équipe ;
  //  - R3 : l'API refuse un texte qui contient un mot de la liste des mots interdits (nom, structure, message), pour TOUS les formulaires ; dans ce cas rien ne part à l'équipe ;
  //  - R4 : l'API répond aussi ce que la même adresse avait déjà demandé avant, et le mail à l'équipe le dit en première ligne.
  // La personne attend donc le dépôt puis le mail, l'un après l'autre (avant R4, Contact et Démo les lançaient en même temps). Si l'API ne répond pas, ou n'est pas
  // configurée, on envoie l'e-mail comme avant : sans contrôle d'essai, et avec « Historique indisponible » (ou sans ligne si l'API n'est pas configurée).
  const depot: DepotResult = await deposerDemande(values, { locale, page });
  if (values.kind === "trial" && depot.status === "exists") {
    // Aucune donnée personnelle dans cette ligne.
    console.info("[form] trial : refusé, cette adresse a déjà utilisé l'essai gratuit. Aucun e-mail envoyé, rien enregistré.");
    return { status: "error", code: "used", values };
  }
  if (depot.status === "forbidden") {
    // R3, tous les formulaires : la liste des mots interdits vit dans la base et n'est lisible que par l'API (la clé du site ne la voit pas). Aucune donnée personnelle dans cette ligne,
    // et surtout pas le mot : le site ne le connaît pas.
    console.info(`[form] ${values.kind} : refusé, le texte contient un terme de la liste des mots interdits. Aucun e-mail envoyé, rien enregistré.`);
    return { status: "error", code: "forbidden", values };
  }
  const result = await sendFormMail(values, { locale, page, historique: historiquePourLeMail(depot) });
  const dryRun = process.env.MAIL_DRY_RUN === "1";
  if (depot.status === "ok") {
    console.info(`[form] ${values.kind} : demande enregistrée dans le back-office (page Demandes).`);
  } else if (depot.status === "failed") {
    // Jamais de nom, d'e-mail ni de message dans cette ligne : seulement le motif.
    console.error(`[form] ${values.kind} : demande NON enregistrée dans le back-office (${depot.detail}).${result.ok ? " L'e-mail à l'équipe, lui, est parti." : ""}`);
  }
  if (!result.ok && depot.status !== "ok") return { status: "error", code: "failed", values };
  if (!result.ok) {
    console.warn(`[form] ${values.kind} : l'e-mail à l'équipe n'est PAS parti (${result.reason}), mais la demande est bien dans le back-office : l'équipe la verra dans la page Demandes.`);
  } else {
    // Le journal dit où part le message de l'équipe (MAIL_TO ou, à défaut, l'adresse de CONTACT) : c'est la première chose à regarder si « rien n'arrive ».
    console.info(dryRun ? `[form] ${values.kind} : MODE TEST (MAIL_DRY_RUN=1), rien n'a été envoyé.` : `[form] ${values.kind} : e-mail envoyé à l'équipe, destinataire ${FORM_RECIPIENT}.`);
  }

  // La demande est enregistrée (par e-mail, par la base, ou les deux) : la confirmation à la personne est un plus. Si elle échoue, la demande reste réussie.
  if (!CONFIRMED_KINDS.includes(values.kind)) {
    console.info(`[form] ${values.kind} : pas de confirmation prévue pour ce formulaire (voir CONFIRMED_KINDS).`);
  } else if (!mayConfirm(values.email)) {
    console.info(`[form] ${values.kind} : confirmation NON envoyée à ${maskEmail(values.email)} (limite de 2 confirmations par adresse et par heure).`);
  } else {
    const confirmation = await sendConfirmationMail(values, { locale });
    if (confirmation.ok) {
      console.info(dryRun ? `[form] ${values.kind} : confirmation simulée pour ${maskEmail(values.email)}.` : `[form] ${values.kind} : confirmation acceptée par le serveur d'envoi pour ${maskEmail(values.email)} (si rien n'arrive : courriers indésirables, ou refus signalé par un message d'erreur dans la boîte de l'expéditeur).`);
      return { status: "success", confirmation: true, ...(DEV && dryRun && { devNote: "dry-run" as const }) };
    }
    console.info(`[form] ${values.kind} : confirmation NON envoyée à ${maskEmail(values.email)} (voir la ligne « [mail] confirmation impossible » juste au-dessus).`);
  }
  return DEV && dryRun ? { status: "success", devNote: "dry-run" } : { status: "success" };
}
