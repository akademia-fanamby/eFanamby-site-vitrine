import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fr } from "@/i18n/messages/fr";

// api.ts mémorise l'avertissement et utilise cache() : on recharge le module à chaque test.
async function load() {
  vi.resetModules();
  const api = await import("@/i18n/api");
  const dict = await import("@/i18n/dictionaries");
  return { ...api, ...dict };
}

const ok = (content: unknown[], totalPages = 1) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, totalElements: content.length, totalPages } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const row = (chemin: string, valeur: string | null, langue = "fr") => ({ rowKey: `${chemin}_${langue}`, chemin, langue, valeur });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, rev: process.env.EFANAMBY_API_REVALIDATE, key: process.env.EFANAMBY_API_KEY };

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  delete process.env.EFANAMBY_API_URL;
  delete process.env.EFANAMBY_API_REVALIDATE;
  delete process.env.EFANAMBY_API_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (saved.url === undefined) delete process.env.EFANAMBY_API_URL;
  else process.env.EFANAMBY_API_URL = saved.url;
  if (saved.rev === undefined) delete process.env.EFANAMBY_API_REVALIDATE;
  else process.env.EFANAMBY_API_REVALIDATE = saved.rev;
  if (saved.key === undefined) delete process.env.EFANAMBY_API_KEY;
  else process.env.EFANAMBY_API_KEY = saved.key;
});

describe("branchement désactivé (EFANAMBY_API_URL vide)", () => {
  it("n'appelle jamais l'API et renvoie exactement les textes du fichier", async () => {
    const { getMessages } = await load();
    const t = await getMessages("fr");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(t).toEqual(fr);
  });

  it("une adresse faite d'espaces compte comme vide", async () => {
    process.env.EFANAMBY_API_URL = "   ";
    const { getMessages } = await load();
    await getMessages("fr");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("branchement actif", () => {
  beforeEach(() => {
    process.env.EFANAMBY_API_URL = "http://localhost:8080/efanamby-v/";
  });

  it("appelle POST /vvitrinemessages/search avec la langue, sans « / » en trop", async () => {
    fetchMock.mockResolvedValue(ok([row("nav.features", "Fonctions (API)")]));
    const { getMessages } = await load();
    const t = await getMessages("fr");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8080/efanamby-v/vvitrinemessages/search?page=0&size=500");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ langue: "fr" });
    expect(init.next).toEqual({ revalidate: 60 });
    expect(t.nav.features).toBe("Fonctions (API)");
    expect(t.nav.pricing).toBe(fr.nav.pricing);
  });

  it("clé du site (07.5) : EFANAMBY_API_KEY part dans l'en-tête X-Api-Key, sans espaces autour ; sans clé, aucun en-tête", async () => {
    fetchMock.mockResolvedValue(ok([]));
    process.env.EFANAMBY_API_KEY = "  une-cle-de-test-0123456789abcdefghijklmnop  ";
    let m = await load();
    await m.getMessages("fr");
    expect(fetchMock.mock.calls[0][1].headers["X-Api-Key"]).toBe("une-cle-de-test-0123456789abcdefghijklmnop");

    fetchMock.mockClear();
    process.env.EFANAMBY_API_KEY = "   ";
    m = await load();
    await m.getMessages("fr");
    expect(Object.keys(fetchMock.mock.calls[0][1].headers)).not.toContain("X-Api-Key");
  });

  it("clé refusée (401) : les textes du fichier, et l'avertissement parle de EFANAMBY_API_KEY sans jamais écrire la clé", async () => {
    process.env.EFANAMBY_API_KEY = "une-cle-de-test-0123456789abcdefghijklmnop";
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: 401 }), { status: 401 }));
    const { getMessages } = await load();
    expect(await getMessages("fr")).toEqual(fr);
    const avertissements = (console.warn as unknown as { mock: { calls: string[][] } }).mock.calls.map((c) => String(c[0]));
    expect(avertissements).toHaveLength(1);
    expect(avertissements[0]).toContain("EFANAMBY_API_KEY");
    expect(avertissements[0]).not.toContain("une-cle-de-test");
  });

  it("EFANAMBY_API_REVALIDATE règle la durée de cache ; une valeur absurde retombe sur 60", async () => {
    fetchMock.mockResolvedValue(ok([]));
    process.env.EFANAMBY_API_REVALIDATE = "10";
    let m = await load();
    await m.getMessages("fr");
    expect(fetchMock.mock.calls[0][1].next).toEqual({ revalidate: 10 });

    fetchMock.mockClear();
    process.env.EFANAMBY_API_REVALIDATE = "abc";
    m = await load();
    await m.getMessages("fr");
    expect(fetchMock.mock.calls[0][1].next).toEqual({ revalidate: 60 });
  });

  it("en développement, le délai par défaut est 0 (texte modifié visible aussitôt) ; en production, 60 s", async () => {
    fetchMock.mockResolvedValue(ok([]));
    vi.stubEnv("NODE_ENV", "development");
    let m = await load();
    await m.getMessages("fr");
    expect(fetchMock.mock.calls[0][1].next).toEqual({ revalidate: 0 });

    fetchMock.mockClear();
    vi.stubEnv("NODE_ENV", "production");
    m = await load();
    await m.getMessages("fr");
    expect(fetchMock.mock.calls[0][1].next).toEqual({ revalidate: 60 });
    vi.unstubAllEnvs();
  });

  it("l'API répond 404 (aucun message) : ce n'est pas une panne, les textes du fichier restent, sans avertissement", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: 404, message: "No message found" }), { status: 404 }));
    const { getMessages } = await load();
    expect(await getMessages("en")).toBeDefined();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("API éteinte : les textes du fichier, un seul avertissement même après plusieurs appels", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getMessages } = await load();
    const t1 = await getMessages("fr");
    const t2 = await getMessages("en");
    expect(t1).toEqual(fr);
    expect(t2.meta.siteName).toBe("e-Fanamby");
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(String((console.warn as unknown as { mock: { calls: string[][] } }).mock.calls[0][0])).toContain("fetch failed");
  });

  it("erreur HTTP 500 ou réponse illisible : les textes du fichier", async () => {
    fetchMock.mockResolvedValueOnce(new Response("boom", { status: 500 }));
    let m = await load();
    expect(await m.getMessages("fr")).toEqual(fr);

    fetchMock.mockResolvedValueOnce(new Response("<html>pas du json</html>", { status: 200 }));
    m = await load();
    expect(await m.getMessages("fr")).toEqual(fr);

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ data: { autre: 1 } }), { status: 200 }));
    m = await load();
    expect(await m.getMessages("fr")).toEqual(fr);
  });

  it("ignore les lignes mal formées et celles d'une autre langue", async () => {
    fetchMock.mockResolvedValue(
      ok([row("nav.features", "Bonne ligne"), row("nav.pricing", "Mauvaise langue", "en"), { chemin: 12 }, null, "texte", row("meta.slogan", null)]),
    );
    const { getMessages } = await load();
    const t = await getMessages("fr");
    expect(t.nav.features).toBe("Bonne ligne");
    expect(t.nav.pricing).toBe(fr.nav.pricing);
    expect(t.meta.slogan).toBe(fr.meta.slogan);
  });

  it("lit le nombre de pages dans data.page.totalPages (forme réelle de l'API) et passe à la page suivante", async () => {
    const reel = (content: unknown[], totalPages: number) =>
      new Response(JSON.stringify({ status: 200, data: { content, page: { size: 500, number: 0, totalElements: 2, totalPages } } }), { status: 200 });
    fetchMock.mockResolvedValueOnce(reel([row("nav.features", "P1")], 2)).mockResolvedValueOnce(reel([row("nav.pricing", "P2")], 2));
    const { getMessages } = await load();
    const t = await getMessages("fr");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect([t.nav.features, t.nav.pricing]).toEqual(["P1", "P2"]);
  });

  it("lit toutes les pages ; si une page échoue, garde les textes du fichier plutôt qu'un résultat incomplet", async () => {
    fetchMock.mockResolvedValueOnce(ok([row("nav.features", "P1")], 2)).mockResolvedValueOnce(ok([row("nav.pricing", "P2")], 2));
    let m = await load();
    let t = await m.getMessages("fr");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain("page=1");
    expect([t.nav.features, t.nav.pricing]).toEqual(["P1", "P2"]);

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(ok([row("nav.features", "P1")], 2)).mockResolvedValueOnce(new Response("boom", { status: 500 }));
    m = await load();
    t = await m.getMessages("fr");
    expect(t).toEqual(fr);
  });
});
