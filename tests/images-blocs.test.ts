import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BlocLu } from "@/lib/blocs";
import type { ImageSite } from "@/lib/images";

// images-blocs.ts s'appuie sur api-vue.ts (avertissements mémorisés, cache()) : on recharge les modules à chaque test.
async function load() {
  vi.resetModules();
  return import("@/lib/images-blocs");
}

const bloc = (id: number): BlocLu => ({ id, ordre: 1, type: "hero", variante: null, titre: null, accent: null, texte: null });
const ligne = (id: number, blocId: number, ordre: number, role: string, fichier: unknown, largeur: unknown, hauteur: unknown, decoratif: unknown, alt: unknown, extra: Record<string, unknown> = {}) => ({
  rowKey: `${id}_fr`, id, blocId, ordre, role, langue: "fr", mediaNom: "x", fichier, largeur, hauteur, decoratif, alt, ...extra,
});

const HERO = 16;
const ORDI = ligne(5, HERO, 1, "principale", "/images/ordinateur-plateforme-efanamby.webp", 836, 927, false, "Un ordinateur portable affichant la plateforme e-Fanamby");
const BALLON = ligne(6, HERO, 2, "secondaire", "/images/ballon-etoiles.webp", 314, 314, false, "Un ballon de football étoilé");

const SECOURS: ImageSite = { src: "/images/ordinateur-plateforme-efanamby.webp", width: 836, height: 927, alt: "Texte du code" };

const avertissements = () => (warn.mock.calls as unknown[][]).map((c) => String(c[0]));
const ok = (content: unknown[]) =>
  new Response(JSON.stringify({ status: 200, message: "ok", returnCode: 1, data: { content, page: { totalPages: 1 } } }), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;
const saved = { url: process.env.EFANAMBY_API_URL, key: process.env.EFANAMBY_API_KEY };

/** L'API répond avec ces lignes (null = 404). */
function api(rows: unknown[] | null) {
  fetchMock.mockImplementation(async () => (rows === null ? new Response("{}", { status: 404 }) : ok(rows)));
}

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

describe("buildImages : les lignes de la vue", () => {
  it("garde le bloc, le rôle et la langue demandés, dans l'ordre", async () => {
    const { buildImages } = await load();
    const rows = [
      ligne(9, HERO, 3, "principale", "/images/b.webp", 10, 10, false, "B"),
      ORDI,
      BALLON,
      ligne(7, 99, 1, "principale", "/images/autre-bloc.webp", 10, 10, false, "Autre bloc"),
      ligne(8, HERO, 1, "principale", "/images/en.webp", 10, 10, false, "English", { langue: "en" }),
    ];
    const principales = buildImages("fr", HERO, "principale", rows, SECOURS);
    expect(principales.images.map((i) => i.id)).toEqual([5, 9]);
    expect(principales.images[0].image).toEqual({ src: "/images/ordinateur-plateforme-efanamby.webp", width: 836, height: 927, alt: "Un ordinateur portable affichant la plateforme e-Fanamby" });
    expect(principales.refuses).toEqual([]);
    expect(buildImages("fr", HERO, "secondaire", rows, SECOURS).images.map((i) => i.id)).toEqual([6]);
  });

  it("à ordre égal, l'identifiant départage", async () => {
    const { buildImages } = await load();
    const rows = [ligne(12, HERO, 1, "principale", "/images/b.webp", 10, 10, false, "B"), ligne(11, HERO, 1, "principale", "/images/a.webp", 10, 10, false, "A")];
    expect(buildImages("fr", HERO, "principale", rows, SECOURS).images.map((i) => i.id)).toEqual([11, 12]);
  });

  it("une image décorative a un texte alternatif vide, quel que soit le texte relié", async () => {
    const { buildImages } = await load();
    const r = buildImages("fr", HERO, "principale", [ligne(1, HERO, 1, "principale", "/images/carnet.webp", 540, 460, true, "Un analyste prend des notes")], SECOURS);
    expect(r.images[0].image.alt).toBe("");
    expect(r.refuses).toEqual([]);
  });

  it("texte alternatif absent : celui du code pour la même image, vide (et signalé) pour une autre", async () => {
    const { buildImages } = await load();
    const meme = buildImages("fr", HERO, "principale", [ligne(1, HERO, 1, "principale", SECOURS.src, 836, 927, false, null)], SECOURS);
    expect(meme.images[0].image.alt).toBe("Texte du code");
    expect(meme.refuses).toEqual([]);
    const autre = buildImages("fr", HERO, "principale", [ligne(2, HERO, 1, "principale", "/images/autre.webp", 10, 10, false, "   ")], SECOURS);
    expect(autre.images[0].image.alt).toBe("");
    expect(autre.refuses).toHaveLength(1);
    expect(autre.refuses[0]).toContain("texte alternatif absent");
  });

  it("refuse un texte alternatif de plus de 300 caractères", async () => {
    const { buildImages } = await load();
    const r = buildImages("fr", HERO, "principale", [ligne(1, HERO, 1, "principale", "/images/a.webp", 10, 10, false, "x".repeat(301))], SECOURS);
    expect(r.images).toEqual([]);
    expect(r.refuses[0]).toContain("trop long");
  });

  it.each([
    ["adresse https", "https://exemple.org/a.webp"],
    ["autre dossier", "/uploads/a.webp"],
    ["sans dossier", "a.webp"],
    ["retour au dossier parent", "/images/../secret.webp"],
    ["sous-dossier", "/images/x/a.webp"],
    ["double barre", "//images/a.webp"],
    ["antislash", "/images/a\\b.webp"],
    ["espace", "/images/mon image.webp"],
    ["extension inconnue", "/images/a.exe"],
    ["sans extension", "/images/a"],
    ["script", "javascript:alert(1)"],
    ["requête", "/images/a.webp?x=1"],
    ["nom caché", "/images/.a.webp"],
    ["vide", ""],
    ["pas un texte", 12],
    ["trop long", "/images/" + "a".repeat(120) + ".webp"],
  ])("refuse un fichier : %s", async (_motif, fichier) => {
    const { buildImages } = await load();
    const r = buildImages("fr", HERO, "principale", [ligne(3, HERO, 1, "principale", fichier, 10, 10, false, "A")], SECOURS);
    expect(r.images).toEqual([]);
    expect(r.refuses).toHaveLength(1);
    expect(r.refuses[0]).toContain("fichier");
  });

  it.each([
    ["webp", "/images/a.webp"],
    ["png", "/images/a.png"],
    ["jpg", "/images/photo-1_v2.jpg"],
    ["jpeg", "/images/a.jpeg"],
    ["avif", "/images/a.avif"],
  ])("accepte un fichier %s du dossier /images/", async (_ext, fichier) => {
    const { buildImages } = await load();
    expect(buildImages("fr", HERO, "principale", [ligne(3, HERO, 1, "principale", fichier, 10, 10, false, "A")], SECOURS).images).toHaveLength(1);
  });

  it.each([
    ["largeur absente", null, 10],
    ["hauteur absente", 10, null],
    ["largeur nulle", 0, 10],
    ["hauteur négative", 10, -5],
    ["largeur décimale", 10.5, 10],
    ["largeur démesurée", 10_001, 10],
    ["largeur en texte", "10", 10],
  ])("refuse des dimensions invalides : %s", async (_motif, largeur, hauteur) => {
    const { buildImages } = await load();
    const r = buildImages("fr", HERO, "principale", [ligne(3, HERO, 1, "principale", "/images/a.webp", largeur, hauteur, false, "A")], SECOURS);
    expect(r.images).toEqual([]);
    expect(r.refuses[0]).toContain("largeur ou hauteur");
  });

  it("refuse une ligne sans identifiant entier ou sans ordre entier", async () => {
    const { buildImages } = await load();
    const r = buildImages("fr", HERO, "principale", [ligne(1.5, HERO, 1, "principale", "/images/a.webp", 10, 10, false, "A"), ligne(2, HERO, 1.2, "principale", "/images/a.webp", 10, 10, false, "A")], SECOURS);
    expect(r.images).toEqual([]);
    expect(r.refuses).toHaveLength(2);
  });

  it("ignore les lignes qui ne sont pas des objets", async () => {
    const { buildImages } = await load();
    expect(buildImages("fr", HERO, "principale", [null, "x", 3, undefined, ORDI], SECOURS).images.map((i) => i.id)).toEqual([5]);
  });
});

describe("getImage : l'image d'un emplacement", () => {
  it("sans bloc (absent, brouillon) : l'image du code, sans appeler l'API", async () => {
    const { getImage } = await load();
    expect(await getImage("fr", null, "principale", SECOURS)).toBe(SECOURS);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("API non configurée : l'image du code", async () => {
    delete process.env.EFANAMBY_API_URL;
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("l'image de la base : fichier, dimensions et texte alternatif", async () => {
    api([ORDI, BALLON]);
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toEqual({
      src: "/images/ordinateur-plateforme-efanamby.webp", width: 836, height: 927, alt: "Un ordinateur portable affichant la plateforme e-Fanamby",
    });
    expect((await getImage("fr", bloc(HERO), "secondaire", SECOURS)).src).toBe("/images/ballon-etoiles.webp");
  });

  it("une autre image choisie dans le back-office remplace celle du code", async () => {
    api([ligne(5, HERO, 1, "principale", "/images/nouvelle.webp", 1200, 800, false, "Une nouvelle photo")]);
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toEqual({ src: "/images/nouvelle.webp", width: 1200, height: 800, alt: "Une nouvelle photo" });
  });

  it("le lien a été supprimé : l'image du code", async () => {
    api([BALLON, ligne(7, 99, 1, "principale", "/images/autre.webp", 10, 10, false, "Autre")]);
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
  });

  it("aucune image dans la base (404) : l'image du code, un seul avertissement", async () => {
    api(null);
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
    expect(await getImage("fr", bloc(HERO), "secondaire", SECOURS)).toBe(SECOURS);
    expect(avertissements().filter((m) => m.includes("des images"))).toHaveLength(1);
  });

  it("API en erreur ou éteinte : l'image du code", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
    fetchMock.mockRejectedValue(new Error("connexion refusée"));
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
  });

  it("la clé refusée (401) : l'image du code, et le journal parle de la clé sans la dire", async () => {
    process.env.EFANAMBY_API_KEY = "cle-secrete-tres-longue-0123456789abcdef";
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
    expect(avertissements().join(" ")).toContain("EFANAMBY_API_KEY");
    expect(avertissements().join(" ")).not.toContain("cle-secrete");
  });

  it("toutes les lignes du bloc refusées : l'image du code, signalé une fois, sans écrire le fichier", async () => {
    api([ligne(5, HERO, 1, "principale", "https://exemple.org/pirate.webp", 836, 927, false, "X")]);
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toBe(SECOURS);
    const msgs = avertissements().filter((m) => m.includes("images du bloc"));
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toContain("5 (fichier");
    expect(msgs[0]).not.toContain("pirate");
  });

  it("une ligne refusée n'empêche pas la suivante d'être utilisée", async () => {
    api([ligne(5, HERO, 1, "principale", "/uploads/x.webp", 10, 10, false, "X"), ligne(6, HERO, 2, "principale", "/images/b.webp", 20, 30, false, "B")]);
    const { getImage } = await load();
    expect(await getImage("fr", bloc(HERO), "principale", SECOURS)).toEqual({ src: "/images/b.webp", width: 20, height: 30, alt: "B" });
  });

  it("demande les images de la langue de la page", async () => {
    api([ORDI]);
    const { getImage } = await load();
    await getImage("mg", bloc(HERO), "principale", SECOURS);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/vblocmedias/search");
    expect(JSON.parse(String(init.body))).toEqual({ langue: "mg" });
  });
});
