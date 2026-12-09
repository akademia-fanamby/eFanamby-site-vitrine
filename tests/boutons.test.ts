import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BlocLu } from "@/lib/blocs";

// boutons.ts s'appuie sur pages.ts et api-vue.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/boutons");
}

const bloc = (id: number): BlocLu => ({ id, ordre: 1, type: "hero", variante: null, titre: null, accent: null, texte: null });
const ligne = (id: number, blocId: number, ordre: number, libelle: string | null, lien: string | null, style: string | null, icone: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId, ordre, langue: "fr", libelle, lien, style, icone, ...extra,
});
const page = (cle: string, slug: string) => ({ rowKey: `${cle}_fr`, cle, langue: "fr", slug, indexable: true, seoTitre: "Titre", seoDescription: "Description" });
/** Les pages publiées : toutes, ou seulement celles qu'on cite. */
const PAGES_PUBLIEES = [
  page("home", "/"), page("features", "/fonctionnalites"), page("pricing", "/tarifs"), page("references", "/references"),
  page("contact", "/contact"), page("trial", "/essai-gratuit"),
];

const HERO = 16;
const ESSAI = ligne(1, HERO, 1, "Essai gratuit", "/essai-gratuit", "plein", "arrow-box");
const DEMO = ligne(2, HERO, 2, "Voir une démo", "/essai-gratuit?formule=demo", "contour", "play");

const avertissements = () => (warn.mock.calls as unknown[][]).map((c) => String(c[0]));
const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

type Donnees = { boutons?: unknown[] | null; pages?: unknown[] | null };

/** Répond selon la route (null = 404). Par défaut, toutes les pages sont publiées. */
function api(d: Donnees) {
  fetchMock.mockImplementation(async (url: string) => {
    const u = String(url);
    const rows = u.includes("/vboutons/") ? d.boutons : u.includes("/vpages/") ? (d.pages === undefined ? PAGES_PUBLIEES : d.pages) : null;
    return rows === null || rows === undefined ? new Response("{}", { status: 404 }) : ok(rows);
  });
}

const SECOURS = (b: typeof import("@/lib/boutons")) => [b.boutonDuCode("0", "Essai gratuit (code)", "/fr/essai-gratuit", "plein", "arrow-box")];

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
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

describe("resoudreLien : l'adresse d'un bouton", () => {
  it("complète une page du site avec la langue, en gardant la requête et l'ancre", async () => {
    const { resoudreLien } = await load();
    expect(resoudreLien("fr", "/tarifs", null)).toEqual({ href: "/fr/tarifs", externe: false });
    expect(resoudreLien("en", "/essai-gratuit?formule=demo", null)).toEqual({ href: "/en/essai-gratuit?formule=demo", externe: false });
    expect(resoudreLien("mg", "/references#faq", null)).toEqual({ href: "/mg/references#faq", externe: false });
    expect(resoudreLien("es", "/contact?a=1&b=2#haut", null)).toEqual({ href: "/es/contact?a=1&b=2#haut", externe: false });
  });

  it("l'accueil s'écrit « / » ; une barre oblique de fin est tolérée", async () => {
    const { resoudreLien } = await load();
    expect(resoudreLien("fr", "/", null)).toEqual({ href: "/fr", externe: false });
    expect(resoudreLien("fr", "/#contact", null)).toEqual({ href: "/fr#contact", externe: false });
    expect(resoudreLien("fr", "/tarifs/", null)).toEqual({ href: "/fr/tarifs", externe: false });
    expect(resoudreLien("fr", "  /tarifs  ", null)).toEqual({ href: "/fr/tarifs", externe: false });
  });

  it("accepte une adresse vers un autre site : https, http ou mailto", async () => {
    const { resoudreLien } = await load();
    expect(resoudreLien("fr", "https://exemple.mg/page", null)).toEqual({ href: "https://exemple.mg/page", externe: true });
    expect(resoudreLien("fr", "http://exemple.mg", null)).toEqual({ href: "http://exemple.mg", externe: true });
    expect(resoudreLien("fr", "mailto:contact@exemple.mg", null)).toEqual({ href: "mailto:contact@exemple.mg", externe: true });
  });

  it("refuse tout le reste : langue déjà écrite, page inconnue, protocole dangereux, adresse sans « / », requête ou ancre douteuse", async () => {
    const { resoudreLien } = await load();
    for (const mauvais of [
      "/fr/tarifs", "/inconnue", "//autre-site.com", "/\\autre-site.com", "javascript:alert(1)", "data:text/html,<b>x</b>", "ftp://exemple.mg",
      "tarifs", "", "   ", "/tarifs?x=<script>", "/tarifs#a b", "/tarifs?x=1 2", "/tarifs#", `/tarifs?${"a".repeat(400)}`,
    ]) {
      expect(resoudreLien("fr", mauvais, null), mauvais).toBeNull();
    }
    expect(resoudreLien("fr", 12, null)).toBeNull();
    expect(resoudreLien("fr", null, null)).toBeNull();
  });

  it("une page non publiée cache le bouton ; l'accueil n'est jamais caché ; sans réponse de l'API tout est montré", async () => {
    const { resoudreLien } = await load();
    const { buildPages } = await import("@/lib/pages");
    const { pages } = buildPages("fr", [page("home", "/"), page("contact", "/contact")]);
    expect(resoudreLien("fr", "/tarifs", pages)).toBe("cachee");
    expect(resoudreLien("fr", "/tarifs?x=1#a", pages)).toBe("cachee");
    expect(resoudreLien("fr", "/contact", pages)).toEqual({ href: "/fr/contact", externe: false });
    expect(resoudreLien("fr", "/", buildPages("fr", [page("contact", "/contact")]).pages)).toEqual({ href: "/fr", externe: false });
    expect(resoudreLien("fr", "/tarifs", null)).toEqual({ href: "/fr/tarifs", externe: false });
    // Un lien vers un autre site ne dépend d'aucune page.
    expect(resoudreLien("fr", "https://exemple.mg", pages)).toEqual({ href: "https://exemple.mg", externe: true });
  });
});

describe("buildBoutons : les boutons d'un bloc", () => {
  it("donne les boutons dans l'ordre, avec leur libellé, leur adresse complète, leur style et leur icône", async () => {
    const { buildBoutons } = await load();
    const r = buildBoutons("fr", HERO, [DEMO, ESSAI], null);
    expect(r.boutons).toEqual([
      { cle: "1", ordre: 1, libelle: "Essai gratuit", href: "/fr/essai-gratuit", externe: false, style: "plein", icone: "arrow-box" },
      { cle: "2", ordre: 2, libelle: "Voir une démo", href: "/fr/essai-gratuit?formule=demo", externe: false, style: "contour", icone: "play" },
    ]);
    expect(r.refuses).toEqual([]);
    expect(r.vus).toBe(2);
    expect(r.caches).toBe(0);
  });

  it("ne garde que le bloc et la langue demandés si l'API ignorait un filtre", async () => {
    const { buildBoutons } = await load();
    const r = buildBoutons("fr", HERO, [ESSAI, ligne(3, 99, 1, "Autre bloc", "/tarifs", "plein", null), ligne(4, HERO, 3, "English", "/tarifs", "plein", null, { langue: "en" })], null);
    expect(r.boutons.map((b) => b.cle)).toEqual(["1"]);
    expect(r.vus).toBe(1);
  });

  it("un icône vide ou absente vaut « sans icône »", async () => {
    const { buildBoutons } = await load();
    const r = buildBoutons("fr", HERO, [ligne(1, HERO, 1, "A", "/tarifs", "violet", null), ligne(2, HERO, 2, "B", "/tarifs", "violet", ""), ligne(3, HERO, 3, "C", "/tarifs", "violet", "  ")], null);
    expect(r.boutons.map((b) => b.icone)).toEqual([null, null, null]);
    expect(r.refuses).toEqual([]);
  });

  it("refuse un libellé vide (non traduit) ou trop long, une adresse invalide, un identifiant ou un ordre qui n'est pas entier", async () => {
    const { buildBoutons } = await load();
    const r = buildBoutons(
      "fr", HERO,
      [
        ESSAI,
        ligne(5, HERO, 5, null, "/tarifs", "plein", null),
        ligne(6, HERO, 6, "   ", "/tarifs", "plein", null),
        ligne(7, HERO, 7, "x".repeat(81), "/tarifs", "plein", null),
        ligne(8, HERO, 8, "Adresse fausse", "javascript:alert(1)", "plein", null),
        ligne(9, HERO, 9, "Ordre faux", "/tarifs", "plein", null, { ordre: 1.5 }),
        ligne(10, HERO, 10, "Page inconnue", "/inconnue", "plein", null),
        { ...ligne(11, HERO, 11, "Sans identifiant", "/tarifs", "plein", null), id: "11" },
      ],
      null,
    );
    expect(r.boutons.map((b) => b.cle)).toEqual(["1"]);
    expect(r.refuses).toHaveLength(7);
    expect(r.vus).toBe(8);
  });

  it("un style ou une icône inconnus ne cachent pas le bouton : style « plein », sans icône, et le motif est listé", async () => {
    const { buildBoutons } = await load();
    const r = buildBoutons("fr", HERO, [ligne(1, HERO, 1, "A", "/tarifs", "rose_fluo", "fusee")], null);
    expect(r.boutons).toEqual([{ cle: "1", ordre: 1, libelle: "A", href: "/fr/tarifs", externe: false, style: "plein", icone: null }]);
    expect(r.refuses).toHaveLength(2);
  });

  it("compte (sans le refuser) les boutons dont la page n'est pas publiée", async () => {
    const { buildBoutons } = await load();
    const { buildPages } = await import("@/lib/pages");
    const { pages } = buildPages("fr", [page("home", "/"), page("trial", "/essai-gratuit")]);
    const r = buildBoutons("fr", HERO, [ESSAI, ligne(3, HERO, 3, "Tarifs", "/tarifs", "lien", "arrow-right")], pages);
    expect(r.boutons.map((b) => b.cle)).toEqual(["1"]);
    expect(r.caches).toBe(1);
    expect(r.refuses).toEqual([]);
  });

  it("garde l'ordre de la base, puis le numéro du bouton quand deux ordres sont égaux", async () => {
    const { buildBoutons } = await load();
    const r = buildBoutons("fr", HERO, [ligne(9, HERO, 2, "C", "/tarifs", "plein", null), ligne(3, HERO, 2, "B", "/tarifs", "plein", null), ligne(7, HERO, 1, "A", "/tarifs", "plein", null)], null);
    expect(r.boutons.map((b) => b.libelle)).toEqual(["A", "B", "C"]);
  });
});

describe("getBoutons : ce que la page affiche", () => {
  it("rend les boutons du code quand la page n'a pas lu son bloc (absent, brouillon, API éteinte)", async () => {
    api({ boutons: [ESSAI, DEMO] });
    const m = await load();
    const secours = SECOURS(m);
    expect(await m.getBoutons("fr", null, secours)).toBe(secours);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rend les boutons de la base, dans l'ordre", async () => {
    api({ boutons: [DEMO, ESSAI, ligne(30, 99, 1, "Autre bloc", "/tarifs", "plein", null)] });
    const m = await load();
    const r = await m.getBoutons("fr", bloc(HERO), SECOURS(m));
    expect(r.map((b) => b.libelle)).toEqual(["Essai gratuit", "Voir une démo"]);
    expect(r[1].href).toBe("/fr/essai-gratuit?formule=demo");
  });

  it("interroge l'API avec la langue, et la clé du site dans l'en-tête (jamais dans l'adresse)", async () => {
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    api({ boutons: [ligne(1, HERO, 1, "Free trial", "/essai-gratuit", "plein", null, { langue: "en" })] });
    const m = await load();
    await m.getBoutons("en", bloc(HERO), SECOURS(m));
    const appels = fetchMock.mock.calls.map((c) => ({ url: String(c[0]), init: c[1] as RequestInit }));
    const lecture = appels.find((a) => a.url.includes("/vboutons/search"));
    expect(lecture).toBeDefined();
    expect(JSON.parse(String(lecture?.init.body))).toEqual({ langue: "en" });
    expect((lecture?.init.headers as Record<string, string>)["X-Api-Key"]).toBe("cle-secrete-de-test");
    for (const a of appels) expect(a.url).not.toContain("cle-secrete-de-test");
  });

  it("rend les boutons du code quand l'API ne répond pas (404, 401, panne réseau, réponse illisible)", async () => {
    const m = await load();
    const secours = SECOURS(m);
    api({ boutons: null });
    expect(await m.getBoutons("fr", bloc(HERO), secours)).toBe(secours);
    fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }));
    expect((await (await load()).getBoutons("fr", bloc(HERO), secours))).toBe(secours);
    fetchMock.mockRejectedValue(new Error("réseau coupé"));
    expect((await (await load()).getBoutons("fr", bloc(HERO), secours))).toBe(secours);
    fetchMock.mockImplementation(async () => new Response("pas du json", { status: 200 }));
    expect((await (await load()).getBoutons("fr", bloc(HERO), secours))).toBe(secours);
  });

  it("ne rend AUCUN bouton quand l'API répond et que le bloc n'a plus de ligne (la ligne a été supprimée exprès)", async () => {
    api({ boutons: [ESSAI, DEMO] });
    const m = await load();
    expect(await m.getBoutons("fr", bloc(77), SECOURS(m))).toEqual([]);
  });

  it("rend les boutons du code quand TOUS les boutons du bloc sont inutilisables (une faute de frappe ne retire pas l'appel à l'action)", async () => {
    api({ boutons: [ligne(1, HERO, 1, "Essai gratuit", "javascript:alert(1)", "plein", null), ligne(2, HERO, 2, "Démo", "/page-inconnue", "plein", null)] });
    const m = await load();
    const secours = SECOURS(m);
    expect(await m.getBoutons("fr", bloc(HERO), secours)).toBe(secours);
    expect(avertissements().some((a) => a.includes("boutons du bloc 16"))).toBe(true);
  });

  it("garde les boutons valables quand un seul est refusé, et le signale une seule fois, sans citer son contenu", async () => {
    api({ boutons: [ESSAI, ligne(2, HERO, 2, "Secret de libellé", "javascript:alert('secret-de-lien')", "plein", null)] });
    const m = await load();
    const un = await m.getBoutons("fr", bloc(HERO), SECOURS(m));
    expect(un.map((b) => b.cle)).toEqual(["1"]);
    await m.getBoutons("fr", bloc(HERO), SECOURS(m));
    const mots = avertissements().filter((a) => a.includes("boutons du bloc"));
    expect(mots).toHaveLength(1);
    expect(mots[0]).toContain("2 (adresse)");
    expect(mots[0]).not.toContain("secret-de-lien");
    expect(mots[0]).not.toContain("Secret de libellé");
  });

  it("n'affiche pas un bouton qui pointe vers une page non publiée, et ne rend pas les boutons du code à sa place", async () => {
    api({
      boutons: [ESSAI, ligne(3, HERO, 3, "Voir les tarifs", "/tarifs", "lien", "arrow-right")],
      pages: [page("home", "/"), page("trial", "/essai-gratuit")],
    });
    const m = await load();
    const r = await m.getBoutons("fr", bloc(HERO), SECOURS(m));
    expect(r.map((b) => b.libelle)).toEqual(["Essai gratuit"]);
  });

  it("une page cible non publiée est la seule cause : le seul bouton du bloc disparaît sans que le code le remplace", async () => {
    api({ boutons: [ligne(3, HERO, 3, "Voir les tarifs", "/tarifs", "lien", "arrow-right")], pages: [page("home", "/")] });
    const m = await load();
    expect(await m.getBoutons("fr", bloc(HERO), SECOURS(m))).toEqual([]);
  });

  it("garde tous les boutons quand l'API ne donne pas la liste des pages (elle n'est pas obligatoire)", async () => {
    api({ boutons: [ESSAI, DEMO], pages: null });
    const m = await load();
    const r = await m.getBoutons("fr", bloc(HERO), SECOURS(m));
    expect(r).toHaveLength(2);
  });

  it("ne mélange pas les langues : la base en anglais ne sert pas la page française", async () => {
    api({ boutons: [ligne(1, HERO, 1, "Free trial", "/essai-gratuit", "plein", null, { langue: "en" })] });
    const m = await load();
    expect(await m.getBoutons("fr", bloc(HERO), SECOURS(m))).toEqual([]);
  });
});
