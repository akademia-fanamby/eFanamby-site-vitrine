import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/legal-page";
import { buildMetadata, loadPage, type PageProps } from "@/lib/page";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { t } = await loadPage(params, "legal");
  // Texte pas encore rédigé : la page n'est pas indexée.
  return { ...(await buildMetadata(params, "legal", t.seo.legal)), robots: { index: false, follow: true } };
}

export default async function LegalNoticePage({ params }: PageProps) {
  const { lang, t } = await loadPage(params, "legal");
  return <LegalPage lang={lang} t={t} title={t.seo.legal.title} />;
}
