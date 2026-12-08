import { Fragment, type ReactNode } from "react";
import { parseTexteRiche, type BlocTexte, type Inline } from "@/lib/texte-riche";

// Affichage d'un « texte riche » (étape 10.4.1). Le texte est d'abord transformé en arbre par lib/texte-riche.ts, puis affiché par des
// éléments React : React échappe tout le texte, il n'y a donc JAMAIS de HTML brut injecté dans la page (pas de dangerouslySetInnerHTML).

function renderInline(nodes: Inline[]): ReactNode[] {
  return nodes.map((n, i) => {
    switch (n.t) {
      case "text":
        return <Fragment key={i}>{n.v}</Fragment>;
      case "br":
        return <br key={i} />;
      case "strong":
        return <strong key={i}>{renderInline(n.c)}</strong>;
      case "em":
        return <em key={i}>{renderInline(n.c)}</em>;
      case "link": {
        // Seuls https, http et mailto arrivent ici (contrôlés dans lib/texte-riche.ts). Un lien vers un autre site s'ouvre dans un nouvel onglet.
        const externe = /^https?:/i.test(n.href);
        return (
          <a key={i} href={n.href} {...(externe ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="text-violet underline underline-offset-4 hover:text-navy">
            {renderInline(n.c)}
          </a>
        );
      }
    }
  });
}

function renderBloc(b: BlocTexte, i: number): ReactNode {
  switch (b.t) {
    case "h2":
      return (
        <h2 key={i} className="m-0 mt-10 text-[28px] font-bold leading-[1.2] tracking-[-0.02em] first:mt-0 max-md:text-[24px]">
          {renderInline(b.c)}
        </h2>
      );
    case "h3":
      return (
        <h3 key={i} className="m-0 mt-8 text-[20px] font-bold leading-[1.3] first:mt-0">
          {renderInline(b.c)}
        </h3>
      );
    case "p":
      return (
        <p key={i} className="m-0 mt-4 text-[16px] leading-[1.6] first:mt-0">
          {renderInline(b.c)}
        </p>
      );
    case "ul":
    case "ol": {
      const Tag = b.t;
      return (
        <Tag key={i} className={`m-0 mt-4 flex flex-col gap-2 pl-6 text-[16px] leading-[1.6] first:mt-0 ${b.t === "ul" ? "list-disc" : "list-decimal"}`}>
          {b.items.map((item, k) => (
            <li key={k}>{renderInline(item)}</li>
          ))}
        </Tag>
      );
    }
  }
}

/** Le texte riche affiché en titres, paragraphes, listes, gras, italique et liens. Rend null si le texte n'a rien d'affichable. */
export function TexteRiche({ texte, className }: { texte: string; className?: string }) {
  const blocs = parseTexteRiche(texte);
  if (blocs.length === 0) return null;
  return <div className={className}>{blocs.map(renderBloc)}</div>;
}
