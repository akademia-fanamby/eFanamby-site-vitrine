import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// publics.ts s'appuie sur blocs.ts et elements.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/publics");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "30_fr", id: 30, pageId: 3, pageCle: "features", ordre: 3, type: "cartes", variante: "public", langue: "fr", titre: "Pensé pour ceux qui", accent: "vivent le terrain", texte: null, ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, icone: string | null = null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 30, ordre, langue: "fr", titre, texte, icone, style: null, ...extra,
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

describe("getPublics : les publics de la page Fonctionnalités", () => {
  it("donne le titre, l'accent et les publics dans l'ordre, avec leur texte et le nom de leur photo", async () => {
    api(
      [blocRow()],
      [elRow(2, 2, "Médias et diffuseurs", "Contenu enrichi", "media"), elRow(1, 1, "Clubs et staffs techniques", "Préparation", "club")],
    );
    const { getPublics } = await load();
    expect(await getPublics("fr")).toEqual({
      titre: "Pensé pour ceux qui",
      accent: "vivent le terrain",
      items: [
        { id: 1, titre: "Clubs et staffs techniques", texte: "Préparation", photo: "club" },
        { id: 2, titre: "Médias et diffuseurs", texte: "Contenu enrichi", photo: "media" },
      ],
    });
  });

  it("lit le bloc « cartes / public » de la page « features », puis ses éléments (bonne route, bon filtre)", async () => {
    api([blocRow({ id: 30 })], [elRow(1, 1, "A", null)]);
    const { getPublics } = await load();
    await getPublics("fr");
    const appels = fetchMock.mock.calls.map(([u, init]) => [String(u).replace("http://api.test/efanamby-v", "").split("?")[0], JSON.parse(init.body)]);
    expect(appels).toContainEqual(["/vblocs/search", { pageCle: "features", langue: "fr" }]);
    expect(appels).toContainEqual(["/velements/search", { blocId: 30, langue: "fr" }]);
  });

  it("un public sans texte ni photo reste affiché (texte vide, photo à null : la position décidera)", async () => {
    api([blocRow()], [elRow(1, 1, "Public A", null)]);
    const { getPublics } = await load();
    expect((await getPublics("fr"))?.items).toEqual([{ id: 1, titre: "Public A", texte: "", photo: null }]);
  });

  it("un nom de photo mal formé arrive à la page comme « absent » (null)", async () => {
    api([blocRow()], [elRow(1, 1, "Public A", "T", "<b>Club</b>")]);
    const { getPublics } = await load();
    expect((await getPublics("fr"))?.items[0]?.photo).toBeNull();
  });

  it("un public sans titre dans cette langue n'est pas affiché ; s'il n'en reste aucun : null", async () => {
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin"), elRow(2, 2, "Public", "T")]);
    const { getPublics } = await load();
    expect((await getPublics("fr"))?.items.map((i) => i.id)).toEqual([2]);
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin")]);
    expect(await (await load()).getPublics("fr")).toBeNull();
  });

  it("trois publics au plus : le quatrième n'est pas affiché (la bande n'a que trois colonnes)", async () => {
    api([blocRow()], [1, 2, 3, 4, 5].map((n) => elRow(n, n, `Public ${n}`, `Texte ${n}`)));
    const { getPublics, MAX_PUBLICS } = await load();
    expect(MAX_PUBLICS).toBe(3);
    expect((await getPublics("fr"))?.items.map((i) => i.id)).toEqual([1, 2, 3]);
  });

  it("un public masqué (brouillon : la vue ne le donne pas) ne compte pas : le quatrième prend la place libre", async () => {
    api([blocRow()], [elRow(1, 1, "Un", "a"), elRow(3, 3, "Trois", "c"), elRow(4, 4, "Quatre", "d")]);
    const { getPublics } = await load();
    expect((await getPublics("fr"))?.items.map((i) => i.id)).toEqual([1, 3, 4]);
  });

  it("les éléments d'un autre bloc sont ignorés", async () => {
    api([blocRow()], [elRow(1, 1, "Public", "T"), elRow(9, 1, "Autre bloc", "x", null, { blocId: 99 })]);
    const { getPublics } = await load();
    expect((await getPublics("fr"))?.items.map((i) => i.id)).toEqual([1]);
  });

  it("le bloc sans titre : titre et accent à null (la page garde ceux des fichiers de langue)", async () => {
    api([blocRow({ titre: null, accent: null })], [elRow(1, 1, "Public", "T")]);
    const { getPublics } = await load();
    const r = await getPublics("fr");
    expect(r?.titre).toBeNull();
    expect(r?.accent).toBeNull();
  });

  it("le bloc d'une autre variante, d'un autre type ou d'une autre page n'est jamais pris pour les publics", async () => {
    api([blocRow({ variante: "fonctionnalite" })], [elRow(1, 1, "Public", "T")]);
    expect(await (await load()).getPublics("fr")).toBeNull();
    api([blocRow({ type: "faq", variante: null })], [elRow(1, 1, "Public", "T")]);
    expect(await (await load()).getPublics("fr")).toBeNull();
    api([blocRow({ pageCle: "home" })], [elRow(1, 1, "Public", "T")]);
    expect(await (await load()).getPublics("fr")).toBeNull();
  });

  it("pas de bloc publié (brouillon : la vue ne le donne pas) : null, sans lire les éléments", async () => {
    api([], [elRow(1, 1, "Public", "T")]);
    const { getPublics } = await load();
    expect(await getPublics("fr")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/"))).toBe(false);
  });

  it("sans les éléments, ou API éteinte, ou sans EFANAMBY_API_URL : null", async () => {
    api([blocRow()], null);
    expect(await (await load()).getPublics("fr")).toBeNull();
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getPublics("fr")).toBeNull();
    delete process.env.EFANAMBY_API_URL;
    fetchMock.mockClear();
    expect(await (await load()).getPublics("fr")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("le texte d'un public qui contient du code s'affiche tel quel : jamais interprété", async () => {
    api([blocRow()], [elRow(1, 1, "<script>alert(1)</script>", "<img src=x onerror=alert(1)>")]);
    const { getPublics } = await load();
    expect((await getPublics("fr"))?.items).toEqual([{ id: 1, titre: "<script>alert(1)</script>", texte: "<img src=x onerror=alert(1)>", photo: null }]);
  });
});
