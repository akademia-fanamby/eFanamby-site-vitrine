"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { ImageSite } from "@/lib/images";

/**
 * La galerie d'une section de page libre (étape 14.3) : les images envoyées depuis le back-office, dans l'ordre choisi là-bas, sous le
 * texte de la section. Une image : pleine largeur, à ses proportions. Deux : deux colonnes. Trois ou plus : trois colonnes (deux sur
 * tablette, une sur téléphone) ; les images d'une grille sont recadrées en 4 : 3 pour que les rangées s'alignent.
 *
 * Une image dont le fichier manque (Render gratuit vidé, dossier effacé) est cachée, et la grille se recompose avec celles qui restent :
 * le visiteur ne voit jamais d'icône cassée. Un échec qui arrive avant que la page soit « réveillée » dans le navigateur est repris au
 * moment où l'élément est posé (une image terminée sans aucun pixel est une image en échec).
 */
export function Galerie({ images, className }: { images: readonly ImageSite[]; className?: string }) {
  const [absentes, setAbsentes] = useState<ReadonlySet<string>>(new Set());
  const visibles = images.filter((i) => !absentes.has(i.src));
  if (visibles.length === 0) return null;
  const cacher = (src: string) => setAbsentes((avant) => (avant.has(src) ? avant : new Set(avant).add(src)));
  const seule = visibles.length === 1;
  const colonnes =
    visibles.length === 1 ? "grid-cols-1" : visibles.length === 2 ? "grid-cols-2 max-sm:grid-cols-1" : "grid-cols-3 max-md:grid-cols-2 max-sm:grid-cols-1";
  return (
    <ul data-testid="galerie" className={cn("m-0 grid list-none gap-4 p-0", colonnes, className)}>
      {visibles.map((image) => (
        <li key={image.src} className="m-0 overflow-hidden rounded-[16px]">
          <Image
            ref={(el) => {
              if (el && el.complete && el.naturalWidth === 0) cacher(image.src);
            }}
            src={image.src}
            width={image.width}
            height={image.height}
            alt={image.alt}
            unoptimized
            className={seule ? "block h-auto w-full" : "block aspect-[4/3] h-full w-full object-cover"}
            onError={() => cacher(image.src)}
          />
        </li>
      ))}
    </ul>
  );
}
