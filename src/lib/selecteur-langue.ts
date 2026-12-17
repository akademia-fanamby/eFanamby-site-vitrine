// Sélecteur de langue et pages libres (étape 15.3).
//
// Le sélecteur garde la page courante en changeant la langue : « /fr/tarifs » mène à « /en/tarifs ». Une page libre (créée dans le
// back-office) n'existe pas toujours dans toutes les langues : si elle n'existe pas dans la langue choisie, le lien mène à l'ACCUEIL de
// cette langue (décision du 16/12/2026), jamais à une erreur 404.
//
// « libres » : adresse d'une page libre (« /partenaires ») → langues où elle existe (lib/pages-libres.ts, getLanguesDesPagesLibres).
// Fichier sans « server-only » : le sélecteur est un composant client.

export type LanguesDesPagesLibres = Readonly<Record<string, readonly string[]>>;

/** L'adresse du sélecteur pour une langue. « rest » : l'adresse de la page courante sans la langue (« /partenaires », « /tarifs », « »). */
export function hrefDeLangue(locale: string, rest: string, libres?: LanguesDesPagesLibres): string {
  const adresse = rest.length > 1 ? rest.replace(/\/+$/, "") : rest;
  if (libres && Object.prototype.hasOwnProperty.call(libres, adresse) && !libres[adresse].includes(locale)) return `/${locale}`;
  return `/${locale}${rest}`;
}
