import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BlocLu } from "@/lib/blocs";
import type { ImageSite } from "@/lib/images";

// Étape 14.3 : les images ENVOYÉES depuis le back-office (« /medias/… ») aux emplacements des pages, et les galeries des pages libres.
async function load() {
  vi.resetModules();
  return import("@/lib/images-blocs");
}

const bloc = (id: number): BlocLu => ({ id, ordre: 1, type: "hero", variante: null, titre: null, accent: null, texte: null });
const ligne = (id: number, blocId: number, ordre: number, role: string, fichier: unknown, largeur: unknown, hauteur: unknown, decoratif: unknown, alt: unknown, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId, ordre, role, langue: "fr", mediaNom: "x", fichier, largeur, hauteur, decoratif, alt, ...extra,
});
const M = (n: number) => `/medias/photo${n}-${String(n).padStart(12, "0")}.webp`;

const SECOURS: ImageSite = { src: "/images/ordinateur-plateforme-efanamby.webp", width: 836, height: 927, alt: "Texte du code" };

const avertissements = () => (warn.mock.calls as unknown[][]).map((c) => String(c[0]));
const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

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

describe("un emplacement qui reçoit une image envoyée", () => {
  it("buildImages accepte « /medias/… » et garde l'image à ses dimensions", async () => {
    const { buildImages } = await load();
    const { images, refuses } = buildImages("fr", 16, "principale", [ligne(1, 16, 1, "principale", M(1), 1600, 1200, false, "Une équipe")], SECOURS);
    expect(refuses).toEqual([]);
    expect(images[0].image).toEqual({ src: M(1), width: 1600, height: 1200, alt: "Une équipe" });
  });

  it("les chemins « /medias/ » mal formés sont refusés avec leur motif", async () => {
    const { buildImages } = await load();
    const mauvais = ["/medias/x.webp", "/medias/Photo-3f9a1c0d2b7e.webp", "/medias/../images/a.webp", "http://x.test/medias/p-3f9a1c0d2b7e.webp", "/medias/p-3f9a1c0d2b7e.gif"];
    const rows = mauvais.map((f, i) => ligne(10 + i, 16, i + 1, "principale", f, 100, 100, false, "A"));
    const { images, refuses } = buildImages("fr", 16, "principale", rows, SECOURS);
    expect(images).toEqual([]);
    expect(refuses).toHaveLength(5);
    expect(refuses[0]).toMatch(/fichier/);
  });

  it("getImage : une image envoyée est rendue avec l'image du code en secours (si le fichier manque, le navigateur la remet)", async () => {
    fetchMock.mockResolvedValue(ok([ligne(1, 16, 1, "principale", M(1), 1600, 1200, false, "Une équipe")]));
    const { getImage } = await load();
    const r = await getImage("fr", bloc(16), "principale", SECOURS);
    expect(r).toEqual({ src: M(1), width: 1600, height: 1200, alt: "Une équipe", secours: SECOURS });
  });

  it("getImage : une image du code choisie dans la base n'a pas de secours (rien ne peut manquer)", async () => {
    fetchMock.mockResolvedValue(ok([ligne(1, 16, 1, "principale", "/images/ballon-etoiles.webp", 314, 314, false, "Un ballon")]));
    const { getImage } = await load();
    const r = await getImage("fr", bloc(16), "principale", SECOURS);
    expect(r).toEqual({ src: "/images/ballon-etoiles.webp", width: 314, height: 314, alt: "Un ballon" });
    expect("secours" in r).toBe(false);
  });

  it("getImage : une ligne « galerie » du même bloc n'est jamais prise pour une image d'emplacement", async () => {
    fetchMock.mockResolvedValue(ok([ligne(1, 16, 1, "galerie", M(1), 800, 600, false, "Galerie")]));
    const { getImage } = await load();
    expect(await getImage("fr", bloc(16), "principale", SECOURS)).toBe(SECOURS);
  });

  it("l'API éteinte : l'image du code", async () => {
    fetchMock.mockRejectedValue(new Error("connexion refusée"));
    const { getImage } = await load();
    expect(await getImage("fr", bloc(16), "principale", SECOURS)).toBe(SECOURS);
  });
});

describe("getGalerie : les images d'une section de page libre", () => {
  const BLOC = 55;

  it("demande les lignes de rôle « galerie » de la langue, par une requête à part", async () => {
    fetchMock.mockResolvedValue(ok([]));
    const { getGalerie } = await load();
    await getGalerie("mg", BLOC);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/vblocmedias/search");
    expect(JSON.parse(String(init.body))).toEqual({ langue: "mg", role: "galerie" });
  });

  it("les images du bloc, dans l'ordre du back-office, avec leur texte alternatif", async () => {
    fetchMock.mockResolvedValue(
      ok([
        ligne(3, BLOC, 3, "galerie", M(3), 800, 600, false, "Troisième"),
        ligne(1, BLOC, 1, "galerie", M(1), 1600, 900, false, "Première"),
        ligne(2, BLOC, 2, "galerie", M(2), 600, 800, false, "Deuxième"),
        ligne(9, 99, 1, "galerie", M(9), 100, 100, false, "D'une autre section"),
        ligne(8, BLOC, 4, "principale", M(8), 100, 100, false, "Pas une image de galerie"),
        ligne(7, BLOC, 1, "galerie", M(7), 100, 100, false, "English", { langue: "en" }),
      ]),
    );
    const { getGalerie } = await load();
    const g = await getGalerie("fr", BLOC);
    expect(g.map((i) => i.alt)).toEqual(["Première", "Deuxième", "Troisième"]);
    expect(g[0]).toEqual({ src: M(1), width: 1600, height: 900, alt: "Première" });
    expect(g.every((i) => !("secours" in i))).toBe(true);
  });

  it("12 images au plus : le surplus est ignoré et signalé une fois", async () => {
    const rows = Array.from({ length: 15 }, (_, i) => ligne(100 + i, BLOC, i + 1, "galerie", M(i + 1), 100, 100, false, `Image ${i + 1}`));
    fetchMock.mockResolvedValue(ok(rows));
    const { getGalerie } = await load();
    const g = await getGalerie("fr", BLOC);
    expect(g).toHaveLength(12);
    expect(g[11].alt).toBe("Image 12");
    await getGalerie("fr", BLOC);
    expect(avertissements().filter((m) => /15 images, seules les 12 premières/.test(m))).toHaveLength(1);
  });

  it("image décorative : texte alternatif vide, sans avertissement", async () => {
    fetchMock.mockResolvedValue(ok([ligne(1, BLOC, 1, "galerie", M(1), 100, 100, true, null)]));
    const { getGalerie } = await load();
    expect(await getGalerie("fr", BLOC)).toEqual([{ src: M(1), width: 100, height: 100, alt: "" }]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("texte alternatif absent dans la langue : l'image s'affiche sans texte (jamais le texte d'une autre langue), et le journal le dit", async () => {
    fetchMock.mockResolvedValue(ok([ligne(1, BLOC, 1, "galerie", M(1), 100, 100, false, null)]));
    const { getGalerie } = await load();
    expect(await getGalerie("fr", BLOC)).toEqual([{ src: M(1), width: 100, height: 100, alt: "" }]);
    expect(avertissements().some((m) => /texte alternatif absent/.test(m))).toBe(true);
  });

  it("une ligne refusée (fichier, dimensions) est ignorée ; les autres s'affichent", async () => {
    fetchMock.mockResolvedValue(
      ok([
        ligne(1, BLOC, 1, "galerie", "https://x.test/a.webp", 100, 100, false, "A"),
        ligne(2, BLOC, 2, "galerie", M(2), 0, 100, false, "B"),
        ligne(3, BLOC, 3, "galerie", M(3), 100, 100, false, "C"),
      ]),
    );
    const { getGalerie } = await load();
    expect((await getGalerie("fr", BLOC)).map((i) => i.alt)).toEqual(["C"]);
    expect(avertissements().some((m) => /2 point\(s\) à corriger/.test(m))).toBe(true);
  });

  it("aucune galerie dans la base (l'API répond 404) : [] sans avertissement, c'est le cas normal", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
    const { getGalerie } = await load();
    expect(await getGalerie("fr", BLOC)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("API éteinte : [] avec un avertissement, la page s'affiche sans galerie", async () => {
    fetchMock.mockRejectedValue(new Error("connexion refusée"));
    const { getGalerie } = await load();
    expect(await getGalerie("fr", BLOC)).toEqual([]);
    expect(avertissements().some((m) => /galeries d'images/.test(m))).toBe(true);
  });

  it("clé refusée (401) : [] avec un avertissement qui ne cite jamais la clé", async () => {
    process.env.EFANAMBY_API_KEY = "cle-secrete-0123456789abcdefghijklmnop";
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    const { getGalerie } = await load();
    expect(await getGalerie("fr", BLOC)).toEqual([]);
    expect(avertissements().some((m) => /HTTP 401/.test(m))).toBe(true);
    expect(avertissements().join("\n")).not.toContain("cle-secrete");
  });

  it("branchement désactivé : [] sans appel", async () => {
    process.env.EFANAMBY_API_URL = "";
    const { getGalerie } = await load();
    expect(await getGalerie("fr", BLOC)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("plusieurs sections de la même page : chacune retrouve ses images (la lecture est partagée par langue grâce à cache() de React, inactif ici)", async () => {
    fetchMock.mockImplementation(async () => ok([ligne(1, 55, 1, "galerie", M(1), 100, 100, false, "A"), ligne(2, 56, 1, "galerie", M(2), 100, 100, false, "B")]));
    const { getGalerie } = await load();
    const [a, b] = await Promise.all([getGalerie("fr", 55), getGalerie("fr", 56)]);
    expect(a.map((i) => i.alt)).toEqual(["A"]);
    expect(b.map((i) => i.alt)).toEqual(["B"]);
  });
});
