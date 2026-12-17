import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { lireVue } from "./api-vue";
import type { BlocLu } from "./blocs";
import type { ImageSite } from "./images";
import { dimension, estCheminAccepte, estCheminEnvoye } from "./medias";

// Images des blocs (étape 10.4.3) : la photo d'un bloc (le grand ordinateur de l'en-tête de l'Accueil, le but de football, le tableau
// tactique…) est une ligne de T média de bloc, qui pointe vers une image de T média (son fichier, ses dimensions, son texte alternatif).
//
// - Tout vient de l'API du back-office (vue v_bloc_media, via POST /vblocmedias/search) : seules les images des blocs PUBLIÉS des pages
//   PUBLIÉES y figurent, une ligne par lien et par langue. Une seule requête par langue : les images de toutes les pages ; chaque
//   emplacement retient celle de SON bloc (par l'identifiant du bloc, voir lib/blocs.ts) et de SON rôle (« principale » ou « secondaire »,
//   par ordre croissant).
// - Les FICHIERS sont de deux sortes (voir lib/medias.ts) : ceux du dossier public/images du site (« /images/nom.webp », nom simple,
//   extension d'image connue), et, depuis l'étape 14.3, ceux ENVOYÉS depuis le back-office (« /medias/nom-3f9a1c0d2b7e.webp »), que le
//   site va chercher dans l'API (src/app/medias/[fichier]/route.ts). Un chemin ailleurs, une adresse https:// ou un « .. » est refusé.
//   Le site ne peut pas vérifier qu'un fichier existe : pour une image du code, ouvrir http://localhost:3001/images/mon-image.webp d'abord ;
//   pour une image envoyée, si le fichier manque, la page garde l'image du code (voir components/ui/photo-media.tsx).
// - Les GALERIES (étape 14.3) : le rôle « galerie » d'un bloc de page libre (bandeau ou texte libre), 12 images au plus, lues par une
//   requête à part (getGalerie) : une galerie en échec ne touche pas aux images des emplacements.
// - Le texte alternatif vient du back-office, dans la langue de la page. Une image « décorative » a un texte alternatif vide. Si le texte
//   manque dans cette langue : pour la MÊME image que celle du code, on garde le texte du code ; pour une autre image, un texte vide
//   (mieux vaut aucun texte qu'un texte qui décrit une autre photo), et le journal le dit.
// - Jamais bloquant, et toujours une image : si l'API ne répond pas, si le bloc est absent ou en brouillon, s'il n'a plus de lien ou si
//   la ligne est refusée, la page garde l'image du code (« secours »). Une photo ne peut pas être « masquée » : la mise en page en dépend.
// - Chaque valeur est vérifiée avant d'être utilisée ; une ligne refusée est ignorée, et son motif est signalé une fois (le numéro du lien,
//   jamais le contenu).

export const ROLES = ["principale", "secondaire"] as const;
export type RoleImage = (typeof ROLES)[number];
/** Le rôle des images d'une galerie (le rôle « galerie » de T rôle de média, étape 14.1). */
const ROLE_GALERIE = "galerie";

const MAX_IMAGES = 500;
const MAX_ALT = 300;
/** Une galerie montre 12 images au plus (la limite du back-office) ; le surplus éventuel est ignoré. */
export const MAX_GALERIE = 12;

type Candidate = { id: number; ordre: number; image: ImageSite };

/**
 * Les images d'un bloc et d'un rôle, dans l'ordre, à partir des lignes de v_bloc_media.
 * « secours » sert à retrouver le texte du code quand l'image choisie est la même que celle du code et que son texte manque.
 */
export function buildImages(
  locale: Locale,
  blocId: number,
  role: RoleImage | typeof ROLE_GALERIE,
  rows: unknown[],
  secours: ImageSite | null,
): { images: Candidate[]; refuses: string[]; vus: number } {
  const images: Candidate[] = [];
  const refuses: string[] = [];
  let vus = 0;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as { id?: unknown; blocId?: unknown; ordre?: unknown; role?: unknown; langue?: unknown; fichier?: unknown; largeur?: unknown; hauteur?: unknown; decoratif?: unknown; alt?: unknown };
    // Si l'API ignorait un filtre, on ne garde que la bonne langue, le bon bloc et le bon rôle.
    if (typeof r.langue === "string" && r.langue !== locale) continue;
    if (typeof r.blocId !== "number" || r.blocId !== blocId) continue;
    if (r.role !== role) continue;
    vus++;
    if (typeof r.id !== "number" || !Number.isSafeInteger(r.id) || typeof r.ordre !== "number" || !Number.isSafeInteger(r.ordre)) {
      refuses.push(`${typeof r.id === "number" ? r.id : "?"} (identifiant ou ordre)`);
      continue;
    }
    if (!estCheminAccepte(r.fichier)) {
      refuses.push(`${r.id} (fichier : doit être « /images/nom.webp » ou « /medias/nom-3f9a1c0d2b7e.webp »)`);
      continue;
    }
    const width = dimension(r.largeur);
    const height = dimension(r.hauteur);
    if (width === null || height === null) {
      refuses.push(`${r.id} (largeur ou hauteur absente ou invalide)`);
      continue;
    }
    let alt = "";
    if (r.decoratif !== true) {
      const texte = typeof r.alt === "string" ? r.alt.trim() : "";
      if (texte.length > MAX_ALT) {
        refuses.push(`${r.id} (texte alternatif trop long)`);
        continue;
      }
      if (texte !== "") alt = texte;
      else if (secours !== null && r.fichier === secours.src) alt = secours.alt;
      else refuses.push(`${r.id} (texte alternatif absent dans cette langue : image sans texte alternatif)`);
    }
    images.push({ id: r.id, ordre: r.ordre, image: { src: r.fichier, width, height, alt } });
  }
  images.sort((a, b) => a.ordre - b.ordre || a.id - b.id);
  return { images, refuses, vus };
}

const SECOURS = "les images du code sont utilisées";

/** Les lignes de v_bloc_media dans une langue (les images de toutes les pages). null = échec ou aucune image (les pages gardent celles du code). */
const fetchRows = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/vblocmedias/search",
    corps: { langue: locale },
    taille: MAX_IMAGES,
    nom: "des images",
    secours: SECOURS,
    vide: "aucune image de bloc publiée dans la base",
    unite: "images",
  }),
);

const signales = new Set<string>();

/**
 * L'image à afficher à un emplacement : la première image du rôle demandé dans le bloc, ou « secours » (l'image du code).
 * « bloc » est celui que la page a lu (getBloc) : sans bloc (absent, en brouillon, API éteinte), on rend « secours ».
 */
export async function getImage(locale: Locale, bloc: BlocLu | null, role: RoleImage, secours: ImageSite): Promise<ImageSite> {
  if (!bloc) return secours;
  const rows = await fetchRows(locale);
  if (!rows) return secours;
  const { images, refuses } = buildImages(locale, bloc.id, role, rows, secours);
  if (refuses.length > 0) {
    const cle = `${locale}/${bloc.id}/${role}/${refuses.join(",")}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] images du bloc ${bloc.id} (${role}, ${locale}) : ${refuses.length} point(s) à corriger : ${refuses.join(" ; ")}.`);
    }
  }
  const choisie = images[0]?.image;
  if (!choisie) return secours;
  // Une image envoyée depuis le back-office peut manquer sur le disque de l'API (Render gratuit, dossier vidé) : le site ne peut pas le
  // savoir ici, alors l'image du code l'accompagne, et le navigateur la remet si le fichier ne charge pas (components/ui/photo-media.tsx).
  return estCheminEnvoye(choisie.src) ? { ...choisie, secours } : choisie;
}

/** Les lignes de v_bloc_media de rôle « galerie » dans une langue. Aucune galerie n'est le cas normal : pas d'avertissement. */
const fetchGalerie = cache((locale: Locale): Promise<unknown[] | null> =>
  lireVue({
    route: "/vblocmedias/search",
    corps: { langue: locale, role: ROLE_GALERIE },
    taille: MAX_IMAGES,
    nom: "des galeries d'images",
    secours: "les galeries ne sont pas affichées",
    vide: "aucune image de galerie publiée dans la base",
    unite: "images de galerie",
    videNormal: true,
  }),
);

/**
 * La galerie d'un bloc (bandeau ou texte libre d'une page libre) : ses images dans l'ordre du back-office, 12 au plus. [] si le bloc n'a
 * pas de galerie, si l'API ne répond pas ou si aucune ligne n'est utilisable : la section s'affiche alors sans galerie.
 */
export async function getGalerie(locale: Locale, blocId: number): Promise<ImageSite[]> {
  const rows = await fetchGalerie(locale);
  if (!rows || rows.length === 0) return [];
  const { images, refuses } = buildImages(locale, blocId, ROLE_GALERIE, rows, null);
  if (refuses.length > 0) {
    const cle = `${locale}/${blocId}/${ROLE_GALERIE}/${refuses.join(",")}`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] galerie du bloc ${blocId} (${locale}) : ${refuses.length} point(s) à corriger : ${refuses.join(" ; ")}.`);
    }
  }
  if (images.length > MAX_GALERIE) {
    const cle = `${locale}/${blocId}/trop`;
    if (!signales.has(cle)) {
      signales.add(cle);
      console.warn(`[e-Fanamby] galerie du bloc ${blocId} (${locale}) : ${images.length} images, seules les ${MAX_GALERIE} premières sont affichées.`);
    }
  }
  return images.slice(0, MAX_GALERIE).map((c) => c.image);
}
