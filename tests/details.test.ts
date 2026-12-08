import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// details.ts mémorise ses avertissements et utilise cache() : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/details");
}

const row = (extra: Record<string, unknown> = {}) => ({
  rowKey: "1_fr",
  id: 1,
  elementId: 57,
  blocId: 10,
  ordre: 1,
  langue: "fr",
  texte: "Quatre langues : français, malgache, anglais et espagnol\nPensé pour le football malgache et africain",
  ...extra,
});

const ok = (content: unknown[], totalPages = 1) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages } } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };
const journal = () => (console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) => c.join(" ")).join("\n");

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  delete process.env.EFANAMBY_API_URL;
  delete process.env.EFANAMBY_API_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const [name, value] of [
    ["EFANAMBY_API_URL", saved.url],
    ["EFANAMBY_API_KEY", saved.key],
  ] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  vi.restoreAllMocks();
});

describe("buildDetails : les lignes de v_element_detail", () => {
  it("une puce par ligne du texte, regroupées par élément", async () => {
    const { buildDetails } = await load();
    const { details, refuses } = buildDetails("fr", 10, [row(), row({ id: 2, elementId: 58, texte: "Une seule puce" })]);
    expect(refuses).toBe(0);
    expect(details.get(57)).toEqual(["Quatre langues : français, malgache, anglais et espagnol", "Pensé pour le football malgache et africain"]);
    expect(details.get(58)).toEqual(["Une seule puce"]);
  });

  it("ignore les lignes vides, les blancs autour et les retours Windows", async () => {
    const { buildDetails } = await load();
    const { details } = buildDetails("fr", 10, [row({ texte: "  Première  \r\n\r\n\n  Deuxième\r\n   \nTroisième  " })]);
    expect(details.get(57)).toEqual(["Première", "Deuxième", "Troisième"]);
  });

  it("plusieurs lignes d'un même élément : mises bout à bout dans l'ordre (puis par numéro)", async () => {
    const { buildDetails } = await load();
    const { details } = buildDetails("fr", 10, [
      row({ id: 5, ordre: 20, texte: "Troisième" }),
      row({ id: 4, ordre: 10, texte: "Première\nDeuxième" }),
      row({ id: 3, ordre: 20, texte: "Quatrième" }),
    ]);
    expect(details.get(57)).toEqual(["Première", "Deuxième", "Quatrième", "Troisième"]);
  });

  it("ne garde que le bon bloc et la bonne langue si l'API ignorait un filtre", async () => {
    const { buildDetails } = await load();
    const { details } = buildDetails("fr", 10, [row({ id: 1, blocId: 11, texte: "Autre bloc" }), row({ id: 2, langue: "en", texte: "English" }), row({ id: 3, elementId: 60, texte: "Bon" })]);
    expect([...details.keys()]).toEqual([60]);
  });

  it("une ligne en double (même numéro) n'est prise qu'une fois ; ce qui n'est pas une ligne est ignoré", async () => {
    const { buildDetails } = await load();
    const { details, refuses } = buildDetails("fr", 10, [null, "x", 3, row({ texte: "Premier" }), row({ texte: "Second" })]);
    expect(refuses).toBe(0);
    expect(details.get(57)).toEqual(["Premier"]);
  });

  it("un identifiant, un élément ou un ordre invalide : ligne refusée et comptée", async () => {
    const { buildDetails } = await load();
    const { details, refuses } = buildDetails("fr", 10, [
      row({ id: "1" }),
      row({ id: 2, elementId: null }),
      row({ id: 3, elementId: 1.5 }),
      row({ id: 4, ordre: "x" }),
      row({ id: 5, elementId: 61 }),
    ]);
    expect(refuses).toBe(4);
    expect([...details.keys()]).toEqual([61]);
  });

  it("pas de texte dans cette langue : ignoré sans être compté comme une erreur", async () => {
    const { buildDetails } = await load();
    const { details, refuses } = buildDetails("fr", 10, [row({ texte: null }), row({ id: 2, elementId: 58, texte: undefined })]);
    expect(refuses).toBe(0);
    expect(details.size).toBe(0);
  });

  it("un texte de 5000 caractères passe, un de 5001 est refusé en entier", async () => {
    const { buildDetails } = await load();
    const lignes = (n: number) => Array.from({ length: n }, () => "x".repeat(99)).join("\n"); // 99 caractères + retour = 100 par ligne
    const limite = lignes(50).slice(0, 4999) + "x"; // 5000 exactement
    const ok5000 = buildDetails("fr", 10, [row({ texte: limite })]);
    expect(limite.length).toBe(5000);
    expect(ok5000.refuses).toBe(0);
    const trop = buildDetails("fr", 10, [row({ texte: limite + "y" })]);
    expect(trop.refuses).toBe(1);
    expect(trop.details.size).toBe(0);
  });

  it("une puce de 300 caractères passe, une de 301 fait refuser tout le texte de la ligne", async () => {
    const { buildDetails } = await load();
    expect(buildDetails("fr", 10, [row({ texte: `court\n${"x".repeat(300)}` })]).details.get(57)).toHaveLength(2);
    const r = buildDetails("fr", 10, [row({ texte: `court\n${"x".repeat(301)}` })]);
    expect(r.refuses).toBe(1);
    expect(r.details.size).toBe(0);
  });

  it("un texte qui n'est pas du texte (nombre, objet) est refusé", async () => {
    const { buildDetails } = await load();
    const r = buildDetails("fr", 10, [row({ texte: 42 }), row({ id: 2, texte: { a: 1 } })]);
    expect(r.refuses).toBe(2);
    expect(r.details.size).toBe(0);
  });

  it("le code dans une puce reste du texte : jamais modifié ni interprété", async () => {
    const { buildDetails } = await load();
    const { details } = buildDetails("fr", 10, [row({ texte: "<script>alert(1)</script>\n<img src=x onerror=alert(1)>" })]);
    expect(details.get(57)).toEqual(["<script>alert(1)</script>", "<img src=x onerror=alert(1)>"]);
  });
});

describe("getDetails : lecture de l'API", () => {
  it("sans EFANAMBY_API_URL : aucun appel, la page garde le contenu du code", async () => {
    const { getDetails } = await load();
    expect(await getDetails("fr", 10)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envoie la bonne route, le bon filtre et la clé du site, sans l'écrire dans les journaux", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    fetchMock.mockImplementation(async () => ok([row()]));
    const { getDetails } = await load();
    const details = await getDetails("fr", 10);
    expect(details?.get(57)).toHaveLength(2);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/efanamby-v/velementdetails/search?page=0&size=500");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ blocId: 10, langue: "fr" });
    expect(init.headers["X-Api-Key"]).toBe("cle-secrete-de-test");
    expect(journal()).not.toContain("cle-secrete-de-test");
  });

  it("404 (aucune ligne publiée) : null, signalé une seule fois", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 404 }));
    const { getDetails } = await load();
    expect(await getDetails("fr", 10)).toBeNull();
    expect(await getDetails("fr", 11)).toBeNull();
    expect((console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1);
  });

  it("401 (clé absente ou différente) : null, et le message ne cite jamais la clé", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }));
    const { getDetails } = await load();
    expect(await getDetails("fr", 10)).toBeNull();
    expect(journal()).toContain("401");
    expect(journal()).not.toContain("cle-secrete-de-test");
  });

  it("API éteinte : null", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    const { getDetails } = await load();
    expect(await getDetails("fr", 10)).toBeNull();
  });

  it("réponse à plusieurs pages : null (une page manquante rendrait des puces incohérentes)", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row()], 2));
    const { getDetails } = await load();
    expect(await getDetails("fr", 10)).toBeNull();
    expect(journal()).toContain("plus de 500 lignes de détail");
  });

  it("aucune ligne utilisable : null ; des lignes refusées sont comptées dans UN avertissement, sans citer leur contenu", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row({ id: "x", texte: "SECRET-A-NE-PAS-CITER" })]));
    const { getDetails } = await load();
    expect(await getDetails("fr", 10)).toBeNull();
    expect(await getDetails("fr", 10)).toBeNull();
    expect(journal()).toContain("1 valeur(s) refusée(s)");
    expect(journal()).not.toContain("SECRET-A-NE-PAS-CITER");
  });
});
