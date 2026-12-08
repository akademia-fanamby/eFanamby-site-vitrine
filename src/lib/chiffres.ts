import "server-only";
import type { Locale } from "@/i18n/config";
import { getBloc } from "./blocs";
import { getElements } from "./elements";
import type { PageKey } from "./site";

// Chiffres d'une page (étape 10.4.2.2) : le bloc « chiffres » de la page (son titre) et ses éléments (un chiffre, son titre et sa
// description chacun), lus dans le back-office. L'accueil (« Ils nous font déjà confiance ») et Références (bandeau du haut) s'en
// servent ; sans réponse utilisable de l'API, elles gardent leurs chiffres du code (fichiers de langue), comme avant.

export type ChiffreAffiche = {
  /** Le chiffre tel qu'il s'écrit, préfixe et suffixe compris (« 23 », « +165 »). La même chose dans toutes les langues. */
  valeur: string;
  /** Titre du chiffre (« Matchs analysés »). Sur Références, il peut tenir sur deux lignes (séparées par un retour à la ligne). */
  titre: string;
  texte: string | null;
};

export type ChiffresLus = {
  /** Titre du bloc, ou null (la page garde celui des fichiers de langue). */
  titre: string | null;
  items: ChiffreAffiche[];
};

/** Un titre sur une ou deux lignes : les lignes vides sont retirées, au plus deux sont gardées. */
export function lignesTitre(titre: string): [string, string] {
  const lignes = titre.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== "");
  return [lignes[0] ?? "", lignes[1] ?? ""];
}

/** Les chiffres publiés d'une page dans une langue, ou null (l'API ne répond pas, aucun chiffre utilisable : la page garde les siens). */
export async function getChiffres(locale: Locale, pageCle: PageKey): Promise<ChiffresLus | null> {
  const bloc = await getBloc(locale, pageCle, "chiffres");
  if (!bloc) return null;
  const elements = await getElements(locale, bloc.id);
  if (!elements) return null;
  // Un élément sans chiffre, ou sans titre dans cette langue (non traduit), n'est pas affiché : un chiffre sans légende n'a pas de sens.
  const items = elements
    .filter((e) => e.chiffre !== null && e.titre !== null)
    .map((e) => ({
      valeur: `${e.chiffre!.prefixe}${e.chiffre!.valeur}${e.chiffre!.suffixe}`,
      titre: e.titre as string,
      texte: e.texte,
    }));
  if (items.length === 0) return null;
  return { titre: bloc.titre, items };
}
