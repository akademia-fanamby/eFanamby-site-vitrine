import type { Metadata } from "next";
import { LegalPage } from "@/components/sections/legal-page";
import { buildMetadata, loadPage, type PageProps } from "@/lib/page";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { t } = await loadPage(params, "terms");
  // Texte pas encore rédigé : la page n'est pas indexée.
  return { ...(await buildMetadata(params, "terms", t.seo.terms)), robots: { index: false, follow: true } };
}

export default async function TermsPage({ params }: PageProps) {
  const { lang, t } = await loadPage(params, "terms");
  return <LegalPage lang={lang} t={t} title={t.seo.terms.title} />;
}
