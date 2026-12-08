import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// cartes.ts s'appuie sur blocs.ts et elements.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/cartes");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "8_fr", id: 8, pageId: 1, pageCle: "home", ordre: 1, type: "cartes", variante: "probleme", langue: "fr", titre: "Le football local n'a pas d'outils.", accent: null, texte: "Les clubs se retrouvent donc avec :", ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 8, ordre, langue: "fr", titre, texte, ...extra,
});

const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

/** Répond selon la route : blocs ou éléments. */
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

describe("getCartes : les cartes d'une page", () => {
  it("donne le titre, l'introduction et les cartes dans l'ordre", async () => {
    api([blocRow()], [elRow(2, 2, "Deuxième", null), elRow(1, 1, "Première", null)]);
    const { getCartes } = await load();
    expect(await getCartes("fr", "home", "probleme")).toEqual({
      titre: "Le football local n'a pas d'outils.",
      accent: null,
      intro: "Les clubs se retrouvent donc avec :",
      items: [{ titre: "Première", texte: null }, { titre: "Deuxième", texte: null }],
    });
  });

  it("garde le texte d'une carte (ligne dépliante) et la fin de titre en couleur", async () => {
    api(
      [blocRow({ id: 9, variante: "ligne_detail", titre: "e-Fanamby, c'est du", accent: "football analytics.", texte: null })],
      [elRow(1, 1, "Pilotage global", "Taux de victoire, forme récente.", { blocId: 9 })],
    );
    const { getCartes } = await load();
    expect(await getCartes("fr", "home", "ligne_detail")).toEqual({
      titre: "e-Fanamby, c'est du",
      accent: "football analytics.",
      intro: null,
      items: [{ titre: "Pilotage global", texte: "Taux de victoire, forme récente." }],
    });
  });

  it("choisit le bloc de la bonne variante quand la page en a plusieurs, et lit les éléments de CE bloc", async () => {
    api(
      [blocRow({ id: 8, ordre: 1, variante: "probleme" }), blocRow({ id: 9, ordre: 2, variante: "ligne_detail" })],
      [elRow(1, 1, "Carte", null, { blocId: 9 })],
    );
    const { getCartes } = await load();
    await getCartes("fr", "home", "ligne_detail");
    const appel = fetchMock.mock.calls.find(([u]) => String(u).includes("/velements/"));
    expect(JSON.parse(appel?.[1].body)).toEqual({ blocId: 9, langue: "fr" });
  });

  it("une variante que la page n'a pas : null, sans appeler les éléments", async () => {
    api([blocRow({ variante: "probleme" })], [elRow(1, 1, "Carte", null)]);
    const { getCartes } = await load();
    expect(await getCartes("fr", "home", "cas")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/"))).toBe(false);
  });

  it("un bloc d'un autre type (faq, chiffres…) n'est jamais pris pour des cartes", async () => {
    api([blocRow({ type: "faq", variante: null })], [elRow(1, 1, "Q ?", "R")]);
    const { getCartes } = await load();
    expect(await getCartes("fr", "home", "probleme")).toBeNull();
  });

  it("une carte sans titre dans cette langue n'est pas affichée ; s'il n'en reste aucune : null", async () => {
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin"), elRow(2, 2, "Carte", null)]);
    const { getCartes } = await load();
    expect((await getCartes("fr", "home", "probleme"))?.items).toEqual([{ titre: "Carte", texte: null }]);
    api([blocRow()], [elRow(1, 1, null, "Texte orphelin")]);
    expect(await (await load()).getCartes("fr", "home", "probleme")).toBeNull();
  });

  it("un saut de ligne voulu dans le titre d'une carte est conservé (cartes « problèmes » de l'Accueil)", async () => {
    api([blocRow()], [elRow(1, 1, "Analyse au\nressenti, sans\nhistorique", null)]);
    const { getCartes } = await load();
    expect((await getCartes("fr", "home", "probleme"))?.items[0].titre).toBe("Analyse au\nressenti, sans\nhistorique");
  });

  it("API éteinte, blocs absents ou éléments absents : null (la page garde ses cartes du code)", async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getCartes("fr", "home", "probleme")).toBeNull();
    api(null, null);
    expect(await (await load()).getCartes("fr", "home", "probleme")).toBeNull();
    api([blocRow()], null);
    expect(await (await load()).getCartes("fr", "home", "probleme")).toBeNull();
  });

  it("sans EFANAMBY_API_URL : aucun appel", async () => {
    delete process.env.EFANAMBY_API_URL;
    const { getCartes } = await load();
    expect(await getCartes("fr", "home", "probleme")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("une carte qui contient du code s'affiche telle quelle : le texte n'est jamais modifié ni interprété", async () => {
    api([blocRow({ variante: "ligne_detail" })], [elRow(1, 1, "<script>alert(1)</script>", "<img src=x onerror=alert(1)>")]);
    const { getCartes } = await load();
    expect((await getCartes("fr", "home", "ligne_detail"))?.items).toEqual([{ titre: "<script>alert(1)</script>", texte: "<img src=x onerror=alert(1)>" }]);
  });
});
