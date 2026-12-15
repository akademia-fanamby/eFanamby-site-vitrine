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

  it("e-mail et dépôt sont lancés en même temps (le second ne attend pas la fin du premier)", async () => {
    let signaler: () => void = () => undefined;
    const deposeAppele = new Promise<void>((resolve) => (signaler = resolve));
    deposerDemande.mockImplementationOnce(async () => {
      signaler();
      return { status: "ok" };
    });
    // Si le dépôt n'était lancé qu'après l'e-mail, ce test resterait bloqué ici.
    sendFormMail.mockImplementationOnce(async () => {
      await deposeAppele;
      return { ok: true };
    });
    expect(await sendForm(idle, data())).toEqual({ status: "success" });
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

  it("la démo et le formulaire Contact ne sont pas limités : e-mail et dépôt restent lancés ensemble, même si l'API répond « exists »", async () => {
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
