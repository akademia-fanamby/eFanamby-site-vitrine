import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// coordonnees.ts mémorise les avertissements et utilise cache() : on recharge le module à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/coordonnees");
}

const row = (cle: string, valeur: string | null, langue = "fr") => ({ rowKey: `${cle}_${langue}`, id: 1, cle, langue, valeur });

// Les 4 coordonnées réelles chargées par 11_coordonnees.sql (les mêmes que celles du code).
const REEL = [
  row("contact_email", "efanamby2025@gmail.com"),
  row("contact_whatsapp", "+261 34 77 155 08"),
  row("contact_linkedin", "https://www.linkedin.com/company/e-Fanamby"),
  row("contact_facebook", "https://www.facebook.com/profile.php?id=61591732342702"),
];

const ok = (content: unknown[], totalPages = 1) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages } } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY, rev: process.env.EFANAMBY_API_REVALIDATE };
const journal = () => JSON.stringify([...(console.warn as unknown as { mock: { calls: unknown[] } }).mock.calls, ...(console.info as unknown as { mock: { calls: unknown[] } }).mock.calls]);

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  delete process.env.EFANAMBY_API_URL;
  delete process.env.EFANAMBY_API_KEY;
  delete process.env.EFANAMBY_API_REVALIDATE;
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const [name, value] of [
    ["EFANAMBY_API_URL", saved.url],
    ["EFANAMBY_API_KEY", saved.key],
    ["EFANAMBY_API_REVALIDATE", saved.rev],
  ] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("coordonnées du code (secours)", () => {
  it("reprennent exactement les valeurs d'avant l'étape 10.2", async () => {
    const { defaultContact } = await load();
    expect(defaultContact()).toEqual({
      email: "efanamby2025@gmail.com",
      whatsappDisplay: "+261 34 77 155 08",
      whatsappHref: "https://wa.me/261347715508",
      linkedinDisplay: "linkedin.com/company/e-Fanamby",
      linkedinHref: "https://www.linkedin.com/company/e-Fanamby",
      facebookDisplay: "e-Fanamby",
      facebookHref: "https://www.facebook.com/profile.php?id=61591732342702",
    });
  });
});

describe("construction des coordonnées à partir des lignes de l'API", () => {
  it("les valeurs réelles chargées dans la base donnent exactement les coordonnées du code", async () => {
    const { buildContact, defaultContact } = await load();
    const r = buildContact(REEL);
    expect(r.contact).toEqual(defaultContact());
    expect(r.invalides).toEqual([]);
    expect(r.trouvees).toBe(4);
  });

  it("une valeur modifiée dans le back-office remplace celle du code ; le lien WhatsApp et l'affichage LinkedIn sont calculés", async () => {
    const { buildContact } = await load();
    const { contact } = buildContact([
      row("contact_email", "  nouveau@e-fanamby.mg "),
      row("contact_whatsapp", "+261 32 11 222 33"),
      row("contact_linkedin", "https://fr.linkedin.com/company/autre-page/?trk=1"),
      row("contact_facebook", "https://www.facebook.com/e.fanamby"),
    ]);
    expect(contact.email).toBe("nouveau@e-fanamby.mg");
    expect(contact.whatsappDisplay).toBe("+261 32 11 222 33");
    expect(contact.whatsappHref).toBe("https://wa.me/261321122233");
    expect(contact.linkedinHref).toBe("https://fr.linkedin.com/company/autre-page/?trk=1");
    expect(contact.linkedinDisplay).toBe("fr.linkedin.com/company/autre-page");
    expect(contact.facebookHref).toBe("https://www.facebook.com/e.fanamby");
    expect(contact.facebookDisplay).toBe("e-Fanamby");
  });

  it("une valeur absente garde celle du code ; seules les clés contact_* comptent", async () => {
    const { buildContact, defaultContact } = await load();
    const r = buildContact([row("contact_email", "autre@exemple.mg"), row("nom_site", "Autre nom"), row("slogan", "x")]);
    expect(r.contact).toEqual({ ...defaultContact(), email: "autre@exemple.mg" });
    expect(r.trouvees).toBe(1);
  });

  it("Facebook vide = volontaire : le nom s'affiche sans lien (le lien du code n'est pas remis)", async () => {
    const { buildContact } = await load();
    const r = buildContact([row("contact_facebook", "   ")]);
    expect(r.contact.facebookHref).toBe("");
    expect(r.contact.facebookDisplay).toBe("e-Fanamby");
    expect(r.invalides).toEqual([]);
  });

  it("préfère la valeur de la langue française, quel que soit l'ordre des lignes", async () => {
    const { buildContact } = await load();
    const { contact } = buildContact([row("contact_email", "en@exemple.mg", "en"), row("contact_email", "fr@exemple.mg", "fr"), row("contact_email", "mg@exemple.mg", "mg")]);
    expect(contact.email).toBe("fr@exemple.mg");
  });

  it("ignore les lignes qui ne sont pas des objets ou dont la valeur n'est pas un texte", async () => {
    const { buildContact, defaultContact } = await load();
    const r = buildContact([null, "texte", 42, { cle: "contact_email" }, { cle: 5, valeur: "x" }, row("contact_email", null)]);
    expect(r.contact).toEqual(defaultContact());
    expect(r.trouvees).toBe(0);
  });

  describe("adresses e-mail refusées (le mailto: ne doit jamais pouvoir ajouter de champs ni de destinataires)", () => {
    it.each([
      "a@b",
      "sans-arobase.mg",
      "deux mots@exemple.mg",
      "x@exemple.mg?cc=autre@exemple.mg",
      "x@exemple.mg&bcc=autre@exemple.mg",
      "x@exemple.mg,autre@exemple.mg",
      "x@exemple.mg;autre@exemple.mg",
      "x%40y@exemple.mg",
      "x@exemple..mg",
      "<script>@exemple.mg",
      '"x"@exemple.mg',
      "x@exemple.mg\r\nBcc: v@exemple.mg",
      `${"a".repeat(65)}@exemple.mg`,
      "x@" + "a".repeat(250) + ".mg",
    ])("%j", async (v) => {
      const { buildContact, defaultContact } = await load();
      const r = buildContact([row("contact_email", v)]);
      expect(r.contact.email).toBe(defaultContact().email);
      expect(r.invalides).toEqual(["contact_email"]);
    });

    it.each(["contact@e-fanamby.mg", "prenom.nom+essai@exemple.mg", "A_b-c@sous.domaine.exemple.org"])("accepte %j", async (v) => {
      const { buildContact } = await load();
      const r = buildContact([row("contact_email", v)]);
      expect(r.contact.email).toBe(v);
      expect(r.invalides).toEqual([]);
    });
  });

  describe("numéros WhatsApp refusés", () => {
    it.each(["12345", "abc", "+261 34 77 155 0A", "tel:+261347715508", "+261 34 77 155 08 <b>", "+".repeat(3), "0".repeat(16), "https://wa.me/261347715508"])("%j", async (v) => {
      const { buildContact, defaultContact } = await load();
      const r = buildContact([row("contact_whatsapp", v)]);
      expect(r.contact.whatsappHref).toBe(defaultContact().whatsappHref);
      expect(r.invalides).toEqual(["contact_whatsapp"]);
    });

    it.each([
      ["+261347715508", "https://wa.me/261347715508"],
      ["+261 34 77 155 08", "https://wa.me/261347715508"],
      ["034 77 155 08", "https://wa.me/0347715508"],
      ["+261-34-77-155-08", "https://wa.me/261347715508"],
    ])("accepte %j", async (v, href) => {
      const { buildContact } = await load();
      const r = buildContact([row("contact_whatsapp", v)]);
      expect(r.contact.whatsappDisplay).toBe(v);
      expect(r.contact.whatsappHref).toBe(href);
      expect(r.invalides).toEqual([]);
    });
  });

  describe("adresses LinkedIn et Facebook refusées (https ou http seulement)", () => {
    it.each([
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "mailto:quelquun@exemple.mg",
      "ftp://exemple.mg",
      "//www.linkedin.com/company/x",
      "www.linkedin.com/company/x",
      "https://",
      " javascript:alert(1)",
    ])("%j", async (v) => {
      const { buildContact, defaultContact } = await load();
      const r = buildContact([row("contact_linkedin", v), row("contact_facebook", v)]);
      expect(r.contact.linkedinHref).toBe(defaultContact().linkedinHref);
      expect(r.contact.facebookHref).toBe(defaultContact().facebookHref);
      expect(r.invalides).toEqual(["contact_linkedin", "contact_facebook"]);
    });
  });
});

describe("lecture dans l'API", () => {
  it("EFANAMBY_API_URL vide : n'appelle jamais l'API et garde les coordonnées du code", async () => {
    const { getContact, defaultContact } = await load();
    expect(await getContact()).toEqual(defaultContact());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("appelle POST /vparametres/search avec la langue française et la clé du site, puis utilise la réponse", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v/";
    process.env.EFANAMBY_API_KEY = "cle-de-test";
    fetchMock.mockResolvedValue(ok([row("contact_email", "base@exemple.mg"), row("contact_facebook", "")]));
    const { getContact, defaultContact } = await load();
    const c = await getContact();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.exemple.test/efanamby-v/vparametres/search?page=0&size=200");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBe("cle-de-test");
    expect(JSON.parse(String(init.body))).toEqual({ langue: "fr" });
    expect(c).toEqual({ ...defaultContact(), email: "base@exemple.mg", facebookHref: "" });
  });

  it("n'envoie pas d'en-tête de clé quand EFANAMBY_API_KEY est vide", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockResolvedValue(ok(REEL));
    const { getContact } = await load();
    await getContact();
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(Object.keys(init.headers as Record<string, string>)).not.toContain("X-Api-Key");
  });

  it("n'écrit jamais la clé dans les journaux", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    process.env.EFANAMBY_API_KEY = "cle-secrete-a-ne-jamais-afficher";
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    const { getContact } = await load();
    await getContact();
    expect(journal()).not.toContain("cle-secrete-a-ne-jamais-afficher");
  });

  describe.each([
    ["l'API répond 404 (base sans paramètre)", () => new Response("{}", { status: 404 })],
    ["l'API répond 401 (clé fausse)", () => new Response("{}", { status: 401 })],
    ["l'API répond 500", () => new Response("{}", { status: 500 })],
    ["la réponse n'est pas du JSON", () => new Response("<html>", { status: 200 })],
    ["la réponse n'a pas la forme attendue", () => new Response(JSON.stringify({ data: { content: "x" } }), { status: 200 })],
    ["la réponse annonce plus d'une page", () => ok(REEL, 2)],
    ["la liste est vide", () => ok([])],
    ["aucun paramètre contact_* (autres réglages seulement)", () => ok([row("nom_site", "x"), row("slogan", "y")])],
  ])("secours : %s", (_nom, reponse) => {
    it("garde les coordonnées du code et ne plante pas, avec un seul avertissement", async () => {
      process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
      fetchMock.mockImplementation(async () => reponse());
      const { getContact, defaultContact } = await load();
      expect(await getContact()).toEqual(defaultContact());
      expect(await getContact()).toEqual(defaultContact());
      expect(console.warn).toHaveBeenCalledTimes(1);
    });
  });

  it("secours : l'API est éteinte (erreur réseau)", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getContact, defaultContact } = await load();
    expect(await getContact()).toEqual(defaultContact());
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("une valeur invalide est remplacée par celle du code, et signalée une seule fois par champ", async () => {
    process.env.EFANAMBY_API_URL = "https://api.exemple.test/efanamby-v";
    fetchMock.mockImplementation(async () => ok([row("contact_email", "x@exemple.mg?cc=v@exemple.mg"), row("contact_whatsapp", "+261 32 11 222 33")]));
    const { getContact, defaultContact } = await load();
    const c = await getContact();
    await getContact();
    expect(c.email).toBe(defaultContact().email);
    expect(c.whatsappDisplay).toBe("+261 32 11 222 33");
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(journal()).toContain("contact_email");
    expect(journal()).not.toContain("cc=v@exemple.mg");
  });
});
