import { describe, expect, it } from "vitest";
import { IMG } from "@/lib/images";
import { choisirPhotoPublic, NOMS_PHOTOS_PUBLICS } from "@/lib/photos-publics";

describe("choisirPhotoPublic : la photo d'un public", () => {
  it("les trois noms de la maquette, dans l'ordre des trois publics d'origine", () => {
    expect([...NOMS_PHOTOS_PUBLICS]).toEqual(["club", "media", "federation"]);
  });

  it("chaque nom désigne sa photo (et la clé de son texte alternatif), quelle que soit la position", () => {
    expect(choisirPhotoPublic("club", 2)).toBe("audienceClub");
    expect(choisirPhotoPublic("media", 0)).toBe("audienceMedia");
    expect(choisirPhotoPublic("federation", 1)).toBe("audienceFederation");
  });

  it("les clés rendues sont bien des images du site", () => {
    for (const nom of NOMS_PHOTOS_PUBLICS) expect(IMG[choisirPhotoPublic(nom, 0)].src).toMatch(/^\/images\/.+\.webp$/);
  });

  it("sans nom (null, undefined, vide) : la photo de la position", () => {
    expect([0, 1, 2].map((i) => choisirPhotoPublic(null, i))).toEqual(["audienceClub", "audienceMedia", "audienceFederation"]);
    expect(choisirPhotoPublic(undefined, 1)).toBe("audienceMedia");
    expect(choisirPhotoPublic("", 2)).toBe("audienceFederation");
  });

  it("un nom inconnu, mal écrit ou piégé : la photo de la position, sans erreur", () => {
    for (const nom of ["stade", "Club", " club", "<b>", "../etc", "constructor", "__proto__", "toString"]) {
      expect(choisirPhotoPublic(nom, 1)).toBe("audienceMedia");
    }
  });

  it("au-delà du troisième public, on reprend depuis le début ; une position invalide vaut la première", () => {
    expect(choisirPhotoPublic(null, 3)).toBe("audienceClub");
    expect(choisirPhotoPublic(null, 5)).toBe("audienceFederation");
    for (const i of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(choisirPhotoPublic(null, i)).toBe("audienceClub");
  });

  it("deux publics peuvent porter la même photo (choix de celui qui édite) : chacun reçoit celle qu'il désigne", () => {
    expect([choisirPhotoPublic("club", 0), choisirPhotoPublic("club", 1)]).toEqual(["audienceClub", "audienceClub"]);
  });
});
