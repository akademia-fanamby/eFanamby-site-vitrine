import { describe, expect, it } from "vitest";
import { fr } from "@/i18n/messages/fr";
import { applyMessageOverlay } from "@/i18n/overlay";

// Petit dictionnaire de la même forme que le vrai : textes, listes de textes, listes d'objets, réponse « null ».
const base = {
  nav: { features: "Fonctionnalités", pricing: "Tarifs" },
  home: { heroTitle: ["Les données", "entrent en jeu."], heroText: "Texte d'origine" },
  pricing: {
    plans: [{ tag: "Club", price: "150.000 Ar" }, { tag: "Médias", price: "300.000 Ar" }],
    faq: [{ q: "Question ?", a: null as string | null }],
    rows: [{ cells: ["a", "b", "c"] }],
  },
};

const e = (chemin: string, valeur: string | null) => ({ chemin, valeur });

describe("applyMessageOverlay : ce qui est remplacé", () => {
  it("un texte simple", () => {
    const r = applyMessageOverlay(base, [e("nav.features", "Fonctions")]);
    expect(r.messages.nav.features).toBe("Fonctions");
    expect(r.messages.nav.pricing).toBe("Tarifs");
    expect(r).toMatchObject({ applied: 1, ignored: [] });
  });

  it("un élément de liste, par son numéro", () => {
    const r = applyMessageOverlay(base, [e("pricing.plans.1.tag", "Médias+"), e("pricing.rows.0.cells.2", "z")]);
    expect(r.messages.pricing.plans[1].tag).toBe("Médias+");
    expect(r.messages.pricing.plans[0].tag).toBe("Club");
    expect(r.messages.pricing.rows[0].cells).toEqual(["a", "b", "z"]);
    expect(r.applied).toBe(2);
  });

  it("une liste de simples textes portée par une clé, une ligne par élément", () => {
    const r = applyMessageOverlay(base, [e("home.heroTitle", "Le jeu\nchange.")]);
    expect(r.messages.home.heroTitle).toEqual(["Le jeu", "change."]);
  });

  it("accepte les fins de ligne Windows (\\r\\n)", () => {
    const r = applyMessageOverlay(base, [e("home.heroTitle", "Le jeu\r\nchange.")]);
    expect(r.messages.home.heroTitle).toEqual(["Le jeu", "change."]);
  });

  it("une réponse encore à rédiger (null) reçoit son texte", () => {
    const r = applyMessageOverlay(base, [e("pricing.faq.0.a", "Voici la réponse.")]);
    expect(r.messages.pricing.faq[0].a).toBe("Voici la réponse.");
  });

  it("ne modifie jamais le dictionnaire d'origine", () => {
    const copy = structuredClone(base);
    applyMessageOverlay(base, [e("nav.features", "X"), e("home.heroTitle", "A\nB")]);
    expect(base).toEqual(copy);
  });
});

describe("applyMessageOverlay : ce qui est ignoré (le texte du fichier reste)", () => {
  const unchanged = (chemin: string, valeur: string | null) => {
    const r = applyMessageOverlay(base, [e(chemin, valeur)]);
    expect(r.messages).toEqual(base);
    expect(r).toMatchObject({ applied: 0, ignored: [chemin] });
  };

  it("une clé inconnue", () => {
    unchanged("nav.inconnue", "X");
    unchanged("nope.features", "X");
    unchanged("pricing.plans.5.tag", "X");
    unchanged("pricing.plans.x.tag", "X");
  });

  it("une valeur vide ou absente", () => {
    unchanged("nav.features", "");
    unchanged("nav.features", "   ");
    unchanged("nav.features", null);
  });

  it("une forme différente : texte sur un objet, ou liste de longueur différente", () => {
    unchanged("nav", "X");
    unchanged("pricing.plans.0", "X");
    unchanged("home.heroTitle", "Une seule ligne");
    unchanged("home.heroTitle", "A\nB\nC");
    unchanged("home.heroTitle", "A\n");
    unchanged("pricing.plans", "X");
  });

  it("une clé qui tente d'atteindre le prototype", () => {
    unchanged("__proto__.polluted", "X");
    unchanged("constructor.prototype.polluted", "X");
    unchanged("nav.__proto__", "X");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("une clé vide", () => {
    unchanged("", "X");
  });
});

describe("applyMessageOverlay : avec le vrai dictionnaire français", () => {
  it("remplace des clés réelles et ne touche à rien d'autre", () => {
    const r = applyMessageOverlay(fr, [
      { chemin: "nav.features", valeur: "Fonctions (API)" },
      { chemin: "home.heroTitle", valeur: "Ligne un\nLigne deux" },
      { chemin: "pricing.plans.0.tag", valeur: "Étiquette API" },
    ]);
    expect(r.applied).toBe(3);
    expect(r.messages.nav.features).toBe("Fonctions (API)");
    expect(r.messages.home.heroTitle).toEqual(["Ligne un", "Ligne deux"]);
    expect(r.messages.pricing.plans[0].tag).toBe("Étiquette API");
    expect(r.messages.pricing.plans[1]).toEqual(fr.pricing.plans[1]);
    expect(r.messages.meta).toEqual(fr.meta);
  });
});
