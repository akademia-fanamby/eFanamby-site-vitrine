import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// elements.ts mémorise ses avertissements et utilise cache() : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/elements");
}

const row = (extra: Record<string, unknown> = {}) => ({
  rowKey: "1_fr",
  id: 1,
  blocId: 4,
  ordre: 1,
  langue: "fr",
  titre: "Comment sont facturées les offres ?",
  texte: "Au match.",
  icone: null,
  style: null,
  mediaFichier: null,
  chiffreCle: null,
  ...extra,
});

const ok = (content: unknown[], totalPages = 1) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages } } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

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

const journal = () => JSON.stringify((console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls);

describe("buildElements : les lignes de v_element", () => {
  it("garde les éléments d'un bloc, triés par ordre puis par identifiant", async () => {
    const { buildElements } = await load();
    const { elements, refuses } = buildElements("fr", 4, [row({ id: 3, ordre: 20 }), row({ id: 2, ordre: 10 }), row({ id: 4, ordre: 10 })]);
    expect(refuses).toBe(0);
    expect(elements.map((e) => e.id)).toEqual([2, 4, 3]);
    expect(elements[0]).toEqual({ id: 2, ordre: 10, titre: "Comment sont facturées les offres ?", texte: "Au match.", icone: null, style: null, chiffre: null });
  });

  it("ignore les lignes d'un autre bloc ou d'une autre langue (si l'API ignorait un filtre)", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [row({ id: 1, blocId: 5 }), row({ id: 2, langue: "en" }), row({ id: 3 })]);
    expect(elements.map((e) => e.id)).toEqual([3]);
  });

  it("ignore les lignes qui ne sont pas des objets et les identifiants en double (la première compte)", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [null, "x", 3, [], row({ id: 7, titre: "Premier" }), row({ id: 7, titre: "Second" })]);
    expect(elements.map((e) => e.titre)).toEqual(["Premier"]);
  });

  it("refuse (et compte) un identifiant ou un ordre qui n'est pas un entier", async () => {
    const { buildElements } = await load();
    const { elements, refuses } = buildElements("fr", 4, [row({ id: "1" }), row({ id: 1.5 }), row({ id: null }), row({ id: 9, ordre: "1" }), row({ id: 10, ordre: 1.5 }), row({ id: 11, ordre: null })]);
    expect(elements).toEqual([]);
    expect(refuses).toBe(6);
  });

  it("un titre ou un texte vide, des blancs ou absent devient null ; un texte qui n'est pas du texte ou trop long refuse la ligne", async () => {
    const { buildElements } = await load();
    const { elements, refuses } = buildElements("fr", 4, [
      row({ id: 1, titre: "  ", texte: null }),
      row({ id: 2, titre: undefined, texte: "\n" }),
      row({ id: 3, titre: 5 }),
      row({ id: 4, texte: { a: 1 } }),
      row({ id: 5, titre: "t".repeat(301) }),
      row({ id: 6, texte: "a".repeat(5001) }),
      row({ id: 7, titre: "t".repeat(300), texte: "a".repeat(5000) }),
    ]);
    expect(elements.map((e) => [e.id, e.titre === null ? null : e.titre.length, e.texte === null ? null : e.texte.length])).toEqual([[1, null, null], [2, null, null], [7, 300, 5000]]);
    expect(refuses).toBe(4);
  });

  it("retire les blancs autour du texte, garde l'espace insécable du français à l'intérieur", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [row({ titre: "  Quoi ? ", texte: " Voilà ! \n" })]);
    expect(elements[0].titre).toBe("Quoi ?");
    expect(elements[0].texte).toBe("Voilà !");
  });
});

describe("buildElements : le chiffre d'un élément", () => {
  const chiffre = (extra: Record<string, unknown> = {}) => row({ chiffreCle: "home_indicateurs", chiffreValeur: 165, chiffrePrefixe: "+", chiffreSuffixe: null, ...extra });

  it("lit la valeur, le préfixe et le suffixe ; un préfixe ou un suffixe absent vaut une chaîne vide", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [chiffre(), chiffre({ id: 2, chiffrePrefixe: null, chiffreValeur: 23, chiffreSuffixe: " %" })]);
    expect(elements[0].chiffre).toEqual({ valeur: 165, prefixe: "+", suffixe: "" });
    expect(elements[1].chiffre).toEqual({ valeur: 23, prefixe: "", suffixe: " %" });
  });

  it("zéro et la plus grande valeur sont acceptés", async () => {
    const { buildElements } = await load();
    const { elements, refuses } = buildElements("fr", 4, [chiffre({ id: 1, chiffreValeur: 0 }), chiffre({ id: 2, chiffreValeur: 999_999_999 })]);
    expect(refuses).toBe(0);
    expect(elements.map((e) => e.chiffre?.valeur)).toEqual([0, 999_999_999]);
  });

  it("sans clé de chiffre, l'élément n'a pas de chiffre (les autres champs du chiffre sont ignorés)", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [chiffre({ chiffreCle: null }), chiffre({ id: 2, chiffreCle: undefined })]);
    expect(elements.map((e) => e.chiffre)).toEqual([null, null]);
  });

  it("refuse (et compte) une valeur qui n'est pas un entier entre 0 et 999 999 999", async () => {
    const { buildElements } = await load();
    const valeurs = ["165", 1.5, -1, 1_000_000_000, null, undefined, Number.NaN, Infinity, { a: 1 }, [165]];
    const { elements, refuses } = buildElements("fr", 4, valeurs.map((v, i) => chiffre({ id: i + 1, chiffreValeur: v })));
    expect(elements).toEqual([]);
    expect(refuses).toBe(valeurs.length);
  });

  it("refuse un préfixe ou un suffixe trop long, qui n'est pas du texte, ou qui contient un caractère de contrôle", async () => {
    const { buildElements } = await load();
    const { elements, refuses } = buildElements("fr", 4, [
      chiffre({ id: 1, chiffrePrefixe: "x".repeat(11) }),
      chiffre({ id: 2, chiffreSuffixe: 5 }),
      chiffre({ id: 3, chiffrePrefixe: "+\n" }),
      chiffre({ id: 4, chiffreSuffixe: "\u202E" }),
      chiffre({ id: 5, chiffrePrefixe: "\u2028" }),
      chiffre({ id: 6, chiffrePrefixe: "x".repeat(10), chiffreSuffixe: "\u00a0M" }),
    ]);
    expect(elements.map((e) => e.id)).toEqual([6]);
    expect(refuses).toBe(5);
  });

  it("un texte piégé dans le préfixe reste du texte (jamais interprété)", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [chiffre({ chiffrePrefixe: "<b>", chiffreSuffixe: "</b>" })]);
    expect(elements[0].chiffre).toEqual({ valeur: 165, prefixe: "<b>", suffixe: "</b>" });
  });

  it("garde un titre sur deux lignes tel quel (retour à la ligne conservé à l'intérieur)", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [chiffre({ titre: "matchs PFL/\nCHAN annotés" })]);
    expect(elements[0].titre).toBe("matchs PFL/\nCHAN annotés");
  });
});

describe("buildElements : l'icône d'un élément", () => {
  it("garde un nom d'icône bien formé", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [row({ id: 1, icone: "translate" }), row({ id: 2, ordre: 2, icone: "tactical" })]);
    expect(elements.map((e) => e.icone)).toEqual(["translate", "tactical"]);
  });

  it("absente, vide, trop longue, de mauvais type ou de forme inattendue : null, sans refuser la ligne", async () => {
    const { buildElements } = await load();
    const mauvais = [null, "", "Stats", "a b", "<b>", "x".repeat(31), 5, { a: 1 }, "../etc"];
    const { elements, refuses } = buildElements("fr", 4, mauvais.map((icone, i) => row({ id: i + 1, ordre: i + 1, icone })));
    expect(refuses).toBe(0);
    expect(elements).toHaveLength(mauvais.length);
    expect(elements.every((e) => e.icone === null)).toBe(true);
  });

  it("30 caractères : accepté", async () => {
    const { buildElements } = await load();
    const nom = "a" + "b".repeat(29);
    expect(buildElements("fr", 4, [row({ icone: nom })]).elements[0].icone).toBe(nom);
  });
});

describe("buildElements : le style d'un élément", () => {
  it("garde un code de style bien formé (sombre, clair…)", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [row({ id: 1, style: "sombre" }), row({ id: 2, ordre: 2, style: "clair" })]);
    expect(elements.map((e) => e.style)).toEqual(["sombre", "clair"]);
  });

  it("absent, vide, trop long, de mauvais type ou de forme inattendue : null, sans refuser la ligne", async () => {
    const { buildElements } = await load();
    const mauvais = [null, "", "Sombre", "a b", "<b>", "x".repeat(31), 5, { a: 1 }, "../etc"];
    const { elements, refuses } = buildElements("fr", 4, mauvais.map((style, i) => row({ id: i + 1, ordre: i + 1, style })));
    expect(refuses).toBe(0);
    expect(elements).toHaveLength(mauvais.length);
    expect(elements.every((e) => e.style === null)).toBe(true);
  });

  it("le style et l'icône sont lus séparément", async () => {
    const { buildElements } = await load();
    const { elements } = buildElements("fr", 4, [row({ icone: "ball", style: "sombre" })]);
    expect(elements[0]).toMatchObject({ icone: "ball", style: "sombre" });
  });
});

describe("getElements : lecture de l'API", () => {
  it("sans EFANAMBY_API_URL : aucun appel, la page garde sa liste du code", async () => {
    const { getElements } = await load();
    expect(await getElements("fr", 4)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envoie la bonne route, le bon filtre et la clé du site, sans l'écrire dans les journaux", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    fetchMock.mockImplementation(async () => ok([row()]));
    const { getElements } = await load();
    expect(await getElements("fr", 4)).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/efanamby-v/velements/search?page=0&size=200");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ blocId: 4, langue: "fr" });
    expect(init.headers["X-Api-Key"]).toBe("cle-secrete-de-test");
    expect(journal()).not.toContain("cle-secrete-de-test");
  });

  it("404 (aucun élément publié) : null, signalé une seule fois", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 404 }));
    const { getElements } = await load();
    expect(await getElements("fr", 4)).toBeNull();
    expect(await getElements("fr", 5)).toBeNull();
    expect((console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1);
  });

  it("401 (clé absente ou différente) : null, et le message ne cite jamais la clé", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }));
    const { getElements } = await load();
    expect(await getElements("fr", 4)).toBeNull();
    expect(journal()).toContain("401");
    expect(journal()).not.toContain("cle-secrete-de-test");
  });

  it("API éteinte ou réponse illisible : null, sans erreur", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getElements("fr", 4)).toBeNull();
    fetchMock.mockImplementation(async () => new Response("<html>", { status: 200 }));
    expect(await (await load()).getElements("fr", 4)).toBeNull();
  });

  it("plus d'une page de résultats : null (mieux vaut la liste du code qu'une liste incomplète)", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row()], 2));
    const { getElements } = await load();
    expect(await getElements("fr", 4)).toBeNull();
  });

  it("des lignes toutes refusées : null, avec le nombre de valeurs refusées mais jamais leur contenu", async () => {
    process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row({ ordre: "x", titre: "SECRET-DU-TEXTE" })]));
    const { getElements } = await load();
    expect(await getElements("fr", 4)).toBeNull();
    expect(journal()).toContain("1 valeur(s) refusée(s)");
    expect(journal()).not.toContain("SECRET-DU-TEXTE");
  });
});
