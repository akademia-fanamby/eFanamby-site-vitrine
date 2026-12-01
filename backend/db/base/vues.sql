-- =====================================================================
--   v_page        pages publiées : SEO, indexation, image de partage
--   v_menu        liens visibles de l'en-tête et du pied de page
--   v_bloc        blocs publiés d'une page
--   v_bloc_media  images des blocs publiés (une ligne par image, rôle et langue du texte alternatif)
--   v_bouton      boutons des blocs publiés
--   v_element     éléments publiés des blocs publiés, avec image et chiffre joints
--   v_element_detail   détails des éléments publiés (une ligne par détail)
--   v_offre       offres publiées, avec le prix déjà mis en forme (150.000 Ar)
--   v_offre_fonctionnalite   fonctionnalités des offres publiées (une ligne par fonctionnalité)
--   v_tableau     cellules du tableau comparatif, lignes calculées comprises
--   v_coordonnee  coordonnées par emplacement (page Contact, pied de page)
--   v_parametre   paramètres du site (un paramètre sans traduction sort dans la langue par défaut)
--   v_demande_a_purger   demandes dont la durée de conservation est dépassée, traitées ou non (pour la tâche de nettoyage)
-- =====================================================================

-- ---------------------------------------------------------------------
-- v_page : une ligne par page publiée et par langue
-- ---------------------------------------------------------------------
CREATE VIEW v_page AS
SELECT p.id,
       p.type_page_code AS cle,
       p.slug,
       l.code  AS langue,
       ct.valeur AS seo_titre,
       cd.valeur AS seo_description,
       p.indexable,
       m.fichier AS partage_fichier,
       m.largeur AS partage_largeur,
       m.hauteur AS partage_hauteur
FROM t_page p
CROSS JOIN t_langue l
LEFT JOIN t_contenu ct ON ct.texte_id = p.seo_titre_id       AND ct.langue_id = l.id
LEFT JOIN t_contenu cd ON cd.texte_id = p.seo_description_id AND cd.langue_id = l.id
LEFT JOIN t_media m ON m.id = p.image_partage_id
WHERE p.statut_code = 'publie'
ORDER BY p.type_page_code, l.ordre;

-- ---------------------------------------------------------------------
-- v_menu : une ligne par lien visible et par langue ; page_slug = « / » pour l'accueil, lien_externe pour un autre site
-- ---------------------------------------------------------------------
CREATE VIEW v_menu AS
SELECT mn.id,
       mn.emplacement_code AS emplacement,
       mn.ordre,
       l.code  AS langue,
       cl.valeur AS libelle,
       p.type_page_code AS page_cle,
       p.slug  AS page_slug,
       mn.lien_externe
FROM t_menu mn
LEFT JOIN t_page p ON p.id = mn.page_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu cl ON cl.texte_id = mn.libelle_id AND cl.langue_id = l.id
WHERE mn.visible
  AND (mn.page_id IS NULL OR p.statut_code = 'publie')
ORDER BY mn.emplacement_code, mn.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_bloc : les blocs publiés des pages publiées, dans l'ordre de la page, par langue
--          (les images d'un bloc sont dans v_bloc_media)
-- ---------------------------------------------------------------------
CREATE VIEW v_bloc AS
SELECT b.id,
       b.page_id,
       p.type_page_code AS page_cle,
       b.ordre,
       b.type_bloc_code AS type,
       b.variante_code  AS variante,
       l.code  AS langue,
       ct.valeur AS titre,
       ca.valeur AS accent,
       cx.valeur AS texte
FROM t_bloc b
JOIN t_page p ON p.id = b.page_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu ct ON ct.texte_id = b.titre_id  AND ct.langue_id = l.id
LEFT JOIN t_contenu ca ON ca.texte_id = b.accent_id AND ca.langue_id = l.id
LEFT JOIN t_contenu cx ON cx.texte_id = b.texte_id  AND cx.langue_id = l.id
WHERE b.statut_code = 'publie' AND p.statut_code = 'publie'
ORDER BY p.type_page_code, b.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_bloc_media : les images des blocs publiés, par langue (texte alternatif), dans l'ordre du bloc
--                role = principale ou secondaire (ex. le ballon de l'accueil)
-- ---------------------------------------------------------------------
CREATE VIEW v_bloc_media AS
SELECT bm.id,
       bm.bloc_id,
       bm.ordre,
       bm.role_media_code AS role,
       l.code  AS langue,
       m.nom   AS media_nom,
       m.fichier, m.largeur, m.hauteur, m.decoratif,
       ca.valeur AS alt
FROM t_bloc_media bm
JOIN t_bloc b ON b.id = bm.bloc_id
JOIN t_page p ON p.id = b.page_id
JOIN t_media m ON m.id = bm.media_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu ca ON ca.texte_id = m.alt_id AND ca.langue_id = l.id
WHERE b.statut_code = 'publie' AND p.statut_code = 'publie'
ORDER BY bm.bloc_id, bm.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_bouton : les boutons d'un bloc publié, par langue
-- ---------------------------------------------------------------------
CREATE VIEW v_bouton AS
SELECT bt.id,
       bt.bloc_id,
       bt.ordre,
       l.code AS langue,
       cl.valeur AS libelle,
       bt.lien,
       bt.style_bouton_code AS style,
       bt.icone
FROM t_bouton bt
JOIN t_bloc b ON b.id = bt.bloc_id
JOIN t_page p ON p.id = b.page_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu cl ON cl.texte_id = bt.libelle_id AND cl.langue_id = l.id
WHERE b.statut_code = 'publie' AND p.statut_code = 'publie'
ORDER BY bt.bloc_id, bt.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_element : les éléments publiés d'un bloc publié, par langue
--             media_* = image de l'élément ; chiffre_* = chiffre clé relié (prefixe + valeur + suffixe : « + » « 165 »)
--             les détails sont dans v_element_detail
-- ---------------------------------------------------------------------
CREATE VIEW v_element AS
SELECT e.id,
       e.bloc_id,
       e.ordre,
       l.code AS langue,
       ct.valeur AS titre,
       cx.valeur AS texte,
       e.icone,
       e.style_element_code AS style,
       m.fichier AS media_fichier, m.largeur AS media_largeur, m.hauteur AS media_hauteur, m.decoratif AS media_decoratif,
       ca.valeur AS media_alt,
       c.cle     AS chiffre_cle,
       c.prefixe AS chiffre_prefixe,
       c.valeur  AS chiffre_valeur,
       c.suffixe AS chiffre_suffixe
FROM t_element e
JOIN t_bloc b ON b.id = e.bloc_id
JOIN t_page p ON p.id = b.page_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu ct ON ct.texte_id = e.titre_id   AND ct.langue_id = l.id
LEFT JOIN t_contenu cx ON cx.texte_id = e.texte_id   AND cx.langue_id = l.id
LEFT JOIN t_media m ON m.id = e.media_id
LEFT JOIN t_contenu ca ON ca.texte_id = m.alt_id AND ca.langue_id = l.id
LEFT JOIN t_chiffre c ON c.id = e.chiffre_id
WHERE e.statut_code = 'publie' AND b.statut_code = 'publie' AND p.statut_code = 'publie'
ORDER BY e.bloc_id, e.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_element_detail : les détails des éléments publiés (cartes dépliables), une ligne par détail et par langue
-- ---------------------------------------------------------------------
CREATE VIEW v_element_detail AS
SELECT d.id,
       d.element_id,
       e.bloc_id,
       d.ordre,
       l.code AS langue,
       cd.valeur AS texte
FROM t_element_detail d
JOIN t_element e ON e.id = d.element_id
JOIN t_bloc b ON b.id = e.bloc_id
JOIN t_page p ON p.id = b.page_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu cd ON cd.texte_id = d.texte_id AND cd.langue_id = l.id
WHERE e.statut_code = 'publie' AND b.statut_code = 'publie' AND p.statut_code = 'publie'
ORDER BY d.element_id, d.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_offre : les offres publiées, par langue ; prix_affiche = « 150.000 Ar » (même format dans les 4 langues)
-- ---------------------------------------------------------------------
CREATE VIEW v_offre AS
SELECT o.id,
       o.cle,
       o.ordre,
       l.code AS langue,
       cn.valeur AS nom,
       o.prix,
       o.devise_code,
       dv.symbole AS devise,
       replace(to_char(o.prix, 'FM999,999,999'), ',', '.') || ' ' || dv.symbole AS prix_affiche,
       cu.valeur AS unite,
       ct.valeur AS type_offre
FROM t_offre o
JOIN t_devise dv ON dv.code = o.devise_code
CROSS JOIN t_langue l
LEFT JOIN t_contenu cn ON cn.texte_id = o.nom_id        AND cn.langue_id = l.id
LEFT JOIN t_contenu cu ON cu.texte_id = o.unite_id      AND cu.langue_id = l.id
LEFT JOIN t_contenu ct ON ct.texte_id = o.type_offre_id AND ct.langue_id = l.id
WHERE o.statut_code = 'publie'
ORDER BY o.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_offre_fonctionnalite : les fonctionnalités des offres publiées, une ligne par fonctionnalité et par langue
-- ---------------------------------------------------------------------
CREATE VIEW v_offre_fonctionnalite AS
SELECT f.id,
       f.offre_id,
       o.cle  AS offre_cle,
       f.ordre,
       l.code AS langue,
       cf.valeur AS texte
FROM t_offre_fonctionnalite f
JOIN t_offre o ON o.id = f.offre_id
CROSS JOIN t_langue l
LEFT JOIN t_contenu cf ON cf.texte_id = f.texte_id AND cf.langue_id = l.id
WHERE o.statut_code = 'publie'
ORDER BY o.ordre, f.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_tableau : le tableau comparatif, une ligne par (ligne du tableau x offre publiée x langue).
--   Ligne de type de calcul 'prix'  : texte = « 150.000 Ar /match » (prix_affiche + unité), type 'texte' ;
--                                     une offre sans unité (ou sans traduction de l'unité) affiche le prix seul
--   Ligne de type de calcul 'offre' : texte = type_offre de l'offre, type 'texte'
--   Autre ligne                     : type et texte viennent de t_tableau_cellule
--   Les titres de colonnes du tableau sont le nom de v_offre (même source que les cartes).
-- ---------------------------------------------------------------------
CREATE VIEW v_tableau AS
SELECT li.bloc_id,
       li.id      AS ligne_id,
       li.ordre   AS ligne_ordre,
       o.langue,
       cl.valeur  AS libelle,
       o.id       AS offre_id,
       o.cle      AS offre_cle,
       o.ordre    AS offre_ordre,
       CASE WHEN li.type_calcul_code IS NOT NULL THEN 'texte' ELSE ce.type_cellule_code END AS type,
       CASE li.type_calcul_code WHEN 'prix'  THEN o.prix_affiche || COALESCE(' ' || o.unite, '')
                   WHEN 'offre' THEN o.type_offre
                   ELSE cc.valeur END AS texte
FROM t_tableau_ligne li
JOIN t_bloc b ON b.id = li.bloc_id
JOIN t_page p ON p.id = b.page_id
CROSS JOIN v_offre o
JOIN t_langue l ON l.code = o.langue
LEFT JOIN t_contenu cl ON cl.texte_id = li.libelle_id AND cl.langue_id = l.id
LEFT JOIN t_tableau_cellule ce ON ce.ligne_id = li.id AND ce.offre_id = o.id
LEFT JOIN t_contenu cc ON cc.texte_id = ce.texte_id AND cc.langue_id = l.id
WHERE b.statut_code = 'publie' AND p.statut_code = 'publie'
ORDER BY li.bloc_id, li.ordre, o.ordre, l.ordre;

-- ---------------------------------------------------------------------
-- v_coordonnee : les coordonnées par emplacement (contact = page Contact, pied = pied de page), triées par ordre
-- ---------------------------------------------------------------------
CREATE VIEW v_coordonnee AS
SELECT c.id,
       ce.emplacement_code AS emplacement,
       ce.ordre,
       c.type_coordonnee_code AS type,
       c.libelle,
       c.lien
FROM t_coordonnee_emplacement ce
JOIN t_coordonnee c ON c.id = ce.coordonnee_id
ORDER BY ce.emplacement_code, ce.ordre;

-- ---------------------------------------------------------------------
-- v_parametre : un paramètre par langue ; sans traduction dans la langue demandée, le texte de la langue par défaut
-- ---------------------------------------------------------------------
CREATE VIEW v_parametre AS
SELECT pa.id,
       pa.cle,
       l.code AS langue,
       COALESCE(c.valeur, cd.valeur) AS valeur
FROM t_parametre pa
CROSS JOIN t_langue l
JOIN t_langue d ON d.par_defaut
LEFT JOIN t_contenu c  ON c.texte_id  = pa.valeur_id AND c.langue_id  = l.id
LEFT JOIN t_contenu cd ON cd.texte_id = pa.valeur_id AND cd.langue_id = d.id
ORDER BY pa.cle, l.ordre;

-- ---------------------------------------------------------------------
-- v_demande_a_purger : les demandes à supprimer, dont la durée de conservation (paramètre duree_conservation_mois, en mois)
--                      est dépassée. Le délai se compte à partir du traitement de la demande ; une demande jamais traitée
--                      (nouveau, en_cours) est donc supprimée elle aussi, le délai se comptant alors depuis sa création :
--                      aucune demande n'est conservée indéfiniment (durée de conservation RGPD).
--                      La tâche planifiée fait DELETE ... WHERE id IN (cette vue)
-- ---------------------------------------------------------------------
CREATE VIEW v_demande_a_purger AS
SELECT d.id,
       d.type_demande_code AS type,
       d.email,
       d.statut_demande_code AS statut,
       d.date_creation,
       d.date_traitement,
       COALESCE(d.date_traitement, d.date_creation) + (CAST(pc.valeur AS INTEGER) * INTERVAL '1 month') AS date_suppression
FROM t_demande d
JOIN t_parametre pa ON pa.cle = 'duree_conservation_mois'
JOIN t_langue dl ON dl.par_defaut
JOIN t_contenu pc ON pc.texte_id = pa.valeur_id AND pc.langue_id = dl.id
WHERE COALESCE(d.date_traitement, d.date_creation) + (CAST(pc.valeur AS INTEGER) * INTERVAL '1 month') <= now();
