import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getElements } from "./elements";

// Les cas concrets de la page « Références » (étape 10.4.2.3.3.2) : un bloc « cartes » de variante « cas » sur la page, son titre et la fin de
// titre en couleur, et ses éléments (un cas : un titre, un texte, une icône et un fond), lus dans le back-office. Sans réponse utilisable de
// l'API (éteinte, bloc absent ou en brouillon, aucun cas publié), la page garde ses quatre cas du code (fichiers de langue), comme avant.

/** La grille compte quatre emplacements (deux cartes, la photo, deux cartes) : au-delà, les cas suivants ne sont pas affichés. */
export const MAX_CAS = 4;

export type CasLu = {
  /** Numéro de l'élément (T élément) : clé stable de la carte. */
  id: number;
  titre: string;
  /** Le texte sous le titre ("" quand le cas n'en a pas dans cette langue). */
  texte: string;
  /** Nom d'icône (voir lib/icones-cas.ts), ou null : le site prend alors l'icône de la position. */
  icone: string | null;
  /** Code de style (« sombre » ou « clair »), ou null : le site prend alors le fond de la position. */
  style: string | null;
};

export type CasLus = {
  /** Titre du bloc, ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  /** Fin de titre mise en couleur, ou null. */
  accent: string | null;
  /** Les cas publiés, dans l'ordre (quatre au plus). */
  items: CasLu[];
};

/** Les cas concrets publiés dans une langue, ou null (la page garde ses quatre cas du code). */
export async function getCas(locale: Locale): Promise<CasLus | null> {
  const bloc = await getBloc(locale, "references", "cartes", "cas");
  if (!bloc) return null;
  const elements = await getElements(locale, bloc.id);
  if (!elements) return null;
  // Un cas qui n'a pas de titre dans cette langue (non traduit) n'est pas affiché : une carte vide n'a pas de sens.
  const items = elements
    .filter((e) => e.titre !== null)
    .map((e) => ({ id: e.id, titre: e.titre as string, texte: e.texte ?? "", icone: e.icone, style: e.style }))
    .slice(0, MAX_CAS);
  if (items.length === 0) return null;
  return { titre: bloc.titre, accent: bloc.accent, items };
}
