import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/legal-page";
import { getTexteRiche } from "@/lib/blocs";
import { buildMetadata, loadPage, type PageProps } from "@/lib/page";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { t } = await loadPage(params, "legal");
  // Texte en attente de relecture : par défaut la page n'est pas indexée ; la base (T page, case « indexable ») a le dernier mot.
  return buildMetadata(params, "legal", t.seo.legal);
}

export default async function LegalNoticePage({ params }: PageProps) {
  const { lang, t } = await loadPage(params, "legal");
  // Étape 10.4.1 : le texte vient du back-office (bloc « texte_riche » de la page) ; sans texte, la page garde « en cours de rédaction ».
  const texte = await getTexteRiche(lang, "legal");
  return <LegalPage lang={lang} t={t} title={t.seo.legal.title} texte={texte} />;
}
