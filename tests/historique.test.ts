import { describe, expect, it } from "vitest";
import { ligneHistorique, lireHistorique, type Historique } from "@/lib/historique";

const reponse = (data: unknown) => ({ status: 201, message: "Demande enregistrée", returnCode: 1, data });
const complet = { total: 3, parType: { contact: 1, demo: 2, essai: 0 }, dernierType: "demo", derniereDate: "2026-12-10" };

describe("lireHistorique : lire la réponse de l'API (R4)", () => {
  it("lit un historique complet", () => {
    expect(lireHistorique(reponse(complet))).toEqual(complet);
  });

  it("lit une première demande (total 0, ni dernier type ni date, ou champs absents)", () => {
    const premiere = { total: 0, parType: { contact: 0, demo: 0, essai: 0 }, dernierType: null, derniereDate: null };
    expect(lireHistorique(reponse(premiere))).toEqual(premiere);
    expect(lireHistorique(reponse({ total: 0, parType: { contact: 0 } }))).toEqual({ total: 0, parType: { contact: 0 }, dernierType: null, derniereDate: null });
  });

  it("garde un type ajouté plus tard à la base", () => {
    expect(lireHistorique(reponse({ ...complet, parType: { ...complet.parType, atelier: 4 } }))?.parType.atelier).toBe(4);
  });

  it("ancienne API (data: null), corps absent, ou autre chose qu'un objet : pas d'historique", () => {
    for (const corps of [reponse(null), reponse(undefined), reponse("texte"), reponse(7), reponse([]), null, undefined, "x", 12, {}]) {
      expect(lireHistorique(corps)).toBeUndefined();
    }
  });

  it("une forme inattendue ne donne jamais un chiffre faux : pas d'historique", () => {
    const mauvais = [
      { ...complet, total: "3" },
      { ...complet, total: -1 },
      { ...complet, total: 1.5 },
      { ...complet, total: null },
      { ...complet, parType: null },
      { ...complet, parType: [] },
      { ...complet, parType: { demo: "2" } },
      { ...complet, parType: { demo: -2 } },
      { total: 3 },
    ];
    for (const data of mauvais) expect(lireHistorique(reponse(data)), JSON.stringify(data)).toBeUndefined();
  });

  it("ignore une date ou un type mal formés sans rejeter le reste", () => {
    expect(lireHistorique(reponse({ ...complet, derniereDate: "10/12/2026" }))?.derniereDate).toBeNull();
    expect(lireHistorique(reponse({ ...complet, derniereDate: "2026-12-10T10:00:00" }))?.derniereDate).toBeNull();
    expect(lireHistorique(reponse({ ...complet, dernierType: "" }))?.dernierType).toBeNull();
    expect(lireHistorique(reponse({ ...complet, dernierType: 5 }))?.dernierType).toBeNull();
    expect(lireHistorique(reponse({ ...complet, derniereDate: "10/12/2026" }))?.total).toBe(3);
  });
});

describe("ligneHistorique : la phrase en tête du mail à l'équipe (R4)", () => {
  const h = (surcharge: Partial<Historique>): Historique => ({ ...complet, ...surcharge });

  it("première demande", () => {
    expect(ligneHistorique(h({ total: 0, parType: { contact: 0, demo: 0, essai: 0 }, dernierType: null, derniereDate: null }))).toBe(
      "Historique de cette adresse : première demande.",
    );
  });

  it("plusieurs demandes : nombre, détail par type, dernière demande avec sa date en français", () => {
    expect(ligneHistorique(h({}))).toBe("Historique de cette adresse : 3 demandes déjà reçues (2 démos, 1 message Contact). Dernière : démo, le 10/12/2026.");
  });

  it("une seule demande : singulier partout", () => {
    expect(ligneHistorique(h({ total: 1, parType: { contact: 0, demo: 1, essai: 0 }, dernierType: "demo", derniereDate: "2026-12-01" }))).toBe(
      "Historique de cette adresse : 1 demande déjà reçue (1 démo). Dernière : démo, le 01/12/2026.",
    );
    expect(ligneHistorique(h({ total: 1, parType: { contact: 1, demo: 0, essai: 0 }, dernierType: "contact", derniereDate: "2026-11-05" }))).toContain("(1 message Contact)");
    expect(ligneHistorique(h({ total: 1, parType: { contact: 0, demo: 0, essai: 1 }, dernierType: "essai", derniereDate: "2026-11-05" }))).toContain("(1 essai gratuit). Dernière : essai gratuit,");
  });

  it("ordre fixe : essais, démos, messages Contact ; les types à 0 ne sont pas écrits", () => {
    const ligne = ligneHistorique(h({ total: 6, parType: { contact: 3, demo: 2, essai: 1 } }));
    expect(ligne).toContain("(1 essai gratuit, 2 démos, 3 messages Contact)");
    expect(ligneHistorique(h({ total: 2, parType: { contact: 0, demo: 2, essai: 0 } }))).not.toContain("Contact");
  });

  it("un type ajouté plus tard à la base s'écrit avec son code, après les types connus", () => {
    const ligne = ligneHistorique(h({ total: 5, parType: { atelier: 2, contact: 1, demo: 2, essai: 0 }, dernierType: "atelier" }));
    expect(ligne).toContain("(2 démos, 1 message Contact, 2 atelier)");
    expect(ligne).toContain("Dernière : atelier,");
  });

  it("sans dernier type ou sans date : pas de partie « Dernière »", () => {
    expect(ligneHistorique(h({ dernierType: null }))).not.toContain("Dernière");
    expect(ligneHistorique(h({ derniereDate: null }))).not.toContain("Dernière");
    expect(ligneHistorique(h({ dernierType: null }))).toBe("Historique de cette adresse : 3 demandes déjà reçues (2 démos, 1 message Contact).");
  });

  it("total sans détail (types tous à 0) : le nombre seul", () => {
    expect(ligneHistorique(h({ total: 2, parType: { contact: 0, demo: 0, essai: 0 }, dernierType: null, derniereDate: null }))).toBe(
      "Historique de cette adresse : 2 demandes déjà reçues.",
    );
  });

  it("indisponible", () => {
    expect(ligneHistorique("indisponible")).toBe("Historique de cette adresse : indisponible (le back-office n'a pas pu le calculer).");
  });

  it("une seule ligne, sans retour chariot (aucune donnée saisie par la personne n'y entre)", () => {
    for (const x of [h({}), "indisponible" as const, h({ total: 0 })]) expect(ligneHistorique(x)).not.toMatch(/[\r\n]/);
  });
});
