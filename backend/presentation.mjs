import { IMG } from "../src/lib/images.ts";
import { NAV_KEYS } from "../src/lib/site.ts";

export async function writePresentation(client) {
  const groups = [
    ["entete", NAV_KEYS.map((key) => [key, ["nav", key]])],
    ["entete_bouton", [["trial", ["common", "trial"]]]],
    ["pied", NAV_KEYS.filter((key) => key !== "home").map((key) => [key, ["nav", key]])],
    ["pied_legal", ["legal", "terms", "privacy"].map((key) => [key, ["footer", key]])],
  ];

  for (const [placement, entries] of groups) {
    for (const [index, [page, path]] of entries.entries()) {
      const result = await client.query(`
        INSERT INTO t_menu (libelle_id, page_id, emplacement_code, ordre)
        SELECT m.texte_id,p.id,$1,$2 FROM t_message_vitrine m CROSS JOIN t_page p
        WHERE m.chemin=$3 AND p.type_page_code=$4
      `, [placement, index + 1, path, page]);
      if (result.rowCount !== 1) throw new Error(`Entrée de menu sans texte ou sans page : ${page}`);
    }
  }

  for (const [key, image] of Object.entries(IMG)) {
    const name = key.replace(/[A-Z]/g, (letter) => "_" + letter.toLowerCase());
    await client.query(`
      INSERT INTO t_media (type_media_code, nom, fichier, largeur, hauteur, alt_id, decoratif)
      SELECT 'image',$1,$2,$3,$4,CASE WHEN $5 THEN NULL ELSE m.texte_id END,$5
      FROM t_message_vitrine m WHERE m.chemin=$6
    `, [name, image.src, image.width, image.height, ["notebook", "pitch"].includes(key), ["alt", key]]);
  }
  await client.query(`
    UPDATE t_page SET image_partage_id=(SELECT id FROM t_media WHERE nom='jersey')
    WHERE type_page_code='home'
  `);
}
