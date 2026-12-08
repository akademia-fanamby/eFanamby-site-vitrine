import { describe, expect, it } from "vitest";
import { choisirFondCas, choisirIconeCas, FONDS_CAS, NOMS_ICONES_CAS } from "@/lib/icones-cas";

describe("choisirIconeCas : l'icône d'un cas", () => {
  it("les quatre noms de la maquette, dans l'ordre des quatre cas d'origine", () => {
    expect([...NOMS_ICONES_CAS]).toEqual(["ball", "trophy", "run", "swap"]);
  });

  it("un nom connu donne son icône, quelle que soit la position", () => {
    expect(choisirIconeCas("swap", 0)).toBe("swap");
    expect(choisirIconeCas("ball", 3)).toBe("ball");
  });

  it("sans nom (null, undefined, vide) : l'icône de la position", () => {
    expect([0, 1, 2, 3].map((i) => choisirIconeCas(null, i))).toEqual(["ball", "trophy", "run", "swap"]);
    expect(choisirIconeCas(undefined, 1)).toBe("trophy");
    expect(choisirIconeCas("", 2)).toBe("run");
  });

  it("un nom inconnu, mal écrit ou piégé : l'icône de la position, sans erreur", () => {
    for (const nom of ["football", "Ball", " ball", "<b>", "../etc", "constructor", "__proto__", "toString"]) {
      expect(choisirIconeCas(nom, 1)).toBe("trophy");
    }
  });

  it("au-delà du quatrième cas, on reprend depuis le début ; une position invalide vaut la première", () => {
    expect(choisirIconeCas(null, 4)).toBe("ball");
    expect(choisirIconeCas(null, 6)).toBe("run");
    for (const i of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(choisirIconeCas(null, i)).toBe("ball");
  });
});

describe("choisirFondCas : le fond d'un cas", () => {
  it("les deux fonds : sombre et clair", () => {
    expect([...FONDS_CAS]).toEqual(["sombre", "clair"]);
  });

  it("un style connu donne son fond, quelle que soit la position", () => {
    expect(choisirFondCas("clair", 0)).toBe("clair");
    expect(choisirFondCas("sombre", 1)).toBe("sombre");
  });

  it("sans style : le fond de la position (sombre, clair, clair, sombre)", () => {
    expect([0, 1, 2, 3].map((i) => choisirFondCas(null, i))).toEqual(["sombre", "clair", "clair", "sombre"]);
    expect(choisirFondCas(undefined, 0)).toBe("sombre");
  });

  it("un style qui n'est pas un fond de cas (violet, contour), inconnu ou piégé : le fond de la position", () => {
    for (const style of ["violet", "contour", "Sombre", "noir", "<b>", "constructor", "__proto__"]) {
      expect(choisirFondCas(style, 1)).toBe("clair");
      expect(choisirFondCas(style, 3)).toBe("sombre");
    }
  });

  it("au-delà du quatrième cas, on reprend depuis le début ; une position invalide vaut la première", () => {
    expect(choisirFondCas(null, 5)).toBe("clair");
    for (const i of [-3, 0.5, Number.NaN]) expect(choisirFondCas(null, i)).toBe("sombre");
  });
});
