import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// pages.ts mémorise ses avertissements et utilise cache() : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/pages");
}
async function loadPageModule() {
  vi.resetModules();
  return import("@/lib/page");
}

const CLES = ["home", "features", "pricing", "references", "contact", "trial", "legal", "terms", "privacy"] as const;
const INDEXABLES_REELLES = new Set(["home", "features", "pricing", "references", "contact", "trial"]);

// Les adresses réelles, telles que 10_menu_reel.sql les met dans la base (le site garde les siennes : lib/site.ts, PAGES).
const SLUGS: Record<string, string> = {
  home: "/", features: "/fonctionnalites", pricing: "/tarifs", references: "/references", contact: "/contact",
  trial: "/essai-gratuit", legal: "/mentions-legales", terms: "/cgu", privacy: "/confidentialite",
};

const row = (cle: string, extra: Record<string, unknown> = {}) => ({
  rowKey: `1_${cle}_fr`,
  id: 1,
  cle,
  slug: SLUGS[cle] ?? `/${cle}`,
  langue: "fr",
  seoTitre: `Titre ${cle} (base)`,
  seoDescription: `Description ${cle} (base)`,
  indexable: INDEXABLES_REELLES.has(cle),
  partageFichier: null,
  partageLargeur: null,
  partageHauteur: null,
  ...extra,
});

// Les pages réelles de l'étape 10.3 : 9 pages publiées, les 3 pages juridiques non indexables.
const PAGES_REELLES = CLES.map((cle) => row(cle));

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

const journal = () =>
  JSON.stringify([...(console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls, ...(console.info as unknown as { mock: { calls: unknown[] } }).mock.calls]);

describe("buildPages : les lignes de v_page", () => {
  it("garde les 9 pages réelles avec leur titre, leur description et leur réglage d'indexation", async () => {
    const { buildPages } = await load();
    const { pages, refusees } = buildPages("fr", PAGES_REELLES);
    expect(pages.size).toBe(9);
    expect(refusees).toEqual([]);
    expect(pages.get("pricing")).toEqual({ cle: "pricing", indexable: true, titre: "Titre pricing (base)", description: "Description pricing (base)" });
    expect(pages.get("legal")?.indexable).toBe(false);
    expect(pages.get("terms")?.indexable).toBe(false);
    expect(pages.get("privacy")?.indexable).toBe(false);
  });

  it("ignore les lignes d'une autre langue (si l'API ignorait le filtre)", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("pricing", { langue: "en", seoTitre: "Pricing" }), row("contact")]);
    expect([...pages.keys()]).toEqual(["contact"]);
  });

  it("ignore une clé inconnue, y compris les pièges de l'objet JavaScript, et les lignes qui ne sont pas des objets", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("blog"), row("constructor"), row("__proto__"), row("toString"), null, "x", 3, [], row("home")]);
    expect([...pages.keys()]).toEqual(["home"]);
  });

  it("garde la première ligne d'une page présente deux fois", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("home", { seoTitre: "Premier" }), row("home", { seoTitre: "Second" })]);
    expect(pages.get("home")?.titre).toBe("Premier");
  });

  it("« indexable » qui n'est pas vrai/faux : réglage du code pour cette page, et la valeur est signalée sans être citée", async () => {
    const { buildPages } = await load();
    const { pages, refusees } = buildPages("fr", [row("pricing", { indexable: "oui" }), row("legal", { indexable: null }), row("terms", { indexable: 1 })]);
    expect(pages.get("pricing")?.indexable).toBe(true);
    expect(pages.get("legal")?.indexable).toBe(false);
    expect(pages.get("terms")?.indexable).toBe(false);
    expect(refusees).toEqual(["pricing (indexable)", "legal (indexable)", "terms (indexable)"]);
  });

  it("signale une adresse (slug) modifiée dans la base, sans la citer ; les adresses du code ne sont pas signalées", async () => {
    const { buildPages } = await load();
    const adresses = (rows: unknown[]) => buildPages("fr", rows).adresses;
    // Les adresses réelles : « / » pour l'accueil, puis /fonctionnalites, /tarifs, etc.
    expect(adresses([row("home", { slug: "/" }), row("features", { slug: "/fonctionnalites" }), row("pricing", { slug: "/tarifs" }), row("legal", { slug: "/mentions-legales" })])).toEqual([]);
    expect(adresses([row("pricing", { slug: "/prix-2026" }), row("home", { slug: "/accueil" }), row("contact", { slug: "/contact" })])).toEqual(["pricing", "home"]);
    // La page reste publiée et affichée à l'adresse du code.
    expect(buildPages("fr", [row("pricing", { slug: "/prix-2026" })]).pages.has("pricing")).toBe(true);
  });

  it("nettoie les espaces et les retours à la ligne des titres et descriptions", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("pricing", { seoTitre: "  Tarifs \n e-Fanamby  ", seoDescription: "Ligne 1\r\n\tLigne 2" })]);
    expect(pages.get("pricing")?.titre).toBe("Tarifs e-Fanamby");
    expect(pages.get("pricing")?.description).toBe("Ligne 1 Ligne 2");
  });

  it("garde l'espace insécable du français (avant « ? » ou « : ») et retire les caractères de contrôle", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("contact", { seoTitre: "Contact\u0000\u0007", seoDescription: "Une question\u00a0? Écrivez-nous\u00a0!" })]);
    expect(pages.get("contact")?.titre).toBe("Contact");
    expect(pages.get("contact")?.description).toBe("Une question\u00a0? Écrivez-nous\u00a0!");
  });

  it.each([
    ["vide", ""],
    ["que des espaces", "   \n "],
    ["null", null],
    ["un nombre", 42],
    ["un objet", { a: 1 }],
    ["trop long (201 caractères)", "x".repeat(201)],
  ])("titre %s : null (le titre du code sert)", async (_nom, valeur) => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("pricing", { seoTitre: valeur })]);
    expect(pages.get("pricing")?.titre).toBeNull();
  });

  it("accepte un titre de 200 caractères et une description de 500, refuse 501", async () => {
    const { buildPages } = await load();
    const a = buildPages("fr", [row("pricing", { seoTitre: "x".repeat(200), seoDescription: "y".repeat(500) })]).pages.get("pricing");
    expect(a?.titre).toHaveLength(200);
    expect(a?.description).toHaveLength(500);
    const b = buildPages("fr", [row("pricing", { seoDescription: "y".repeat(501) })]).pages.get("pricing");
    expect(b?.description).toBeNull();
  });

  it("une page sans titre ni description dans la base reste publiée (titre et description null)", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [row("legal", { seoTitre: null, seoDescription: null })]);
    expect(pages.get("legal")).toEqual({ cle: "legal", indexable: false, titre: null, description: null });
  });
});

describe("estPubliee et estIndexable", () => {
  it("sans réponse de l'API (null) : toutes les pages sont affichées ; seules les pages juridiques ne sont pas indexables", async () => {
    const { estPubliee, estIndexable } = await load();
    for (const cle of CLES) {
      expect(estPubliee(null, cle)).toBe(true);
      expect(estIndexable(null, cle)).toBe(INDEXABLES_REELLES.has(cle));
    }
  });

  it("avec la réponse de l'API : une page absente (brouillon) n'est pas publiée ; l'accueil l'est toujours", async () => {
    const { buildPages, estPubliee } = await load();
    const { pages } = buildPages("fr", [row("home"), row("contact")]);
    expect(estPubliee(pages, "contact")).toBe(true);
    expect(estPubliee(pages, "pricing")).toBe(false);
    expect(estPubliee(pages, "legal")).toBe(false);
    const sansAccueil = buildPages("fr", [row("contact")]).pages;
    expect(estPubliee(sansAccueil, "home")).toBe(true);
  });

  it("le réglage de la base l'emporte : une page juridique cochée « indexable », une page principale décochée", async () => {
    const { buildPages, estIndexable } = await load();
    const { pages } = buildPages("fr", [row("legal", { indexable: true }), row("pricing", { indexable: false })]);
    expect(estIndexable(pages, "legal")).toBe(true);
    expect(estIndexable(pages, "pricing")).toBe(false);
    // Page absente de la réponse : réglage du code.
    expect(estIndexable(pages, "terms")).toBe(false);
    expect(estIndexable(pages, "contact")).toBe(true);
  });
});

describe("getPages : lecture dans l'API", () => {
  it("EFANAMBY_API_URL vide : n'appelle jamais l'API", async () => {
    const { getPages } = await load();
    expect(await getPages("fr")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("appelle POST /vpages/search avec la langue et la clé du site, puis renvoie les pages", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v/";
    process.env.EFANAMBY_API_KEY = "cle-de-test";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES));
    const { getPages } = await load();
    const pages = await getPages("fr");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.exemple.test/efanamby-v/vpages/search?page=0&size=100");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBe("cle-de-test");
    expect(JSON.parse(String(init.body))).toEqual({ langue: "fr" });
    expect(pages?.size).toBe(9);
    expect(console.info).toHaveBeenCalledWith("[e-Fanamby] pages de l'API (fr) : 9 publiées, 6 indexables.");
  });

  it("une adresse modifiée dans la base est signalée une fois, sans être citée", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row("home", { slug: "/" }), row("pricing", { slug: "/adresse-secrete-douteuse" })]));
    const { getPages } = await load();
    const pages = await getPages("fr");
    await getPages("fr");
    expect(pages?.has("pricing")).toBe(true);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(journal()).toContain("pricing");
    expect(journal()).not.toContain("adresse-secrete-douteuse");
  });

  it("n'écrit jamais la clé dans les messages du journal", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-a-ne-jamais-afficher";
    fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }));
    const { getPages } = await load();
    await getPages("fr");
    expect(journal()).not.toContain("cle-secrete-a-ne-jamais-afficher");
  });

  it("une valeur refusée est signalée une fois et jamais citée", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row("home"), row("pricing", { indexable: "valeur-secrete-douteuse" })]));
    const { getPages } = await load();
    await getPages("fr");
    await getPages("fr");
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(journal()).toContain("pricing (indexable)");
    expect(journal()).not.toContain("valeur-secrete-douteuse");
  });

  describe.each([
    ["l'API répond 404 (base sans page)", () => new Response("{}", { status: 404 })],
    ["l'API répond 401 (clé fausse)", () => new Response("{}", { status: 401 })],
    ["l'API répond 500", () => new Response("{}", { status: 500 })],
    ["la réponse n'est pas du JSON", () => new Response("<html>", { status: 200 })],
    ["la réponse n'a pas la forme attendue", () => new Response(JSON.stringify({ data: { content: "x" } }), { status: 200 })],
    ["la réponse annonce plus d'une page", () => ok(PAGES_REELLES, 2)],
    ["aucune ligne n'est utilisable", () => ok([row("constructor"), null])],
    ["la liste est vide", () => ok([])],
  ])("secours : %s", (_nom, reponse) => {
    it("renvoie null (toutes les pages restent affichées) et n'avertit qu'une fois", async () => {
      process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
      fetchMock.mockImplementation(async () => reponse());
      const { getPages } = await load();
      expect(await getPages("fr")).toBeNull();
      expect(console.warn).toHaveBeenCalledTimes(1);
    });
  });

  it("secours : l'API est éteinte (erreur réseau)", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getPages } = await load();
    expect(await getPages("fr")).toBeNull();
    expect(await getPages("en")).toBeNull();
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});

describe("loadPage : 404 pour une page non publiée", () => {
  const params = (lang: string) => Promise.resolve({ lang });

  it("API éteinte ou non branchée : la page s'affiche", async () => {
    const { loadPage } = await loadPageModule();
    expect((await loadPage(params("fr"), "pricing")).lang).toBe("fr");
  });

  it("page publiée : elle s'affiche", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES));
    const { loadPage } = await loadPageModule();
    expect((await loadPage(params("fr"), "pricing")).lang).toBe("fr");
  });

  it("page en brouillon (absente de v_page) : 404", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES.filter((p) => p.cle !== "pricing")));
    const { loadPage } = await loadPageModule();
    await expect(loadPage(params("fr"), "pricing")).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    // Les autres pages ne sont pas touchées.
    expect((await loadPage(params("fr"), "contact")).lang).toBe("fr");
  });

  it("l'accueil en brouillon reste affiché", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES.filter((p) => p.cle !== "home")));
    const { loadPage } = await loadPageModule();
    expect((await loadPage(params("fr"), "home")).lang).toBe("fr");
  });

  it("langue inconnue : 404, sans appeler l'API", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    const { loadPage } = await loadPageModule();
    await expect(loadPage(params("zz"), "pricing")).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("buildMetadata : titre, description et « noindex »", () => {
  const params = (lang: string) => Promise.resolve({ lang });
  const secours = { title: "Titre du code", description: "Description du code" };

  it("sans API : titre et description du code ; pages principales sans « robots », pages juridiques en noindex (comme avant)", async () => {
    const { buildMetadata } = await loadPageModule();
    const tarifs = await buildMetadata(params("fr"), "pricing", secours);
    expect(tarifs.title).toBe("Titre du code");
    expect(tarifs.description).toBe("Description du code");
    expect(tarifs.robots).toBeUndefined();
    const legal = await buildMetadata(params("fr"), "legal", { title: "Mentions" });
    expect(legal.robots).toEqual({ index: false, follow: true });
  });

  it("avec l'API : le titre et la description de la base remplacent ceux du code (page et partage sur les réseaux)", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES));
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "pricing", secours);
    expect(m.title).toBe("Titre pricing (base)");
    expect(m.description).toBe("Description pricing (base)");
    expect((m.openGraph as { title?: string; description?: string }).title).toBe("Titre pricing (base)");
    expect((m.openGraph as { title?: string; description?: string }).description).toBe("Description pricing (base)");
    expect(m.robots).toBeUndefined();
  });

  it("l'accueil garde un titre absolu (sans le suffixe du site)", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES));
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "home", secours);
    expect(m.title).toEqual({ absolute: "Titre home (base)" });
  });

  it("un titre vide ou refusé dans la base : le titre du code sert", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row("pricing", { seoTitre: "   ", seoDescription: null })]));
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "pricing", secours);
    expect(m.title).toBe("Titre du code");
    expect(m.description).toBe("Description du code");
  });

  it("case « indexable » décochée : noindex, follow ; cochée sur une page juridique : plus de noindex", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row("pricing", { indexable: false }), row("legal", { indexable: true })]));
    const { buildMetadata } = await loadPageModule();
    expect((await buildMetadata(params("fr"), "pricing", secours)).robots).toEqual({ index: false, follow: true });
    expect((await buildMetadata(params("fr"), "legal", secours)).robots).toBeUndefined();
  });

  it("garde l'adresse canonique et les alternatives de langue", async () => {
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "pricing", secours);
    expect(m.alternates?.canonical).toBe("/fr/tarifs");
    expect((m.alternates?.languages as Record<string, string>)["x-default"]).toBe("/fr/tarifs");
  });
});

// ---------- l'image de partage (étape 14.3) ----------

describe("l'image de partage d'une page (étape 14.3)", () => {
  const params = (lang: string) => Promise.resolve({ lang });
  const secours = { title: "Titre du code", description: "Description du code" };
  const MEDIA = "/medias/visuel_contact-0123456789ab.webp";
  const JERSEY = "/images/maillot-academie-fanamby.webp";
  const partage = (cle: string, fichier: unknown, largeur: unknown = 1200, hauteur: unknown = 630) => row(cle, { partageFichier: fichier, partageLargeur: largeur, partageHauteur: hauteur });

  it("buildPages lit l'image de partage (envoyée ou photo du site) et l'ignore quand elle est absente ou invalide", async () => {
    const { buildPages } = await load();
    const { pages } = buildPages("fr", [
      partage("contact", MEDIA),
      partage("home", JERSEY, 1704, 581),
      partage("pricing", "https://x.test/a.webp"),
      partage("features", MEDIA, 0, 630),
      row("references"),
    ]);
    expect(pages.get("contact")?.partage).toEqual({ src: MEDIA, width: 1200, height: 630 });
    expect(pages.get("home")?.partage).toEqual({ src: JERSEY, width: 1704, height: 581 });
    // Sans image ou avec une image refusée : aucune clé « partage » (les anciennes pages gardent exactement leur forme d'avant).
    for (const cle of ["pricing", "features", "references"] as const) expect("partage" in (pages.get(cle) ?? {})).toBe(false);
  });

  it("une page qui a son image : og:image et twitter:image sont les siens", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([partage("home", JERSEY, 1704, 581), partage("contact", MEDIA), ...PAGES_REELLES.filter((p) => p.cle !== "home" && p.cle !== "contact")]));
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "contact", secours);
    expect((m.openGraph as { images?: unknown }).images).toEqual([{ url: MEDIA, width: 1200, height: 630 }]);
    expect(m.twitter).toEqual({ card: "summary_large_image", title: "Titre contact (base)", description: "Description contact (base)", images: [MEDIA] });
  });

  it("une page sans image prend celle de l'Accueil", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([partage("home", JERSEY, 1704, 581), ...PAGES_REELLES.filter((p) => p.cle !== "home")]));
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "pricing", secours);
    expect((m.openGraph as { images?: unknown }).images).toEqual([{ url: JERSEY, width: 1704, height: 581 }]);
    expect((m.twitter as { images?: unknown }).images).toEqual([JERSEY]);
  });

  it("l'Accueil sans image non plus : aucune balise d'image (comme avant l'étape 14.3)", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok(PAGES_REELLES));
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "pricing", secours);
    expect("images" in (m.openGraph as object)).toBe(false);
    expect(m.twitter).toBeUndefined();
  });

  it("sans réponse de l'API : aucune balise d'image, titre et description du code", async () => {
    const { buildMetadata } = await loadPageModule();
    const m = await buildMetadata(params("fr"), "pricing", secours);
    expect("images" in (m.openGraph as object)).toBe(false);
    expect(m.twitter).toBeUndefined();
    expect(m.title).toBe("Titre du code");
  });
});
