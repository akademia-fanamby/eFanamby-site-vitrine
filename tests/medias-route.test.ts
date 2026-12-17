import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// La route /medias/[fichier] : le site sert une image envoyée depuis le back-office en la demandant à l'API avec la clé du site.
async function load() {
  vi.resetModules();
  return import("@/app/medias/[fichier]/route");
}
const BON = "photo_equipe-3f9a1c0d2b7e.webp";
const appeler = async (fichier: string) => {
  const { GET } = await load();
  return GET(new Request(`http://site.test/medias/${fichier}`), { params: Promise.resolve({ fichier }) });
};
const octets = (n: number) => new Uint8Array(n).fill(7);

let fetchMock: ReturnType<typeof vi.fn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  process.env.EFANAMBY_API_URL = "http://api.test/efanamby-v/";
  process.env.EFANAMBY_API_KEY = "cle-de-test-0123456789abcdefghijklmnop";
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
});

describe("route /medias : un fichier valide", () => {
  it("renvoie les octets reçus, avec le type de l'extension et un cache d'un an immuable", async () => {
    fetchMock.mockResolvedValue(new Response(octets(2048), { status: 200, headers: { "Content-Type": "text/html" } }));
    const res = await appeler(BON);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/webp"); // jamais le « text/html » annoncé par l'API
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=31536000, s-maxage=31536000, immutable");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Content-Length")).toBe("2048");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(octets(2048));
  });

  it("demande le fichier à l'API avec la clé du site (jamais dans l'adresse), l'adresse sans « / » doublé", async () => {
    fetchMock.mockResolvedValue(new Response(octets(10), { status: 200 }));
    await appeler(BON);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`http://api.test/efanamby-v/tmedias/fichier?f=${BON}`);
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBe("cle-de-test-0123456789abcdefghijklmnop");
    expect(url).not.toContain("cle-de-test");
    expect(init.cache).toBe("no-store");
  });

  it("png et jpg : le bon type", async () => {
    fetchMock.mockImplementation(async () => new Response(octets(10), { status: 200 }));
    expect((await appeler("a-000000000000.png")).headers.get("Content-Type")).toBe("image/png");
    expect((await appeler("a-000000000000.jpg")).headers.get("Content-Type")).toBe("image/jpeg");
  });
});

describe("route /medias : un nom invalide n'atteint jamais l'API", () => {
  it.each([
    ["majuscules", "Photo-3f9a1c0d2b7e.webp"],
    ["pas d'empreinte", "photo.webp"],
    ["remontée de dossier", "..%2Fsecret.webp"],
    ["sous-dossier", "a/b-3f9a1c0d2b7e.webp"],
    ["extension svg", "photo-3f9a1c0d2b7e.svg"],
    ["extension en trop", "photo-3f9a1c0d2b7e.webp.html"],
    ["requête", "photo-3f9a1c0d2b7e.webp?x=1"],
    ["vide", ""],
  ])("%s : 404 sans appel", async (_nom, fichier) => {
    const res = await appeler(fichier);
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("route /medias : les échecs ne se gardent jamais en cache", () => {
  it("fichier inconnu ou absent du disque (l'API répond 404) : 404 sans cache", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
    const res = await appeler(BON);
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("API éteinte, délai dépassé : 503 sans cache", async () => {
    fetchMock.mockRejectedValue(new Error("connexion refusée"));
    const res = await appeler(BON);
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("l'API répond 500, 401 ou 403 (clé refusée) : 503 sans cache", async () => {
    for (const status of [500, 401, 403]) {
      fetchMock.mockResolvedValue(new Response("{}", { status }));
      const res = await appeler(BON);
      expect(res.status, String(status)).toBe(503);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  it("branchement désactivé (EFANAMBY_API_URL vide) : 404 sans appel", async () => {
    process.env.EFANAMBY_API_URL = "";
    const res = await appeler(BON);
    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("réponse vide : 503 ; réponse de plus de 4 Mo : 503", async () => {
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array(0), { status: 200 }));
    expect((await appeler(BON)).status).toBe(503);
    fetchMock.mockResolvedValueOnce(new Response(octets(4 * 1024 * 1024 + 1), { status: 200 }));
    expect((await appeler(BON)).status).toBe(503);
  });

  it("sans clé : la requête part quand même (l'API répondra 401, donc 503)", async () => {
    delete process.env.EFANAMBY_API_KEY;
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    const res = await appeler(BON);
    expect(res.status).toBe(503);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-Api-Key"]).toBeUndefined();
  });
});
