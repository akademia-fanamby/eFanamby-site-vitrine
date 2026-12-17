import { describe, expect, it } from "vitest";
import { dimension, estCheminAccepte, estCheminEnvoye, lirePartage, NOM_FICHIER_ENVOYE, typeDuFichierEnvoye } from "@/lib/medias";

const BON = "photo_equipe-3f9a1c0d2b7e.webp";

describe("le nom d'un fichier envoyé (la même forme que l'API)", () => {
  it("accepte nom en minuscules, chiffres et « _ », 12 caractères hexadécimaux, extension webp, png ou jpg", () => {
    for (const nom of [BON, "a-000000000000.png", "x_1-abcdef012345.jpg", `${"a".repeat(40)}-0123456789ab.webp`]) {
      expect(NOM_FICHIER_ENVOYE.test(nom), nom).toBe(true);
    }
  });

  it("refuse tout le reste : majuscules, tiret dans le nom, empreinte trop courte ou trop longue, extension inconnue, chemin, nul", () => {
    for (const nom of [
      "Photo-3f9a1c0d2b7e.webp",
      "photo-equipe-3f9a1c0d2b7e.webp",
      "photo-3F9A1C0D2B7E.webp",
      "photo-3f9a1c0d2b7.webp",
      "photo-3f9a1c0d2b7ef.webp",
      "photo-3f9a1c0d2b7e.gif",
      "photo-3f9a1c0d2b7e.jpeg",
      "photo-3f9a1c0d2b7e.svg",
      "photo-3f9a1c0d2b7e.webp.html",
      "../photo-3f9a1c0d2b7e.webp",
      "a/photo-3f9a1c0d2b7e.webp",
      "photo-3f9a1c0d2b7e.webp\n",
      `${"a".repeat(41)}-0123456789ab.webp`,
      "-3f9a1c0d2b7e.webp",
      "",
    ]) {
      expect(NOM_FICHIER_ENVOYE.test(nom), JSON.stringify(nom)).toBe(false);
    }
  });
});

describe("estCheminEnvoye et estCheminAccepte", () => {
  it("un chemin « /medias/ » exact est une image envoyée", () => {
    expect(estCheminEnvoye(`/medias/${BON}`)).toBe(true);
    expect(estCheminAccepte(`/medias/${BON}`)).toBe(true);
  });

  it("les formes piégées ne sont ni envoyées ni acceptées", () => {
    for (const chemin of [BON, `/medias/${BON}/`, `/medias//${BON}`, `/medias/../images/${BON}`, `//medias/${BON}`, `http://x.test/medias/${BON}`, `/media/${BON}`, "/medias/", "/medias/x.webp", `/Medias/${BON}`, 12, null, undefined, {}]) {
      expect(estCheminEnvoye(chemin), JSON.stringify(chemin)).toBe(false);
      expect(estCheminAccepte(chemin), JSON.stringify(chemin)).toBe(false);
    }
  });

  it("les fichiers du dossier public/images restent acceptés, mais ne sont pas des images envoyées", () => {
    for (const chemin of ["/images/ballon-etoiles.webp", "/images/a.png", "/images/maillot_2026.JPG".toLowerCase(), "/images/photo.avif"]) {
      expect(estCheminAccepte(chemin), chemin).toBe(true);
      expect(estCheminEnvoye(chemin), chemin).toBe(false);
    }
    for (const chemin of ["/images/", "/images/../secret.webp", "/images/.cache.webp", "/images/a b.webp", "https://x.test/images/a.webp", "/images/a.svg", "images/a.webp"]) {
      expect(estCheminAccepte(chemin), chemin).toBe(false);
    }
  });
});

describe("typeDuFichierEnvoye : d'après l'extension, jamais d'après ce que dit l'API", () => {
  it("webp, png, jpg", () => {
    expect(typeDuFichierEnvoye("a-000000000000.webp")).toBe("image/webp");
    expect(typeDuFichierEnvoye("a-000000000000.png")).toBe("image/png");
    expect(typeDuFichierEnvoye("a-000000000000.jpg")).toBe("image/jpeg");
  });
});

describe("dimension", () => {
  it("entier strictement positif, au plus 10 000", () => {
    expect(dimension(1)).toBe(1);
    expect(dimension(10_000)).toBe(10_000);
    for (const v of [0, -1, 10_001, 1.5, NaN, Infinity, "12", null, undefined]) expect(dimension(v), String(v)).toBeNull();
  });
});

describe("lirePartage : l'image de partage d'une ligne de v_page", () => {
  it("une image envoyée utilisable", () => {
    expect(lirePartage({ partageFichier: `/medias/${BON}`, partageLargeur: 1200, partageHauteur: 630 })).toEqual({ src: `/medias/${BON}`, width: 1200, height: 630 });
  });

  it("une photo du site utilisable (l'Accueil a aujourd'hui « jersey »)", () => {
    expect(lirePartage({ partageFichier: "/images/maillot-academie-fanamby.webp", partageLargeur: 1704, partageHauteur: 581 })).toEqual({ src: "/images/maillot-academie-fanamby.webp", width: 1704, height: 581 });
  });

  it("aucune image choisie : null (la base donne null)", () => {
    expect(lirePartage({ partageFichier: null, partageLargeur: null, partageHauteur: null })).toBeNull();
    expect(lirePartage({})).toBeNull();
  });

  it("chemin ou dimensions refusés : null, jamais une valeur à moitié bonne", () => {
    expect(lirePartage({ partageFichier: "https://x.test/a.webp", partageLargeur: 1200, partageHauteur: 630 })).toBeNull();
    expect(lirePartage({ partageFichier: `/medias/${BON}`, partageLargeur: 0, partageHauteur: 630 })).toBeNull();
    expect(lirePartage({ partageFichier: `/medias/${BON}`, partageLargeur: 1200, partageHauteur: "630" })).toBeNull();
    expect(lirePartage({ partageFichier: `/medias/${BON}`, partageLargeur: 1200 })).toBeNull();
  });
});
