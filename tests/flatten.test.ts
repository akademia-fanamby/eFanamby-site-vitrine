import { describe, expect, it } from "vitest";
import { fr } from "@/i18n/messages/fr";
import { en } from "@/i18n/messages/en";
import { mg } from "@/i18n/messages/mg";
import { es } from "@/i18n/messages/es";
import { applyMessageOverlay } from "@/i18n/overlay";
import { planKeys, readKey } from "@/i18n/flatten";

const dicts = { fr, en, mg, es } as const;

describe("planKeys : règles sur un petit dictionnaire", () => {
  const src = {
    nav: { home: "Accueil", empty: "" },
    title: ["Les données", "entrent en jeu."],
    cards: ["Deux\nlignes", "Autre"],
    pricing: { tableHeads: ["A", "B"], rows: [{ cells: ["Texte", "yes", "no", "yes:Compétition"] }] },
    faq: [{ q: "Question ?", a: null as string | null }],
  };

  it("un texte = une clé ; une liste de lignes = une seule clé ; le reste par élément", () => {
    const { keys } = planKeys(src);
    expect(keys.map((k) => [k.chemin, k.lines])).toEqual([
      ["nav.home", false],
      ["title", true],
      ["cards.0", false],
      ["cards.1", false],
      ["pricing.tableHeads.0", false],
      ["pricing.tableHeads.1", false],
      ["pricing.rows.0.cells.0", false],
      ["faq.0.q", false],
    ]);
  });

  it("ne garde ni les codes du tableau, ni les null, ni les textes vides", () => {
    const { skipped } = planKeys(src);
    expect(skipped.map((s) => s.chemin).sort()).toEqual(["faq.0.a", "nav.empty", "pricing.rows.0.cells.1", "pricing.rows.0.cells.2", "pricing.rows.0.cells.3"]);
  });

  it("une liste n'est une seule clé que si elle l'est dans toutes les langues", () => {
    const other = { ...src, title: ["Les données entrent", "en\njeu."] };
    expect(planKeys(src, [other]).keys.map((k) => k.chemin)).toContain("title.0");
    expect(planKeys(src, [src]).keys.map((k) => k.chemin)).toContain("title");
  });

  it("readKey rejoint une liste de lignes avec un retour à la ligne", () => {
    expect(readKey(src, { chemin: "title", lines: true })).toBe("Les données\nentrent en jeu.");
    expect(readKey(src, { chemin: "nav.home", lines: false })).toBe("Accueil");
    expect(readKey(src, { chemin: "nav.inconnu", lines: false })).toBeUndefined();
  });
});

describe("dictionnaires réels : le contrat avec overlay.ts", () => {
  const { keys, skipped } = planKeys(fr, [en, mg, es]);

  it("les clés sont uniques et aucune n'est contenue dans une autre", () => {
    const chemins = keys.map((k) => k.chemin);
    expect(new Set(chemins).size).toBe(chemins.length);
    for (const a of chemins) for (const b of chemins) if (a !== b) expect(b.startsWith(a + ".")).toBe(false);
  });

  it("seules des valeurs techniques du tableau et aucune réponse à rédiger sont laissées de côté", () => {
    expect(skipped.length).toBeGreaterThan(0);
    for (const s of skipped) {
      expect(s.raison).toBe("valeur technique du tableau");
      expect(s.chemin).toMatch(/^pricing\.rows\.\d+\.cells\.\d+$/);
    }
  });

  for (const [locale, dict] of Object.entries(dicts)) {
    it(`${locale} : chaque clé a un texte, et l'API le renverrait tel quel (aucun texte ne change)`, () => {
      const entries = keys.map((k) => {
        const valeur = readKey(dict, k);
        expect(valeur, `${locale} ${k.chemin}`).toBeTypeOf("string");
        expect((valeur as string).trim(), `${locale} ${k.chemin}`).not.toBe("");
        return { chemin: k.chemin, valeur: valeur as string };
      });
      const r = applyMessageOverlay(dict, entries);
      expect(r.ignored).toEqual([]);
      expect(r.applied).toBe(keys.length);
      expect(r.messages).toEqual(dict);
    });
  }

  it("le test de rejet : une ligne de plus dans une liste est ignorée par overlay.ts, le fichier reste", () => {
    const k = keys.find((x) => x.lines)!;
    const r = applyMessageOverlay(fr, [{ chemin: k.chemin, valeur: readKey(fr, k) + "\nLigne en trop" }]);
    expect(r.applied).toBe(0);
    expect(r.ignored).toEqual([k.chemin]);
  });
});
