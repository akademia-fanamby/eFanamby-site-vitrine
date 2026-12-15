import { beforeEach, describe, expect, it, vi } from "vitest";

const sendFormMail = vi.fn();
const sendConfirmationMail = vi.fn();
const deposerDemande = vi.fn();
const headerStore = new Map<string, string>();

vi.mock("@/lib/mail", () => ({
  sendFormMail: (...a: unknown[]) => sendFormMail(...a),
  sendConfirmationMail: (...a: unknown[]) => sendConfirmationMail(...a),
}));
vi.mock("@/lib/demande", () => ({ deposerDemande: (...a: unknown[]) => deposerDemande(...a) }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: (k: string) => headerStore.get(k.toLowerCase()) ?? null }) }));

type SendForm = typeof import("@/app/actions/send-form").sendForm;
let sendForm: SendForm;

function data(fields: Record<string, string> = {}): FormData {
  const d = new FormData();
  const base = { kind: "contact", name: "Rado", structure: "", email: "rado@exemple.mg", message: "Bonjour", consent: "on", locale: "fr", page: "/fr/contact", ...fields };
  for (const [k, v] of Object.entries(base)) d.set(k, v);
  return d;
}
const idle = { status: "idle" } as const;

beforeEach(async () => {
  // Module rechargé à chaque test : la limite d'envois (mémoire du module) repart de zéro.
  vi.resetModules();
  sendFormMail.mockReset().mockResolvedValue({ ok: true });
  sendConfirmationMail.mockReset().mockResolvedValue({ ok: true });
  // Par défaut le dépôt dans le back-office est désactivé (pas d'adresse d'API) : le formulaire se comporte comme avant l'étape 10.6.
  deposerDemande.mockReset().mockResolvedValue({ status: "disabled" });
  headerStore.clear();
  headerStore.set("x-forwarded-for", "10.0.0.1");
  ({ sendForm } = await import("@/app/actions/send-form"));
});

describe("sendForm", () => {
  it("envoie le message et répond « success » pour une demande valide", async () => {
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(sendFormMail).toHaveBeenCalledTimes(1);
    expect(sendFormMail.mock.calls[0][1]).toEqual({ locale: "fr", page: "/fr/contact" });
  });

  it("renvoie les erreurs de champ sans envoyer de mail", async () => {
    const r = await sendForm(idle, data({ email: "pas-un-mail", name: "", consent: "" }));
    expect(r).toMatchObject({ status: "error", code: "invalid", errors: { email: "email", name: "required", consent: "consent" } });
    expect(sendFormMail).not.toHaveBeenCalled();
  });

  it("rend les valeurs saisies pour ne pas vider le formulaire", async () => {
    const r = await sendForm(idle, data({ email: "x", name: "Rado" }));
    expect(r.status === "error" && r.values.name).toBe("Rado");
  });

  it("le piège à robots (champ-piège rempli) répond « success » sans rien envoyer", async () => {
    expect(await sendForm(idle, data({ hp_note: "http://spam.example" }))).toEqual({ status: "success" });
    expect(sendFormMail).not.toHaveBeenCalled();
  });

  it("un formulaire envoyé en moins de 2 secondes est ignoré en silence", async () => {
    expect(await sendForm(idle, data({ ts: String(Date.now() - 300) }))).toEqual({ status: "success" });
    expect(sendFormMail).not.toHaveBeenCalled();
  });

  it("un formulaire envoyé après 2 secondes passe, et l'absence d'horodatage aussi", async () => {
    await sendForm(idle, data({ ts: String(Date.now() - 5000) }));
    await sendForm(idle, data());
    expect(sendFormMail).toHaveBeenCalledTimes(2);
  });

  it("limite à 5 envois par adresse IP, sans toucher aux autres adresses", async () => {
    for (let i = 0; i < 5; i++) expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(await sendForm(idle, data())).toMatchObject({ status: "error", code: "failed" });
    expect(sendFormMail).toHaveBeenCalledTimes(5);
    headerStore.set("x-forwarded-for", "10.0.0.2, 172.16.0.1");
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
  });

  it("répond « failed » si l'envoi du mail échoue", async () => {
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    expect(await sendForm(idle, data())).toMatchObject({ status: "error", code: "failed" });
  });

  it("borne la langue et la page transmises", async () => {
    await sendForm(idle, data({ locale: "fr-FR-extra-long", page: "x".repeat(500) }));
    const meta = sendFormMail.mock.calls[0][1] as { locale: string; page: string };
    expect(meta.locale.length).toBeLessThanOrEqual(5);
    expect(meta.page.length).toBeLessThanOrEqual(200);
  });
});

describe("sendForm : e-mail de confirmation", () => {
  const trial = (fields: Record<string, string> = {}) => data({ kind: "trial", page: "/fr/essai-gratuit", ...fields });

  it("envoie une confirmation à la personne pour un essai gratuit, et le dit à l'écran", async () => {
    expect(await sendForm(idle, trial())).toEqual({ status: "success", confirmation: true });
    expect(sendConfirmationMail).toHaveBeenCalledTimes(1);
    expect(sendConfirmationMail.mock.calls[0][0]).toMatchObject({ kind: "trial", email: "rado@exemple.mg" });
    expect(sendConfirmationMail.mock.calls[0][1]).toEqual({ locale: "fr" });
  });

  it("en envoie aussi une pour une demande de démo", async () => {
    expect(await sendForm(idle, trial({ kind: "demo" }))).toEqual({ status: "success", confirmation: true });
  });

  it("n'en envoie pas pour le formulaire Contact", async () => {
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(sendConfirmationMail).not.toHaveBeenCalled();
  });

  it("si la confirmation échoue, la demande reste réussie (sans mention de confirmation)", async () => {
    sendConfirmationMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    expect(await sendForm(idle, trial())).toEqual({ status: "success" });
  });

  it("si le message à l'équipe échoue, aucune confirmation n'est envoyée", async () => {
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    expect(await sendForm(idle, trial())).toMatchObject({ status: "error", code: "failed" });
    expect(sendConfirmationMail).not.toHaveBeenCalled();
  });

  it("limite à 2 confirmations par adresse et par heure (majuscules ignorées), mais la demande part toujours", async () => {
    await sendForm(idle, trial({ email: "Victime@exemple.mg" }));
    await sendForm(idle, trial({ email: "victime@exemple.mg" }));
    const third = await sendForm(idle, trial({ email: "VICTIME@exemple.mg" }));
    expect(third).toEqual({ status: "success" });
    expect(sendFormMail).toHaveBeenCalledTimes(3);
    expect(sendConfirmationMail).toHaveBeenCalledTimes(2);
    // une autre adresse n'est pas touchée
    expect(await sendForm(idle, trial({ email: "autre@exemple.mg" }))).toEqual({ status: "success", confirmation: true });
  });

  it("le piège à robots ne déclenche aucune confirmation", async () => {
    await sendForm(idle, trial({ hp_note: "http://spam.example" }));
    expect(sendConfirmationMail).not.toHaveBeenCalled();
  });
});

describe("sendForm : enregistrement dans le back-office (étape 10.6)", () => {
  const trial = (fields: Record<string, string> = {}) => data({ kind: "trial", page: "/fr/essai-gratuit", ...fields });

  it("dépose la demande avec ce que la personne a écrit, la langue et la page", async () => {
    deposerDemande.mockResolvedValueOnce({ status: "ok" });
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(deposerDemande).toHaveBeenCalledTimes(1);
    expect(deposerDemande.mock.calls[0][0]).toMatchObject({ kind: "contact", name: "Rado", email: "rado@exemple.mg", message: "Bonjour", consent: true });
    expect(deposerDemande.mock.calls[0][1]).toEqual({ locale: "fr", page: "/fr/contact" });
    expect(sendFormMail).toHaveBeenCalledTimes(1);
  });

  it("le dépôt est fait AVANT l'e-mail pour tous les formulaires (R4 : le mail dit ce que l'API a répondu)", async () => {
    for (const kind of ["contact", "demo", "trial"]) {
      const ordre: string[] = [];
      deposerDemande.mockReset().mockImplementationOnce(async () => {
        ordre.push("depot");
        return { status: "ok" };
      });
      sendFormMail.mockReset().mockImplementationOnce(async () => {
        ordre.push("mail");
        return { ok: true };
      });
      await sendForm(idle, data({ kind, ts: "" }));
      expect(ordre, kind).toEqual(["depot", "mail"]);
    }
  });

  it("si l'e-mail échoue mais que le dépôt a réussi : succès (l'équipe verra la demande dans le back-office)", async () => {
    const avertir = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    deposerDemande.mockResolvedValueOnce({ status: "ok" });
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(avertir).toHaveBeenCalledWith(expect.stringContaining("PAS parti"));
  });

  it("si l'e-mail échoue mais que le dépôt a réussi, la confirmation à la personne part quand même", async () => {
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    deposerDemande.mockResolvedValueOnce({ status: "ok" });
    expect(await sendForm(idle, trial())).toEqual({ status: "success", confirmation: true });
  });

  it("si le dépôt échoue mais que l'e-mail est parti : succès, et l'échec est écrit dans le journal sans donnée personnelle", async () => {
    const erreur = vi.spyOn(console, "error").mockImplementation(() => undefined);
    deposerDemande.mockResolvedValueOnce({ status: "failed", detail: "HTTP 401 : EFANAMBY_API_KEY absente" });
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(erreur).toHaveBeenCalledTimes(1);
    const ligne = String(erreur.mock.calls[0][0]);
    expect(ligne).toContain("NON enregistrée");
    expect(ligne).toContain("HTTP 401");
    for (const secret of ["Rado", "rado@exemple.mg", "Bonjour"]) expect(ligne).not.toContain(secret);
  });

  it("si les deux échouent : « failed »", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    deposerDemande.mockResolvedValueOnce({ status: "failed", detail: "HTTP 500" });
    expect(await sendForm(idle, trial())).toMatchObject({ status: "error", code: "failed" });
    expect(sendConfirmationMail).not.toHaveBeenCalled();
  });

  it("si l'e-mail échoue et que le dépôt est désactivé : « failed » (comportement d'avant l'étape 10.6)", async () => {
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "not-configured" });
    expect(await sendForm(idle, data())).toMatchObject({ status: "error", code: "failed" });
  });

  it("ne dépose rien pour une demande invalide, un robot, un envoi trop rapide ou une adresse trop active", async () => {
    await sendForm(idle, data({ email: "pas-un-mail" }));
    await sendForm(idle, data({ hp_note: "http://spam.example" }));
    await sendForm(idle, data({ ts: String(Date.now() - 300) }));
    expect(deposerDemande).not.toHaveBeenCalled();
    for (let i = 0; i < 5; i++) await sendForm(idle, data());
    deposerDemande.mockClear();
    expect(await sendForm(idle, data())).toMatchObject({ status: "error", code: "failed" });
    expect(deposerDemande).not.toHaveBeenCalled();
  });

  it("le type « trial » du site est transmis tel quel au module de dépôt (la traduction en « essai » s'y fait)", async () => {
    await sendForm(idle, trial());
    expect(deposerDemande.mock.calls[0][0]).toMatchObject({ kind: "trial" });
  });
});

describe("sendForm : un seul essai gratuit par adresse e-mail (R2)", () => {
  const trial = (fields: Record<string, string> = {}) => data({ kind: "trial", page: "/fr/essai-gratuit", ...fields });

  it("pour un essai, le dépôt est fait AVANT l'e-mail à l'équipe (l'API peut refuser)", async () => {
    const ordre: string[] = [];
    deposerDemande.mockImplementationOnce(async () => {
      ordre.push("depot");
      return { status: "ok" };
    });
    sendFormMail.mockImplementationOnce(async () => {
      ordre.push("mail");
      return { ok: true };
    });
    expect(await sendForm(idle, trial())).toEqual({ status: "success", confirmation: true });
    expect(ordre).toEqual(["depot", "mail"]);
  });

  it("« essai déjà utilisé » : message d'erreur dédié, valeurs conservées, ni mail à l'équipe ni confirmation", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    deposerDemande.mockResolvedValueOnce({ status: "exists" });
    const r = await sendForm(idle, trial());
    expect(r).toMatchObject({ status: "error", code: "used", values: { kind: "trial", email: "rado@exemple.mg", name: "Rado", consent: true } });
    expect(sendFormMail).not.toHaveBeenCalled();
    expect(sendConfirmationMail).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledTimes(1);
    const ligne = String(info.mock.calls[0][0]);
    for (const secret of ["Rado", "rado@exemple.mg", "Bonjour"]) expect(ligne).not.toContain(secret);
  });

  it("la démo et le formulaire Contact ne sont pas limités : dépôt et e-mail ont lieu, même si l'API répondait « exists »", async () => {
    for (const kind of ["demo", "contact"]) {
      sendFormMail.mockClear();
      deposerDemande.mockClear().mockResolvedValueOnce({ status: "exists" });
      expect(await sendForm(idle, data({ kind }))).toMatchObject({ status: "success" });
      expect(sendFormMail).toHaveBeenCalledTimes(1);
      expect(deposerDemande).toHaveBeenCalledTimes(1);
    }
  });

  it("dépôt en échec (API éteinte, 409 générique, clé refusée) : l'e-mail part comme avant, l'essai n'est pas bloqué", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    deposerDemande.mockResolvedValueOnce({ status: "failed", detail: "fetch failed" });
    expect(await sendForm(idle, trial())).toEqual({ status: "success", confirmation: true });
    expect(sendFormMail).toHaveBeenCalledTimes(1);
  });

  it("dépôt désactivé (pas d'adresse d'API) : l'e-mail part comme avant", async () => {
    expect(await sendForm(idle, trial())).toEqual({ status: "success", confirmation: true });
    expect(sendFormMail).toHaveBeenCalledTimes(1);
  });

  it("dépôt en échec ET e-mail en échec : « failed » (pas « used »)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    sendFormMail.mockResolvedValueOnce({ ok: false, reason: "send-failed" });
    deposerDemande.mockResolvedValueOnce({ status: "failed", detail: "HTTP 500" });
    expect(await sendForm(idle, trial())).toMatchObject({ status: "error", code: "failed" });
  });

  it("un essai refusé compte quand même dans la limite de 5 envois par IP (pas de contournement par essais répétés)", async () => {
    deposerDemande.mockResolvedValue({ status: "exists" });
    for (let i = 0; i < 5; i++) expect(await sendForm(idle, trial())).toMatchObject({ code: "used" });
    expect(await sendForm(idle, trial())).toMatchObject({ status: "error", code: "failed" });
    expect(deposerDemande).toHaveBeenCalledTimes(5);
  });

  it("le piège à robots et l'envoi trop rapide ne déposent rien, même pour un essai", async () => {
    await sendForm(idle, trial({ hp_note: "http://spam.example" }));
    await sendForm(idle, trial({ ts: String(Date.now() - 300) }));
    expect(deposerDemande).not.toHaveBeenCalled();
  });
});

describe("sendForm : liste des mots interdits (R3)", () => {
  it("« forbidden » : message d'erreur dédié, valeurs conservées, ni mail à l'équipe ni confirmation, pour les 3 formulaires", async () => {
    for (const kind of ["contact", "demo", "trial"]) {
      const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
      deposerDemande.mockClear().mockResolvedValueOnce({ status: "forbidden" });
      const r = await sendForm(idle, data({ kind, message: "Un message avec un mot interdit" }));
      expect(r).toMatchObject({ status: "error", code: "forbidden", values: { kind, email: "rado@exemple.mg", name: "Rado", message: "Un message avec un mot interdit", consent: true } });
      expect(deposerDemande).toHaveBeenCalledTimes(1);
      expect(info).toHaveBeenCalledTimes(1);
      const ligne = String(info.mock.calls[0][0]);
      for (const secret of ["Rado", "rado@exemple.mg", "mot interdit", "Un message"]) expect(ligne).not.toContain(secret);
      info.mockRestore();
    }
    expect(sendFormMail).not.toHaveBeenCalled();
    expect(sendConfirmationMail).not.toHaveBeenCalled();
  });

  it("le dépôt est fait AVANT tout e-mail, et un refus ne laisse aucun e-mail partir même si l'envoi marcherait", async () => {
    const ordre: string[] = [];
    deposerDemande.mockImplementationOnce(async () => {
      ordre.push("depot");
      return { status: "forbidden" };
    });
    sendFormMail.mockImplementation(async () => {
      ordre.push("mail");
      return { ok: true };
    });
    expect(await sendForm(idle, data({ kind: "contact" }))).toMatchObject({ status: "error", code: "forbidden" });
    expect(ordre).toEqual(["depot"]);
  });

  it("un refus compte dans la limite de 5 envois par IP (pas de contournement par essais répétés)", async () => {
    deposerDemande.mockResolvedValue({ status: "forbidden" });
    for (let i = 0; i < 5; i++) expect(await sendForm(idle, data())).toMatchObject({ code: "forbidden" });
    expect(await sendForm(idle, data())).toMatchObject({ status: "error", code: "failed" });
    expect(deposerDemande).toHaveBeenCalledTimes(5);
  });

  it("un champ invalide passe avant (« invalid »), sans appeler l'API ; le piège à robots ne dépose rien", async () => {
    deposerDemande.mockResolvedValue({ status: "forbidden" });
    expect(await sendForm(idle, data({ email: "pas-un-mail" }))).toMatchObject({ status: "error", code: "invalid" });
    expect(await sendForm(idle, data({ hp_note: "http://spam.example" }))).toEqual({ status: "success" });
    expect(deposerDemande).not.toHaveBeenCalled();
  });

  it("après un refus, une demande corrigée passe normalement", async () => {
    deposerDemande.mockResolvedValueOnce({ status: "forbidden" }).mockResolvedValueOnce({ status: "ok" });
    expect(await sendForm(idle, data())).toMatchObject({ code: "forbidden" });
    expect(await sendForm(idle, data({ message: "Bonjour, une demande propre." }))).toMatchObject({ status: "success" });
    expect(sendFormMail).toHaveBeenCalledTimes(1);
  });
});

describe("sendForm : le mail à l'équipe dit si l'adresse a déjà écrit (R4)", () => {
  const historique = { total: 3, parType: { contact: 1, demo: 2, essai: 0 }, dernierType: "demo", derniereDate: "2026-12-10" };
  const metaDuMail = () => sendFormMail.mock.calls[0][1] as { locale: string; page: string; historique?: unknown };

  it("transmet à l'e-mail l'historique renvoyé par l'API", async () => {
    deposerDemande.mockResolvedValueOnce({ status: "ok", historique });
    expect(await sendForm(idle, data({ kind: "demo", page: "/fr/essai-gratuit" }))).toEqual({ status: "success", confirmation: true });
    expect(sendFormMail).toHaveBeenCalledTimes(1);
    expect(metaDuMail()).toEqual({ locale: "fr", page: "/fr/essai-gratuit", historique });
  });

  it("transmet aussi la première demande (total 0)", async () => {
    const premiere = { total: 0, parType: { contact: 0, demo: 0, essai: 0 }, dernierType: null, derniereDate: null };
    deposerDemande.mockResolvedValueOnce({ status: "ok", historique: premiere });
    await sendForm(idle, data());
    expect(metaDuMail().historique).toEqual(premiere);
  });

  it("dépôt réussi mais sans historique (ancienne API, calcul en échec) : le mail dit « indisponible »", async () => {
    deposerDemande.mockResolvedValueOnce({ status: "ok" });
    await sendForm(idle, data());
    expect(metaDuMail().historique).toBe("indisponible");
  });

  it("dépôt en échec : le mail part quand même, avec « indisponible »", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    deposerDemande.mockResolvedValueOnce({ status: "failed", detail: "fetch failed" });
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
    expect(metaDuMail().historique).toBe("indisponible");
  });

  it("dépôt désactivé (pas d'API configurée) : aucune ligne d'historique dans le mail", async () => {
    await sendForm(idle, data());
    expect(metaDuMail().historique).toBeUndefined();
  });

  it("les demandes de démo répétées ne sont jamais refusées : chaque envoi dépose et envoie le mail", async () => {
    for (let i = 0; i < 4; i++) {
      deposerDemande.mockResolvedValueOnce({ status: "ok", historique: { ...historique, total: i } });
      expect(await sendForm(idle, data({ kind: "demo" }))).toMatchObject({ status: "success" });
    }
    expect(deposerDemande).toHaveBeenCalledTimes(4);
    expect(sendFormMail).toHaveBeenCalledTimes(4);
    expect((sendFormMail.mock.calls[3][1] as { historique: { total: number } }).historique.total).toBe(3);
  });

  it("l'historique n'est jamais écrit dans les journaux du site (ni adresse, ni nom, ni message)", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    deposerDemande.mockResolvedValueOnce({ status: "ok", historique });
    await sendForm(idle, data({ kind: "demo" }));
    const lignes = info.mock.calls.map((c) => String(c[0])).join("\n");
    for (const secret of ["Rado", "rado@exemple.mg", "Bonjour"]) expect(lignes).not.toContain(secret);
  });
});
