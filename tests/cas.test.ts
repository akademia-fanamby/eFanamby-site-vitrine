import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// cas.ts s'appuie sur blocs.ts et elements.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/cas");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "30_fr", id: 30, pageId: 4, pageCle: "references", ordre: 2, type: "cartes", variante: "cas", langue: "fr", titre: "Du terrain", accent: "à la donnée.", texte: null, ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, icone: string | null = null, style: string | null = null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 30, ordre, langue: "fr", titre, texte, icone, style, ...extra,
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

describe("getCas : les cas concrets de la page Références", () => {
  it("donne le titre, l'accent et les cas dans l'ordre, avec leur texte, leur icône et leur style", async () => {
    api(
      [blocRow()],
      [elRow(2, 2, "CFFA vs COSFA", "Quart de finale", "trophy", "clair"), elRow(1, 1, "Barea vs Guinée-Bissau", "Duels et tirs", "ball", "sombre")],
    );
    const { getCas } = await load();
    expect(await getCas("fr")).toEqual({
      titre: "Du terrain",
      accent: "à la donnée.",
      items: [
        { id: 1, titre: "Barea vs Guinée-Bissau", texte: "Duels et tirs", icone: "ball", style: "sombre" },
        { id: 2, titre: "CFFA vs COSFA", texte: "Quart de finale", icone: "trophy", style: "clair" },
      ],
    });
  });

  it("lit le bloc « cartes / cas » de la page « references », puis ses éléments (bonne route, bon filtre)", async () => {
    api([blocRow({ id: 30 })], [elRow(1, 1, "A", null)]);
    const { getCas } = await load();
    await getCas("fr");
    const appels = fetchMock.mock.calls.map(([u, init]) => [String(u).replace("http://api.test/efanamby-v", "").split("?")[0], JSON.parse(init.body)]);
    expect(appels).toContainEqual(["/vblocs/search", { pageCle: "references", langue: "fr" }]);
    expect(appels).toContainEqual(["/velements/search", { blocId: 30, langue: "fr" }]);
  });

  it("un cas sans texte, sans icône ni style reste affiché (texte vide, icône et style à null : la position décidera)", async () => {
    api([blocRow()], [elRow(1, 1, "Cas A", null)]);
    const { getCas } = await load();
    expect((await getCas("fr"))?.items).toEqual([{ id: 1, titre: "Cas A", texte: "", icone: null, style: null }]);
  });

  it("un nom d'icône ou un style mal formé arrive à la page comme « absent » (null)", async () => {
    api([blocRow()], [elRow(1, 1, "Cas A", "T", "<b>Ball</b>", "Sombre !")]);
    const { getCas } = await load();
    const item = (await getCas("fr"))?.items[0];
    expect(item?.icone).toBeNull();
    expect(item?.style).toBeNull();
  });

  it("un cas sans titre dans cette langue n'est pas affiché ; s'il n'en reste aucun : null", async () => {
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin"), elRow(2, 2, "Cas", "T")]);
    const { getCas } = await load();
    expect((await getCas("fr"))?.items.map((i) => i.id)).toEqual([2]);
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin")]);
    expect(await (await load()).getCas("fr")).toBeNull();
  });

  it("quatre cas au plus : le cinquième n'est pas affiché (la grille n'a que quatre emplacements)", async () => {
    api([blocRow()], [1, 2, 3, 4, 5, 6].map((n) => elRow(n, n, `Cas ${n}`, `Texte ${n}`)));
    const { getCas, MAX_CAS } = await load();
    expect(MAX_CAS).toBe(4);
    expect((await getCas("fr"))?.items.map((i) => i.id)).toEqual([1, 2, 3, 4]);
  });

  it("un cas masqué (brouillon : la vue ne le donne pas) ne compte pas : le cinquième prend la place libre", async () => {
    api([blocRow()], [elRow(1, 1, "Un", "a"), elRow(3, 3, "Trois", "c"), elRow(4, 4, "Quatre", "d"), elRow(5, 5, "Cinq", "e")]);
    const { getCas } = await load();
    expect((await getCas("fr"))?.items.map((i) => i.id)).toEqual([1, 3, 4, 5]);
  });

  it("les éléments d'un autre bloc sont ignorés", async () => {
    api([blocRow()], [elRow(1, 1, "Cas", "T"), elRow(9, 1, "Autre bloc", "x", null, null, { blocId: 99 })]);
    const { getCas } = await load();
    expect((await getCas("fr"))?.items.map((i) => i.id)).toEqual([1]);
  });

  it("le bloc sans titre : titre et accent à null (la page garde ceux des fichiers de langue)", async () => {
    api([blocRow({ titre: null, accent: null })], [elRow(1, 1, "Cas", "T")]);
    const { getCas } = await load();
    const r = await getCas("fr");
    expect(r?.titre).toBeNull();
    expect(r?.accent).toBeNull();
  });

  it("le bloc d'une autre variante, d'un autre type ou d'une autre page n'est jamais pris pour les cas", async () => {
    api([blocRow({ variante: "probleme" })], [elRow(1, 1, "Cas", "T")]);
    expect(await (await load()).getCas("fr")).toBeNull();
    api([blocRow({ type: "faq", variante: null })], [elRow(1, 1, "Cas", "T")]);
    expect(await (await load()).getCas("fr")).toBeNull();
    api([blocRow({ pageCle: "home" })], [elRow(1, 1, "Cas", "T")]);
    expect(await (await load()).getCas("fr")).toBeNull();
  });

  it("pas de bloc publié (brouillon : la vue ne le donne pas) : null, sans lire les éléments", async () => {
    api([], [elRow(1, 1, "Cas", "T")]);
    const { getCas } = await load();
    expect(await getCas("fr")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/"))).toBe(false);
  });

  it("sans les éléments, ou API éteinte, ou sans EFANAMBY_API_URL : null", async () => {
    api([blocRow()], null);
    expect(await (await load()).getCas("fr")).toBeNull();
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getCas("fr")).toBeNull();
    delete process.env.EFANAMBY_API_URL;
    fetchMock.mockClear();
    expect(await (await load()).getCas("fr")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("le texte d'un cas qui contient du code s'affiche tel quel : jamais interprété", async () => {
    api([blocRow()], [elRow(1, 1, "<script>alert(1)</script>", "<img src=x onerror=alert(1)>")]);
    const { getCas } = await load();
    expect((await getCas("fr"))?.items).toEqual([{ id: 1, titre: "<script>alert(1)</script>", texte: "<img src=x onerror=alert(1)>", icone: null, style: null }]);
  });
});
