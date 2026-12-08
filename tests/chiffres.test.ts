import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// chiffres.ts s'appuie sur blocs.ts et elements.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/chiffres");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "6_fr", id: 6, pageId: 1, pageCle: "home", ordre: 3, type: "chiffres", variante: null, langue: "fr", titre: "Ils nous font déjà confiance", accent: null, texte: null, ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, nombre: Record<string, unknown> | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 6, ordre, langue: "fr", titre, texte,
  ...(nombre ? { chiffreCle: `cle_${id}`, chiffrePrefixe: null, chiffreSuffixe: null, chiffreValeur: 0, ...nombre } : { chiffreCle: null }),
  ...extra,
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

describe("lignesTitre : un titre sur une ou deux lignes", () => {
  it("coupe au retour à la ligne, retire les blancs et les lignes vides", async () => {
    const { lignesTitre } = await load();
    expect(lignesTitre("matchs PFL/\nCHAN annotés")).toEqual(["matchs PFL/", "CHAN annotés"]);
    expect(lignesTitre("  a  \r\n\r\n  b  ")).toEqual(["a", "b"]);
    expect(lignesTitre("une seule ligne")).toEqual(["une seule ligne", ""]);
  });

  it("garde au plus deux lignes", async () => {
    const { lignesTitre } = await load();
    expect(lignesTitre("a\nb\nc\nd")).toEqual(["a", "b"]);
  });
});

describe("getChiffres : les chiffres d'une page", () => {
  it("donne le titre du bloc et les chiffres dans l'ordre, valeur écrite avec son préfixe et son suffixe", async () => {
    api([blocRow()], [
      elRow(2, 2, "Indicateurs suivis", "Passes, tirs…", { chiffreValeur: 165, chiffrePrefixe: "+" }),
      elRow(1, 1, "Matchs analysés", "Des rencontres réelles.", { chiffreValeur: 23 }),
      elRow(3, 3, "Part des matchs", null, { chiffreValeur: 80, chiffreSuffixe: " %" }),
    ]);
    const { getChiffres } = await load();
    expect(await getChiffres("fr", "home")).toEqual({
      titre: "Ils nous font déjà confiance",
      items: [
        { valeur: "23", titre: "Matchs analysés", texte: "Des rencontres réelles." },
        { valeur: "+165", titre: "Indicateurs suivis", texte: "Passes, tirs…" },
        { valeur: "80 %", titre: "Part des matchs", texte: null },
      ],
    });
  });

  it("un élément sans chiffre ou sans titre dans cette langue n'est pas affiché ; s'il n'en reste aucun : null", async () => {
    api([blocRow()], [elRow(1, 1, "Sans chiffre", "x", null), elRow(2, 2, null, "Sans titre", { chiffreValeur: 5 }), elRow(3, 3, "Bon", null, { chiffreValeur: 7 })]);
    const { getChiffres } = await load();
    expect((await getChiffres("fr", "home"))?.items.map((c) => c.valeur)).toEqual(["7"]);
    api([blocRow()], [elRow(1, 1, "Sans chiffre", "x", null)]);
    expect(await (await load()).getChiffres("fr", "home")).toBeNull();
  });

  it("le titre du bloc peut être absent (la page garde celui des fichiers de langue)", async () => {
    api([blocRow({ pageCle: "references", titre: null })], [elRow(1, 1, "matchs PFL/\nCHAN annotés", null, { chiffreValeur: 8 })]);
    const { getChiffres } = await load();
    const lus = await getChiffres("fr", "references");
    expect(lus?.titre).toBeNull();
    expect(lus?.items).toEqual([{ valeur: "8", titre: "matchs PFL/\nCHAN annotés", texte: null }]);
  });

  it("une valeur refusée (hors limites) retire seulement ce chiffre", async () => {
    api([blocRow()], [elRow(1, 1, "Trop grand", null, { chiffreValeur: 1e12 }), elRow(2, 2, "Bon", null, { chiffreValeur: 7 })]);
    const { getChiffres } = await load();
    expect((await getChiffres("fr", "home"))?.items.map((c) => c.titre)).toEqual(["Bon"]);
  });

  it("aucun bloc chiffres sur la page : null, sans appeler les éléments", async () => {
    api([blocRow({ type: "faq" })], [elRow(1, 1, "Q", null, { chiffreValeur: 1 })]);
    const { getChiffres } = await load();
    expect(await getChiffres("fr", "home")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/"))).toBe(false);
  });

  it("lit les éléments du bon bloc", async () => {
    api([blocRow({ id: 42 })], [elRow(1, 1, "Q", null, { chiffreValeur: 1 }, { blocId: 42 })]);
    const { getChiffres } = await load();
    await getChiffres("fr", "home");
    const appel = fetchMock.mock.calls.find(([u]) => String(u).includes("/velements/"));
    expect(JSON.parse(appel?.[1].body)).toEqual({ blocId: 42, langue: "fr" });
  });

  it("API éteinte, blocs absents ou éléments absents : null (la page garde ses chiffres du code)", async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getChiffres("fr", "home")).toBeNull();
    api(null, null);
    expect(await (await load()).getChiffres("fr", "home")).toBeNull();
    api([blocRow()], null);
    expect(await (await load()).getChiffres("fr", "home")).toBeNull();
  });

  it("sans EFANAMBY_API_URL : aucun appel", async () => {
    delete process.env.EFANAMBY_API_URL;
    const { getChiffres } = await load();
    expect(await getChiffres("fr", "home")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un texte piégé (titre, description, préfixe) est gardé tel quel : jamais modifié ni interprété", async () => {
    api([blocRow()], [elRow(1, 1, "<script>alert(1)</script>", "<img src=x onerror=alert(1)>", { chiffreValeur: 9, chiffrePrefixe: "<b>" })]);
    const { getChiffres } = await load();
    expect((await getChiffres("fr", "home"))?.items).toEqual([{ valeur: "<b>9", titre: "<script>alert(1)</script>", texte: "<img src=x onerror=alert(1)>" }]);
  });
});
