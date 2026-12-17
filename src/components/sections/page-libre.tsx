import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/types";
import type { BoutonLu } from "@/lib/boutons";
import { cn } from "@/lib/cn";
import type { ImageSite } from "@/lib/images";
import type { SectionLue } from "@/lib/pages-libres";
import { path } from "@/lib/paths";
import { Button } from "../ui/button";
import { CountUp } from "../ui/count-up";
import { Faq } from "../ui/faq";
import { Galerie } from "../ui/galerie";
import { TexteRiche } from "../ui/texte-riche";
import { CtaBand } from "./cta-band";
import { FeatureCards } from "./feature-cards";

// Page libre (étape 15.3) : une page créée dans le back-office, construite section après section dans l'ordre choisi là-bas. Les six
// familles de sections : bandeau, texte libre, cartes dépliables, chiffres, questions fréquentes, appel à l'action. Chacune réutilise
// l'aspect d'une section des 9 pages du code (les pages du code, elles, ne passent pas par ici : leur mise en page ne change pas).
//
// - Si la PREMIÈRE section est un bandeau, elle devient l'en-tête marine de la page (son titre est le titre H1). Sinon l'en-tête porte le
//   titre de la page pour les moteurs de recherche, et un bandeau placé plus bas s'affiche comme un bloc marine au milieu de la page.
// - Le reste de la page est la « feuille » claire, section après section.
// - Un bandeau et un texte libre peuvent avoir une GALERIE d'images (étape 14.3, onglet « Images » du back-office) : une grille sous le
//   texte de la section (dans le bloc marine pour un bandeau). Une section sans image s'affiche comme avant.

type Bandeau = Extract<SectionLue, { kind: "bandeau" }>;

function TitreAccent({ titre, accent, classeAccent }: { titre: string; accent: string | null; classeAccent: string }) {
  return (
    <>
      {titre}
      {accent && <> <span className={classeAccent}>{accent}</span></>}
    </>
  );
}

function Entete({ titre, bandeau, galerie }: { titre: string; bandeau: Bandeau | null; galerie: readonly ImageSite[] }) {
  return (
    <section className="bg-navy pb-[72px] pt-[64px] max-md:pt-10">
      <div className="wrap">
        <h1 className="t-h1 m-0 max-w-[900px] text-mint">
          {bandeau ? <TitreAccent titre={bandeau.titre} accent={bandeau.accent} classeAccent="text-green" /> : titre}
        </h1>
        {bandeau?.texte && <p className="t-body mt-6 max-w-[640px] whitespace-pre-line text-mint/85 md:text-[18px]! md:leading-[1.55]!">{bandeau.texte}</p>}
        {bandeau && <Galerie images={galerie} className="mt-10" />}
      </div>
    </section>
  );
}

function BandeauMilieu({ s, galerie }: { s: Bandeau; galerie: readonly ImageSite[] }) {
  return (
    <section className="wrap">
      <div data-reveal className="rounded-[20px] bg-navy px-10 py-12 text-mint max-md:px-6 max-md:py-10">
        <h2 className="t-h2 m-0 max-w-[760px]">
          <TitreAccent titre={s.titre} accent={s.accent} classeAccent="text-green" />
        </h2>
        {s.texte && <p className="t-body mt-4 max-w-[640px] whitespace-pre-line text-mint/85">{s.texte}</p>}
        <Galerie images={galerie} className="mt-8" />
      </div>
    </section>
  );
}

function Section({ s, boutons, galerie }: { s: SectionLue; boutons: readonly BoutonLu[]; galerie: readonly ImageSite[] }): ReactNode {
  switch (s.kind) {
    case "bandeau":
      return <BandeauMilieu s={s} galerie={galerie} />;
    case "texte":
      return (
        <section className="wrap">
          {s.titre && <h2 className="t-h2 m-0 mb-6 max-w-[720px]">{s.titre}</h2>}
          <TexteRiche texte={s.texte} className="max-w-[720px]" />
          <Galerie images={galerie} className="mt-8" />
        </section>
      );
    case "cartes":
      return (
        <section className="wrap">
          <h2 className="t-h2 m-0">
            <TitreAccent titre={s.titre} accent={s.accent} classeAccent="text-violet" />
          </h2>
          {s.intro && <p className="t-body mt-4 max-w-[640px] whitespace-pre-line">{s.intro}</p>}
          <FeatureCards items={s.items} />
        </section>
      );
    case "chiffres":
      return (
        <section className="wrap">
          <h2 className="t-h2 m-0 max-w-[720px]">{s.titre}</h2>
          <ul className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
            {s.items.map((c, i) => (
              <li
                key={`${i}-${c.titre}`}
                data-reveal
                data-reveal-delay={i % 3}
                className="cut-tr-bl rc flex min-h-[184px] flex-col rounded-[16px] bg-[linear-gradient(135deg,#5233f2_0%,#9d92f7_52%,#d3f6e6_100%)] px-7 pb-5 pt-5 [--cut:20px] [--r:16px]"
              >
                <p className="m-0 text-[64px] font-bold leading-[1.05] text-navy max-md:text-[52px]">
                  <CountUp value={c.valeur} />
                </p>
                <p className="m-0 mt-2 text-[14px] font-bold text-navy">{c.titre}</p>
                {c.texte !== null && <p className="m-0 mt-1 max-w-[260px] text-[13px] leading-[1.4] text-navy">{c.texte}</p>}
              </li>
            ))}
          </ul>
        </section>
      );
    case "faq":
      return (
        <section className="wrap">
          <h2 className="t-h2 m-0 max-w-[720px]">
            <TitreAccent titre={s.titre} accent={s.accent} classeAccent="text-violet" />
          </h2>
          {s.intro && <p className="t-body mt-4 max-w-[640px] whitespace-pre-line">{s.intro}</p>}
          <div className={cn("max-w-[720px]", s.intro ? "mt-6" : "mt-4")}>
            <Faq items={s.items} name={`faq-libre-${s.id}`} />
          </div>
        </section>
      );
    case "appel":
      return <CtaBand title={s.titre} boutons={boutons} />;
  }
}

/**
 * Le corps d'une page libre. « titre » est le titre de la page pour les moteurs de recherche ; « boutons » donne les boutons de chaque
 * section « appel à l'action » et « galeries » les images de chaque bandeau et texte libre (par numéro de section).
 */
export function PageLibreCorps({
  lang,
  t,
  titre,
  sections,
  boutons,
  galeries,
}: {
  lang: Locale;
  t: Messages;
  titre: string;
  sections: readonly SectionLue[];
  boutons: ReadonlyMap<number, readonly BoutonLu[]>;
  galeries: ReadonlyMap<number, readonly ImageSite[]>;
}) {
  const premiere = sections[0];
  const bandeau = premiere?.kind === "bandeau" ? premiere : null;
  const corps = bandeau ? sections.slice(1) : sections;
  return (
    <>
      <Entete titre={titre} bandeau={bandeau} galerie={bandeau ? (galeries.get(bandeau.id) ?? []) : []} />
      <div className="sheet flex flex-col gap-[72px] pb-[96px] pt-[72px] max-md:gap-12 max-md:pt-12">
        {corps.map((s) => (
          <Section key={s.id} s={s} boutons={boutons.get(s.id) ?? []} galerie={galeries.get(s.id) ?? []} />
        ))}
        {corps.length === 0 && (
          <div className="wrap">
            <Button href={path(lang, "home")} variant="violet">
              {t.common.backHome}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
