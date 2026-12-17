import Image from "next/image";
import { IMG, type ImageKey, type ImageSite } from "@/lib/images";
import { estCheminEnvoye } from "@/lib/medias";
import { PhotoMedia } from "./photo-media";

/**
 * Photo du site. Les fichiers sont déjà en WebP et dimensionnés pour l'écran : « unoptimized » évite de consommer
 * le quota de transformations d'images de l'offre gratuite de Vercel (5 000 par mois).
 * « priority » seulement pour l'image au-dessus de la ligne de flottaison (meilleur LCP).
 *
 * Deux façons de l'appeler :
 * - « image » : l'image choisie dans le back-office pour le bloc (ou son secours du code), avec son texte alternatif déjà décidé (étape 10.4.3) ;
 * - « name » + « alt » : une image du code par son nom (les photos des publics, qui se choisissent par le nom du public).
 *
 * Une image envoyée depuis le back-office (« /medias/… », étape 14.3) passe par PhotoMedia : si son fichier manque, l'image du code la remplace.
 */
type Commun = { className?: string; priority?: boolean; sizes?: string };
type Source = { image: ImageSite; name?: never; alt?: never } | { name: ImageKey; alt: string; image?: never };

export function Photo(props: Commun & Source) {
  const { className, priority = false, sizes } = props;
  const img: ImageSite = props.image ? props.image : { ...IMG[props.name], alt: props.alt };
  if (estCheminEnvoye(img.src)) return <PhotoMedia image={img} className={className} priority={priority} sizes={sizes} />;
  return <Image src={img.src} width={img.width} height={img.height} alt={img.alt} className={className} priority={priority} sizes={sizes} unoptimized />;
}
