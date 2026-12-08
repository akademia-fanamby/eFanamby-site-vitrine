import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getElements } from "./elements";

// Les « modes » du haut de la page Fonctionnalités (étape 10.4.2.3.3.1) : « Mode direct — sur le terrain », « Mode post-match — vidéo
// fournie ». C'est un bloc « hero » de variante « modes » de la page, dont les éléments sont les cartes vitrées du bandeau (un titre et
// une courte précision chacune), lus dans le back-office. Sans réponse utilisable de l'API (éteinte, bloc absent ou en brouillon,
// aucun mode publié), la page garde ses modes du code (fichiers de langue), comme avant.

/** Le bandeau tient sur une ligne de trois cartes : au-delà, les modes suivants ne sont pas affichés (voir le guide, étape 10.4.2.3.3.1). */
export const MAX_MODES = 3;

export type ModeLu = {
  /** Numéro de l'élément (T élément) : clé stable de la carte. */
  id: number;
  titre: string;
  /** La précision sous le titre (« sur le terrain »), ou "" quand le mode n'en a pas dans cette langue. */
  texte: string;
};

/** Les modes publiés dans une langue (trois au plus), ou null (la page garde ses modes du code). */
export async function getModes(locale: Locale): Promise<ModeLu[] | null> {
  const bloc = await getBloc(locale, "features", "hero", "modes");
  if (!bloc) return null;
  const elements = await getElements(locale, bloc.id);
  if (!elements) return null;
  // Un mode qui n'a pas de titre dans cette langue (non traduit) n'est pas affiché : une carte sans titre n'a pas de sens.
  const modes = elements
    .filter((e) => e.titre !== null)
    .map((e) => ({ id: e.id, titre: e.titre as string, texte: e.texte ?? "" }))
    .slice(0, MAX_MODES);
  return modes.length === 0 ? null : modes;
}
