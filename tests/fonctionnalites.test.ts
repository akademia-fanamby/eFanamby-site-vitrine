import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// fonctionnalites.ts s'appuie sur blocs.ts, elements.ts et details.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/fonctionnalites");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "10_fr", id: 10, pageId: 2, pageCle: "features", ordre: 1, type: "cartes", variante: "fonctionnalite", langue: "fr", titre: "Tout le jeu,", accent: "dans une plateforme.", texte: null, ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, icone: string | null = null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 10, ordre, langue: "fr", titre, texte, icone, ...extra,
});
const detRow = (id: number, elementId: number, texte: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, elementId, blocId: 10, ordre: 1, langue: "fr", texte, ...extra,
});

const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

/** Répond selon la route : blocs, éléments ou lignes de détail (null = 404). */
function api(blocs: unknown[] | null, elements: unknown[] | null, details: unknown[] | null) {
  fetchMock.mockImplementation(async (url: string) => {
    const u = String(url);
    const rows = u.includes("/vblocs/") ? blocs : u.includes("/velementdetails/") ? details : elements;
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

describe("getFonctionnalites : les fonctionnalités de la page", () => {
  it("donne le titre, l'accent et les cartes dans l'ordre, avec leur icône, leur texte et leurs puces", async () => {
    api(
      [blocRow()],
      [elRow(2, 2, "Dashboard", "Pilotage.", "dashboard"), elRow(1, 1, "Multilingue", "Quatre langues.", "translate")],
      [detRow(1, 1, "Français\nMalgache"), detRow(2, 2, "Forme récente")],
    );
    const { getFonctionnalites } = await load();
    expect(await getFonctionnalites("fr")).toEqual({
      titre: "Tout le jeu,",
      accent: "dans une plateforme.",
      items: [
        { id: 1, titre: "Multilingue", texte: "Quatre langues.", icone: "translate", details: ["Français", "Malgache"] },
        { id: 2, titre: "Dashboard", texte: "Pilotage.", icone: "dashboard", details: ["Forme récente"] },
      ],
    });
  });

  it("lit le bloc « cartes / fonctionnalite » de la page « features », puis ses éléments et ses puces (bonne route, bon filtre)", async () => {
    api([blocRow({ id: 10 })], [elRow(1, 1, "A", null)], [detRow(1, 1, "x")]);
    const { getFonctionnalites } = await load();
    await getFonctionnalites("fr");
    const appels = fetchMock.mock.calls.map(([u, init]) => [String(u).replace("http://api.test/efanamby-v", "").split("?")[0], JSON.parse(init.body)]);
    expect(appels).toContainEqual(["/vblocs/search", { pageCle: "features", langue: "fr" }]);
    expect(appels).toContainEqual(["/velements/search", { blocId: 10, langue: "fr" }]);
    expect(appels).toContainEqual(["/velementdetails/search", { blocId: 10, langue: "fr" }]);
  });

  it("une carte sans texte ni puces dans cette langue reste affichée (texte vide, aucune puce)", async () => {
    api([blocRow()], [elRow(1, 1, "Carte A", "Texte A"), elRow(2, 2, "Carte B", null)], [detRow(1, 1, "Seule puce")]);
    const { getFonctionnalites } = await load();
    expect((await getFonctionnalites("fr"))?.items).toEqual([
      { id: 1, titre: "Carte A", texte: "Texte A", icone: null, details: ["Seule puce"] },
      { id: 2, titre: "Carte B", texte: "", icone: null, details: [] },
    ]);
  });

  it("une carte sans titre dans cette langue n'est pas affichée ; s'il n'en reste aucune : null", async () => {
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin"), elRow(2, 2, "Carte", "T")], [detRow(1, 2, "x")]);
    const { getFonctionnalites } = await load();
    expect((await getFonctionnalites("fr"))?.items.map((i) => i.id)).toEqual([2]);
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin")], [detRow(1, 1, "x")]);
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
  });

  it("des puces qui appartiennent à un élément absent (brouillon) sont ignorées", async () => {
    api([blocRow()], [elRow(1, 1, "Carte", "T")], [detRow(1, 1, "Bonne puce"), detRow(2, 99, "Puce d'un élément masqué")]);
    const { getFonctionnalites } = await load();
    expect((await getFonctionnalites("fr"))?.items).toEqual([{ id: 1, titre: "Carte", texte: "T", icone: null, details: ["Bonne puce"] }]);
  });

  it("un nom d'icône mal formé arrive à la page comme « pas d'icône » (null) : la position décidera", async () => {
    api([blocRow()], [elRow(1, 1, "Carte", "T", "<b>Stats</b>")], [detRow(1, 1, "x")]);
    const { getFonctionnalites } = await load();
    expect((await getFonctionnalites("fr"))?.items[0].icone).toBeNull();
  });

  it("le bloc sans titre : titre et accent à null (la page garde ceux des fichiers de langue)", async () => {
    api([blocRow({ titre: null, accent: null })], [elRow(1, 1, "Carte", "T")], [detRow(1, 1, "x")]);
    const { getFonctionnalites } = await load();
    const r = await getFonctionnalites("fr");
    expect(r?.titre).toBeNull();
    expect(r?.accent).toBeNull();
  });

  it("le bloc d'une autre variante de cartes (ou d'un autre type) n'est jamais pris pour les fonctionnalités", async () => {
    api([blocRow({ variante: "probleme" })], [elRow(1, 1, "Carte", "T")], [detRow(1, 1, "x")]);
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
    api([blocRow({ type: "faq", variante: null })], [elRow(1, 1, "Carte", "T")], [detRow(1, 1, "x")]);
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
  });

  it("pas de bloc publié (brouillon : la vue ne le donne pas) : null, sans lire éléments ni puces", async () => {
    api([], [elRow(1, 1, "Carte", "T")], [detRow(1, 1, "x")]);
    const { getFonctionnalites } = await load();
    expect(await getFonctionnalites("fr")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/") || String(u).includes("/velementdetails/"))).toBe(false);
  });

  it("sans les puces (aucune ligne ou lecture en échec) : null, la page garde ses neuf fonctionnalités du code", async () => {
    api([blocRow()], [elRow(1, 1, "Carte", "T")], null);
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
  });

  it("sans les éléments, ou API éteinte, ou sans EFANAMBY_API_URL : null", async () => {
    api([blocRow()], null, [detRow(1, 1, "x")]);
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
    delete process.env.EFANAMBY_API_URL;
    fetchMock.mockClear();
    expect(await (await load()).getFonctionnalites("fr")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("le texte d'une carte ou d'une puce qui contient du code s'affiche tel quel : jamais interprété", async () => {
    api([blocRow()], [elRow(1, 1, "<script>alert(1)</script>", "<img src=x onerror=alert(1)>")], [detRow(1, 1, "<b>gras</b>")]);
    const { getFonctionnalites } = await load();
    expect((await getFonctionnalites("fr"))?.items).toEqual([
      { id: 1, titre: "<script>alert(1)</script>", texte: "<img src=x onerror=alert(1)>", icone: null, details: ["<b>gras</b>"] },
    ]);
  });
});
