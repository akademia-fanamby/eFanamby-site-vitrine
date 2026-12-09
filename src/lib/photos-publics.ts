import type { ImageKey } from "./images";

// Les photos des « publics » de la page Fonctionnalités (étape 10.4.2.3.3.3). Ce fichier ne dépend ni du serveur ni de React : la page et les
// tests s'en servent.
//
// Chaque public porte le NOM de sa photo (colonne « icone » de T élément). Les trois noms ci-dessous sont les photos de la maquette, dans l'ordre
// des trois publics d'origine : club (joueur de l'académie en dossard), media (photographes de presse), federation (groupe de joueurs en soirée).
// Les images elles-mêmes restent celles du site (lib/images.ts) : l'envoi d'une image depuis le back-office viendra avec l'étape 10.4.3. Un nom
// absent ou inconnu (faute de frappe, valeur qui n'existe pas) ne casse rien : le public reçoit la photo de sa position, et au-delà du troisième
// on reprend depuis le début. Le texte alternatif de la photo (pour les lecteurs d'écran) suit la photo : il porte la même clé dans les fichiers
// de langue (t.alt.audienceClub…).

export const NOMS_PHOTOS_PUBLICS = ["club", "media", "federation"] as const;
export type NomPhotoPublic = (typeof NOMS_PHOTOS_PUBLICS)[number];

// La clé d'image (lib/images.ts) de chaque nom ; c'est aussi la clé du texte alternatif.
const IMAGE_PAR_NOM = {
  club: "audienceClub",
  media: "audienceMedia",
  federation: "audienceFederation",
} as const satisfies Record<NomPhotoPublic, ImageKey>;
export type ImagePublic = (typeof IMAGE_PAR_NOM)[NomPhotoPublic];

function position(i: number): number {
  return Number.isInteger(i) && i >= 0 ? i : 0;
}

/** La photo d'un public : celle que son nom désigne, sinon celle de sa position (0 = premier public). Renvoie la clé d'image (et du texte alternatif). */
export function choisirPhotoPublic(nom: string | null | undefined, i: number): ImagePublic {
  const connu = NOMS_PHOTOS_PUBLICS.find((n) => n === nom);
  return IMAGE_PAR_NOM[connu ?? NOMS_PHOTOS_PUBLICS[position(i) % NOMS_PHOTOS_PUBLICS.length]];
}
