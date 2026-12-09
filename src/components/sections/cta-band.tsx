import type { BoutonLu } from "@/lib/boutons";
import { GroupeBoutons } from "../ui/bouton-site";

/**
 * Bandeau marine de fin de page : un titre et ses boutons (« Essai gratuit »). Depuis l'étape 10.4.4, le titre et les boutons viennent du
 * bloc « appel_action » de la page (back-office) ; les pages passent ceux du code quand l'API ne répond pas.
 */
export function CtaBand({ title, boutons, tall = false }: { title: string; boutons: readonly BoutonLu[]; tall?: boolean }) {
  return (
    <section className="wrap">
      <div data-reveal className={`flex items-center justify-between gap-8 rounded-[16px] bg-navy px-10 max-md:flex-col max-md:items-start max-md:px-6 max-md:py-10 ${tall ? "py-[50px]" : "py-[48px]"}`}>
        <h2 className={`m-0 max-w-[600px] text-[36px] font-bold tracking-[-0.01em] text-mint max-md:text-[28px] ${tall ? "leading-[1.1]" : "leading-[1.15]"}`}>{title}</h2>
        <GroupeBoutons
          boutons={boutons}
          size="lg"
          className="min-w-[240px] max-md:w-full"
          lienClassName="t-link inline-flex items-center gap-2 text-mint hover:underline"
          groupe={{ conteneur: "flex flex-wrap items-center gap-3 max-md:w-full max-md:flex-col max-md:items-stretch", enfant: "min-w-[240px] max-md:w-full" }}
        />
      </div>
    </section>
  );
}
