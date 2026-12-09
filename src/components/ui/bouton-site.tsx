import Link from "next/link";
import type { BoutonLu, StyleBouton } from "@/lib/boutons";
import { ArrowRight } from "../icons";
import { Button } from "./button";

// Les boutons de T bouton (étape 10.4.4) : un bouton prêt à afficher (lib/boutons.ts) devient un « Button » du site, ou un lien de texte
// quand son style est « lien ». La mise en page (taille, marges, position) reste décidée par la page, car elle dépend de l'endroit :
// le même « Essai gratuit » est grand dans l'en-tête de l'Accueil et pleine largeur dans une carte de Tarifs.

type Variante = "green" | "outline-light" | "violet" | "mint" | "violet-grad";
const VARIANTE: Record<Exclude<StyleBouton, "lien">, Variante> = {
  plein: "green",
  contour: "outline-light",
  violet: "violet",
  menthe: "mint",
  violet_degrade: "violet-grad",
};

type Taille = "sm" | "md" | "lg" | "nav";

type Props = {
  bouton: BoutonLu;
  size?: Taille;
  full?: boolean;
  /** Classes d'un bouton (style plein, contour, violet…) : sa position dans la page. */
  className?: string;
  /** Classes d'un lien de texte (style « lien ») : couleur, taille et position, qui dépendent du fond de la page. */
  lienClassName?: string;
  /** Taille de la flèche d'un lien de texte. */
  iconeLienTaille?: number;
};

const LIEN_PAR_DEFAUT = "t-link inline-flex items-center gap-2 hover:underline";

/** Un bouton ou un lien de texte, selon le style choisi dans le back-office. */
export function BoutonSite({ bouton, size, full, className, lienClassName = LIEN_PAR_DEFAUT, iconeLienTaille = 16 }: Props) {
  if (bouton.style === "lien") {
    const contenu = (
      <>
        {bouton.libelle}
        {bouton.icone === "arrow-right" && <ArrowRight size={iconeLienTaille} />}
      </>
    );
    if (bouton.externe) {
      return (
        <a href={bouton.href} className={lienClassName} target="_blank" rel="noopener noreferrer">
          {contenu}
        </a>
      );
    }
    return (
      <Link href={bouton.href} className={lienClassName}>
        {contenu}
      </Link>
    );
  }
  return (
    <Button href={bouton.href} external={bouton.externe} variant={VARIANTE[bouton.style]} size={size} icon={bouton.icone} full={full} className={className}>
      {bouton.libelle}
    </Button>
  );
}

type Groupe = {
  /** Classes du conteneur quand il y a plusieurs boutons : c'est lui qui porte alors la position (marges…) que « className » donne à un bouton seul. */
  conteneur: string;
  /** Classes de chaque bouton dans le conteneur. */
  enfant?: string;
  /** Classes de chaque lien de texte dans le conteneur. */
  lienEnfant?: string;
};

type GroupeProps = Omit<Props, "bouton"> & {
  boutons: readonly BoutonLu[];
  groupe?: Groupe;
};

/**
 * Les boutons d'un emplacement de la page. Aucun : rien. UN seul : exactement le bouton d'avant (même balise, mêmes classes). Plusieurs :
 * un conteneur qui les range les uns à côté des autres (ajouter un bouton dans le back-office ne casse pas la page).
 */
export function GroupeBoutons({ boutons, groupe, ...props }: GroupeProps) {
  if (boutons.length === 0) return null;
  if (boutons.length === 1) return <BoutonSite bouton={boutons[0]} {...props} />;
  const g = groupe ?? { conteneur: "flex flex-wrap items-center gap-3" };
  return (
    <div className={g.conteneur}>
      {boutons.map((b) => (
        <BoutonSite key={b.cle} bouton={b} size={props.size} full={props.full} className={g.enfant} lienClassName={g.lienEnfant ?? props.lienClassName} iconeLienTaille={props.iconeLienTaille} />
      ))}
    </div>
  );
}
