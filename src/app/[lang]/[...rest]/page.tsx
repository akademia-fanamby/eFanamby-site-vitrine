import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageLibreCorps } from "@/components/sections/page-libre";
import { hasLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { getBoutons, type BoutonLu } from "@/lib/boutons";
import { getPages } from "@/lib/pages";
import type { BlocLu } from "@/lib/blocs";
import { getGalerie } from "@/lib/images-blocs";
import type { ImageSite } from "@/lib/images";
import { languesDeLaPageLibre, metadataLibre } from "@/lib/page";
import { getPageLibre, lireSections } from "@/lib/pages-libres";

// Toute adresse inconnue dans une langue du site : 404 (affichée avec l'en-tête et le pied de page, voir ../not-found.tsx).
// Exception (étape 15.3) : l'adresse d'une PAGE LIBRE, créée dans le back-office (« /fr/partenaires »), publiée et rédigée dans cette langue :
// la page est alors construite section après section, dans l'ordre choisi là-bas (lib/pages-libres.ts, components/sections/page-libre.tsx).
// Une page libre qui n'existe pas dans la langue (titre ou sections non rédigés), brouillon, archivée ou inconnue : 404 comme avant.
export const dynamicParams = true;

type Props = { params: Promise<{ lang: string; rest: string[] }> };

async function charger(params: Props["params"]) {
  const { lang, rest } = await params;
  if (!hasLocale(lang)) notFound();
  // Une page libre a une adresse d'un seul niveau : « /fr/a/b » est toujours une 404.
  if (rest.length !== 1) notFound();
  const libre = await getPageLibre(lang, `/${rest[0]}`);
  if (!libre) notFound();
  return { lang, libre };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, libre } = await charger(params);
  // L'image de partage de l'Accueil sert de repli à une page libre qui n'a pas la sienne (étape 14.3).
  const [langues, pages] = await Promise.all([languesDeLaPageLibre(libre.page.cle), getPages(lang)]);
  return metadataLibre(lang, libre.page, langues, pages?.get("home")?.partage);
}

export default async function PageLibre({ params }: Props) {
  const { lang, libre } = await charger(params);
  const sections = await lireSections(lang, libre.sections);
  // Les sections sont toutes sans contenu dans cette langue (cartes, chiffres ou questions non rédigés) : la page n'existe pas ici.
  if (sections.length === 0) notFound();
  const t = await getMessages(lang);
  // Les boutons de chaque section « appel à l'action » (voir lib/boutons.ts : seuls les boutons rédigés dans la langue sont affichés).
  const boutons = new Map<number, readonly BoutonLu[]>();
  await Promise.all(
    sections
      .filter((s) => s.kind === "appel")
      .map(async (s) => {
        const bloc: BlocLu = { id: s.id, ordre: 0, type: "appel_action", variante: null, titre: s.titre, accent: null, texte: null };
        boutons.set(s.id, await getBoutons(lang, bloc, []));
      }),
  );
  // Les images de chaque bandeau et texte libre (étape 14.3) : une galerie en échec ou absente n'empêche jamais la page de s'afficher.
  const galeries = new Map<number, readonly ImageSite[]>();
  await Promise.all(
    sections
      .filter((s) => s.kind === "bandeau" || s.kind === "texte")
      .map(async (s) => {
        galeries.set(s.id, await getGalerie(lang, s.id));
      }),
  );
  return <PageLibreCorps lang={lang} t={t} titre={libre.page.titre} sections={sections} boutons={boutons} galeries={galeries} />;
}
