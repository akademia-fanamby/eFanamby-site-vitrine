import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fr } from "@/i18n/messages/fr";
import type { Messages } from "@/i18n/types";

const t = fr as unknown as Messages;

// Les modules mémorisent leurs avertissements et utilisent cache() : on les recharge à chaque test.
async function load() {
  vi.resetModules();
  const [libres, menu, boutons, selecteur, page] = await Promise.all([
    import("@/lib/pages-libres"),
    import("@/lib/menu"),
    import("@/lib/boutons"),
    import("@/lib/selecteur-langue"),
    import("@/lib/page"),
  ]);
  return { ...libres, ...menu, ...boutons, ...selecteur, ...page };
}

// ---------- lignes de l'API ----------

const pageRow = (cle: string, slug: string, langue: string, seoTitre: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `1_${cle}_${langue}`,
  id: 1,
  cle,
  slug,
  langue,
  seoTitre,
  seoDescription: seoTitre ? `Description de ${cle}` : null,
  indexable: true,
  partageFichier: null,
  partageLargeur: null,
  partageHauteur: null,
  ...extra,
});

const blocRow = (id: number, pageCle: string, ordre: number, type: string, langue: string, titre: string | null, texte: string | null = null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_${langue}`,
  id,
  pageId: 1,
  pageCle,
  ordre,
  type,
  variante: type === "cartes" ? "fonctionnalite" : null,
  langue,
  titre,
  accent: null,
  texte,
  ...extra,
});

const elementRow = (id: number, blocId: number, ordre: number, langue: string, titre: string | null, texte: string | null = null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_${langue}`,
  id,
  blocId,
  ordre,
  langue,
  titre,
  texte,
  icone: null,
  style: null,
  chiffreCle: null,
  chiffreValeur: null,
  chiffrePrefixe: null,
  chiffreSuffixe: null,
  ...extra,
});

const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });
const introuvable = () => new Response("{}", { status: 404 });

type Base = {
  pages?: Record<string, unknown[]>;
  blocs?: Record<string, unknown[]>; // « langue/cle »
  elements?: Record<string, unknown[]>; // « langue/blocId »
  details?: Record<string, unknown[]>;
  boutons?: Record<string, unknown[]>; // « langue »
  menus?: Record<string, unknown[]>; // « langue »
};

let fetchMock: ReturnType<typeof vi.fn>;
const appels: string[] = [];
const saved = { url: process.env.EFANAMBY_API_URL, rev: process.env.EFANAMBY_API_REVALIDATE, key: process.env.EFANAMBY_API_KEY };

/** Une fausse API : répond comme le back-office (404 quand aucune ligne ne correspond). */
function brancher(base: Base) {
  fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
    const u = new URL(url);
    const route = u.pathname.replace("/efanamby-v", "");
    const corps = JSON.parse(String(init.body)) as { langue?: string; pageCle?: string; blocId?: number };
    appels.push(`${route} ${JSON.stringify(corps)}`);
    let rows: unknown[] | undefined;
    if (route === "/vpages/search") rows = base.pages?.[corps.langue ?? ""];
    else if (route === "/vblocs/search") rows = base.blocs?.[`${corps.langue}/${corps.pageCle}`];
    else if (route === "/velements/search") rows = base.elements?.[`${corps.langue}/${corps.blocId}`];
    else if (route === "/velementdetails/search") rows = base.details?.[`${corps.langue}/${corps.blocId}`];
    else if (route === "/vboutons/search") rows = base.boutons?.[corps.langue ?? ""];
    else if (route === "/vmenus/search") rows = base.menus?.[corps.langue ?? ""];
    return rows && rows.length > 0 ? ok(rows) : introuvable();
  });
}

beforeEach(() => {
  fetchMock = vi.fn();
  appels.length = 0;
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
  process.env.EFANAMBY_API_KEY = "cle-de-test";
  delete process.env.EFANAMBY_API_REVALIDATE;
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const [k, v] of [["EFANAMBY_API_URL", saved.url], ["EFANAMBY_API_REVALIDATE", saved.rev], ["EFANAMBY_API_KEY", saved.key]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

// Une page libre « partenaires » : publiée en français et en anglais ; en malgache le titre n'est pas rédigé.
const PARTENAIRES_FR = [blocRow(10, "partenaires", 1, "hero", "fr", "Nos partenaires", "Ils nous font confiance"), blocRow(11, "partenaires", 2, "texte_riche", "fr", null, "Un texte **libre**.")];
const PARTENAIRES_EN = [blocRow(10, "partenaires", 1, "hero", "en", "Our partners", null), blocRow(11, "partenaires", 2, "texte_riche", "en", null, "A **free** text.")];

function basePartenaires(): Base {
  return {
    pages: {
      fr: [pageRow("partenaires", "/partenaires", "fr", "Nos partenaires"), pageRow("pricing", "/tarifs", "fr", "Tarifs")],
      en: [pageRow("partenaires", "/partenaires", "en", "Our partners")],
      mg: [pageRow("partenaires", "/partenaires", "mg", null)],
      es: [pageRow("partenaires", "/partenaires", "es", "Nuestros socios")],
    },
    blocs: {
      "fr/partenaires": PARTENAIRES_FR,
      "en/partenaires": PARTENAIRES_EN,
      // Espagnol : le titre est rédigé mais aucune section n'a son texte principal (titre vide, texte vide).
      "es/partenaires": [blocRow(10, "partenaires", 1, "hero", "es", null), blocRow(11, "partenaires", 2, "texte_riche", "es", null, null)],
    },
  };
}

// ---------- les lignes de v_page ----------

describe("buildPagesLibres", () => {
  it("garde les pages libres et ignore les 9 pages du code", async () => {
    const { buildPagesLibres } = await load();
    const { pages, refusees } = buildPagesLibres("fr", [
      pageRow("home", "/", "fr", "Accueil"),
      pageRow("pricing", "/tarifs", "fr", "Tarifs"),
      pageRow("partenaires", "/partenaires", "fr", "  Nos \n partenaires  "),
    ]);
    expect(pages).toEqual([{ cle: "partenaires", slug: "/partenaires", indexable: true, titre: "Nos partenaires", description: "Description de partenaires" }]);
    expect(refusees).toEqual([]);
  });

  it("garde une page dont le titre n'est pas rédigé dans la langue (titre null)", async () => {
    const { buildPagesLibres } = await load();
    expect(buildPagesLibres("mg", [pageRow("partenaires", "/partenaires", "mg", null)]).pages[0].titre).toBeNull();
  });

  it("ne garde que la langue demandée", async () => {
    const { buildPagesLibres } = await load();
    expect(buildPagesLibres("fr", [pageRow("partenaires", "/partenaires", "en", "Our partners")]).pages).toEqual([]);
  });

  it.each([
    ["adresse réservée (une page du code)", "/tarifs"],
    ["adresse réservée (une langue)", "/fr"],
    ["adresse réservée (api)", "/api"],
    ["deux niveaux", "/a/b"],
    ["majuscules", "/Partenaires"],
    ["sans « / » devant", "partenaires"],
    ["trop courte", "/a"],
    ["avec un point", "/a.b"],
    ["tiret en fin", "/abc-"],
    ["adresse externe", "https://autre.site/x"],
    ["« // »", "//autre.site"],
    ["pas un texte", 12],
    ["absente", null],
  ])("refuse une adresse invalide : %s", async (_nom, slug) => {
    const { buildPagesLibres } = await load();
    const r = buildPagesLibres("fr", [pageRow("partenaires", slug as string, "fr", "Titre")]);
    expect(r.pages).toEqual([]);
    expect(r.refusees).toEqual(["partenaires (adresse)"]);
  });

  it.each([["Majuscule"], ["a"], ["1abc"], ["avec-tiret"], ["constructor__proto__".repeat(3)], [""]])("refuse la clé %j", async (cle) => {
    const { buildPagesLibres } = await load();
    expect(buildPagesLibres("fr", [pageRow(cle, "/partenaires", "fr", "Titre")]).pages).toEqual([]);
  });

  it("une seule page par clé et par adresse (la première gagne)", async () => {
    const { buildPagesLibres } = await load();
    const r = buildPagesLibres("fr", [
      pageRow("partenaires", "/partenaires", "fr", "Un"),
      pageRow("partenaires", "/autre", "fr", "Deux"),
      pageRow("equipe", "/partenaires", "fr", "Trois"),
    ]);
    expect(r.pages.map((p) => p.titre)).toEqual(["Un"]);
    expect(r.refusees).toEqual(["equipe (adresse déjà prise)"]);
  });

  it("« indexable » qui n'est pas vrai/faux : la page n'est pas indexée", async () => {
    const { buildPagesLibres } = await load();
    const r = buildPagesLibres("fr", [pageRow("partenaires", "/partenaires", "fr", "Titre", { indexable: "oui" })]);
    expect(r.pages[0].indexable).toBe(false);
    expect(r.refusees).toEqual(["partenaires (indexable)"]);
  });

  it("une page non indexable reste non indexable", async () => {
    const { buildPagesLibres } = await load();
    expect(buildPagesLibres("fr", [pageRow("partenaires", "/partenaires", "fr", "T", { indexable: false })]).pages[0].indexable).toBe(false);
  });

  it("ignore les lignes qui ne sont pas des objets, trie par clé et refuse un titre démesuré", async () => {
    const { buildPagesLibres } = await load();
    const r = buildPagesLibres("fr", [null, 3, "x", pageRow("zebre", "/zebre", "fr", "T".repeat(201)), pageRow("abeille", "/abeille", "fr", "Abeille")]);
    expect(r.pages.map((p) => p.cle)).toEqual(["abeille", "zebre"]);
    expect(r.pages[1].titre).toBeNull();
  });
});

describe("adresseLibreValide", () => {
  it("accepte une adresse d'un niveau en minuscules", async () => {
    const { adresseLibreValide } = await load();
    expect(adresseLibreValide("/partenaires")).toBe(true);
    expect(adresseLibreValide("/nos-partenaires-2026")).toBe(true);
    expect(adresseLibreValide("/mentions-legales")).toBe(false);
    expect(adresseLibreValide("/mg")).toBe(false);
    expect(adresseLibreValide("/" + "a".repeat(60))).toBe(false);
  });
});

// ---------- les sections ----------

describe("sectionAffichable", () => {
  const b = (type: string, titre: string | null, texte: string | null) => ({ id: 1, ordre: 1, type, variante: null, titre, accent: null, texte });

  it("un texte libre demande son texte, les autres familles demandent leur titre", async () => {
    const { sectionAffichable } = await load();
    expect(sectionAffichable(b("texte_riche", null, "Un texte"))).toBe(true);
    expect(sectionAffichable(b("texte_riche", "Titre", null))).toBe(false);
    expect(sectionAffichable(b("hero", "Titre", null))).toBe(true);
    expect(sectionAffichable(b("hero", null, "Texte"))).toBe(false);
    for (const type of ["cartes", "chiffres", "faq", "appel_action"]) {
      expect(sectionAffichable(b(type, "Titre", null))).toBe(true);
      expect(sectionAffichable(b(type, null, "Texte"))).toBe(false);
    }
  });

  it("un type inconnu ou propre aux pages du code n'est pas affiché", async () => {
    const { sectionAffichable } = await load();
    expect(sectionAffichable(b("tableau", "Titre", "Texte"))).toBe(false);
    expect(sectionAffichable(b("constructor", "Titre", "Texte"))).toBe(false);
  });

  it("un texte libre qui ne contient rien d'affichable est écarté", async () => {
    const { sectionAffichable } = await load();
    expect(sectionAffichable(b("texte_riche", null, "   \n\n  "))).toBe(false);
  });
});

// ---------- quelles pages existent dans quelle langue ----------

describe("pages libres par langue", () => {
  it("une page existe dans une langue si son titre est rédigé ET si une section y a son texte", async () => {
    brancher(basePartenaires());
    const { getDisponibles } = await load();
    expect([...(await getDisponibles("fr")).keys()]).toEqual(["partenaires"]);
    expect([...(await getDisponibles("en")).keys()]).toEqual(["partenaires"]);
    // Malgache : titre non rédigé. Espagnol : titre rédigé mais aucune section traduite.
    expect([...(await getDisponibles("mg")).keys()]).toEqual([]);
    expect([...(await getDisponibles("es")).keys()]).toEqual([]);
  });

  it("ne lit les sections que des pages dont le titre est rédigé dans la langue", async () => {
    brancher(basePartenaires());
    const { getDisponibles } = await load();
    await getDisponibles("mg");
    expect(appels.filter((a) => a.startsWith("/vblocs"))).toEqual([]);
    await getDisponibles("es");
    expect(appels.filter((a) => a.startsWith("/vblocs"))).toEqual([`/vblocs/search {"langue":"es","pageCle":"partenaires"}`]);
  });

  it("sans API (EFANAMBY_API_URL vide) : aucune page libre, aucun appel", async () => {
    delete process.env.EFANAMBY_API_URL;
    const { getDisponibles, getLanguesDesPagesLibres } = await load();
    expect((await getDisponibles("fr")).size).toBe(0);
    expect(await getLanguesDesPagesLibres()).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("l'API répond 500 : aucune page libre, sans planter", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    const { getDisponibles } = await load();
    expect((await getDisponibles("fr")).size).toBe(0);
  });

  it("une page publiée sans aucune section publiée n'existe pas", async () => {
    brancher({ pages: { fr: [pageRow("vide", "/vide", "fr", "Vide")] } });
    const { getDisponibles, getPageLibre } = await load();
    expect((await getDisponibles("fr")).size).toBe(0);
    expect(await getPageLibre("fr", "/vide")).toBeNull();
  });

  it("getLanguesDesPagesLibres : adresse → langues où la page existe", async () => {
    brancher(basePartenaires());
    const { getLanguesDesPagesLibres } = await load();
    expect(await getLanguesDesPagesLibres()).toEqual({ "/partenaires": ["fr", "en"] });
  });

  it("getLiensLibres : « true » seulement là où la page existe", async () => {
    brancher(basePartenaires());
    const { getLiensLibres } = await load();
    expect([...(await getLiensLibres("fr"))]).toEqual([["/partenaires", true]]);
    expect([...(await getLiensLibres("mg"))]).toEqual([["/partenaires", false]]);
    expect([...(await getLiensLibres("es"))]).toEqual([["/partenaires", false]]);
  });
});

describe("getPageLibre", () => {
  it("rend la page et ses sections à afficher, dans l'ordre du back-office", async () => {
    const base = basePartenaires();
    // L'ordre de la base est mélangé : le site trie par ordre.
    base.blocs!["fr/partenaires"] = [PARTENAIRES_FR[1], PARTENAIRES_FR[0], blocRow(12, "partenaires", 3, "faq", "fr", null)];
    brancher(base);
    const { getPageLibre } = await load();
    const r = await getPageLibre("fr", "/partenaires");
    expect(r?.page.titre).toBe("Nos partenaires");
    // Un bloc FAQ sans titre dans la langue n'est pas affiché.
    expect(r?.sections.map((s) => [s.id, s.type])).toEqual([[10, "hero"], [11, "texte_riche"]]);
  });

  it("null : adresse inconnue, page des moteurs sans titre, page sans section dans la langue", async () => {
    brancher(basePartenaires());
    const { getPageLibre } = await load();
    expect(await getPageLibre("fr", "/inconnue")).toBeNull();
    expect(await getPageLibre("mg", "/partenaires")).toBeNull();
    expect(await getPageLibre("es", "/partenaires")).toBeNull();
    expect(await getPageLibre("fr", "/tarifs")).toBeNull(); // une page du code n'est jamais une page libre
  });

  it("un titre non rédigé dans la langue suffit à écarter la page, même si ses sections y ont leur texte", async () => {
    const base = basePartenaires();
    base.blocs!["mg/partenaires"] = [blocRow(10, "partenaires", 1, "hero", "mg", "Mpiara-miasa"), blocRow(11, "partenaires", 2, "texte_riche", "mg", null, "Lahatsoratra")];
    brancher(base);
    const { getPageLibre, getDisponibles } = await load();
    expect(await getPageLibre("mg", "/partenaires")).toBeNull();
    expect((await getDisponibles("mg")).size).toBe(0);
  });

  it("null pour une adresse qui n'a pas la forme d'une page libre (sans appeler l'API)", async () => {
    brancher(basePartenaires());
    const { getPageLibre } = await load();
    for (const slug of ["", "/", "/a/b", "partenaires", "/Partenaires", "/..", "/%2e%2e", "//x"]) expect(await getPageLibre("fr", slug)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un brouillon ou une page archivée (absente de v_page) n'existe pas", async () => {
    brancher({ pages: { fr: [pageRow("pricing", "/tarifs", "fr", "Tarifs")] } });
    const { getPageLibre } = await load();
    expect(await getPageLibre("fr", "/partenaires")).toBeNull();
  });

  it("une page libre ne reçoit que les blocs de SA clé", async () => {
    const base = basePartenaires();
    base.blocs!["fr/partenaires"] = [...PARTENAIRES_FR, blocRow(99, "autre_page", 3, "texte_riche", "fr", null, "Pas pour cette page")];
    brancher(base);
    const { getPageLibre } = await load();
    expect((await getPageLibre("fr", "/partenaires"))?.sections.map((s) => s.id)).toEqual([10, 11]);
  });
});

// ---------- le contenu des sections ----------

describe("lireSection", () => {
  const bloc = (id: number, type: string, titre: string | null, texte: string | null = null, accent: string | null = null) => ({
    id,
    ordre: 1,
    type,
    variante: type === "cartes" ? "fonctionnalite" : null,
    titre,
    accent,
    texte,
  });

  it("bandeau, texte libre, appel à l'action : leur texte", async () => {
    const { lireSection } = await load();
    expect(await lireSection("fr", bloc(1, "hero", "Titre", "Intro", "fin"))).toEqual({ id: 1, kind: "bandeau", titre: "Titre", accent: "fin", texte: "Intro" });
    expect(await lireSection("fr", bloc(2, "texte_riche", null, "Texte"))).toEqual({ id: 2, kind: "texte", titre: null, texte: "Texte" });
    expect(await lireSection("fr", bloc(3, "appel_action", "Contactez-nous"))).toEqual({ id: 3, kind: "appel", titre: "Contactez-nous" });
  });

  it("cartes : titre, texte, icône et puces de chaque carte ; une carte non traduite est retirée", async () => {
    brancher({
      elements: { "fr/5": [elementRow(50, 5, 2, "fr", "Seconde", null), elementRow(51, 5, 1, "fr", "Première", "Texte", { icone: "stats" }), elementRow(52, 5, 3, "fr", null, "Sans titre")] },
      details: { "fr/5": [{ id: 1, elementId: 51, blocId: 5, ordre: 1, langue: "fr", texte: "Puce A\nPuce B" }] },
    });
    const { lireSection } = await load();
    expect(await lireSection("fr", bloc(5, "cartes", "Nos atouts", "Intro", "forts"))).toEqual({
      id: 5,
      kind: "cartes",
      titre: "Nos atouts",
      accent: "forts",
      intro: "Intro",
      items: [
        { key: 51, title: "Première", text: "Texte", details: ["Puce A", "Puce B"], icon: "stats" },
        { key: 50, title: "Seconde", text: "", details: [], icon: null },
      ],
    });
  });

  it("chiffres : le préfixe, la valeur et le suffixe ; un élément sans chiffre ou sans légende est retiré", async () => {
    brancher({
      elements: {
        "fr/6": [
          elementRow(60, 6, 1, "fr", "Matchs analysés", "Depuis 2025", { chiffreCle: "matchs", chiffreValeur: 165, chiffrePrefixe: "+", chiffreSuffixe: "" }),
          elementRow(61, 6, 2, "fr", "Sans chiffre", null),
          elementRow(62, 6, 3, "fr", null, null, { chiffreCle: "x", chiffreValeur: 3, chiffrePrefixe: "", chiffreSuffixe: "" }),
        ],
      },
    });
    const { lireSection } = await load();
    expect(await lireSection("fr", bloc(6, "chiffres", "En chiffres"))).toEqual({
      id: 6,
      kind: "chiffres",
      titre: "En chiffres",
      items: [{ valeur: "+165", titre: "Matchs analysés", texte: "Depuis 2025" }],
    });
  });

  it("faq : question et réponse ; une réponse non rédigée reste une question", async () => {
    brancher({ elements: { "fr/7": [elementRow(70, 7, 1, "fr", "Combien ça coûte ?", "Rien."), elementRow(71, 7, 2, "fr", "Et après ?", null)] } });
    const { lireSection } = await load();
    expect(await lireSection("fr", bloc(7, "faq", "Questions", "Intro"))).toEqual({
      id: 7,
      kind: "faq",
      titre: "Questions",
      accent: null,
      intro: "Intro",
      items: [{ q: "Combien ça coûte ?", a: "Rien." }, { q: "Et après ?", a: null }],
    });
  });

  it("une section sans rien à montrer dans la langue (aucun élément) est retirée", async () => {
    brancher({});
    const { lireSection } = await load();
    expect(await lireSection("fr", bloc(8, "cartes", "Titre"))).toBeNull();
    expect(await lireSection("fr", bloc(9, "chiffres", "Titre"))).toBeNull();
    expect(await lireSection("fr", bloc(10, "faq", "Titre"))).toBeNull();
  });

  it("une section sans son texte principal, ou d'un type inconnu, est retirée", async () => {
    const { lireSection } = await load();
    expect(await lireSection("fr", bloc(1, "hero", null, "Texte"))).toBeNull();
    expect(await lireSection("fr", bloc(2, "texte_riche", "Titre", null))).toBeNull();
    expect(await lireSection("fr", bloc(3, "appel_action", null))).toBeNull();
    expect(await lireSection("fr", bloc(4, "tableau", "Titre", "Texte"))).toBeNull();
  });
});

// ---------- le menu ----------

describe("menu et pages libres", () => {
  const menuRow = (emplacement: string, ordre: number, libelle: string | null, pageCle: string | null, extra: Record<string, unknown> = {}) => ({
    rowKey: `${emplacement}_${ordre}_fr`,
    id: ordre,
    emplacement,
    ordre,
    langue: "fr",
    libelle,
    pageCle,
    pageSlug: pageCle ? `/${pageCle}` : null,
    lienExterne: null,
    ...extra,
  });
  const dispo = (cle: string, slug: string, titre: string) => ({ cle, slug, indexable: true, titre, description: null });

  it("un lien vers une page libre qui existe dans la langue : adresse de la page, libellé du menu", async () => {
    const { buildMenu } = await load();
    const libres = new Map([["partenaires", dispo("partenaires", "/partenaires", "Nos partenaires")]]);
    const m = buildMenu("fr", t, [menuRow("entete", 1, "Partenaires", "partenaires"), menuRow("entete", 2, "Tarifs", "pricing")], libres);
    expect(m.header).toEqual([
      { href: "/fr/partenaires", label: "Partenaires", external: false },
      { href: "/fr/tarifs", label: "Tarifs", external: false },
    ]);
  });

  it("sans libellé dans la langue, le titre de la page sert de libellé", async () => {
    const { buildMenu } = await load();
    const libres = new Map([["partenaires", dispo("partenaires", "/partenaires", "Our partners")]]);
    expect(buildMenu("en", t, [menuRow("pied", 1, "", "partenaires", { langue: "en" })], libres).footer).toEqual([{ href: "/en/partenaires", label: "Our partners", external: false }]);
  });

  it("une page libre absente de la langue disparaît du menu de cette langue", async () => {
    const { buildMenu } = await load();
    expect(buildMenu("mg", t, [menuRow("entete", 1, "Partenaires", "partenaires", { langue: "mg" }), menuRow("entete", 2, "Tarifs", "pricing", { langue: "mg" })], new Map()).header.map((l) => l.label)).toEqual(["Tarifs"]);
  });

  it("sans le paramètre, les liens vers des pages libres sont ignorés (comme avant 15.3)", async () => {
    const { buildMenu } = await load();
    expect(buildMenu("fr", t, [menuRow("entete", 1, "Partenaires", "partenaires")]).header).toEqual([]);
  });

  it("une clé qui ressemble à une clé de l'objet (constructor, __proto__) n'ouvre jamais un lien", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("fr", t, [menuRow("entete", 1, "Piège", "constructor"), menuRow("entete", 2, "Piège", "__proto__"), menuRow("entete", 3, "Piège", "toString")], new Map());
    expect(m.header).toEqual([]);
  });

  it("aDesPagesLibres : vrai seulement si une ligne vise une clé qui n'est pas l'une des 9 du code", async () => {
    const { aDesPagesLibres } = await load();
    expect(aDesPagesLibres([menuRow("entete", 1, "A", "home"), menuRow("pied", 1, "B", "legal"), menuRow("entete", 2, "Ext", null, { lienExterne: "https://x.test" })])).toBe(false);
    expect(aDesPagesLibres([menuRow("entete", 1, "A", "home"), menuRow("entete", 2, "P", "partenaires")])).toBe(true);
    expect(aDesPagesLibres([null, 3, "x"])).toBe(false);
  });

  it("getMenu : une seule requête tant que le menu ne vise que les pages du code", async () => {
    brancher({ menus: { fr: [menuRow("entete", 1, "Accueil", "home"), menuRow("entete", 2, "Tarifs", "pricing")] }, ...basePartenaires() });
    const { getMenu } = await load();
    await getMenu("fr", t);
    expect(appels).toEqual([`/vmenus/search {"langue":"fr"}`]);
  });

  it("getMenu : un lien vers une page libre est lu avec la liste des pages libres de la langue", async () => {
    brancher({ ...basePartenaires(), menus: { fr: [menuRow("entete", 1, "Accueil", "home"), menuRow("entete", 2, "Partenaires", "partenaires")], mg: [menuRow("entete", 1, "Accueil", "home", { langue: "mg" }), menuRow("entete", 2, "Mpiara-miasa", "partenaires", { langue: "mg" })] } });
    const { getMenu } = await load();
    expect((await getMenu("fr", t)).header.map((l) => l.href)).toEqual(["/fr", "/fr/partenaires"]);
    // Malgache : le titre de la page n'est pas rédigé, le lien n'apparaît pas.
    expect((await getMenu("mg", t)).header.map((l) => l.href)).toEqual(["/mg"]);
  });
});

// ---------- les boutons ----------

describe("boutons et pages libres", () => {
  const libres = new Map([["/partenaires", true], ["/equipe", false]]);

  it("resoudreLien : une page libre qui existe dans la langue, avec sa requête et son ancre", async () => {
    const { resoudreLien } = await load();
    expect(resoudreLien("fr", "/partenaires", null, libres)).toEqual({ href: "/fr/partenaires", externe: false });
    expect(resoudreLien("en", "/partenaires/?a=1#faq", null, libres)).toEqual({ href: "/en/partenaires?a=1#faq", externe: false });
  });

  it("resoudreLien : une page libre absente de la langue est cachée ; une adresse inconnue est refusée", async () => {
    const { resoudreLien } = await load();
    expect(resoudreLien("mg", "/equipe", null, libres)).toBe("cachee");
    expect(resoudreLien("fr", "/inconnue", null, libres)).toBeNull();
    expect(resoudreLien("fr", "/inconnue", null)).toBeNull();
    expect(resoudreLien("fr", "/partenaires", null)).toBeNull();
  });

  it("resoudreLien : les adresses du code et les liens externes ne changent pas", async () => {
    const { resoudreLien } = await load();
    expect(resoudreLien("fr", "/tarifs", null, libres)).toEqual({ href: "/fr/tarifs", externe: false });
    expect(resoudreLien("fr", "https://exemple.mg", null, libres)).toEqual({ href: "https://exemple.mg", externe: true });
    expect(resoudreLien("fr", "javascript:alert(1)", null, libres)).toBeNull();
    expect(resoudreLien("fr", "//autre.site/partenaires", null, libres)).toBeNull();
    expect(resoudreLien("fr", "/constructor", null, libres)).toBeNull();
  });

  it("viseUnePageLibre", async () => {
    const { viseUnePageLibre } = await load();
    expect(viseUnePageLibre("/partenaires")).toBe(true);
    expect(viseUnePageLibre("/partenaires?x=1#a")).toBe(true);
    expect(viseUnePageLibre("/tarifs")).toBe(false);
    expect(viseUnePageLibre("/")).toBe(false);
    expect(viseUnePageLibre("https://exemple.mg")).toBe(false);
    expect(viseUnePageLibre("//x.test")).toBe(false);
    expect(viseUnePageLibre(null)).toBe(false);
  });

  const boutonRow = (id: number, blocId: number, lien: string, langue = "fr") => ({ id, blocId, ordre: id, langue, libelle: `Bouton ${id}`, lien, style: "plein", icone: null });

  it("getBoutons : un bouton vers une page libre existante est affiché, vers une page absente de la langue il est caché", async () => {
    brancher({ ...basePartenaires(), boutons: { fr: [boutonRow(1, 20, "/partenaires"), boutonRow(2, 20, "/tarifs")], mg: [boutonRow(3, 20, "/partenaires", "mg")] } });
    const { getBoutons } = await load();
    const bloc = { id: 20, ordre: 1, type: "appel_action", variante: null, titre: "Titre", accent: null, texte: null };
    expect((await getBoutons("fr", bloc, [])).map((b) => b.href)).toEqual(["/fr/partenaires", "/fr/tarifs"]);
    expect(await getBoutons("mg", bloc, [])).toEqual([]);
  });

  it("getBoutons : aucun bouton vers une page libre = aucune lecture des pages libres", async () => {
    brancher({ ...basePartenaires(), boutons: { fr: [boutonRow(1, 20, "/tarifs")] } });
    const { getBoutons } = await load();
    await getBoutons("fr", { id: 20, ordre: 1, type: "appel_action", variante: null, titre: "T", accent: null, texte: null }, []);
    expect(appels.filter((a) => a.startsWith("/vblocs"))).toEqual([]);
  });
});

// ---------- le sélecteur de langue ----------

describe("hrefDeLangue", () => {
  const libres = { "/partenaires": ["fr", "en"] };

  it("garde la page courante quand elle existe dans la langue", async () => {
    const { hrefDeLangue } = await load();
    expect(hrefDeLangue("en", "/partenaires", libres)).toBe("/en/partenaires");
    expect(hrefDeLangue("fr", "/partenaires/", libres)).toBe("/fr/partenaires/");
  });

  it("mène à l'accueil de la langue quand la page libre n'y existe pas", async () => {
    const { hrefDeLangue } = await load();
    expect(hrefDeLangue("mg", "/partenaires", libres)).toBe("/mg");
    expect(hrefDeLangue("es", "/partenaires/", libres)).toBe("/es");
  });

  it("les pages du code et l'accueil ne changent pas", async () => {
    const { hrefDeLangue } = await load();
    expect(hrefDeLangue("mg", "/tarifs", libres)).toBe("/mg/tarifs");
    expect(hrefDeLangue("mg", "", libres)).toBe("/mg");
    expect(hrefDeLangue("mg", "/tarifs")).toBe("/mg/tarifs");
    expect(hrefDeLangue("mg", "/partenaires")).toBe("/mg/partenaires");
  });

  it("une adresse qui ressemble à une clé de l'objet n'est pas une page libre", async () => {
    const { hrefDeLangue } = await load();
    expect(hrefDeLangue("mg", "/constructor", libres)).toBe("/mg/constructor");
    expect(hrefDeLangue("mg", "/__proto__", libres)).toBe("/mg/__proto__");
  });
});

// ---------- les métadonnées ----------

describe("metadataLibre", () => {
  const page = { cle: "partenaires", slug: "/partenaires", indexable: true, titre: "Nos partenaires", description: "Notre réseau" };

  it("titre, description, adresse canonique et langues où la page existe seulement", async () => {
    const { metadataLibre } = await load();
    const m = metadataLibre("en", page, ["fr", "en"]);
    expect(m.title).toBe("Nos partenaires");
    expect(m.description).toBe("Notre réseau");
    expect(m.alternates).toEqual({ canonical: "/en/partenaires", languages: { fr: "/fr/partenaires", en: "/en/partenaires", "x-default": "/fr/partenaires" } });
    expect(m.robots).toBeUndefined();
  });

  it("x-default : la première langue où la page existe quand elle n'existe pas en français", async () => {
    const { metadataLibre } = await load();
    expect(metadataLibre("en", page, ["en", "es"]).alternates?.languages).toEqual({ en: "/en/partenaires", es: "/es/partenaires", "x-default": "/en/partenaires" });
  });

  it("une page non indexable reçoit « noindex, follow »", async () => {
    const { metadataLibre } = await load();
    expect(metadataLibre("fr", { ...page, indexable: false }, ["fr"]).robots).toEqual({ index: false, follow: true });
  });

  it("sans description : pas de description", async () => {
    const { metadataLibre } = await load();
    expect(metadataLibre("fr", { ...page, description: null }, ["fr"]).description).toBeUndefined();
  });

  it("languesDeLaPageLibre : seulement les langues relues où la page existe", async () => {
    brancher(basePartenaires());
    const { languesDeLaPageLibre } = await load();
    expect(await languesDeLaPageLibre("partenaires")).toEqual(["fr", "en"]);
  });
});

// ---------- les blocs : la lecture des 9 pages du code ne change pas ----------

describe("buildBlocs (étape 15.3)", () => {
  it("lit les blocs d'une page libre et ne mélange pas les pages", async () => {
    vi.resetModules();
    const { buildBlocs } = await import("@/lib/blocs");
    const rows = [blocRow(1, "partenaires", 2, "texte_riche", "fr", null, "B"), blocRow(2, "partenaires", 1, "hero", "fr", "A"), blocRow(3, "pricing", 1, "faq", "fr", "Autre")];
    expect(buildBlocs("fr", "partenaires", rows).blocs.map((b) => b.id)).toEqual([2, 1]);
    expect(buildBlocs("fr", "pricing", rows).blocs.map((b) => b.id)).toEqual([3]);
    expect(buildBlocs("fr", "constructor", rows).blocs).toEqual([]);
  });
});

// ---------- l'image de partage d'une page libre (étape 14.3) ----------

describe("l'image de partage d'une page libre (étape 14.3)", () => {
  const page = { cle: "partenaires", slug: "/partenaires", indexable: true, titre: "Nos partenaires", description: "Notre réseau" };
  const MEDIA = "/medias/partenaires-0123456789ab.webp";
  const ACCUEIL = { src: "/images/maillot-academie-fanamby.webp", width: 1704, height: 581 };

  it("buildPagesLibres lit l'image de partage (et seulement si elle est utilisable)", async () => {
    const { buildPagesLibres } = await load();
    const ligne = (cle: string, extra: Record<string, unknown>) => ({ cle, langue: "fr", slug: `/${cle}`, indexable: true, seoTitre: "T", seoDescription: "D", partageFichier: null, partageLargeur: null, partageHauteur: null, ...extra });
    const { pages } = buildPagesLibres("fr", [
      ligne("avec", { partageFichier: MEDIA, partageLargeur: 1200, partageHauteur: 630 }),
      ligne("sans", {}),
      ligne("faux", { partageFichier: "http://x.test/a.webp", partageLargeur: 1200, partageHauteur: 630 }),
    ]);
    expect(pages.find((p) => p.cle === "avec")?.partage).toEqual({ src: MEDIA, width: 1200, height: 630 });
    expect("partage" in (pages.find((p) => p.cle === "sans") ?? {})).toBe(false);
    expect("partage" in (pages.find((p) => p.cle === "faux") ?? {})).toBe(false);
  });

  it("metadataLibre : l'image de la page, sinon celle de l'Accueil, sinon aucune", async () => {
    const { metadataLibre } = await load();
    const propre = metadataLibre("fr", { ...page, partage: { src: MEDIA, width: 1200, height: 630 } }, ["fr"], ACCUEIL);
    expect((propre.openGraph as { images?: unknown }).images).toEqual([{ url: MEDIA, width: 1200, height: 630 }]);
    expect(propre.twitter).toEqual({ card: "summary_large_image", title: "Nos partenaires", description: "Notre réseau", images: [MEDIA] });
    const repli = metadataLibre("fr", page, ["fr"], ACCUEIL);
    expect((repli.openGraph as { images?: unknown }).images).toEqual([{ url: ACCUEIL.src, width: 1704, height: 581 }]);
    const aucune = metadataLibre("fr", page, ["fr"]);
    expect("images" in (aucune.openGraph as object)).toBe(false);
    expect(aucune.twitter).toBeUndefined();
  });
});
