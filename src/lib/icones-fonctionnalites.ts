// Les icônes des cartes de la page Fonctionnalités (étape 10.4.2.3.2). Ce fichier ne dépend ni du serveur ni de React : le composant
// (côté navigateur) et les tests s'en servent.
//
// Chaque carte porte un nom d'icône (colonne « icone » de T élément). Les neuf noms ci-dessous sont les icônes de la maquette, dans l'ordre
// des neuf cartes d'origine. Un nom absent ou inconnu (faute de frappe, icône qui n'existe pas) ne casse rien : la carte reçoit l'icône
// de sa position, et au-delà de la neuvième carte, on reprend la liste depuis le début.

export const NOMS_ICONES = ["translate", "dashboard", "matches", "stats", "player", "multi", "tactical", "report", "players"] as const;

export type NomIcone = (typeof NOMS_ICONES)[number];

/** L'icône d'une carte : celle que son nom désigne, sinon celle de sa position (0 = première carte). */
export function choisirIcone(nom: string | null | undefined, position: number): NomIcone {
  const connu = NOMS_ICONES.find((n) => n === nom);
  if (connu) return connu;
  const i = Number.isInteger(position) && position >= 0 ? position : 0;
  return NOMS_ICONES[i % NOMS_ICONES.length];
}
