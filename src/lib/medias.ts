// Images envoyées depuis le back-office (étape 14.3) : leurs chemins et leur lecture commune.
//
// - Une image du CODE est un fichier du dossier public/images du site : « /images/ballon-etoiles.webp ».
// - Une image ENVOYÉE depuis le back-office est un fichier du dossier de l'API (étape 14.1). La base garde son chemin
//   « /medias/<nom>-<12 caractères>.<webp|png|jpg> » ; le site la sert à la même adresse (src/app/medias/[fichier]/route.ts), en allant
//   chercher le fichier dans l'API avec la clé du site. Les 12 caractères sont une empreinte du contenu : une image ne change jamais
//   d'adresse sans changer de contenu, ce qui permet de la garder en mémoire un an.
// - Ce fichier ne dépend de rien d'autre : il sert à la fois à la route, aux lectures de la base et aux tests.

/** Le nom d'un fichier envoyé tel que l'API le fabrique (DefaultEnvoiImageService) : « photo_equipe-3f9a1c0d2b7e.webp ». */
export const NOM_FICHIER_ENVOYE = /^[a-z0-9_]{1,40}-[0-9a-f]{12}\.(?:webp|png|jpg)$/;

/** Le préfixe des images envoyées. */
export const PREFIXE_ENVOYEES = "/medias/";

/** Un fichier du dossier public/images : nom simple (lettres, chiffres, point, tiret, souligné), extension d'image connue. */
const CHEMIN_DU_CODE = /^\/images\/[A-Za-z0-9][A-Za-z0-9._-]{0,100}\.(?:webp|png|jpe?g|avif|gif)$/;

/** Vrai pour « /medias/nom-3f9a1c0d2b7e.webp » (et seulement pour cette forme). */
export function estCheminEnvoye(chemin: unknown): chemin is string {
  return typeof chemin === "string" && chemin.startsWith(PREFIXE_ENVOYEES) && NOM_FICHIER_ENVOYE.test(chemin.slice(PREFIXE_ENVOYEES.length));
}

/** Vrai pour un fichier du code (« /images/… ») ou une image envoyée (« /medias/… ») : les seuls chemins que le site accepte de la base. */
export function estCheminAccepte(chemin: unknown): chemin is string {
  return typeof chemin === "string" && (CHEMIN_DU_CODE.test(chemin) || estCheminEnvoye(chemin));
}

/** Le type de contenu d'un fichier envoyé, d'après son extension (le nom a déjà été vérifié). */
export function typeDuFichierEnvoye(nom: string): "image/webp" | "image/png" | "image/jpeg" {
  if (nom.endsWith(".png")) return "image/png";
  if (nom.endsWith(".jpg")) return "image/jpeg";
  return "image/webp";
}

const MAX_PIXELS = 10_000;

/** Une dimension en pixels : entier strictement positif, raisonnable. */
export function dimension(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= MAX_PIXELS ? value : null;
}

/** L'image de partage d'une page (celle qui s'affiche quand on colle son adresse dans WhatsApp, LinkedIn ou Facebook). */
export type ImagePartage = { src: string; width: number; height: number };

/**
 * L'image de partage d'une ligne de v_page, ou null (aucune image choisie, chemin refusé, dimensions invalides). Une valeur refusée
 * n'est jamais utilisée : la page n'a alors pas d'image de partage propre (elle prend celle de l'Accueil).
 */
export function lirePartage(r: { partageFichier?: unknown; partageLargeur?: unknown; partageHauteur?: unknown }): ImagePartage | null {
  if (!estCheminAccepte(r.partageFichier)) return null;
  const width = dimension(r.partageLargeur);
  const height = dimension(r.partageHauteur);
  if (width === null || height === null) return null;
  return { src: r.partageFichier, width, height };
}
