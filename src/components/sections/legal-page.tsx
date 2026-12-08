import type { Messages } from "@/i18n/types";
import type { Locale } from "@/i18n/config";
import { path } from "@/lib/paths";
import { parseTexteRiche } from "@/lib/texte-riche";
import { Button } from "../ui/button";
import { TexteRiche } from "../ui/texte-riche";

/**
 * Page juridique. Depuis l'étape 10.4.1, le texte vient du back-office (bloc « texte_riche » de la page, texte de la langue : voir
 * lib/blocs.ts). Sans texte utilisable (API éteinte, bloc en brouillon, texte vide), la page garde « texte en cours de rédaction »
 * (décision du 16/11 : loi nationale 2014-038, entité juridique à venir).
 */
export function LegalPage({ lang, t, title, texte }: { lang: Locale; t: Messages; title: string; texte?: string | null }) {
  const aAfficher = texte && parseTexteRiche(texte).length > 0 ? texte : null;
  return (
    <>
      <section className="bg-navy pb-[72px] pt-[64px] max-md:pt-10">
        <div className="wrap">
          <h1 className="m-0 text-[52px] font-bold leading-[1.1] tracking-[-0.025em] text-mint max-md:text-[34px]">{title}</h1>
        </div>
      </section>
      <section className="sheet pb-[120px] pt-[72px] max-md:pt-12">
        <div className="wrap">
          {aAfficher ? <TexteRiche texte={aAfficher} className="max-w-[720px]" /> : <p className="m-0 max-w-[640px] text-[16px] leading-[1.6]">{t.legal.pending}</p>}
          <Button href={path(lang, "home")} variant="violet" className="mt-8">
            {t.common.backHome}
          </Button>
        </div>
      </section>
    </>
  );
}
