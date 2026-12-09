import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getElements } from "./elements";

// Les publics de la page « Fonctionnalités » (étape 10.4.2.3.3.3) : « Clubs et staffs techniques », « Médias et diffuseurs », « Fédérations &
// centres de formation ». C'est un bloc « cartes » de variante « public » de la page, son titre et la fin de titre en couleur, et ses éléments
// (un public : un titre, un texte et le nom de sa photo), lus dans le back-office. Sans réponse utilisable de l'API (éteinte, bloc absent ou en
// brouillon, aucun public publié), la page garde ses trois publics du code (fichiers de langue), comme avant.

/** La bande compte trois colonnes : au-delà, les publics suivants ne sont pas affichés (voir le guide, étape 10.4.2.3.3.3). */
export const MAX_PUBLICS = 3;

export type PublicLu = {
  /** Numéro de l'élément (T élément) : clé stable de la carte. */
  id: number;
  titre: string;
  /** Le texte sous le titre ("" quand le public n'en a pas dans cette langue). */
  texte: string;
  /** Nom de la photo (voir lib/photos-publics.ts), ou null : le site prend alors la photo de la position. */
  photo: string | null;
};

export type PublicsLus = {
  /** Titre du bloc, ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  /** Fin de titre mise en couleur, ou null. */
  accent: string | null;
  /** Les publics publiés, dans l'ordre (trois au plus). */
  items: PublicLu[];
};

/** Les publics publiés dans une langue, ou null (la page garde ses trois publics du code). */
export async function getPublics(locale: Locale): Promise<PublicsLus | null> {
  const bloc = await getBloc(locale, "features", "cartes", "public");
  if (!bloc) return null;
  const elements = await getElements(locale, bloc.id);
  if (!elements) return null;
  // Un public qui n'a pas de titre dans cette langue (non traduit) n'est pas affiché : une carte vide n'a pas de sens.
  const items = elements
    .filter((e) => e.titre !== null)
    .map((e) => ({ id: e.id, titre: e.titre as string, texte: e.texte ?? "", photo: e.icone }))
    .slice(0, MAX_PUBLICS);
  if (items.length === 0) return null;
  return { titre: bloc.titre, accent: bloc.accent, items };
}
