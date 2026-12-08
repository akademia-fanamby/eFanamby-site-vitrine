// Étape 06 : génère le script SQL qui charge dans la base (t_texte, t_contenu, t_message_vitrine) tous les textes
// des dictionnaires du site (src/i18n/messages), pour que le back-office puisse les modifier.
//
// Usage (depuis le dossier 04_site_vitrine) :
//   npm run export:sql
//   npm run export:sql -- --out ..\01_base_de_donnees\sql\08_contenu_reel.sql
//
// Le fichier produit est rejouable et ne remplace jamais un texte déjà présent dans la base. À régénérer seulement
// quand les fichiers de langue changent (nouveau texte, nouvelle langue).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { LOCALES } from "../src/i18n/config";
import { planKeys, readKey } from "../src/i18n/flatten";
import { en } from "../src/i18n/messages/en";
import { es } from "../src/i18n/messages/es";
import { fr } from "../src/i18n/messages/fr";
import { mg } from "../src/i18n/messages/mg";

const dicts = { fr, en, mg, es } as const;

const argOut = process.argv.indexOf("--out");
const out = resolve(process.cwd(), argOut >= 0 && process.argv[argOut + 1] ? process.argv[argOut + 1] : "../01_base_de_donnees/sql/08_contenu_reel.sql");

/** Texte SQL entre apostrophes ; les retours à la ligne passent par chr(10) (le fichier reste valide même si un éditeur change ses fins de ligne). */
function lit(s: string): string {
  if (/[\u0000-\u0009\u000b-\u001f\u007f]/.test(s)) throw new Error(`Caractère de contrôle inattendu dans : ${JSON.stringify(s.slice(0, 60))}`);
  return s
    .split("\n")
    .map((part) => `'${part.replace(/'/g, "''")}'`)
    .join(" || chr(10) || ");
}

const { keys, skipped } = planKeys(fr, [en, mg, es]);

const rows: string[] = [];
keys.forEach((key, i) => {
  for (const locale of LOCALES) {
    const valeur = readKey(dicts[locale], key);
    if (valeur === undefined || valeur.trim() === "") throw new Error(`Texte manquant ou vide : ${locale} ${key.chemin}`);
    rows.push(`  (${lit(key.chemin)}, '${locale}', ${i + 1}, ${lit(valeur)})`);
  }
});

const sql = `-- 08_contenu_reel.sql : etape 06, contenu reel du site vitrine.
-- Fichier GENERE par 04_site_vitrine/scripts/export-messages-sql.ts (npm run export:sql) : ne pas le modifier a la main.
--
-- Charge dans la base les textes des quatre fichiers de langue du site (fr, en, mg, es) :
--   ${keys.length} cles du site x ${LOCALES.length} langues = ${rows.length} textes.
-- Chaque cle devient une ligne de t_message_vitrine (chemin) reliee a un t_texte, avec une ligne t_contenu par langue.
-- ${keys.filter((k) => k.lines).length} cles sont des listes de lignes (titre sur deux lignes, liste a puces) : une ligne par element, separees par un retour a la ligne.
-- Laisses dans les fichiers du site : ${skipped.length} codes techniques du tableau comparatif (yes, no, empty, yes:...).
--
-- Rejouable : une cle deja enregistree dans t_message_vitrine (par exemple les cles du jeu de test) n'est JAMAIS touchee,
-- ni son texte, ni ses traductions. Tout est dans une seule transaction : en cas d'erreur, rien n'est charge.
--
-- Lancer avec psql (jamais en collant le contenu dans la console) :
--   psql -U postgres -d db_efanamby -v ON_ERROR_STOP=1 -f sql/08_contenu_reel.sql
SET client_encoding = 'UTF8';

BEGIN;

CREATE TEMP TABLE tmp_message (
  chemin  TEXT    NOT NULL,
  langue  TEXT    NOT NULL,
  ordre   INTEGER NOT NULL,
  valeur  TEXT    NOT NULL,
  PRIMARY KEY (chemin, langue)
) ON COMMIT DROP;

INSERT INTO tmp_message (chemin, langue, ordre, valeur) VALUES
${rows.join(",\n")};

DO $$
DECLARE
  v_total    integer;
  v_nouvelles integer;
  v_textes   integer;
BEGIN
  IF EXISTS (SELECT 1 FROM tmp_message m WHERE NOT EXISTS (SELECT 1 FROM t_langue l WHERE l.code = m.langue)) THEN
    RAISE EXCEPTION 'Une langue du script (fr, en, mg, es) est absente de t_langue : charge d''abord 05_reference.sql (etape 01).';
  END IF;

  SELECT count(DISTINCT chemin) INTO v_total FROM tmp_message;

  -- Les cles pas encore enregistrees, chacune avec un nouvel identifiant de texte (dans l'ordre du dictionnaire).
  CREATE TEMP TABLE tmp_cle (chemin TEXT[] PRIMARY KEY, texte_id INTEGER NOT NULL) ON COMMIT DROP;
  INSERT INTO tmp_cle (chemin, texte_id)
  SELECT s.chemin, nextval(pg_get_serial_sequence('t_texte', 'id'))
  FROM (
    SELECT string_to_array(m.chemin, '.') AS chemin, min(m.ordre) AS ordre
    FROM tmp_message m
    WHERE NOT EXISTS (SELECT 1 FROM t_message_vitrine v WHERE v.chemin = string_to_array(m.chemin, '.'))
    GROUP BY m.chemin
    ORDER BY min(m.ordre)
  ) s;
  GET DIAGNOSTICS v_nouvelles = ROW_COUNT;

  INSERT INTO t_texte (id) OVERRIDING SYSTEM VALUE SELECT texte_id FROM tmp_cle;
  INSERT INTO t_message_vitrine (chemin, texte_id) SELECT chemin, texte_id FROM tmp_cle;

  INSERT INTO t_contenu (texte_id, langue_id, valeur)
  SELECT c.texte_id, l.id, m.valeur
  FROM tmp_message m
  JOIN tmp_cle c ON c.chemin = string_to_array(m.chemin, '.')
  JOIN t_langue l ON l.code = m.langue
  ORDER BY c.texte_id, l.ordre;
  GET DIAGNOSTICS v_textes = ROW_COUNT;

  RAISE NOTICE 'Contenu du site : % cles dans le script, % ajoutees, % deja presentes (non modifiees), % textes ajoutes.',
    v_total, v_nouvelles, v_total - v_nouvelles, v_textes;
END
$$;

COMMIT;

SELECT (SELECT count(*) FROM t_message_vitrine) AS cles_du_site,
       (SELECT count(*) FROM v_vitrine_message WHERE langue = 'fr') AS lignes_fr,
       (SELECT count(*) FROM v_vitrine_message) AS lignes_toutes_langues;
`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, sql, { encoding: "utf8" });

console.log(`${keys.length} clés, ${rows.length} textes (${LOCALES.length} langues) → ${out}`);
console.log(`${keys.filter((k) => k.lines).length} listes de lignes ; ${skipped.length} codes techniques laissés dans les fichiers.`);
