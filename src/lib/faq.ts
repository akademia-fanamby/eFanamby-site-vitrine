import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getElements } from "./elements";
import type { PageKey } from "./site";

// Questions fréquentes d'une page (étape 10.4.2.1) : le bloc « faq » de la page (son titre, la fin de titre en couleur et la phrase
// d'introduction) et ses éléments (une question et sa réponse chacun), lus dans le back-office. Les pages Tarifs et Références s'en
// servent ; sans réponse utilisable de l'API, elles gardent leurs questions du code (fichiers de langue), comme avant.

export type FaqLue = {
  /** Titre du bloc, ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  accent: string | null;
  intro: string | null;
  /** Les questions publiées, dans l'ordre. « a » vaut null quand la réponse n'est pas encore rédigée. */
  items: { q: string; a: string | null }[];
};

/** La FAQ publiée d'une page dans une langue, ou null (l'API ne répond pas, aucune question utilisable : la page garde la sienne). */
export async function getFaq(locale: Locale, pageCle: PageKey): Promise<FaqLue | null> {
  const bloc = await getBloc(locale, pageCle, "faq");
  if (!bloc) return null;
  const elements = await getElements(locale, bloc.id);
  if (!elements) return null;
  // Une question qui n'a pas de texte dans cette langue (non traduite) n'est pas affichée : une question vide n'a pas de sens.
  const items = elements.filter((e) => e.titre !== null).map((e) => ({ q: e.titre as string, a: e.texte }));
  if (items.length === 0) return null;
  return { titre: bloc.titre, accent: bloc.accent, intro: bloc.texte, items };
}
