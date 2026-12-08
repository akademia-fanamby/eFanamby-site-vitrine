import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getDetails } from "./details";
import { getElements } from "./elements";

// Les fonctionnalités de la page « Fonctionnalités » (étape 10.4.2.3.2) : un bloc « cartes » de variante « fonctionnalite » sur la page,
// son titre et la fin de titre en couleur, ses éléments (une carte : un titre, un texte, une icône) et les lignes de détail de chaque
// élément (les puces qui se déplient). Tout est lu dans le back-office. Sans réponse utilisable de l'API (éteinte, bloc absent ou en
// brouillon, éléments ou puces absents), la page garde ses neuf fonctionnalités du code (fichiers de langue), comme avant.

export type FonctionnaliteLue = {
  /** Numéro de l'élément (T élément) : clé stable de la carte. */
  id: number;
  titre: string;
  /** Le texte sous le titre ("" quand la carte n'en a pas dans cette langue). */
  texte: string;
  /** Nom d'icône (voir lib/icones-fonctionnalites.ts), ou null : le site prend alors l'icône de la position. */
  icone: string | null;
  /** Les puces qui se déplient ([] quand la carte n'en a pas dans cette langue). */
  details: string[];
};

export type FonctionnalitesLues = {
  /** Titre du bloc, ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  /** Fin de titre mise en couleur, ou null. */
  accent: string | null;
  /** Les cartes publiées, dans l'ordre. */
  items: FonctionnaliteLue[];
};

/** Les fonctionnalités publiées dans une langue, ou null (la page garde ses neuf fonctionnalités du code). */
export async function getFonctionnalites(locale: Locale): Promise<FonctionnalitesLues | null> {
  const bloc = await getBloc(locale, "features", "cartes", "fonctionnalite");
  if (!bloc) return null;
  const [elements, details] = await Promise.all([getElements(locale, bloc.id), getDetails(locale, bloc.id)]);
  // Sans l'une des deux lectures, mieux vaut la page du code que des cartes sans leurs puces.
  if (!elements || !details) return null;
  // Une carte qui n'a pas de titre dans cette langue (non traduite) n'est pas affichée : une carte vide n'a pas de sens.
  const items = elements
    .filter((e) => e.titre !== null)
    .map((e) => ({ id: e.id, titre: e.titre as string, texte: e.texte ?? "", icone: e.icone, details: details.get(e.id) ?? [] }));
  if (items.length === 0) return null;
  return { titre: bloc.titre, accent: bloc.accent, items };
}
