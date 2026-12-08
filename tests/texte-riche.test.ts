import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TexteRiche } from "@/components/ui/texte-riche";
import { MAX_TEXTE_RICHE, parseTexteRiche, type BlocTexte, type Inline } from "@/lib/texte-riche";

const html = (texte: string) => renderToStaticMarkup(createElement(TexteRiche, { texte }));

/** Tout le texte d'un arbre, sans la mise en forme : sert à vérifier qu'aucun caractère du texte ne se perd. */
function aplati(nodes: Inline[]): string {
  return nodes.map((n) => (n.t === "text" ? n.v : n.t === "br" ? "\n" : aplati(n.c))).join("");
}
const textes = (blocs: BlocTexte[]) => blocs.map((b) => ("items" in b ? b.items.map(aplati).join("|") : aplati(b.c)));

describe("parseTexteRiche : la structure", () => {
  it("un texte vide ou fait seulement de blancs ne donne rien", () => {
    expect(parseTexteRiche("")).toEqual([]);
    expect(parseTexteRiche("  \n\n \t \n")).toEqual([]);
  });

  it("titres : # et ## donnent un titre de partie, ### et plus un sous-titre", () => {
    const b = parseTexteRiche("# Un\n## Deux\n### Trois\n###### Six");
    expect(b.map((x) => x.t)).toEqual(["h2", "h2", "h3", "h3"]);
    expect(textes(b)).toEqual(["Un", "Deux", "Trois", "Six"]);
  });

  it("un # sans espace après lui n'est pas un titre", () => {
    expect(parseTexteRiche("#hashtag")).toEqual([{ t: "p", c: [{ t: "text", v: "#hashtag" }] }]);
  });

  it("paragraphes : une ligne vide sépare, un simple retour à la ligne reste un retour à la ligne", () => {
    const b = parseTexteRiche("Première ligne\nDeuxième ligne\n\nAutre paragraphe");
    expect(b.map((x) => x.t)).toEqual(["p", "p"]);
    expect(b[0]).toEqual({ t: "p", c: [{ t: "text", v: "Première ligne" }, { t: "br" }, { t: "text", v: "Deuxième ligne" }] });
  });

  it("listes à puces (- * +) et numérotées (1. 2) ), chacune d'un seul tenant", () => {
    const b = parseTexteRiche("- a\n* b\n+ c\n\n1. un\n2) deux\n3. trois");
    expect(b.map((x) => x.t)).toEqual(["ul", "ol"]);
    expect(textes(b)).toEqual(["a|b|c", "un|deux|trois"]);
  });

  it("une liste puis une liste numérotée sans ligne vide : deux listes", () => {
    expect(parseTexteRiche("- a\n1. b").map((x) => x.t)).toEqual(["ul", "ol"]);
  });

  it("un tiret collé au mot (« -x ») n'est pas une puce ; un nombre sans point non plus", () => {
    expect(parseTexteRiche("-x\n2024 est l'année").map((x) => x.t)).toEqual(["p"]);
  });

  it("les retours à la ligne Windows (\\r\\n) et Mac (\\r) valent \\n", () => {
    expect(textes(parseTexteRiche("## T\r\n\r\ntexte\r- a"))).toEqual(["T", "texte", "a"]);
  });

  it("l'espace insécable du français est conservée", () => {
    expect(textes(parseTexteRiche("Quoi ? Voilà !"))).toEqual(["Quoi ? Voilà !"]);
  });

  it("retire les caractères de contrôle et les marques d'inversion du sens de lecture, pas les lettres accentuées ni les emojis", () => {
    expect(textes(parseTexteRiche("a\u0000b\u0007c‮d⁦e é ✓ 😀"))).toEqual(["abcde é ✓ 😀"]);
  });
});

describe("parseTexteRiche : gras, italique, liens", () => {
  it("gras et italique", () => {
    expect(parseTexteRiche("un **gras** et un *italique*")[0]).toEqual({
      t: "p",
      c: [{ t: "text", v: "un " }, { t: "strong", c: [{ t: "text", v: "gras" }] }, { t: "text", v: " et un " }, { t: "em", c: [{ t: "text", v: "italique" }] }],
    });
  });

  it("gras et italique imbriqués", () => {
    const [p] = parseTexteRiche("**gras *et italique* ici**");
    expect(p).toEqual({ t: "p", c: [{ t: "strong", c: [{ t: "text", v: "gras " }, { t: "em", c: [{ t: "text", v: "et italique" }] }, { t: "text", v: " ici" }] }] });
  });

  it("une étoile sans fermeture, ou entourée d'espaces, reste une étoile", () => {
    expect(textes(parseTexteRiche("2 * 3 = 6 et **non fermé et *seule"))).toEqual(["2 * 3 = 6 et **non fermé et *seule"]);
  });

  it("liens https, http et mailto", () => {
    const [p] = parseTexteRiche("[a](https://exemple.mg/x?y=1) [b](http://exemple.mg) [c](mailto:contact@exemple.mg)");
    const liens = (p as { c: Inline[] }).c.filter((n) => n.t === "link").map((n) => (n as { href: string }).href);
    expect(liens).toEqual(["https://exemple.mg/x?y=1", "http://exemple.mg", "mailto:contact@exemple.mg"]);
  });

  it("le libellé d'un lien peut être en gras", () => {
    const [p] = parseTexteRiche("[**gras**](https://exemple.mg)");
    expect(p).toEqual({ t: "p", c: [{ t: "link", href: "https://exemple.mg", c: [{ t: "strong", c: [{ t: "text", v: "gras" }] }] }] });
  });

  it.each([
    ["javascript:alert(1)"],
    ["JaVaScRiPt:alert(1)"],
    ["  javascript:alert(1)"],
    ["data:text/html;base64,PHNjcmlwdD4="],
    ["vbscript:msgbox(1)"],
    ["ftp://exemple.mg"],
    ["file:///etc/passwd"],
    ["//exemple.mg"],
    ["/relatif"],
    ["https://exemple.mg avec espace"],
    [""],
  ])("un lien d'adresse « %s » est remplacé par son seul texte", (adresse) => {
    const [p] = parseTexteRiche(`[clic](${adresse})`);
    expect(JSON.stringify(p)).not.toContain('"link"');
    expect(textes([p])).toEqual(["clic"]);
  });

  it("une adresse peut contenir des parenthèses par paires (par exemple une page de Wikipédia)", () => {
    const [p] = parseTexteRiche("voir [Madagascar](https://fr.wikipedia.org/wiki/Madagascar_(pays)) pour plus.");
    expect(p).toEqual({
      t: "p",
      c: [{ t: "text", v: "voir " }, { t: "link", href: "https://fr.wikipedia.org/wiki/Madagascar_(pays)", c: [{ t: "text", v: "Madagascar" }] }, { t: "text", v: " pour plus." }],
    });
  });

  it("une adresse trop longue (plus de 2 000 caractères) n'est pas un lien", () => {
    const [p] = parseTexteRiche(`[long](https://exemple.mg/${"a".repeat(2100)})`);
    expect(JSON.stringify(p)).not.toContain('"link"');
  });

  it("les caractères échappés s'écrivent tels quels", () => {
    expect(textes(parseTexteRiche("\\*pas italique\\* \\[pas lien\\](https://x.mg) 1\\. \\# \\\\"))).toEqual(["*pas italique* [pas lien](https://x.mg) 1\\. # \\"]);
  });

  it("un lien dans un lien : seul le lien extérieur compte", () => {
    const [p] = parseTexteRiche("[a [b](https://interieur.mg)](https://exterieur.mg)");
    const json = JSON.stringify(p);
    expect(json.match(/"link"/g)?.length).toBe(1);
  });

  it("des crochets sans parenthèses restent du texte", () => {
    expect(textes(parseTexteRiche("[note] et [autre"))).toEqual(["[note] et [autre"]);
  });
});

describe("parseTexteRiche : textes hostiles", () => {
  const hostiles = [
    "<script>alert(1)</script>",
    '<img src=x onerror="alert(1)">',
    "<iframe src='https://mal.example'></iframe>",
    "<a href=\"javascript:alert(1)\">x</a>",
    "&lt;b&gt; &#60;script&#62;",
    "<!-- commentaire --><style>*{display:none}</style>",
    "{{constructor.constructor('alert(1)')()}} ${process.env.SECRET} %s",
  ];

  it.each(hostiles.map((h) => [h]))("« %s » est affiché comme du texte, jamais comme du HTML", (h) => {
    const sortie = html(h);
    expect(sortie).not.toMatch(/<(script|img|iframe|style|a )/);
    expect(sortie).not.toContain("<!--");
    if (h.includes("<")) expect(sortie).toContain("&lt;");
  });

  it("le HTML d'un lien piégé n'ajoute aucun lien", () => {
    expect(html('<a href="javascript:alert(1)">x</a>')).not.toMatch(/<a[\s>]/);
  });

  it("une adresse dangereuse dans un lien n'apparaît jamais dans la page en tant que lien", () => {
    const sortie = html("[a](javascript:alert(1)) [b](data:text/html,x) [c](https://ok.mg)");
    expect(sortie).not.toMatch(/href="(javascript|data):/i);
    expect(sortie).toContain('href="https://ok.mg"');
    expect(sortie).toContain('target="_blank"');
    expect(sortie).toContain('rel="noopener noreferrer"');
  });

  it("un lien mailto n'ouvre pas de nouvel onglet", () => {
    const sortie = html("[écrire](mailto:contact@exemple.mg)");
    expect(sortie).toContain('href="mailto:contact@exemple.mg"');
    expect(sortie).not.toContain("target=");
  });

  it("une adresse avec des guillemets ne peut pas sortir de l'attribut", () => {
    const sortie = html('[x](https://ok.mg/"onmouseover="alert(1))');
    expect(sortie).not.toMatch(/[\s"]onmouseover=/);
    expect(sortie).not.toMatch(/<a[\s>]/);
  });

  it("la fonction ne lève jamais d'erreur, quel que soit le texte", () => {
    const bizarres = ["\u0000", "\\", "[", "](", "[]()", "[](", "**", "*", "***", "****", "* * *", "#", "- ", "1.", "\\\\\\", "[[[[]]]]((()))", "😀".repeat(10)];
    for (const t of bizarres) expect(() => parseTexteRiche(t)).not.toThrow();
  });

  it("l'imbrication est limitée : 5 000 niveaux de ** ne font ni erreur ni attente", () => {
    const t = "**a ".repeat(5000) + "b" + " a**".repeat(5000);
    const debut = Date.now();
    expect(() => parseTexteRiche(t)).not.toThrow();
    expect(Date.now() - debut).toBeLessThan(2000);
  });

  it("le temps reste proportionnel à la taille : 100 000 caractères piégés en moins de 2 secondes", () => {
    const pieges = [
      "[".repeat(MAX_TEXTE_RICHE),
      "*".repeat(MAX_TEXTE_RICHE),
      "**a ".repeat(MAX_TEXTE_RICHE / 4),
      "*a ".repeat(MAX_TEXTE_RICHE / 3),
      "[a](".repeat(MAX_TEXTE_RICHE / 4),
      "[a]".repeat(MAX_TEXTE_RICHE / 3),
      "[a".repeat(MAX_TEXTE_RICHE / 2),
      "\\".repeat(MAX_TEXTE_RICHE),
      "- ".repeat(MAX_TEXTE_RICHE / 2),
      "- a\n".repeat(MAX_TEXTE_RICHE / 4),
      "#".repeat(MAX_TEXTE_RICHE),
      "[a](https://x.mg) *".repeat(MAX_TEXTE_RICHE / 18),
      "[a](((".repeat(MAX_TEXTE_RICHE / 6),
      "[a](" + "(".repeat(MAX_TEXTE_RICHE),
    ];
    for (const p of pieges) {
      const debut = Date.now();
      parseTexteRiche(p);
      expect(Date.now() - debut).toBeLessThan(2000);
    }
  });
});

describe("TexteRiche : le résultat affiché", () => {
  it("un texte juridique type donne titres, paragraphes, listes et liens", () => {
    const sortie = html("## 1. Éditeur\n\nLe site est édité par **e-Fanamby**.\n\n- adresse : Antananarivo\n- e-mail : [contact](mailto:contact@exemple.mg)\n\n### Hébergeur\n\n1. un\n2. deux");
    expect(sortie).toContain("<h2");
    expect(sortie).toContain("<h3");
    expect(sortie).toContain("<strong>e-Fanamby</strong>");
    expect(sortie).toContain("<ul");
    expect(sortie).toContain("<ol");
    expect(sortie.match(/<li>/g)?.length).toBe(4);
  });

  it("rend rien (null) pour un texte vide", () => {
    expect(html("")).toBe("");
    expect(html(" \n ")).toBe("");
  });

  it("n'utilise jamais dangerouslySetInnerHTML (le texte ne peut qu'être échappé)", () => {
    expect(html("a & b < c > d")).toContain("a &amp; b &lt; c &gt; d");
  });
});
