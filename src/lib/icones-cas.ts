// Les icônes et les fonds des « cas concrets » de la page Références (étape 10.4.2.3.3.2). Ce fichier ne dépend ni du serveur ni de React :
// la page et les tests s'en servent.
//
// Chaque cas porte un nom d'icône (colonne « icone » de T élément) et un style (colonne « style » : « sombre » ou « clair », les codes de T style
// élément). Les quatre noms ci-dessous sont les icônes de la maquette, dans l'ordre des quatre cas d'origine : ballon (Barea), trophée (CFFA),
// coureur (Toki), flèches (Disciples FC). Un nom ou un style absent ou inconnu (faute de frappe, valeur qui n'existe pas) ne casse rien : le cas
// reçoit l'icône et le fond de sa position, et au-delà du quatrième cas on reprend depuis le début.

export const NOMS_ICONES_CAS = ["ball", "trophy", "run", "swap"] as const;
export type NomIconeCas = (typeof NOMS_ICONES_CAS)[number];

export const FONDS_CAS = ["sombre", "clair"] as const;
export type FondCas = (typeof FONDS_CAS)[number];

// Le fond de chaque position d'origine : carte sombre, claire, claire, sombre (la maquette alterne ainsi sur la grille).
const FOND_PAR_POSITION: readonly FondCas[] = ["sombre", "clair", "clair", "sombre"];

function position(i: number): number {
  return Number.isInteger(i) && i >= 0 ? i : 0;
}

/** L'icône d'un cas : celle que son nom désigne, sinon celle de sa position (0 = premier cas). */
export function choisirIconeCas(nom: string | null | undefined, i: number): NomIconeCas {
  const connu = NOMS_ICONES_CAS.find((n) => n === nom);
  return connu ?? NOMS_ICONES_CAS[position(i) % NOMS_ICONES_CAS.length];
}

/** Le fond d'un cas : celui que son style désigne (« sombre » ou « clair »), sinon celui de sa position. */
export function choisirFondCas(style: string | null | undefined, i: number): FondCas {
  const connu = FONDS_CAS.find((f) => f === style);
  return connu ?? FOND_PAR_POSITION[position(i) % FOND_PAR_POSITION.length];
}
