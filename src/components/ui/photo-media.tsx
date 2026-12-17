"use client";

import Image from "next/image";
import { useState } from "react";
import type { ImageSite } from "@/lib/images";

/**
 * Une image ENVOYÉE depuis le back-office (« /medias/… », étape 14.3) à un emplacement d'une page. Son fichier vit sur le disque de l'API :
 * s'il manque (Render gratuit vidé au redémarrage, dossier effacé), le site ne le sait pas au moment de construire la page. Le navigateur,
 * lui, le sait : si le fichier ne charge pas, on remet l'image du code (« image.secours »). Une photo ne peut pas être « masquée » : la
 * mise en page de la page en dépend.
 *
 * Le cas d'une image qui échoue AVANT que la page soit « réveillée » dans le navigateur (l'événement « error » est alors perdu) est repris
 * au moment où l'élément est posé : une image terminée sans aucun pixel est une image en échec.
 */
type Props = { image: ImageSite; className?: string; priority?: boolean; sizes?: string };

export function PhotoMedia({ image, className, priority = false, sizes }: Props) {
  const [echec, setEchec] = useState<string | null>(null);
  const remplace = echec === image.src && image.secours !== undefined;
  const courante = remplace && image.secours ? image.secours : image;
  const signaler = () => {
    if (!remplace) setEchec(image.src);
  };
  return (
    <Image
      key={courante.src}
      ref={(el) => {
        if (el && el.complete && el.naturalWidth === 0) signaler();
      }}
      src={courante.src}
      width={courante.width}
      height={courante.height}
      alt={courante.alt}
      className={className}
      priority={priority}
      sizes={sizes}
      unoptimized
      onError={signaler}
    />
  );
}
