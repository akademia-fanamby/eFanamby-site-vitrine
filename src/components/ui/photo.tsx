import Image from "next/image";
import type { Locale } from "@/i18n/config";
import { getVitrineContent, usesVitrineBackend } from "@/lib/vitrine-backend";
import { IMG, type ImageKey } from "@/lib/images";

/**
 * Photo du site. Les fichiers sont déjà en WebP et dimensionnés pour l'écran : « unoptimized » évite de consommer
 * le quota de transformations d'images de l'offre gratuite de Vercel (5 000 par mois).
 * « priority » seulement pour l'image au-dessus de la ligne de flottaison (meilleur LCP).
 */
export async function Photo({ locale, name, alt, className, priority = false, sizes }: { locale?: Locale; name: ImageKey; alt: string; className?: string; priority?: boolean; sizes?: string }) {
  const mediaName = name.replace(/[A-Z]/g, (letter) => "_" + letter.toLowerCase());
  const photo = locale && usesVitrineBackend() ? (await getVitrineContent(locale))?.photos[mediaName] : undefined;
  const img = photo ?? IMG[name];
  return <Image src={img.src} width={img.width} height={img.height} alt={photo?.alt ?? alt} className={className} priority={priority} sizes={sizes} unoptimized />;
}
