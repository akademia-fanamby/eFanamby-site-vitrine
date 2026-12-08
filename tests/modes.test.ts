import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// modes.ts s'appuie sur blocs.ts et elements.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/modes");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "20_fr", id: 20, pageId: 2, pageCle: "features", ordre: 2, type: "hero", variante: "modes", langue: "fr", titre: null, accent: null, texte: null, ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 20, ordre, langue: "fr", titre, texte, icone: null, ...extra,
});

const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

/** Répond selon la route : blocs ou éléments (null = 404). */
function api(blocs: unknown[] | null, elements: unknown[] | null) {
  fetchMock.mockImplementation(async (url: string) => {
    const rows = String(url).includes("/vblocs/") ? blocs : elements;
    return rows === null ? new Response("{}", { status: 404 }) : ok(rows);
  });
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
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

describe("getModes : les modes du haut de la page Fonctionnalités", () => {
  it("donne les modes dans l'ordre, avec leur titre et leur précision", async () => {
    api([blocRow()], [elRow(2, 2, "Mode post-match", "vidéo fournie"), elRow(1, 1, "Mode direct", "sur le terrain")]);
    const { getModes } = await load();
    expect(await getModes("fr")).toEqual([
      { id: 1, titre: "Mode direct", texte: "sur le terrain" },
      { id: 2, titre: "Mode post-match", texte: "vidéo fournie" },
    ]);
  });

  it("lit le bloc « hero / modes » de la page « features », puis ses éléments (bonne route, bon filtre)", async () => {
    api([blocRow({ id: 20 })], [elRow(1, 1, "A", null)]);
    const { getModes } = await load();
    await getModes("fr");
    const appels = fetchMock.mock.calls.map(([u, init]) => [String(u).replace("http://api.test/efanamby-v", "").split("?")[0], JSON.parse(init.body)]);
    expect(appels).toContainEqual(["/vblocs/search", { pageCle: "features", langue: "fr" }]);
    expect(appels).toContainEqual(["/velements/search", { blocId: 20, langue: "fr" }]);
  });

  it("un mode sans précision dans cette langue reste affiché (texte vide)", async () => {
    api([blocRow()], [elRow(1, 1, "Mode direct", null)]);
    const { getModes } = await load();
    expect(await getModes("fr")).toEqual([{ id: 1, titre: "Mode direct", texte: "" }]);
  });

  it("un mode sans titre dans cette langue n'est pas affiché ; s'il n'en reste aucun : null", async () => {
    api([blocRow()], [elRow(1, 1, null, "Précision orpheline"), elRow(2, 2, "Mode direct", "sur le terrain")]);
    const { getModes } = await load();
    expect((await getModes("fr"))?.map((m) => m.id)).toEqual([2]);
    api([blocRow()], [elRow(1, 1, null, "Précision orpheline")]);
    expect(await (await load()).getModes("fr")).toBeNull();
  });

  it("trois modes au plus : le quatrième n'est pas affiché (le bandeau tient sur une ligne)", async () => {
    api([blocRow()], [1, 2, 3, 4, 5].map((n) => elRow(n, n, `Mode ${n}`, `Précision ${n}`)));
    const { getModes, MAX_MODES } = await load();
    expect(MAX_MODES).toBe(3);
    expect((await getModes("fr"))?.map((m) => m.id)).toEqual([1, 2, 3]);
  });

  it("un mode masqué (brouillon) ne compte pas : le quatrième prend la place libre", async () => {
    // La vue ne donne que les éléments publiés : le mode 2 (brouillon) est absent, le mode 4 devient le troisième.
    api([blocRow()], [elRow(1, 1, "Un", "a"), elRow(3, 3, "Trois", "c"), elRow(4, 4, "Quatre", "d")]);
    const { getModes } = await load();
    expect((await getModes("fr"))?.map((m) => m.id)).toEqual([1, 3, 4]);
  });

  it("les éléments d'un autre bloc sont ignorés", async () => {
    api([blocRow()], [elRow(1, 1, "Mode direct", "sur le terrain"), elRow(9, 1, "Autre bloc", "x", { blocId: 99 })]);
    const { getModes } = await load();
    expect((await getModes("fr"))?.map((m) => m.id)).toEqual([1]);
  });

  it("le bloc d'un autre type ou d'une autre variante n'est jamais pris pour les modes", async () => {
    api([blocRow({ variante: "stats" })], [elRow(1, 1, "Mode direct", "x")]);
    expect(await (await load()).getModes("fr")).toBeNull();
    api([blocRow({ type: "cartes", variante: "modes" })], [elRow(1, 1, "Mode direct", "x")]);
    expect(await (await load()).getModes("fr")).toBeNull();
    api([blocRow({ pageCle: "home" })], [elRow(1, 1, "Mode direct", "x")]);
    expect(await (await load()).getModes("fr")).toBeNull();
  });

  it("pas de bloc publié (brouillon : la vue ne le donne pas) : null, sans lire les éléments", async () => {
    api([], [elRow(1, 1, "Mode direct", "x")]);
    const { getModes } = await load();
    expect(await getModes("fr")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/"))).toBe(false);
  });

  it("sans les éléments, ou API éteinte, ou sans EFANAMBY_API_URL : null", async () => {
    api([blocRow()], null);
    expect(await (await load()).getModes("fr")).toBeNull();
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getModes("fr")).toBeNull();
    delete process.env.EFANAMBY_API_URL;
    fetchMock.mockClear();
    expect(await (await load()).getModes("fr")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("le texte d'un mode qui contient du code s'affiche tel quel : jamais interprété", async () => {
    api([blocRow()], [elRow(1, 1, "<script>alert(1)</script>", "<img src=x onerror=alert(1)>")]);
    const { getModes } = await load();
    expect(await getModes("fr")).toEqual([{ id: 1, titre: "<script>alert(1)</script>", texte: "<img src=x onerror=alert(1)>" }]);
  });
});
