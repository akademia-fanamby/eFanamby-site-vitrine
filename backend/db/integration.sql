-- Les clés du dictionnaire relient les composants existants aux textes traduits.
CREATE TABLE t_message_vitrine (
  chemin TEXT[] PRIMARY KEY CHECK (cardinality(chemin) > 0),
  texte_id INTEGER NOT NULL UNIQUE REFERENCES t_texte(id)
);

-- Le libellé de carte reste le repli pour les offres existantes.
ALTER TABLE t_offre ADD COLUMN libelle_comparatif_id INTEGER REFERENCES t_texte(id);

-- Un entier PostgreSQL peut avoir dix chiffres.
CREATE VIEW v_vitrine_offre AS
SELECT id, cle, ordre, langue, nom, prix, devise_code, devise,
       replace(to_char(prix, 'FM9,999,999,999'), ',', '.') || ' ' || devise AS prix_affiche,
       unite, type_offre
FROM v_offre;

CREATE VIEW v_vitrine_tableau AS
SELECT v.bloc_id, v.ligne_id, v.ligne_ordre, v.langue, v.libelle, v.offre_id,
       v.offre_cle, v.offre_ordre, v.type,
       CASE li.type_calcul_code
         WHEN 'offre' THEN COALESCE(c.valeur, v.texte)
         WHEN 'prix' THEN o.prix_affiche || COALESCE(' ' || o.unite, '')
         ELSE v.texte
       END AS texte
FROM v_tableau v
JOIN t_tableau_ligne li ON li.id = v.ligne_id
JOIN t_offre f ON f.id = v.offre_id
JOIN t_langue l ON l.code = v.langue
JOIN v_vitrine_offre o ON o.id = v.offre_id AND o.langue = v.langue
LEFT JOIN t_contenu c ON c.texte_id = f.libelle_comparatif_id AND c.langue_id = l.id;

-- Le réglage de purge est indépendant de la disponibilité des traductions.
CREATE TABLE t_politique_demande (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  conservation_mois INTEGER NOT NULL CHECK (conservation_mois BETWEEN 1 AND 1200),
  version_consentement VARCHAR(20) NOT NULL CHECK (btrim(version_consentement) <> '')
);

CREATE OR REPLACE VIEW v_demande_a_purger AS
SELECT d.id, d.type_demande_code AS type, d.email, d.statut_demande_code AS statut,
       d.date_creation, d.date_traitement,
       COALESCE(d.date_traitement, d.date_creation) + make_interval(months => p.conservation_mois) AS date_suppression
FROM t_demande d
CROSS JOIN t_politique_demande p
WHERE COALESCE(d.date_traitement, d.date_creation) + make_interval(months => p.conservation_mois) <= now();
