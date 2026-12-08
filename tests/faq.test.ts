import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// faq.ts s'appuie sur blocs.ts et elements.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/faq");
}

const blocRow = (extra: Record<string, unknown> = {}) => ({
  rowKey: "4_fr", id: 4, pageId: 3, pageCle: "pricing", ordre: 4, type: "faq", variante: null, langue: "fr", titre: "Des questions ?", accent: null, texte: null, ...extra,
});
const elRow = (id: number, ordre: number, titre: string | null, texte: string | null, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId: 4, ordre, langue: "fr", titre, texte, ...extra,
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

describe("getFaq : les questions d'une page", () => {
  it("donne le titre du bloc et les questions dans l'ordre, avec leurs réponses", async () => {
    api([blocRow()], [elRow(2, 2, "Deuxième ?", "Réponse 2"), elRow(1, 1, "Première ?", "Réponse 1")]);
    const { getFaq } = await load();
    expect(await getFaq("fr", "pricing")).toEqual({
      titre: "Des questions ?",
      accent: null,
      intro: null,
      items: [{ q: "Première ?", a: "Réponse 1" }, { q: "Deuxième ?", a: "Réponse 2" }],
    });
  });

  it("garde la fin de titre en couleur et l'introduction du bloc (page Références)", async () => {
    api([blocRow({ pageCle: "references", titre: "Foire aux", accent: "questions", texte: "Vous avez des questions ?" })], [elRow(1, 1, "Q ?", "R")]);
    const { getFaq } = await load();
    const faq = await getFaq("fr", "references");
    expect(faq?.titre).toBe("Foire aux");
    expect(faq?.accent).toBe("questions");
    expect(faq?.intro).toBe("Vous avez des questions ?");
  });

  it("une réponse pas encore rédigée vaut null (la page décide de l'afficher ou non)", async () => {
    api([blocRow()], [elRow(1, 1, "Q ?", null)]);
    const { getFaq } = await load();
    expect((await getFaq("fr", "pricing"))?.items).toEqual([{ q: "Q ?", a: null }]);
  });

  it("une question sans texte dans cette langue n'est pas affichée ; s'il n'en reste aucune : null", async () => {
    api([blocRow()], [elRow(1, 1, null, "Réponse orpheline"), elRow(2, 2, "Q ?", "R")]);
    const { getFaq } = await load();
    expect((await getFaq("fr", "pricing"))?.items).toEqual([{ q: "Q ?", a: "R" }]);
    api([blocRow()], [elRow(1, 1, null, "Réponse orpheline")]);
    expect(await (await load()).getFaq("fr", "pricing")).toBeNull();
  });

  it("aucun bloc faq sur la page : null, sans appeler les éléments", async () => {
    api([blocRow({ type: "hero" })], [elRow(1, 1, "Q ?", "R")]);
    const { getFaq } = await load();
    expect(await getFaq("fr", "pricing")).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/velements/"))).toBe(false);
  });

  it("lit les éléments du bon bloc", async () => {
    api([blocRow({ id: 42 })], [elRow(1, 1, "Q ?", "R", { blocId: 42 })]);
    const { getFaq } = await load();
    await getFaq("fr", "pricing");
    const appel = fetchMock.mock.calls.find(([u]) => String(u).includes("/velements/"));
    expect(JSON.parse(appel?.[1].body)).toEqual({ blocId: 42, langue: "fr" });
  });

  it("API éteinte, blocs absents ou éléments absents : null (la page garde sa liste du code)", async () => {
    fetchMock.mockImplementation(async () => {
      throw new Error("ECONNREFUSED");
    });
    expect(await (await load()).getFaq("fr", "pricing")).toBeNull();
    api(null, null);
    expect(await (await load()).getFaq("fr", "pricing")).toBeNull();
    api([blocRow()], null);
    expect(await (await load()).getFaq("fr", "pricing")).toBeNull();
  });

  it("sans EFANAMBY_API_URL : aucun appel", async () => {
    delete process.env.EFANAMBY_API_URL;
    const { getFaq } = await load();
    expect(await getFaq("fr", "pricing")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("une question qui contient du code s'affiche telle quelle : le texte n'est jamais modifié ni interprété", async () => {
    api([blocRow()], [elRow(1, 1, "<script>alert(1)</script> ?", "<img src=x onerror=alert(1)>")]);
    const { getFaq } = await load();
    expect((await getFaq("fr", "pricing"))?.items).toEqual([{ q: "<script>alert(1)</script> ?", a: "<img src=x onerror=alert(1)>" }]);
  });
});
