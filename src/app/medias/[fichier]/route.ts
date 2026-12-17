import { apiBase, apiKey } from "@/i18n/api";
import { NOM_FICHIER_ENVOYE, typeDuFichierEnvoye } from "@/lib/medias";

// Les images envoyées depuis le back-office (étape 14.3) : « /medias/photo_equipe-3f9a1c0d2b7e.webp ».
//
// Le fichier vit dans le dossier de l'API. Le site le lui demande (GET /tmedias/fichier?f=…) avec la clé du site, qui part dans l'en-tête
// X-Api-Key et n'est jamais envoyée au navigateur, puis le renvoie tel quel. Le nom contient une empreinte du contenu : l'adresse d'une image
// ne change jamais sans que son contenu change, d'où un cache d'un an, « immutable » (navigateur et CDN).
//
// - Un nom qui n'a pas exactement la forme fabriquée par l'API est refusé AVANT tout appel (404) : rien de ce que le visiteur écrit dans
//   l'adresse n'atteint l'API, sauf un nom valide.
// - Fichier inconnu, supprimé ou absent du disque de l'API : 404. API éteinte, trop lente ou en erreur : 503 (jamais mis en cache).
//   Dans les deux cas, la réponse d'erreur n'a pas de cache : un fichier qui revient (disque restauré) s'affiche tout de suite.
// - Le type de contenu est celui de l'extension du nom (déjà vérifiée), jamais celui que l'API annonce.

const DELAI_MS = 15_000;
const TAILLE_MAX = 4 * 1024 * 1024; // l'API refuse plus de 3 Mo à l'envoi ; on s'arrête à 4 Mo quoi qu'elle réponde

const SANS_CACHE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } as const;

function erreur(status: 404 | 503): Response {
  return new Response(null, { status, headers: SANS_CACHE });
}

export async function GET(_request: Request, contexte: { params: Promise<{ fichier: string }> }): Promise<Response> {
  const { fichier } = await contexte.params;
  if (!NOM_FICHIER_ENVOYE.test(fichier)) return erreur(404);
  const base = apiBase();
  if (!base) return erreur(404);
  const cle = apiKey();
  let reponse: Response;
  try {
    reponse = await fetch(`${base}/tmedias/fichier?f=${encodeURIComponent(fichier)}`, {
      headers: { Accept: "image/*", ...(cle ? { "X-Api-Key": cle } : {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(DELAI_MS),
    });
  } catch {
    return erreur(503);
  }
  if (reponse.status === 404) return erreur(404);
  if (!reponse.ok || !reponse.body) return erreur(503);
  const annonce = Number(reponse.headers.get("content-length"));
  if (Number.isFinite(annonce) && annonce > TAILLE_MAX) return erreur(503);
  let octets: ArrayBuffer;
  try {
    octets = await reponse.arrayBuffer();
  } catch {
    return erreur(503);
  }
  if (octets.byteLength === 0 || octets.byteLength > TAILLE_MAX) return erreur(503);
  return new Response(octets, {
    status: 200,
    headers: {
      "Content-Type": typeDuFichierEnvoye(fichier),
      "Content-Length": String(octets.byteLength),
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
