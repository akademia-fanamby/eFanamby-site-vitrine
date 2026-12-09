import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// offres.ts s'appuie sur blocs.ts et api-vue.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/offres");
}

const blocOffres = (extra: Record<string, unknown> = {}) => ({
  rowKey: "14_fr", id: 14, pageId: 3, pageCle: "pricing", ordre: 2, type: "offres", variante: null, langue: "fr", titre: null, accent: null, texte: "Fonctionnalités :", ...extra,
});
const blocTableau = (extra: Record<string, unknown> = {}) => ({
  rowKey: "15_fr", id: 15, pageId: 3, pageCle: "pricing", ordre: 3, type: "tableau_offres", variante: null, langue: "fr", titre: "Voir les fonctionnalités", accent: null, texte: null, ...extra,
});
const offre = (id: number, cle: string, ordre: number, nom: string | null, prix: string | null, unite: string | null, type: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, cle, ordre, langue: "fr", nom, prix: 0, deviseCode: "MGA", devise: "Ar", prixAffiche: prix, unite, typeOffre: type, ...extra,
});
const fonc = (id: number, offreCle: string, ordre: number, texte: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, offreId: 1, offreCle, ordre, langue: "fr", texte, ...extra,
});
const cel = (ligneId: number, ligneOrdre: number, libelle: string | null, offreCle: string, offreOrdre: number, type: string | null, texte: string | null = null, extra: Record<string, unknown> = {}) => ({
  rowKey: `15_${ligneId}_${offreOrdre}_fr`, blocId: 15, ligneId, ligneOrdre, langue: "fr", libelle, offreId: offreOrdre, offreCle, offreOrdre, type, texte, ...extra,
});

/** Les mêmes lignes, dites dans une autre langue. */
const enLangue = (rows: Record<string, unknown>[], langue: string) => rows.map((r) => ({ ...r, langue }));
/** Les avertissements écrits dans les journaux. */
const avertissements = () => (warn.mock.calls as unknown[][]).map((c) => String(c[0]));

const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

type Donnees = { blocs?: unknown[] | null; offres?: unknown[] | null; fonctionnalites?: unknown[] | null; tableau?: unknown[] | null };

/** Répond selon la route (null = 404). */
function api(d: Donnees) {
  fetchMock.mockImplementation(async (url: string) => {
    const u = String(url);
    const rows = u.includes("/vblocs/") ? d.blocs : u.includes("/vvitrineoffres/") ? d.offres : u.includes("/voffrefonctionnalites/") ? d.fonctionnalites : u.includes("/vvitrinetableaus/") ? d.tableau : null;
    return rows === null || rows === undefined ? new Response("{}", { status: 404 }) : ok(rows);
  });
}

const OFFRES = [
  offre(1, "club_coach", 1, "Club/Coach", "150.000 Ar", "/match", "Annotation de données"),
  offre(2, "medias", 2, "Médias", "300.000 Ar", "/match", "Statistiques de diffusion"),
];
const FONCTIONNALITES = [
  fonc(1, "club_coach", 1, "Accès complet au site"),
  fonc(2, "club_coach", 2, "Configuration tactique"),
  fonc(3, "medias", 1, "Pas d'accès au site, livrable uniquement"),
];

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

describe("celluleDuCode : l'écriture des fichiers de langue", () => {
  it("reconnaît la coche, le tiret, le tiret « non précisé », la coche avec un mot et le texte", async () => {
    const { celluleDuCode } = await load();
    expect(celluleDuCode("yes")).toEqual({ type: "oui", texte: "" });
    expect(celluleDuCode("no")).toEqual({ type: "non", texte: "" });
    expect(celluleDuCode("empty")).toEqual({ type: "vide", texte: "" });
    expect(celluleDuCode("yes:Compétition")).toEqual({ type: "oui_texte", texte: "Compétition" });
    expect(celluleDuCode("Son club et son équipe")).toEqual({ type: "texte", texte: "Son club et son équipe" });
  });
});

describe("getOffres : les cartes de la page Tarifs", () => {
  it("donne les offres dans l'ordre, avec leur prix, leur unité, leur type et leurs fonctionnalités, et l'étiquette du bloc", async () => {
    api({ blocs: [blocOffres()], offres: [OFFRES[1], OFFRES[0]], fonctionnalites: [FONCTIONNALITES[2], FONCTIONNALITES[1], FONCTIONNALITES[0]] });
    const { getOffres } = await load();
    expect(await getOffres("fr")).toEqual({
      etiquette: "Fonctionnalités :",
      plans: [
        { cle: "club_coach", tag: "Club/Coach", price: "150.000 Ar", unit: "/match", offer: "Annotation de données", features: ["Accès complet au site", "Configuration tactique"] },
        { cle: "medias", tag: "Médias", price: "300.000 Ar", unit: "/match", offer: "Statistiques de diffusion", features: ["Pas d'accès au site, livrable uniquement"] },
      ],
    });
  });

  it("interroge l'API avec la langue, et la clé du site dans l'en-tête (jamais dans l'adresse)", async () => {
    process.env.EFANAMBY_API_KEY = "cle-secrete-de-test";
    api({ blocs: [blocOffres({ langue: "en" })], offres: enLangue(OFFRES, "en"), fonctionnalites: enLangue(FONCTIONNALITES, "en") });
    const { getOffres } = await load();
    await getOffres("en");
    const appels = fetchMock.mock.calls.map((c) => ({ url: String(c[0]), init: c[1] as RequestInit }));
    const offres = appels.find((a) => a.url.includes("/vvitrineoffres/search"));
    const fonctionnalites = appels.find((a) => a.url.includes("/voffrefonctionnalites/search"));
    expect(offres).toBeDefined();
    expect(fonctionnalites).toBeDefined();
    expect(JSON.parse(String(offres?.init.body))).toEqual({ langue: "en" });
    expect(JSON.parse(String(fonctionnalites?.init.body))).toEqual({ langue: "en" });
    expect((offres?.init.headers as Record<string, string>)["X-Api-Key"]).toBe("cle-secrete-de-test");
    for (const a of appels) expect(a.url).not.toContain("cle-secrete-de-test");
  });

  it("garde la ligne d'une autre langue hors des cartes si l'API ignorait le filtre", async () => {
    api({ blocs: [blocOffres()], offres: [...OFFRES, offre(3, "federations", 3, "Federations", "225.000 Ar", "/match", "x", { langue: "en" })], fonctionnalites: FONCTIONNALITES });
    const { getOffres } = await load();
    const r = await getOffres("fr");
    expect(r?.plans.map((p) => p.cle)).toEqual(["club_coach", "medias"]);
  });

  it("n'affiche pas une offre sans nom ou sans prix dans cette langue, et garde un texte vide pour l'unité et le type", async () => {
    api({
      blocs: [blocOffres()],
      offres: [offre(1, "club_coach", 1, null, "150.000 Ar", "/match", "x"), offre(2, "medias", 2, "Médias", null, "/match", "x"), offre(3, "federations", 3, "Fédérations", "225.000 Ar", null, null)],
      fonctionnalites: [fonc(1, "federations", 1, "Accès limité")],
    });
    const { getOffres } = await load();
    expect((await getOffres("fr"))?.plans).toEqual([{ cle: "federations", tag: "Fédérations", price: "225.000 Ar", unit: "", offer: "", features: ["Accès limité"] }]);
  });

  it("ne garde que les quatre premières offres (quatre colonnes) et le signale une fois", async () => {
    const six = [1, 2, 3, 4, 5, 6].map((n) => offre(n, `offre_${n}`, n, `Offre ${n}`, `${n}00 Ar`, "/match", "type"));
    api({ blocs: [blocOffres()], offres: six, fonctionnalites: [fonc(1, "offre_1", 1, "Une fonctionnalité")] });
    const { getOffres } = await load();
    expect((await getOffres("fr"))?.plans.map((p) => p.cle)).toEqual(["offre_1", "offre_2", "offre_3", "offre_4"]);
    await getOffres("fr");
    expect(avertissements().filter((m) => m.includes("6 offres publiées"))).toHaveLength(1);
  });

  it("une offre sans fonctionnalité garde une liste vide, les autres gardent la leur", async () => {
    api({ blocs: [blocOffres()], offres: OFFRES, fonctionnalites: [FONCTIONNALITES[0]] });
    const { getOffres } = await load();
    expect((await getOffres("fr"))?.plans.map((p) => p.features)).toEqual([["Accès complet au site"], []]);
  });

  it("découpe un texte à plusieurs lignes en plusieurs fonctionnalités (une par ligne, sans ligne vide)", async () => {
    api({ blocs: [blocOffres()], offres: [OFFRES[0]], fonctionnalites: [fonc(1, "club_coach", 1, "Première\n\n  Deuxième  \r\nTroisième\n")] });
    const { getOffres } = await load();
    expect((await getOffres("fr"))?.plans[0].features).toEqual(["Première", "Deuxième", "Troisième"]);
  });

  it("ignore une fonctionnalité non traduite, et refuse en entier un texte à ligne trop longue sans citer son contenu", async () => {
    const trop = "Ligne secrète ".repeat(40);
    api({ blocs: [blocOffres()], offres: [OFFRES[0]], fonctionnalites: [fonc(1, "club_coach", 1, null), fonc(2, "club_coach", 2, "Gardée"), fonc(3, "club_coach", 3, trop)] });
    const { getOffres } = await load();
    expect((await getOffres("fr"))?.plans[0].features).toEqual(["Gardée"]);
    const messages = avertissements().join("\n");
    expect(messages).toContain("1 valeur(s) refusée(s)");
    expect(messages).not.toContain("secrète");
  });

  it("l'étiquette du bloc vaut null quand le bloc n'a pas de texte (la page garde celle des fichiers de langue)", async () => {
    api({ blocs: [blocOffres({ texte: null })], offres: OFFRES, fonctionnalites: FONCTIONNALITES });
    const { getOffres } = await load();
    expect((await getOffres("fr"))?.etiquette).toBeNull();
  });

  it("donne null (la page garde ses offres du code) sans bloc « offres », sans offre, sans fonctionnalité ou si l'API est en panne", async () => {
    for (const d of [
      { blocs: [blocTableau()], offres: OFFRES, fonctionnalites: FONCTIONNALITES },
      { blocs: null, offres: OFFRES, fonctionnalites: FONCTIONNALITES },
      { blocs: [blocOffres()], offres: null, fonctionnalites: FONCTIONNALITES },
      { blocs: [blocOffres()], offres: [offre(1, "club_coach", 1, null, null, null, null)], fonctionnalites: FONCTIONNALITES },
      { blocs: [blocOffres()], offres: OFFRES, fonctionnalites: null },
      { blocs: [blocOffres()], offres: OFFRES, fonctionnalites: [fonc(1, "club_coach", 1, null)] },
    ] as Donnees[]) {
      api(d);
      const { getOffres } = await load();
      expect(await getOffres("fr")).toBeNull();
    }
    fetchMock.mockRejectedValue(new Error("connexion refusée"));
    const { getOffres } = await load();
    expect(await getOffres("fr")).toBeNull();
  });

  it("ne contacte pas l'API quand EFANAMBY_API_URL est vide", async () => {
    process.env.EFANAMBY_API_URL = "";
    const { getOffres, getTableau } = await load();
    expect(await getOffres("fr")).toBeNull();
    expect(await getTableau("fr")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("getTableau : le tableau comparatif de la page Tarifs", () => {
  const LIGNES = [
    cel(1, 1, "Prix indicatif", "club_coach", 1, "texte", "150.000 Ar /match"),
    cel(1, 1, "Prix indicatif", "medias", 2, "texte", "300.000 Ar /match"),
    cel(2, 2, "Accès au site", "club_coach", 1, "texte", "Accès complet"),
    cel(2, 2, "Accès au site", "medias", 2, "non"),
    cel(3, 3, "Gestion des compétitions", "club_coach", 1, "oui"),
    cel(3, 3, "Gestion des compétitions", "medias", 2, "oui_texte", "Compétition"),
    cel(4, 4, "Configuration tactique", "club_coach", 1, "vide"),
    cel(4, 4, "Configuration tactique", "medias", 2, "oui"),
  ];

  it("donne le titre, les en-têtes (le nom de chaque offre) et les lignes, chaque cellule avec son type", async () => {
    api({ blocs: [blocOffres(), blocTableau()], offres: OFFRES, tableau: LIGNES });
    const { getTableau } = await load();
    expect(await getTableau("fr")).toEqual({
      titre: "Voir les fonctionnalités",
      tetes: ["Club/Coach", "Médias"],
      lignes: [
        { label: "Prix indicatif", cells: [{ type: "texte", texte: "150.000 Ar /match" }, { type: "texte", texte: "300.000 Ar /match" }] },
        { label: "Accès au site", cells: [{ type: "texte", texte: "Accès complet" }, { type: "non", texte: "" }] },
        { label: "Gestion des compétitions", cells: [{ type: "oui", texte: "" }, { type: "oui_texte", texte: "Compétition" }] },
        { label: "Configuration tactique", cells: [{ type: "vide", texte: "" }, { type: "oui", texte: "" }] },
      ],
    });
  });

  it("demande le tableau du bloc de la page, dans la langue demandée", async () => {
    api({ blocs: [blocTableau({ langue: "es" })], offres: enLangue(OFFRES, "es"), tableau: enLangue(LIGNES, "es") });
    const { getTableau } = await load();
    await getTableau("es");
    const appel = fetchMock.mock.calls.find((c) => String(c[0]).includes("/vvitrinetableaus/search"));
    expect(appel).toBeDefined();
    expect(JSON.parse(String((appel?.[1] as RequestInit).body))).toEqual({ blocId: 15, langue: "es" });
  });

  it("trie les lignes par ordre et place chaque cellule dans la colonne de son offre, quel que soit l'ordre des réponses", async () => {
    api({ blocs: [blocTableau()], offres: OFFRES, tableau: [LIGNES[7], LIGNES[3], LIGNES[6], LIGNES[2], LIGNES[1], LIGNES[0]] });
    const { getTableau } = await load();
    const t = await getTableau("fr");
    expect(t?.lignes.map((l) => l.label)).toEqual(["Prix indicatif", "Accès au site", "Configuration tactique"]);
    expect(t?.lignes[1].cells).toEqual([{ type: "texte", texte: "Accès complet" }, { type: "non", texte: "" }]);
  });

  it("une offre masquée n'a plus de colonne : les cellules des offres absentes de la liste sont ignorées", async () => {
    api({ blocs: [blocTableau()], offres: [OFFRES[1]], tableau: LIGNES });
    const { getTableau } = await load();
    const t = await getTableau("fr");
    expect(t?.tetes).toEqual(["Médias"]);
    expect(t?.lignes.map((l) => l.cells.length)).toEqual([1, 1, 1, 1]);
    expect(t?.lignes[0].cells[0]).toEqual({ type: "texte", texte: "300.000 Ar /match" });
  });

  it("une cellule absente, ou sans type, s'affiche en tiret « non précisé »", async () => {
    api({ blocs: [blocTableau()], offres: OFFRES, tableau: [LIGNES[2], cel(2, 2, "Accès au site", "medias", 2, null)] });
    const { getTableau } = await load();
    const t = await getTableau("fr");
    expect(t?.lignes).toEqual([{ label: "Accès au site", cells: [{ type: "texte", texte: "Accès complet" }, { type: "vide", texte: "" }] }]);
    api({ blocs: [blocTableau()], offres: OFFRES, tableau: [LIGNES[2]] });
    const { getTableau: encore } = await load();
    expect((await encore("fr"))?.lignes[0].cells[1]).toEqual({ type: "vide", texte: "" });
  });

  it("un texte non traduit devient un tiret « non précisé » ; une coche avec un mot non traduit devient une simple coche", async () => {
    api({
      blocs: [blocTableau()],
      offres: OFFRES,
      tableau: [cel(2, 2, "Accès", "club_coach", 1, "texte", null), cel(2, 2, "Accès", "medias", 2, "oui_texte", null)],
    });
    const { getTableau } = await load();
    expect((await getTableau("fr"))?.lignes[0].cells).toEqual([{ type: "vide", texte: "" }, { type: "oui", texte: "" }]);
  });

  it("n'interprète jamais un texte de la base : une cellule « texte » qui vaut « yes » ou « yes:x » reste du texte", async () => {
    api({ blocs: [blocTableau()], offres: OFFRES, tableau: [cel(2, 2, "Accès", "club_coach", 1, "texte", "yes"), cel(2, 2, "Accès", "medias", 2, "texte", "yes:x")] });
    const { getTableau } = await load();
    expect((await getTableau("fr"))?.lignes[0].cells).toEqual([{ type: "texte", texte: "yes" }, { type: "texte", texte: "yes:x" }]);
  });

  it("n'affiche pas une ligne sans libellé dans cette langue (non traduite)", async () => {
    api({ blocs: [blocTableau()], offres: OFFRES, tableau: [cel(1, 1, null, "club_coach", 1, "oui"), cel(1, 1, null, "medias", 2, "oui"), LIGNES[2], LIGNES[3]] });
    const { getTableau } = await load();
    expect((await getTableau("fr"))?.lignes.map((l) => l.label)).toEqual(["Accès au site"]);
  });

  it("refuse un type de cellule inconnu, un identifiant invalide et un texte trop long, et le signale sans citer le contenu", async () => {
    const trop = "Cellule confidentielle ".repeat(30);
    api({
      blocs: [blocTableau()],
      offres: OFFRES,
      tableau: [LIGNES[2], cel(2, 2, "Accès au site", "medias", 2, "bizarre"), cel(5, 5, "Autre", "club_coach", 1, "texte", trop), cel(6, 6, "Autre", "club_coach", 1, "texte", "ok", { ligneId: "x" })],
    });
    const { getTableau } = await load();
    const t = await getTableau("fr");
    expect(t?.lignes.map((l) => l.label)).toEqual(["Accès au site"]);
    const messages = avertissements().join("\n");
    expect(messages).toContain("3 valeur(s) refusée(s)");
    expect(messages).not.toContain("confidentielle");
  });

  it("ignore les lignes d'un autre bloc ou d'une autre langue si l'API ignorait un filtre", async () => {
    api({ blocs: [blocTableau()], offres: OFFRES, tableau: [LIGNES[2], LIGNES[3], cel(9, 9, "Autre bloc", "club_coach", 1, "oui", null, { blocId: 99 }), cel(8, 8, "English", "club_coach", 1, "oui", null, { langue: "en" })] });
    const { getTableau } = await load();
    expect((await getTableau("fr"))?.lignes.map((l) => l.label)).toEqual(["Accès au site"]);
  });

  it("le titre du bloc vaut null quand il n'en a pas (la page garde celui des fichiers de langue)", async () => {
    api({ blocs: [blocTableau({ titre: null })], offres: OFFRES, tableau: LIGNES });
    const { getTableau } = await load();
    expect((await getTableau("fr"))?.titre).toBeNull();
  });

  it("le tableau ne dépend pas du bloc « offres » : il s'affiche même quand les cartes gardent celles du code", async () => {
    api({ blocs: [blocTableau()], offres: OFFRES, fonctionnalites: null, tableau: LIGNES });
    const { getOffres, getTableau } = await load();
    expect(await getOffres("fr")).toBeNull();
    expect((await getTableau("fr"))?.lignes).toHaveLength(4);
  });

  it("donne null (la page garde son tableau du code) sans bloc « tableau_offres », sans offre, sans ligne utilisable ou si l'API est en panne", async () => {
    for (const d of [
      { blocs: [blocOffres()], offres: OFFRES, tableau: LIGNES },
      { blocs: null, offres: OFFRES, tableau: LIGNES },
      { blocs: [blocTableau()], offres: null, tableau: LIGNES },
      { blocs: [blocTableau()], offres: OFFRES, tableau: null },
      { blocs: [blocTableau()], offres: OFFRES, tableau: [cel(1, 1, null, "club_coach", 1, "oui")] },
    ] as Donnees[]) {
      api(d);
      const { getTableau } = await load();
      expect(await getTableau("fr")).toBeNull();
    }
    fetchMock.mockRejectedValue(new Error("connexion refusée"));
    const { getTableau } = await load();
    expect(await getTableau("fr")).toBeNull();
  });
});

describe("prixParCle : les prix cités par les repères {prix:cle}", () => {
  const CODE = [{ price: "150.000 Ar" }, { price: "300.000 Ar" }, { price: "225.000 Ar" }, { price: "150.000 Ar" }];
  const plan = (cle: string | null, price: string) => ({ cle, tag: "x", price, unit: "", offer: "", features: [] });

  it("part des quatre prix du code, dans l'ordre des offres (Club/Coach, Médias, Fédérations, Scouting)", async () => {
    const { prixParCle, CLES_OFFRES_CODE } = await load();
    expect(CLES_OFFRES_CODE).toEqual(["club_coach", "medias", "federations", "scouting"]);
    expect([...prixParCle(CODE, null)]).toEqual([
      ["club_coach", "150.000 Ar"],
      ["medias", "300.000 Ar"],
      ["federations", "225.000 Ar"],
      ["scouting", "150.000 Ar"],
    ]);
  });

  it("les offres de la base remplacent ceux du code, clé par clé ; une carte du code (clé null) est ignorée", async () => {
    const { prixParCle } = await load();
    const prix = prixParCle(CODE, [plan("club_coach", "175.000 Ar"), plan(null, "1 Ar"), plan("nouvelle_offre", "99.000 Ar")]);
    expect(prix.get("club_coach")).toBe("175.000 Ar");
    expect(prix.get("medias")).toBe("300.000 Ar");
    expect(prix.get("nouvelle_offre")).toBe("99.000 Ar");
    expect(prix.size).toBe(5);
  });

  it("un code qui aurait moins de quatre offres ne casse rien", async () => {
    const { prixParCle } = await load();
    expect([...prixParCle([{ price: "10 Ar" }], null)]).toEqual([["club_coach", "10 Ar"]]);
  });
});

describe("appliquerPrix : remplacer les repères {prix:cle} d'un texte", () => {
  const PRIX = new Map([
    ["club_coach", "175.000 Ar"],
    ["medias", "300.000 Ar"],
  ]);

  it("remplace chaque repère par le prix de l'offre, même s'il y en a plusieurs ou si le même revient", async () => {
    const { appliquerPrix } = await load();
    expect(appliquerPrix("Club/Coach : {prix:club_coach}, Médias : {prix:medias}. Encore {prix:club_coach}.", PRIX)).toBe(
      "Club/Coach : 175.000 Ar, Médias : 300.000 Ar. Encore 175.000 Ar.",
    );
  });

  it("rend le texte tel quel quand il n'a aucun repère (le même texte, sans le copier)", async () => {
    const { appliquerPrix } = await load();
    const t = "Ces prix sont indicatifs. Accolades { } et {param:x} laissées.";
    expect(appliquerPrix(t, PRIX)).toBe(t);
  });

  it("laisse un repère à la clé inconnue et ne le signale qu'une fois, avec la clé (jamais le texte)", async () => {
    const { appliquerPrix } = await load();
    expect(appliquerPrix("Offre {prix:inconnue} et encore {prix:inconnue}, texte secret.", PRIX)).toBe("Offre {prix:inconnue} et encore {prix:inconnue}, texte secret.");
    appliquerPrix("{prix:inconnue}", PRIX);
    const messages = avertissements().filter((m) => m.includes("offre inconnue"));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("inconnue");
    expect(messages[0]).not.toContain("secret");
  });

  it("n'interprète que la forme exacte {prix:cle} (minuscules, chiffres, tiret bas), sans espace", async () => {
    const { appliquerPrix } = await load();
    for (const t of ["{prix: club_coach}", "{Prix:club_coach}", "{prix:Club_Coach}", "{prix:club-coach}", "{prix:}", "{prix:club_coach"]) {
      expect(appliquerPrix(t, PRIX)).toBe(t);
    }
    // Des accolades en plus autour d'un repère valide ne l'empêchent pas d'être remplacé : seul le repère change.
    expect(appliquerPrix("{{prix:club_coach}}", PRIX)).toBe("{175.000 Ar}");
  });

  it("insère le prix comme du texte : les caractères spéciaux de remplacement ($&, $1…) ne sont pas interprétés", async () => {
    const { appliquerPrix } = await load();
    const prix = new Map([["club_coach", "$& $1 $$ <b>1</b>"]]);
    expect(appliquerPrix("A {prix:club_coach} B", prix)).toBe("A $& $1 $$ <b>1</b> B");
  });

  it("un texte vide reste vide", async () => {
    const { appliquerPrix } = await load();
    expect(appliquerPrix("", PRIX)).toBe("");
  });
});
