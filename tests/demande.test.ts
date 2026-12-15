import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEPOT_TIMEOUT_MS, TYPE_DEMANDE, corpsDepot, deposerDemande } from "@/lib/demande";
import type { FormValues } from "@/lib/validation";

const CLE = "cle-de-test-0123456789abcdefghijklmnop";
const valeurs: FormValues = { kind: "trial", name: "Rado Unique", structure: "Club Unique", email: "rado.unique@exemple.mg", message: "Message unique", consent: true };
const meta = { locale: "mg", page: "/mg/essai-gratuit" };

function reponse(status: number, corps?: unknown): Response {
  return new Response(corps === undefined ? null : JSON.stringify(corps), { status, headers: { "Content-Type": "application/json" } });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("EFANAMBY_API_URL", "http://api.test/efanamby-v/");
  vi.stubEnv("EFANAMBY_API_KEY", CLE);
  fetchMock = vi.fn().mockResolvedValue(reponse(201, { status: 201, message: "Demande enregistrée", data: null }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("corpsDepot : ce que le site envoie", () => {
  it("traduit « trial » en « essai » et garde « contact » et « demo »", () => {
    expect(TYPE_DEMANDE).toEqual({ contact: "contact", trial: "essai", demo: "demo" });
    expect(corpsDepot({ ...valeurs, kind: "trial" }, meta).type).toBe("essai");
    expect(corpsDepot({ ...valeurs, kind: "contact" }, meta).type).toBe("contact");
    expect(corpsDepot({ ...valeurs, kind: "demo" }, meta).type).toBe("demo");
  });

  it("envoie uniquement ce que la personne a écrit ou accepté : jamais de statut, de date ni de version de consentement", () => {
    const corps = corpsDepot(valeurs, meta);
    expect(corps).toEqual({
      type: "essai",
      nom: "Rado Unique",
      structure: "Club Unique",
      email: "rado.unique@exemple.mg",
      message: "Message unique",
      langue: "mg",
      pageOrigine: "/mg/essai-gratuit",
      consentement: true,
    });
  });

  it("omet la structure et le message quand ils sont vides", () => {
    const corps = corpsDepot({ ...valeurs, structure: "", message: "" }, meta);
    expect(corps).not.toHaveProperty("structure");
    expect(corps).not.toHaveProperty("message");
  });

  it("omet une langue inconnue (l'API prend alors la langue par défaut) et une page vide", () => {
    const corps = corpsDepot(valeurs, { locale: "xx", page: "" });
    expect(corps).not.toHaveProperty("langue");
    expect(corps).not.toHaveProperty("pageOrigine");
  });
});

describe("deposerDemande", () => {
  it("appelle POST /tdemandes/deposer avec la clé du site et répond « ok » sur 201", async () => {
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://api.test/efanamby-v/tdemandes/deposer");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBe(CLE);
    expect(JSON.parse(String(init.body))).toEqual(corpsDepot(valeurs, meta));
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(DEPOT_TIMEOUT_MS).toBeGreaterThanOrEqual(4000);
  });

  it("201 avec l'historique de l'adresse (R4) : « ok » le transmet", async () => {
    const historique = { total: 2, parType: { contact: 0, demo: 2, essai: 0 }, dernierType: "demo", derniereDate: "2026-12-05" };
    fetchMock.mockResolvedValueOnce(reponse(201, { status: 201, message: "Demande enregistrée", data: historique }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "ok", historique });
  });

  it("201 avec une forme inattendue ou un corps illisible : « ok » sans historique, jamais un échec (la demande est enregistrée)", async () => {
    for (const r of [
      reponse(201, { status: 201, data: { total: "deux" } }),
      reponse(201, { status: 201, data: { total: 1, parType: null } }),
      new Response("pas du json", { status: 201 }),
      new Response(null, { status: 201 }),
    ]) {
      fetchMock.mockResolvedValueOnce(r);
      const resultat = await deposerDemande(valeurs, meta);
      expect(resultat).toEqual({ status: "ok" });
      expect(resultat).not.toHaveProperty("historique");
    }
  });

  it("l'historique ne contient jamais ce que la personne a écrit (il vient de l'API, mais le test garde la règle)", async () => {
    fetchMock.mockResolvedValueOnce(reponse(201, { status: 201, data: { total: 0, parType: { demo: 0 }, dernierType: null, derniereDate: null } }));
    const texte = JSON.stringify(await deposerDemande(valeurs, meta));
    for (const secret of [CLE, "Rado Unique", "Club Unique", "rado.unique@exemple.mg", "Message unique"]) expect(texte).not.toContain(secret);
  });

  it("est désactivé sans adresse d'API : aucun appel", async () => {
    vi.stubEnv("EFANAMBY_API_URL", "");
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "disabled" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("est désactivé sans clé : aucun appel", async () => {
    vi.stubEnv("EFANAMBY_API_KEY", "");
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "disabled" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("400 : le motif reprend le message de l'API (les noms de champs refusés)", async () => {
    fetchMock.mockResolvedValueOnce(reponse(400, { status: 400, message: "Demande invalide : email, nom" }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 400 : Demande invalide : email, nom" });
  });

  it("401 et 403 : le motif oriente vers la clé ou la version de l'API", async () => {
    for (const code of [401, 403]) {
      fetchMock.mockResolvedValueOnce(reponse(code));
      const r = await deposerDemande(valeurs, meta);
      expect(r.status).toBe("failed");
      expect(r.status === "failed" && r.detail).toContain(`HTTP ${code}`);
      expect(r.status === "failed" && r.detail).toContain("EFANAMBY_API_KEY");
    }
  });

  it("429 : le plafond de dépôts de l'API est nommé", async () => {
    fetchMock.mockResolvedValueOnce(reponse(429));
    const r = await deposerDemande(valeurs, meta);
    expect(r.status === "failed" && r.detail).toContain("plafond");
  });

  it("409 avec le code « essai_deja_utilise » : « exists » (R2, un seul essai gratuit par adresse e-mail)", async () => {
    fetchMock.mockResolvedValueOnce(reponse(409, { status: 409, message: "Essai gratuit déjà utilisé avec cette adresse", errors: "essai_deja_utilise" }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "exists" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("422 avec le code « mot_interdit » : « forbidden » (R3, un mot de la liste des mots interdits), pour tous les types", async () => {
    for (const kind of ["trial", "demo", "contact"] as const) {
      fetchMock.mockResolvedValueOnce(reponse(422, { status: 422, message: "Demande refusée : termes non acceptés dans message", errors: "mot_interdit" }));
      expect(await deposerDemande({ ...valeurs, kind }, meta)).toEqual({ status: "forbidden" });
    }
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("un 422 sans le code « mot_interdit », ou illisible, reste un échec (jamais « termes non acceptés » sans que l'API l'ait dit)", async () => {
    fetchMock.mockResolvedValueOnce(reponse(422, { status: 422, message: "Autre refus", errors: "autre_chose" }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 422" });
    fetchMock.mockResolvedValueOnce(new Response("<html>Unprocessable</html>", { status: 422 }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 422" });
    fetchMock.mockResolvedValueOnce(reponse(422));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 422" });
  });

  it("le code « mot_interdit » sur un autre statut que 422 n'est pas pris pour un refus", async () => {
    for (const status of [400, 409, 500]) {
      fetchMock.mockResolvedValueOnce(reponse(status, { message: "x", errors: "mot_interdit" }));
      // (un 400 cite aussi le message de l'API : seul le statut compte ici)
      expect(await deposerDemande(valeurs, meta)).toMatchObject({ status: "failed", detail: expect.stringContaining(`HTTP ${status}`) });
    }
  });

  it("409 générique de l'API (contrainte de la base) : reste un échec, jamais un « exists »", async () => {
    fetchMock.mockResolvedValueOnce(reponse(409, { status: 409, message: "Constraint violation", errors: "duplicate key" }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 409" });
  });

  it("409 sans corps lisible : « failed » sans exception", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>Conflict</html>", { status: 409 }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 409" });
  });

  it("le code « essai_deja_utilise » sur un autre statut que 409 n'est pas pris pour un refus", async () => {
    fetchMock.mockResolvedValueOnce(reponse(500, { message: "An unexpected error occurred", errors: "essai_deja_utilise" }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 500" });
  });

  it("500 : le code seul", async () => {
    fetchMock.mockResolvedValueOnce(reponse(500, { message: "An unexpected error occurred" }));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "HTTP 500" });
  });

  it("API éteinte ou trop lente : « failed » avec le motif réseau, sans exception", async () => {
    fetchMock.mockRejectedValueOnce(new Error("fetch failed"));
    expect(await deposerDemande(valeurs, meta)).toEqual({ status: "failed", detail: "fetch failed" });
  });

  it("ne réessaie jamais (un doublon serait pire qu'un échec signalé)", async () => {
    fetchMock.mockResolvedValue(reponse(500));
    await deposerDemande(valeurs, meta);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("le motif ne contient jamais la clé ni ce que la personne a écrit", async () => {
    const reponses = [reponse(400, { message: "Demande invalide : nom" }), reponse(401), reponse(429), reponse(500)];
    for (const r of reponses) {
      fetchMock.mockResolvedValueOnce(r);
      const texte = JSON.stringify(await deposerDemande(valeurs, meta));
      for (const secret of [CLE, "Rado Unique", "Club Unique", "rado.unique@exemple.mg", "Message unique"]) expect(texte).not.toContain(secret);
    }
  });
});
