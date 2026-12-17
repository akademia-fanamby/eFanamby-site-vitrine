import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fr } from "@/i18n/messages/fr";
import type { Messages } from "@/i18n/types";

const t = fr as unknown as Messages;

// menu.ts mémorise l'avertissement et utilise cache() : on recharge le module à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/menu");
}

const row = (emplacement: string, ordre: number, libelle: string | null, pageCle: string | null, extra: Record<string, unknown> = {}) => ({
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

// Le menu réel de l'étape 10.1 : 5 liens d'en-tête, 1 bouton, 4 liens de pied de page, 3 liens légaux.
const MENU_REEL = [
  row("entete", 1, "Accueil", "home"),
  row("entete", 2, "Fonctionnalités", "features"),
  row("entete", 3, "Tarifs", "pricing"),
  row("entete", 4, "Références", "references"),
  row("entete", 5, "Contact", "contact"),
  row("entete_bouton", 1, "Essai gratuit", "trial"),
  row("pied", 1, "Fonctionnalités", "features"),
  row("pied", 2, "Tarifs", "pricing"),
  row("pied", 3, "Références", "references"),
  row("pied", 4, "Contact", "contact"),
  row("pied_legal", 1, "Mentions légales", "legal"),
  row("pied_legal", 2, "CGU", "terms"),
  row("pied_legal", 3, "Confidentialité", "privacy"),
];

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
});

describe("menu du code (secours)", () => {
  it("reproduit le menu d'avant l'étape 10.1 : liens, ordre, libellés et adresses", async () => {
    const { defaultMenu } = await load();
    const m = defaultMenu("fr", t);
    expect(m.header.map((l) => l.href)).toEqual(["/fr", "/fr/fonctionnalites", "/fr/tarifs", "/fr/references", "/fr/contact"]);
    expect(m.header.map((l) => l.label)).toEqual([t.nav.home, t.nav.features, t.nav.pricing, t.nav.references, t.nav.contact]);
    expect(m.button).toEqual({ href: "/fr/essai-gratuit", label: t.common.trial, external: false });
    expect(m.footer.map((l) => l.href)).toEqual(["/fr/fonctionnalites", "/fr/tarifs", "/fr/references", "/fr/contact"]);
    expect(m.legal.map((l) => l.href)).toEqual(["/fr/mentions-legales", "/fr/cgu", "/fr/confidentialite"]);
    expect(m.legal.map((l) => l.label)).toEqual([t.footer.legal, t.footer.terms, t.footer.privacy]);
    expect([...m.header, ...m.footer, ...m.legal].every((l) => !l.external)).toBe(true);
  });
});

describe("construction du menu à partir des lignes de l'API", () => {
  it("le menu réel donne exactement le même menu que le code", async () => {
    const { buildMenu, defaultMenu } = await load();
    expect(buildMenu("fr", t, MENU_REEL)).toEqual(defaultMenu("fr", t));
  });

  it("range les liens dans l'ordre de la colonne « ordre », quel que soit l'ordre des lignes", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("fr", t, [row("entete", 3, "C", "pricing"), row("entete", 1, "A", "home"), row("entete", 2, "B", "contact")]);
    expect(m.header.map((l) => l.label)).toEqual(["A", "B", "C"]);
  });

  it("l'adresse d'une page vient du code, jamais de l'adresse saisie dans la base", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("fr", t, [row("entete", 1, "Prix", "pricing", { pageSlug: "/une-autre-adresse" })]);
    expect(m.header[0].href).toBe("/fr/tarifs");
  });

  it("utilise la langue demandée dans les adresses et ignore les lignes d'une autre langue", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("mg", t, [row("entete", 1, "Fandraisana", "home", { langue: "mg" }), row("entete", 2, "Home", "home", { langue: "en" })]);
    expect(m.header).toEqual([{ href: "/mg", label: "Fandraisana", external: false }]);
  });

  it("un libellé vide ou absent (texte non traduit) est remplacé par celui des fichiers de langue", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("fr", t, [row("entete", 1, null, "features"), row("entete", 2, "   ", "pricing")]);
    expect(m.header.map((l) => l.label)).toEqual([t.nav.features, t.nav.pricing]);
  });

  it("un lien visible vers un autre site s'ouvre ailleurs ; un lien sans libellé est ignoré", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("fr", t, [
      row("pied", 1, "LinkedIn", null, { lienExterne: "https://www.linkedin.com/company/e-Fanamby" }),
      row("pied", 2, null, null, { lienExterne: "https://exemple.mg" }),
      row("pied", 3, "Écrire", null, { lienExterne: "mailto:contact@exemple.mg" }),
    ]);
    expect(m.footer).toEqual([
      { href: "https://www.linkedin.com/company/e-Fanamby", label: "LinkedIn", external: true },
      { href: "mailto:contact@exemple.mg", label: "Écrire", external: true },
    ]);
  });

  it("refuse les adresses dangereuses (javascript:, data:, ftp:, texte quelconque)", async () => {
    const { buildMenu } = await load();
    const mauvaises = ["javascript:alert(1)", "JAVASCRIPT:alert(1)", "data:text/html,<script>alert(1)</script>", "ftp://exemple.mg", "//exemple.mg", "exemple.mg", " javascript:alert(1)", "https://"];
    const m = buildMenu("fr", t, mauvaises.map((u, i) => row("pied", i + 1, "Piège", null, { lienExterne: u })));
    expect(m.footer).toEqual([]);
  });

  it("ignore une page inconnue du code (même avec un nom piégé), un emplacement inconnu et les lignes qui ne sont pas des objets", async () => {
    const { buildMenu } = await load();
    const m = buildMenu("fr", t, [
      row("entete", 1, "Inconnue", "page-qui-n-existe-pas"),
      row("entete", 2, "Piège", "constructor"),
      row("entete", 3, "Piège", "__proto__"),
      row("ailleurs", 1, "Autre emplacement", "home"),
      null,
      "texte",
      42,
      row("entete", 4, "Contact", "contact"),
    ]);
    expect(m.header.map((l) => l.label)).toEqual(["Contact"]);
    expect(m.footer).toEqual([]);
  });

  it("le bouton est le premier lien de son emplacement ; sans ligne, il n'y a pas de bouton", async () => {
    const { buildMenu } = await load();
    expect(buildMenu("fr", t, [row("entete_bouton", 2, "Deuxième", "contact"), row("entete_bouton", 1, "Premier", "trial")]).button?.label).toBe("Premier");
    expect(buildMenu("fr", t, [row("entete", 1, "Accueil", "home")]).button).toBeNull();
  });
});

describe("lecture dans l'API", () => {
  it("EFANAMBY_API_URL vide : n'appelle jamais l'API et garde le menu du code", async () => {
    const { getMenu, defaultMenu } = await load();
    const m = await getMenu("fr", t);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(m).toEqual(defaultMenu("fr", t));
  });

  it("appelle POST /vmenus/search avec la langue et la clé du site, puis utilise la réponse", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v/";
    process.env.EFANAMBY_API_KEY = "cle-de-test";
    fetchMock.mockResolvedValue(ok([row("entete", 1, "Accueil API", "home"), row("pied_legal", 1, "Légal API", "legal")]));
    const { getMenu } = await load();
    const m = await getMenu("fr", t);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.exemple.test/efanamby-v/vmenus/search?page=0&size=200");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBe("cle-de-test");
    expect(JSON.parse(String(init.body))).toEqual({ langue: "fr" });
    expect(m.header).toEqual([{ href: "/fr", label: "Accueil API", external: false }]);
    expect(m.legal.map((l) => l.label)).toEqual(["Légal API"]);
    expect(m.footer).toEqual([]);
    expect(m.button).toBeNull();
  });

  it("n'envoie pas d'en-tête de clé quand EFANAMBY_API_KEY est vide", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockResolvedValue(ok(MENU_REEL));
    const { getMenu } = await load();
    await getMenu("fr", t);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(Object.keys(init.headers as Record<string, string>)).not.toContain("X-Api-Key");
  });

  it("n'écrit jamais la clé dans les messages du journal", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-a-ne-jamais-afficher";
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    const { getMenu } = await load();
    await getMenu("fr", t);
    const journal = JSON.stringify([...(console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls, ...(console.info as unknown as { mock: { calls: unknown[] } }).mock.calls]);
    expect(journal).not.toContain("cle-secrete-a-ne-jamais-afficher");
  });

  describe.each([
    ["l'API répond 404 (base sans menu)", () => new Response("{}", { status: 404 })],
    ["l'API répond 401 (clé fausse)", () => new Response("{}", { status: 401 })],
    ["l'API répond 500", () => new Response("{}", { status: 500 })],
    ["la réponse n'est pas du JSON", () => new Response("<html>", { status: 200 })],
    ["la réponse n'a pas la forme attendue", () => new Response(JSON.stringify({ data: { content: "x" } }), { status: 200 })],
    ["la réponse annonce plus d'une page", () => ok(MENU_REEL, 2)],
    ["aucune ligne n'est utilisable", () => ok([row("entete", 1, "Piège", "constructor"), null])],
    ["la liste est vide", () => ok([])],
  ])("secours : %s", (_nom, reponse) => {
    it("garde le menu du code et ne plante pas", async () => {
      process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
      // Une réponse neuve à chaque appel : un « Response » ne se lit qu'une fois (depuis l'étape 15.3, une ligne qui vise une clé inconnue
      // fait lire aussi la liste des pages libres).
      fetchMock.mockImplementation(async () => reponse());
      const { getMenu, defaultMenu } = await load();
      expect(await getMenu("fr", t)).toEqual(defaultMenu("fr", t));
      expect(console.warn).toHaveBeenCalledTimes(1);
    });
  });

  it("secours : l'API est éteinte (erreur réseau)", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getMenu, defaultMenu } = await load();
    expect(await getMenu("fr", t)).toEqual(defaultMenu("fr", t));
  });

  it("n'avertit qu'une seule fois, même si l'API reste éteinte pour plusieurs langues", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getMenu } = await load();
    await getMenu("fr", t);
    await getMenu("en", t);
    await getMenu("mg", t);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
