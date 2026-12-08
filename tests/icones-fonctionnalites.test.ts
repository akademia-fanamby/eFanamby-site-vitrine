import { describe, expect, it } from "vitest";
import { NOMS_ICONES, choisirIcone } from "@/lib/icones-fonctionnalites";

describe("choisirIcone : l'icône d'une carte de la page Fonctionnalités", () => {
  it("les neuf noms de la maquette, dans l'ordre des neuf cartes d'origine", () => {
    expect(NOMS_ICONES).toEqual(["translate", "dashboard", "matches", "stats", "player", "multi", "tactical", "report", "players"]);
  });

  it("un nom connu est suivi, quelle que soit la position de la carte", () => {
    expect(choisirIcone("report", 0)).toBe("report");
    expect(choisirIcone("translate", 8)).toBe("translate");
  });

  it("nom absent : l'icône de la position", () => {
    expect(choisirIcone(null, 0)).toBe("translate");
    expect(choisirIcone(undefined, 3)).toBe("stats");
    expect(choisirIcone("", 8)).toBe("players");
  });

  it("nom inconnu ou faute de frappe : l'icône de la position, jamais une erreur", () => {
    expect(choisirIcone("Stats", 1)).toBe("dashboard");
    expect(choisirIcone("football", 2)).toBe("matches");
  });

  it("les noms de l'objet JavaScript (constructor, toString, __proto__) ne sont pas des icônes : la position décide", () => {
    for (const n of ["constructor", "toString", "__proto__", "hasOwnProperty", "length", "map"]) expect(NOMS_ICONES).toContain(choisirIcone(n, 4));
    expect(choisirIcone("constructor", 4)).toBe("player");
    expect(choisirIcone("__proto__", 5)).toBe("multi");
  });

  it("au-delà de la neuvième carte, on reprend la liste depuis le début", () => {
    expect(choisirIcone(null, 9)).toBe("translate");
    expect(choisirIcone(null, 10)).toBe("dashboard");
    expect(choisirIcone(null, 27)).toBe("translate");
  });

  it("une position impossible (négative, décimale, NaN) donne la première icône", () => {
    expect(choisirIcone(null, -1)).toBe("translate");
    expect(choisirIcone(null, 2.5)).toBe("translate");
    expect(choisirIcone(null, Number.NaN)).toBe("translate");
  });
});
