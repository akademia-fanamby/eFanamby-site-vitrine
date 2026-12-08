import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// blocs.ts mémorise ses avertissements et utilise cache() : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/blocs");
}

const row = (extra: Record<string, unknown> = {}) => ({
  rowKey: "1_fr",
  id: 1,
  pageId: 7,
  pageCle: "legal",
  ordre: 1,
  type: "texte_riche",
  variante: null,
  langue: "fr",
  titre: null,
  accent: null,
  texte: "## Éditeur\n\nLe site est édité par e-Fanamby.",
  ...extra,
});

const ok = (content: unknown[], totalPages = 1) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages } } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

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
  for (const [name, value] of [
    ["EFANAMBY_API_URL", saved.url],
    ["EFANAMBY_API_REVALIDATE", saved.rev],
    ["EFANAMBY_API_KEY", saved.key],
  ] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  vi.restoreAllMocks();
});

const journal = () => JSON.stringify((console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls);

describe("buildBlocs : les lignes de v_bloc", () => {
  it("garde le bloc de texte d'une page, avec son texte", async () => {
    const { buildBlocs } = await load();
    const { blocs, refuses } = buildBlocs("fr", "legal", [row()]);
    expect(refuses).toBe(0);
    expect(blocs).toEqual([{ id: 1, ordre: 1, type: "texte_riche", variante: null, titre: null, accent: null, texte: "## Éditeur\n\nLe site est édité par e-Fanamby." }]);
  });

  it("garde le titre et la fin de titre en couleur (accent) d'un bloc, vides ou trop longs refusés", async () => {
    const { buildBlocs } = await load();
    const { blocs } = buildBlocs("fr", "legal", [
      row({ id: 1, titre: "Foire aux", accent: "questions" }),
      row({ id: 2, titre: "  ", accent: 5 }),
      row({ id: 3, titre: "t".repeat(301), accent: "a".repeat(101) }),
    ]);
    expect(blocs.map((b) => [b.titre, b.accent])).toEqual([["Foire aux", "questions"], [null, null], [null, null]]);
  });

  it("trie par ordre (puis par identifiant)", async () => {
    const { buildBlocs } = await load();
    const { blocs } = buildBlocs("fr", "legal", [row({ id: 3, ordre: 20 }), row({ id: 2, ordre: 10 }), row({ id: 4, ordre: 10 })]);
    expect(blocs.map((b) => b.id)).toEqual([2, 4, 3]);
  });

  it("ignore les lignes d'une autre page ou d'une autre langue (si l'API ignorait un filtre)", async () => {
    const { buildBlocs } = await load();
    const { blocs } = buildBlocs("fr", "legal", [row({ id: 2, pageCle: "terms" }), row({ id: 3, langue: "en" }), row({ id: 4 })]);
    expect(blocs.map((b) => b.id)).toEqual([4]);
  });

  it("ignore une clé de page inconnue, y compris les pièges de l'objet JavaScript, et les lignes qui ne sont pas des objets", async () => {
    const { buildBlocs } = await load();
    const { blocs } = buildBlocs("fr", "legal", [row({ pageCle: "constructor" }), row({ pageCle: "__proto__" }), row({ pageCle: "blog" }), null, "x", 3, [], row()]);
    expect(blocs).toHaveLength(1);
  });

  it("refuse (et compte) un type, un identifiant ou un ordre invalide", async () => {
    const { buildBlocs } = await load();
    const { blocs, refuses } = buildBlocs("fr", "legal", [
      row({ type: 5 }),
      row({ type: "" }),
      row({ type: "x".repeat(41) }),
      row({ id: "1" }),
      row({ ordre: 1.5 }),
      row({ ordre: "1" }),
      row({ ordre: null }),
    ]);
    expect(blocs).toEqual([]);
    expect(refuses).toBe(7);
  });

  it("un texte vide ou fait de blancs devient null ; un texte trop long est refusé (pas coupé)", async () => {
    const { buildBlocs } = await load();
    const { MAX_TEXTE_RICHE } = await import("@/lib/texte-riche");
    const { blocs, refuses } = buildBlocs("fr", "legal", [row({ id: 1, texte: "   \n" }), row({ id: 2, texte: "a".repeat(MAX_TEXTE_RICHE + 1) }), row({ id: 3, texte: 12 }), row({ id: 4, texte: "a".repeat(MAX_TEXTE_RICHE) })]);
    expect(blocs.map((b) => [b.id, b.texte === null ? null : b.texte.length])).toEqual([[1, null], [2, null], [3, null], [4, MAX_TEXTE_RICHE]]);
    expect(refuses).toBe(1);
  });

  it("garde le texte tel quel : retours à la ligne et espaces insécables compris", async () => {
    const { buildBlocs } = await load();
    const texte = "Quoi ?\n\n  - item";
    expect(buildBlocs("fr", "legal", [row({ texte })]).blocs[0].texte).toBe(texte);
  });
});

describe("buildBlocs : la variante d'un bloc", () => {
  it("garde la variante d'un bloc de cartes ; absente, vide, trop longue ou pas un texte : null", async () => {
    const { buildBlocs } = await load();
    const { blocs, refuses } = buildBlocs("fr", "home", [
      row({ pageCle: "home", id: 1, type: "cartes", variante: "probleme" }),
      row({ pageCle: "home", id: 2, type: "cartes", variante: "" }),
      row({ pageCle: "home", id: 3, type: "cartes", variante: "x".repeat(41) }),
      row({ pageCle: "home", id: 4, type: "cartes", variante: 7 }),
      row({ pageCle: "home", id: 5, type: "cartes", variante: undefined }),
    ]);
    expect(refuses).toBe(0);
    expect(blocs.map((b) => b.variante)).toEqual(["probleme", null, null, null, null]);
  });
});

describe("getBlocs / getTexteRiche : lecture de l'API", () => {
  it("sans EFANAMBY_API_URL : aucun appel, la page garde le texte du code", async () => {
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envoie la bonne route, le bon filtre et la clé du site", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    fetchMock.mockImplementation(async () => ok([row()]));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBe("## Éditeur\n\nLe site est édité par e-Fanamby.");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/efanamby-v/vblocs/search?page=0&size=500");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ langue: "fr", pageCle: "legal" });
    expect(init.headers["X-Api-Key"]).toBe("cle-secrete-de-test");
    expect(journal()).not.toContain("cle-secrete-de-test");
  });

  it("prend le premier bloc texte_riche publié, pas un autre type de bloc", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row({ id: 1, ordre: 1, type: "hero", texte: "Bandeau" }), row({ id: 2, ordre: 2, texte: "Le bon texte" }), row({ id: 3, ordre: 3, texte: "Un autre" })]));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBe("Le bon texte");
  });

  it("aucun bloc texte_riche (ou sans texte) : null", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row({ type: "hero", texte: "Bandeau" }), row({ id: 2, ordre: 2, texte: null })]));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBeNull();
  });

  it("404 (aucun bloc publié) : null, signalé une seule fois", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 404 }));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBeNull();
    expect(await getTexteRiche("fr", "terms")).toBeNull();
    expect((console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1);
  });

  it("401 (clé absente ou différente) : null, et le message ne cite jamais la clé", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBeNull();
    expect(journal()).toContain("401");
    expect(journal()).not.toContain("cle-secrete-de-test");
  });

  it("API éteinte, réponse illisible ou inattendue : null, sans erreur", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    const { getTexteRiche } = await load();
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await getTexteRiche("fr", "legal")).toBeNull();
    fetchMock.mockImplementation(async () => new Response("<html>", { status: 200 }));
    expect(await (await load()).getTexteRiche("fr", "legal")).toBeNull();
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ data: { content: "pas une liste" } }), { status: 200 }));
    expect(await (await load()).getTexteRiche("fr", "legal")).toBeNull();
  });

  it("plus d'une page de résultats : null (mieux vaut le texte du code qu'un texte incomplet)", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row()], 2));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBeNull();
  });

  it("des lignes toutes refusées : null, et le nombre de valeurs refusées est signalé sans citer leur contenu", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row({ ordre: "x", texte: "SECRET-DU-TEXTE" })]));
    const { getTexteRiche } = await load();
    expect(await getTexteRiche("fr", "legal")).toBeNull();
    expect(journal()).toContain("1 valeur(s) refusée(s)");
    expect(journal()).not.toContain("SECRET-DU-TEXTE");
  });

  it("getBloc : le premier bloc publié du type demandé, sinon null", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row({ id: 1, ordre: 1, type: "hero", texte: "Bandeau" }), row({ id: 2, ordre: 4, type: "faq", titre: "Des questions ?" }), row({ id: 3, ordre: 5, type: "faq", titre: "Autre" })]));
    const { getBloc } = await load();
    expect((await getBloc("fr", "legal", "faq"))?.id).toBe(2);
    expect(await getBloc("fr", "legal", "cartes")).toBeNull();
  });

  it("getBloc avec une variante : le bloc du bon type ET de la bonne variante, sinon null", async () => {
    fetchMock.mockImplementation(async () =>
      ok([
        row({ pageCle: "home", id: 1, ordre: 1, type: "cartes", variante: "probleme" }),
        row({ pageCle: "home", id: 2, ordre: 2, type: "cartes", variante: "ligne_detail" }),
      ]),
    );
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    const { getBloc } = await load();
    expect((await getBloc("fr", "home", "cartes", "ligne_detail"))?.id).toBe(2);
    expect((await getBloc("fr", "home", "cartes", "probleme"))?.id).toBe(1);
    expect(await getBloc("fr", "home", "cartes", "cas")).toBeNull();
    // Sans variante demandée : le premier bloc du type (comportement des FAQ et des chiffres).
    expect((await getBloc("fr", "home", "cartes"))?.id).toBe(1);
  });
});
