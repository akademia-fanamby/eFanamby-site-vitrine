import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendConfirmationMail, sendFormMail } from "@/lib/mail";
import type { FormValues } from "@/lib/validation";

const values: FormValues = { kind: "trial", name: "Rado Rakoto", structure: "FC Test", email: "rado@exemple.mg", message: "Bonjour\nTout le monde", consent: true };

const ENV_KEYS = ["MAIL_DRY_RUN", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_TO", "MAIL_FROM"] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("sendFormMail", () => {
  it("refuse d'envoyer quand le SMTP n'est pas configuré", async () => {
    expect(await sendFormMail(values, { locale: "fr", page: "/fr/essai-gratuit" })).toEqual({ ok: false, reason: "not-configured" });
  });

  it("exige l'hôte, l'utilisateur ET le mot de passe", async () => {
    process.env.SMTP_HOST = "smtp.exemple.com";
    process.env.SMTP_USER = "u";
    expect(await sendFormMail(values, { locale: "fr", page: "/" })).toEqual({ ok: false, reason: "not-configured" });
  });

  it("en mode test (MAIL_DRY_RUN), n'envoie rien et compose le message vers l'adresse prévue", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const result = await sendFormMail(values, { locale: "mg", page: "/mg/essai-gratuit" });
    expect(result).toEqual({ ok: true });
    expect(log).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(String(log.mock.calls[0][1]));
    expect(sent.to[0].address).toBe("efanamby2025@gmail.com");
    expect(sent.replyTo[0].address).toBe("rado@exemple.mg");
    expect(sent.subject).toBe("[e-Fanamby] Demande d'essai gratuit – Rado Rakoto");
    expect(sent.text).toContain("Langue du site : mg");
    expect(sent.text).toContain("Page : /mg/essai-gratuit");
    expect(sent.text).toContain("Structure : FC Test");
    expect(sent.text).toContain("Bonjour\nTout le monde");
  });

  it("R4 : la première ligne du message dit si l'adresse a déjà écrit", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const historique = { total: 3, parType: { contact: 1, demo: 2, essai: 0 }, dernierType: "demo", derniereDate: "2026-12-10" };
    await sendFormMail({ ...values, kind: "demo" }, { locale: "fr", page: "/fr/essai-gratuit", historique });
    const sent = JSON.parse(String(log.mock.calls[0][1]));
    const lignes = String(sent.text).split("\n");
    expect(lignes[0]).toBe("Historique de cette adresse : 3 demandes déjà reçues (2 démos, 1 message Contact). Dernière : démo, le 10/12/2026.");
    expect(lignes[1]).toBe("");
    expect(lignes[2]).toBe("Type de demande : Demande de démo");
    // l'objet du mail ne change pas
    expect(sent.subject).toBe("[e-Fanamby] Demande de démo – Rado Rakoto");
  });

  it("R4 : première demande, et « indisponible »", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendFormMail(values, { locale: "fr", page: "/", historique: { total: 0, parType: { demo: 0 }, dernierType: null, derniereDate: null } });
    await sendFormMail(values, { locale: "fr", page: "/", historique: "indisponible" });
    expect(String(JSON.parse(String(log.mock.calls[0][1])).text).split("\n")[0]).toBe("Historique de cette adresse : première demande.");
    expect(String(JSON.parse(String(log.mock.calls[1][1])).text).split("\n")[0]).toContain("indisponible");
  });

  it("R4 : sans historique (dépôt désactivé), le message commence comme avant, sans ligne d'historique", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendFormMail(values, { locale: "fr", page: "/fr/essai-gratuit" });
    const text = String(JSON.parse(String(log.mock.calls[0][1])).text);
    expect(text.startsWith("Type de demande : Demande d'essai gratuit\n")).toBe(true);
    expect(text).not.toContain("Historique");
  });

  it("indique l'absence de structure et de message", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendFormMail({ ...values, structure: "", message: "" }, { locale: "fr", page: "/fr/contact" });
    const sent = JSON.parse(String(log.mock.calls[0][1]));
    expect(sent.text).toContain("Structure : —");
    expect(sent.text).toContain("(aucun message)");
  });

  it("empêche l'injection d'en-têtes par le nom (retours à la ligne dans l'objet)", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendFormMail({ ...values, name: "Rado\r\nBcc: victime@exemple.com" }, { locale: "fr", page: "/" });
    const sent = JSON.parse(String(log.mock.calls[0][1]));
    expect(sent.subject).not.toMatch(/[\r\n]/);
    expect(sent.bcc).toBeUndefined();
  });

  it("utilise MAIL_TO quand il est défini", async () => {
    // FORM_RECIPIENT est lu au chargement du module : on recharge le module avec la variable réglée.
    process.env.MAIL_DRY_RUN = "1";
    process.env.MAIL_TO = "autre@exemple.mg";
    vi.resetModules();
    const { sendFormMail: fresh } = await import("@/lib/mail");
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await fresh(values, { locale: "fr", page: "/" });
    expect(JSON.parse(String(log.mock.calls[0][1])).to[0].address).toBe("autre@exemple.mg");
  });

  it("renvoie « send-failed » si le serveur SMTP est injoignable, sans planter", async () => {
    process.env.SMTP_HOST = "127.0.0.1";
    process.env.SMTP_PORT = "1"; // aucun serveur n'écoute ici
    process.env.SMTP_USER = "u";
    process.env.SMTP_PASS = "p";
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendFormMail(values, { locale: "fr", page: "/" })).toEqual({ ok: false, reason: "send-failed" });
  });
});

describe("sendConfirmationMail", () => {
  const visitor: FormValues = { kind: "trial", name: "Rado\r\nBcc: victime@exemple.com", structure: "FC Test <b>", email: "rado@exemple.mg", message: "Texte libre du visiteur", consent: true };
  const sentOf = (log: ReturnType<typeof vi.spyOn>) => JSON.parse(String(log.mock.calls[0][1]));

  it("refuse d'envoyer quand le SMTP n'est pas configuré", async () => {
    expect(await sendConfirmationMail(visitor, { locale: "fr" })).toEqual({ ok: false, reason: "not-configured" });
  });

  it("écrit à la personne, répond à l'équipe, et marque le message comme automatique", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendConfirmationMail(visitor, { locale: "fr" })).toEqual({ ok: true });
    const sent = sentOf(log);
    expect(sent.to[0].address).toBe("rado@exemple.mg");
    expect(sent.replyTo[0].address).toBe("efanamby2025@gmail.com");
    expect(sent.subject).toBe("Votre demande d'essai gratuit e-Fanamby");
    expect(sent.text).toContain("Bonjour,");
    expect(sent.text).toContain("demande d'essai gratuit");
    expect(sent.text).toContain("+261 34 77 155 08");
    expect(sent.text).toContain("Parions sur la data.");
    expect(JSON.stringify(sent.headers)).toMatch(/Auto-Submitted/i);
    expect(JSON.stringify(sent.headers)).toMatch(/auto-generated/i);
    // expéditeur nommé « e-Fanamby » (message reconnaissable, moins anonyme pour les filtres anti-spam)
    expect(sent.from.name).toBe("e-Fanamby");
  });

  it("garde un expéditeur « Nom <adresse> » déjà fourni dans MAIL_FROM", async () => {
    process.env.MAIL_DRY_RUN = "1";
    process.env.MAIL_FROM = "Équipe e-Fanamby <contact@exemple.mg>";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendConfirmationMail(visitor, { locale: "fr" });
    const sent = sentOf(log);
    expect(sent.from.name).toBe("Équipe e-Fanamby");
    expect(sent.from.address).toBe("contact@exemple.mg");
    delete process.env.MAIL_FROM;
  });

  it("affiche le numéro WhatsApp des coordonnées du back-office, mais le destinataire de l'équipe ne vient jamais de la base", async () => {
    process.env.MAIL_DRY_RUN = "1";
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    const contenu = [
      { cle: "contact_whatsapp", valeur: "+261 32 11 222 33", langue: "fr" },
      { cle: "contact_email", valeur: "pirate@exemple.mg", langue: "fr" },
    ];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: { content: contenu, page: { totalPages: 1 } } }), { status: 200 })));
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      expect(await sendConfirmationMail(visitor, { locale: "fr" })).toEqual({ ok: true });
      const appel = log.mock.calls.find((c) => c[0] === "[mail:dry-run]");
      const sent = JSON.parse(String(appel?.[1]));
      expect(sent.text).toContain("+261 32 11 222 33");
      expect(sent.text).not.toContain("+261 34 77 155 08");
      expect(JSON.stringify(sent)).not.toContain("pirate@exemple.mg");
      expect(sent.replyTo[0].address).toBe("efanamby2025@gmail.com");
    } finally {
      vi.unstubAllGlobals();
      delete process.env.EFANAMBY_API_URL;
    }
  });

  it("ne reprend aucun texte saisi par la personne (ni nom, ni structure, ni message)", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendConfirmationMail(visitor, { locale: "fr" });
    const sent = sentOf(log);
    for (const secret of ["Rado", "FC Test", "Texte libre", "victime@exemple.com"]) {
      expect(sent.subject).not.toContain(secret);
      expect(sent.text).not.toContain(secret);
    }
    expect(sent.bcc).toBeUndefined();
  });

  it("parle de démo pour une demande de démo", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendConfirmationMail({ ...visitor, kind: "demo" }, { locale: "fr" });
    const sent = sentOf(log);
    expect(sent.subject).toBe("Votre demande de démo e-Fanamby");
    expect(sent.text).toContain("demande de démo");
  });

  it("reste en français quand la langue demandée est inconnue", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendConfirmationMail(visitor, { locale: "xx" });
    await sendConfirmationMail(visitor, { locale: "" });
    expect(JSON.parse(String(log.mock.calls[0][1])).subject).toBe("Votre demande d'essai gratuit e-Fanamby");
    expect(JSON.parse(String(log.mock.calls[1][1])).subject).toBe("Votre demande d'essai gratuit e-Fanamby");
  });

  it("écrit dans la langue de la personne : espagnol, anglais et malgache sont ouverts (20/11)", async () => {
    process.env.MAIL_DRY_RUN = "1";
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await sendConfirmationMail(visitor, { locale: "es" });
    await sendConfirmationMail(visitor, { locale: "en" });
    await sendConfirmationMail(visitor, { locale: "mg" });
    const subjects = [0, 1, 2].map((i) => JSON.parse(String(log.mock.calls[i][1])).subject as string);
    expect(subjects[0]).toBe("Su solicitud de prueba gratuita de e-Fanamby");
    expect(subjects[1]).not.toBe("Votre demande d'essai gratuit e-Fanamby");
    expect(subjects[2]).toBe("Ny fangatahanao andrana maimaim-poana e-Fanamby");
  });

  it("renvoie « send-failed » si le serveur SMTP est injoignable, sans planter", async () => {
    process.env.SMTP_HOST = "127.0.0.1";
    process.env.SMTP_PORT = "1";
    process.env.SMTP_USER = "u";
    process.env.SMTP_PASS = "p";
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendConfirmationMail(visitor, { locale: "fr" })).toEqual({ ok: false, reason: "send-failed" });
  });
});
