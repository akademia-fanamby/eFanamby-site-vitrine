import type { Metadata } from "next";
import { ArrowsLeftRightFill, PersonRunFill, SoccerBallFill, TrophyFill } from "@/components/icons";
import { CtaBand } from "@/components/sections/cta-band";
import { GroupeBoutons } from "@/components/ui/bouton-site";
import { CountUp } from "@/components/ui/count-up";
import { Faq } from "@/components/ui/faq";
import { Photo } from "@/components/ui/photo";
import { PREVIEW } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { getBloc } from "@/lib/blocs";
import { boutonDuCode, getBoutons } from "@/lib/boutons";
import { getCas } from "@/lib/cas";
import { getChiffres, lignesTitre } from "@/lib/chiffres";
import { getFaq } from "@/lib/faq";
import { choisirFondCas, choisirIconeCas, type NomIconeCas } from "@/lib/icones-cas";
import { imageDuCode } from "@/lib/images";
import { getImage } from "@/lib/images-blocs";
import { buildMetadata, loadPage, type PageProps } from "@/lib/page";
import { path } from "@/lib/paths";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { t } = await loadPage(params, "references");
  return buildMetadata(params, "references", t.seo.references);
}

// Icônes confirmées par la stagiaire (16/11) : trophée = CFFA, ballon = Barea (qualifications CAN 2027), coureur = Toki, flèches = Disciples FC.
// Échange du 27/11 : le contenu (icône + texte) des deux premières cartes est inversé, les fonds restent à leur place :
// carte sombre (1re) = Barea / ballon, carte claire (2e) = CFFA / trophée. L'ordre des textes dans les fichiers de langue suit (cases[0] = Barea, cases[1] = CFFA).
// Étape 10.4.2.3.3.2 : l'icône et le fond de chaque cas viennent de son nom d'icône et de son style (voir lib/icones-cas.ts) ; sans eux, de sa position
// (ballon sombre, trophée clair, coureur clair, flèches sombres : l'aspect d'origine).
const ICONES_CAS = {
  ball: { Icon: SoccerBallFill, size: 38 },
  trophy: { Icon: TrophyFill, size: 44 },
  run: { Icon: PersonRunFill, size: 38 },
  swap: { Icon: ArrowsLeftRightFill, size: 36 },
} as const satisfies Record<NomIconeCas, unknown>;

export default async function ReferencesPage({ params }: PageProps) {
  const { lang, t } = await loadPage(params, "references");
  const r = t.references;
  // Étape 10.4.2.2 : les chiffres du bandeau du haut viennent du back-office ; sans réponse de l'API, ceux des fichiers de langue.
  const chiffres = await getChiffres(lang, "references");
  const stats = chiffres ? chiffres.items.map((c) => ({ value: c.valeur, label: lignesTitre(c.titre) })) : r.stats;
  // Étape 10.4.2.1 : la liste des questions, le titre et l'introduction viennent du back-office ; sans réponse de l'API, ceux des fichiers de langue.
  // Les réponses encore « à rédiger » ne sont pas publiées : visibles seulement en mode aperçu (avec la mention).
  const faqLue = await getFaq(lang, "references");
  const faq = (faqLue ? faqLue.items : r.faq)
    .filter((f) => f.a !== null || PREVIEW)
    .map((f) => ({ q: f.q, a: f.a ?? "[À rédiger avec l'équipe e-Fanamby]" }));
  // Étape 10.4.2.3.3.2 : les cas concrets (titre, texte, icône, fond) et le titre de la section viennent du back-office ; sans réponse de l'API, ceux des
  // fichiers de langue (l'icône et le fond suivent alors la position).
  const casLus = await getCas(lang);
  const cas = (casLus
    ? casLus.items.map((c) => ({ key: c.id, title: c.titre, text: c.texte, icone: c.icone, style: c.style }))
    : r.cases.map((c) => ({ key: c.title, title: c.title, text: c.text, icone: null, style: null }))
  ).map((c, i) => ({ key: c.key, title: c.title, text: c.text, ...ICONES_CAS[choisirIconeCas(c.icone, i)], sombre: choisirFondCas(c.style, i) === "sombre" }));
  const casTitle = casLus?.titre ?? r.casesTitle;
  const casAccent = casLus?.titre ? (casLus.accent ?? "") : r.casesAccent;
  // Étape 10.4.4 : le bouton « Nous contacter » (bloc de la FAQ) et le bandeau final (bloc « appel_action ») viennent du back-office ; sans réponse de
  // l'API, ceux du code (les mêmes qu'avant).
  const [blocFaq, blocCta] = await Promise.all([getBloc(lang, "references", "faq"), getBloc(lang, "references", "appel_action")]);
  const [boutonsFaq, boutonsCta] = await Promise.all([
    getBoutons(lang, blocFaq, [boutonDuCode("faq", t.common.contactUs, path(lang, "contact"), "violet_degrade")]),
    getBoutons(lang, blocCta, [boutonDuCode("cta", t.common.trial, path(lang, "trial"), "plein", "arrow-box")]),
  ]);

  // Étape 10.4.3 : la photo de la cérémonie (fond de la carte des chiffres) et celle du tableau tactique (au milieu de la grille des cas) sont
  // choisies dans le back-office, chacune sur son bloc, avec leur texte alternatif ; sans réponse de l'API, ou sans lien, les images du code.
  const [blocChiffres, blocCas] = await Promise.all([getBloc(lang, "references", "chiffres"), getBloc(lang, "references", "cartes", "cas")]);
  const [imgCeremonie, imgTableau] = await Promise.all([
    getImage(lang, blocChiffres, "principale", imageDuCode("ceremony", t.alt.ceremony)),
    getImage(lang, blocCas, "principale", imageDuCode("tacticalBoard", t.alt.tacticalBoard)),
  ]);

  return (
    <>
      {/* HERO */}
      <section className="hero-fill bg-navy pb-[69px] pt-[18px] max-md:pt-2 lg:flex lg:flex-col">
        <div className="wrap relative isolate flex min-h-[502px] flex-col overflow-hidden rounded-[16px] lg:flex-1 max-lg:min-h-0 max-lg:overflow-visible">
          <div className="flex flex-1 flex-col justify-between px-10 pb-[31px] pt-[43px] max-lg:px-0 max-lg:pb-0 max-lg:pt-8 max-md:pt-6">
            <div>
              <h1 className="m-0 text-[52px] font-bold leading-[1.1] tracking-[-0.025em] text-mint max-md:text-[38px]">
                {r.title[0]}
                <br />
                {r.title[1]}
              </h1>
              <p className="t-body m-0 mt-5 max-w-[470px] text-mint/85 max-lg:max-w-none max-md:mt-4">{r.heroText}</p>
            </div>
            <ul className="mt-10 flex gap-[30px] max-lg:gap-4 max-md:mt-8 max-md:grid max-md:grid-cols-2">
              {stats.map((s, i) => (
                <li key={`${i}-${s.value}`} className="glass cut-br rc flex h-[122px] w-[200px] flex-col justify-center rounded-[16px] px-5 text-mint [--cut:24px] [--r:16px] max-md:h-[112px] max-md:w-auto max-md:px-4">
                  <p className="m-0 text-[56px] font-bold leading-none tracking-[-0.02em] max-md:text-[42px]">
                    <CountUp value={s.value} />
                  </p>
                  <p className="m-0 mt-2 text-[13px] leading-[1.25]">
                    {s.label[0]}
                    <br />
                    {s.label[1]}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          {/* Photo : fond de toute la carte sur desktop ; sous 1024 px, bloc placé après le texte, dont le haut se fond dans le marine. */}
          <div className="absolute inset-0 -z-10 overflow-hidden rounded-[16px] max-lg:relative max-lg:inset-auto max-lg:z-0 max-lg:mt-8 max-lg:h-[440px] max-md:mt-6 max-md:h-[360px]">
            <Photo image={imgCeremonie} priority className="absolute inset-0 size-full object-cover max-lg:object-[74%_50%]" sizes="(max-width: 1280px) 100vw, 1137px" />
            <div aria-hidden="true" className="absolute inset-0 bg-navy/50" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#06062d_0%,#06062d_31%,rgb(6_6_45/0.78)_40%,rgb(6_6_45/0.42)_52%,rgb(6_6_45/0.1)_62%,transparent_66%),linear-gradient(180deg,transparent_72%,rgb(6_6_45/0.55)_100%)] max-lg:bg-[linear-gradient(180deg,#06062d_0%,rgb(6_6_45/0.82)_14%,rgb(6_6_45/0.35)_36%,transparent_60%),linear-gradient(0deg,rgb(6_6_45/0.6)_0%,transparent_26%)]" />
            <p className="absolute bottom-6 right-6 m-0 text-[14px] text-mint/70 max-lg:bottom-4 max-lg:right-4">{r.caption}</p>
          </div>
        </div>
      </section>

      {/* CAS CONCRETS */}
      <section className="sheet pb-[44px] pt-[100px] max-md:pb-6 max-md:pt-14">
        <div className="wrap grid grid-cols-[558px_270px_270px] justify-between gap-x-5 gap-y-5 max-xl:grid-cols-2 max-md:grid-cols-1">
          <h2 className="t-h2 col-span-1 m-0 max-xl:col-span-2 max-md:col-span-1">
            {casTitle}
            <br />
            <span className="text-violet">{casAccent}</span>
          </h2>
          {cas.slice(0, 2).map((c, i) => (
            <CaseCard key={c.key} title={c.title} text={c.text} Icon={c.Icon} size={c.size} sombre={c.sombre} className={i === 0 ? "max-xl:order-1" : "max-xl:order-2"} />
          ))}
          <div data-reveal className="relative h-[230px] overflow-hidden rounded-[16px] cut-tr-bl rc [--cut:30px] [--r:16px] max-xl:order-5 max-xl:col-span-2 max-md:hidden">
            <Photo image={imgTableau} className="size-full object-cover" sizes="(max-width: 1024px) 90vw, 558px" />
            <div aria-hidden="true" className="absolute inset-0 bg-navy/35" />
          </div>
          {cas.slice(2).map((c, i) => (
            <CaseCard key={c.key} title={c.title} text={c.text} Icon={c.Icon} size={c.size} sombre={c.sombre} className={i === 0 ? "max-xl:order-4" : "max-xl:order-3"} />
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="pb-[55px] pt-[56px] max-md:pt-14">
        <div data-reveal className="wrap grid grid-cols-[1fr_574px] max-xl:grid-cols-[1fr_minmax(0,500px)] max-xl:gap-x-10 max-lg:grid-cols-1 max-lg:gap-10">
          <div className="flex flex-col justify-between gap-10 pb-[35px] pt-6 max-lg:p-0">
            <h2 className="t-h2 m-0">
              {faqLue?.titre ?? r.faqTitle} <span className="text-violet">{faqLue?.accent ?? r.faqAccent}</span>
            </h2>
            <div className="max-w-[360px] max-lg:max-w-none">
              <p className="m-0 text-[14px] leading-[20px]">{faqLue?.intro ?? r.faqIntro}</p>
              <GroupeBoutons
                boutons={boutonsFaq}
                size="sm"
                className="mt-4"
                lienClassName="t-link mt-4 inline-flex items-center gap-2 text-violet hover:underline"
                groupe={{ conteneur: "mt-4 flex flex-wrap items-center gap-3", lienEnfant: "t-link inline-flex items-center gap-2 text-violet hover:underline" }}
              />
            </div>
          </div>
          <div className="max-w-[520px] max-lg:max-w-none"><Faq items={faq} name="faq-references" /></div>
        </div>
      </section>

      <div className="pb-[70px]">
        <CtaBand title={blocCta?.titre ?? r.ctaTitle} boutons={boutonsCta} tall />
      </div>
    </>
  );
}

function CaseCard({ title, text, Icon, size, sombre, className }: { title: string; text: string; Icon: (typeof ICONES_CAS)[NomIconeCas]["Icon"]; size: number; sombre: boolean; className?: string }) {
  return (
    <article
      data-reveal
      className={cn(
        "cut-tr-bl rc relative flex h-[230px] flex-col justify-between rounded-[16px] px-6 pb-6 pt-[26px] [--cut:30px] [--r:16px]",
        sombre ? "bg-[linear-gradient(180deg,#07072f_0%,#2a10b4_100%)] text-white" : "bg-[#d6f7e9] text-navy",
        className,
      )}
    >
      <Icon size={size} />
      <div>
        <h3 className="m-0 max-w-[200px] text-[18px] font-semibold leading-[1.2]">{title}</h3>
        {text !== "" && <p className="m-0 mt-3 max-w-[204px] text-[14px] leading-[1.25]">{text}</p>}
      </div>
    </article>
  );
}
