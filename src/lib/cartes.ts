import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getElements } from "./elements";
import type { PageKey } from "./site";

// Cartes d'une page (étape 10.4.2.3) : un bloc « cartes » de la page (avec sa variante : « probleme », « ligne_detail »…), son titre,
// la fin de titre en couleur et la phrase d'introduction, et ses éléments (une carte : un titre et, selon la variante, un texte),
// lus dans le back-office. Sans réponse utilisable de l'API, la page garde ses cartes du code (fichiers de langue), comme avant.

export type CarteLue = {
  titre: string;
  /** Le texte de la carte (la partie qui se déplie, par exemple), ou null quand la carte n'en a pas. */
  texte: string | null;
};

export type CartesLues = {
  /** Titre du bloc, ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  /** Fin de titre mise en couleur, ou null. */
  accent: string | null;
  /** Phrase d'introduction du bloc, ou null. */
  intro: string | null;
  /** Les cartes publiées, dans l'ordre. */
  items: CarteLue[];
};

/** Les cartes publiées d'une page pour une variante, dans une langue, ou null (l'API ne répond pas, aucune carte utilisable : la page garde les siennes). */
export async function getCartes(locale: Locale, pageCle: PageKey, variante: string): Promise<CartesLues | null> {
  const bloc = await getBloc(locale, pageCle, "cartes", variante);
  if (!bloc) return null;
  const elements = await getElements(locale, bloc.id);
  if (!elements) return null;
  // Une carte qui n'a pas de titre dans cette langue (non traduite) n'est pas affichée : une carte vide n'a pas de sens.
  const items = elements.filter((e) => e.titre !== null).map((e) => ({ titre: e.titre as string, texte: e.texte }));
  if (items.length === 0) return null;
  return { titre: bloc.titre, accent: bloc.accent, intro: bloc.texte, items };
}
