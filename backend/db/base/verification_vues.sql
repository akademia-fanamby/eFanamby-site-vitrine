SELECT n, verification, attendu, obtenu,
       CASE WHEN attendu = obtenu THEN 'OK' ELSE 'ÉCART' END AS resultat
FROM (
  -- v_page : 4 pages publiées x 4 langues ; l'essai (brouillon) et les mentions légales (archivées) sont absents
  SELECT 1 AS n, 'v_page : nombre de lignes' AS verification, '16' AS attendu, (SELECT count(*) FROM v_page)::text AS obtenu
  UNION ALL SELECT 2, 'v_page : pages visibles', 'contact,features,home,pricing',
         (SELECT string_agg(cle, ',' ORDER BY cle) FROM v_page WHERE langue = 'fr')
  UNION ALL SELECT 3, 'v_page : image de partage de l''accueil', '/images/maillot-academie-fanamby.webp',
         (SELECT partage_fichier FROM v_page WHERE cle = 'home' AND langue = 'fr')
  UNION ALL SELECT 4, 'v_page : titre SEO des tarifs en anglais', 'Pricing',
         (SELECT seo_titre FROM v_page WHERE cle = 'pricing' AND langue = 'en')

  -- v_menu : 7 liens visibles x 4 langues ; le bouton d'essai (page en brouillon), le lien légal (page archivée) et le lien masqué sont absents
  UNION ALL SELECT 5, 'v_menu : nombre de lignes', '28', (SELECT count(*) FROM v_menu)::text
  UNION ALL SELECT 6, 'v_menu : en-tête en français', 'Accueil,Fonctionnalités,Tarifs,Contact',
         (SELECT string_agg(libelle, ',' ORDER BY ordre) FROM v_menu WHERE emplacement = 'entete' AND langue = 'fr')
  UNION ALL SELECT 7, 'v_menu : pied de page en anglais (le dernier est un lien externe)', 'Features,Pricing,LinkedIn',
         (SELECT string_agg(libelle, ',' ORDER BY ordre) FROM v_menu WHERE emplacement = 'pied' AND langue = 'en')
  UNION ALL SELECT 8, 'v_menu : lien externe sans page', 'https://www.linkedin.com/company/e-Fanamby / pas de page',
         (SELECT lien_externe || ' / ' || COALESCE(page_cle, 'pas de page') FROM v_menu WHERE emplacement = 'pied' AND ordre = 5 AND langue = 'fr')
  UNION ALL SELECT 9, 'v_menu : bouton d''essai absent', '0', (SELECT count(*) FROM v_menu WHERE emplacement = 'entete_bouton')::text

  -- v_bloc : 11 blocs publiés (4 accueil, 1 fonctionnalités, 4 tarifs, 2 contact) x 4 langues ; bandeau archivé et page d'essai absents
  UNION ALL SELECT 10, 'v_bloc : nombre de lignes', '44', (SELECT count(*) FROM v_bloc)::text
  UNION ALL SELECT 11, 'v_bloc : blocs de l''accueil dans l''ordre', 'hero,cartes,cartes,chiffres',
         (SELECT string_agg(type, ',' ORDER BY ordre) FROM v_bloc WHERE page_cle = 'home' AND langue = 'fr')
  UNION ALL SELECT 12, 'v_bloc : blocs de la page d''essai', '0', (SELECT count(*) FROM v_bloc WHERE page_cle = 'trial')::text
  UNION ALL SELECT 13, 'v_bloc : titre du hero de l''accueil en français', E'Les données\nentrent en jeu.',
         (SELECT titre FROM v_bloc WHERE page_cle = 'home' AND ordre = 1 AND langue = 'fr')

  -- v_bloc_media : 6 images de blocs visibles x 4 langues (l'image du bloc d'essai est absente)
  UNION ALL SELECT 14, 'v_bloc_media : nombre de lignes', '24', (SELECT count(*) FROM v_bloc_media)::text
  UNION ALL SELECT 15, 'v_bloc_media : images du hero de l''accueil', 'principale:laptop_platform,secondaire:ball',
         (SELECT string_agg(role || ':' || media_nom, ',' ORDER BY bm.ordre) FROM v_bloc_media bm JOIN v_bloc b ON b.id = bm.bloc_id AND b.langue = bm.langue WHERE b.page_cle = 'home' AND b.ordre = 1 AND bm.langue = 'fr')
  UNION ALL SELECT 16, 'v_bloc_media : image décorative', 'true',
         (SELECT decoratif::text FROM v_bloc_media WHERE media_nom = 'notebook' AND langue = 'fr')

  -- v_bouton : 7 boutons de blocs visibles x 4 langues (le bouton du bandeau archivé est absent)
  UNION ALL SELECT 17, 'v_bouton : nombre de lignes', '28', (SELECT count(*) FROM v_bouton)::text
  UNION ALL SELECT 18, 'v_bouton : boutons du hero de l''accueil', 'Essai gratuit|plein,Voir une démo|contour',
         (SELECT string_agg(bt.libelle || '|' || bt.style, ',' ORDER BY bt.ordre) FROM v_bouton bt JOIN v_bloc b ON b.id = bt.bloc_id AND b.langue = bt.langue WHERE b.page_cle = 'home' AND b.ordre = 1 AND bt.langue = 'fr')

  -- v_element : 14 éléments publiés x 4 langues (carte problème et carte fonctionnalité en brouillon absentes)
  UNION ALL SELECT 19, 'v_element : nombre de lignes', '56', (SELECT count(*) FROM v_element)::text
  UNION ALL SELECT 20, 'v_element : carte traduite en français seulement, en anglais', '1',
         (SELECT count(*) FROM v_element WHERE langue = 'en' AND titre IS NULL AND texte IS NULL)::text
  UNION ALL SELECT 21, 'v_element : même carte, en français', '1',
         (SELECT count(*) FROM v_element WHERE langue = 'fr' AND titre LIKE '[TEST] Carte sans détail%')::text
  UNION ALL SELECT 22, 'v_element : chiffres clés du bloc « chiffres » (préfixe + valeur)', '23,+165',
         (SELECT string_agg(COALESCE(e.chiffre_prefixe, '') || e.chiffre_valeur, ',' ORDER BY e.ordre) FROM v_element e JOIN v_bloc b ON b.id = e.bloc_id AND b.langue = e.langue WHERE b.type = 'chiffres' AND e.chiffre_cle IS NOT NULL AND e.langue = 'fr')
  UNION ALL SELECT 23, 'v_element : cartes en brouillon visibles', '0',
         (SELECT count(*) FROM v_element WHERE titre LIKE '[TEST]%brouillon%' OR texte LIKE '[TEST]%brouillon%')::text
  UNION ALL SELECT 24, 'v_element : réponse de la FAQ avec jetons {prix:...}', '1',
         (SELECT count(*) FROM v_element WHERE langue = 'fr' AND texte LIKE '%{prix:club_coach}%{prix:medias}%{prix:federations}%{prix:scouting}%')::text

  -- v_element_detail : 5 détails d'éléments publiés x 4 langues (le détail de la carte en brouillon est absent)
  UNION ALL SELECT 25, 'v_element_detail : nombre de lignes', '20', (SELECT count(*) FROM v_element_detail)::text
  UNION ALL SELECT 26, 'v_element_detail : détail avec jeton {chiffre:...}', '1',
         (SELECT count(*) FROM v_element_detail WHERE langue = 'fr' AND texte LIKE '%{chiffre:indicateurs|nombre}%')::text

  -- v_offre : 3 offres publiées x 4 langues (Scouting en brouillon absente)
  UNION ALL SELECT 27, 'v_offre : nombre de lignes', '12', (SELECT count(*) FROM v_offre)::text
  UNION ALL SELECT 28, 'v_offre : offres dans l''ordre', 'club_coach,medias,federations',
         (SELECT string_agg(cle, ',' ORDER BY ordre) FROM v_offre WHERE langue = 'fr')
  UNION ALL SELECT 29, 'v_offre : prix mis en forme', '150.000 Ar,300.000 Ar,225.000 Ar',
         (SELECT string_agg(prix_affiche, ',' ORDER BY ordre) FROM v_offre WHERE langue = 'fr')
  UNION ALL SELECT 30, 'v_offre : unité de Médias en français / en malgache', '/match / NULL',
         (SELECT (SELECT COALESCE(unite, 'NULL') FROM v_offre WHERE cle = 'medias' AND langue = 'fr') || ' / ' || (SELECT COALESCE(unite, 'NULL') FROM v_offre WHERE cle = 'medias' AND langue = 'mg'))
  UNION ALL SELECT 31, 'v_offre : nom de l''offre Club/Coach', 'Club/Coach',
         (SELECT nom FROM v_offre WHERE cle = 'club_coach' AND langue = 'fr')

  -- v_offre_fonctionnalite : 3 + 2 + 2 fonctionnalités x 4 langues (Scouting absente)
  UNION ALL SELECT 32, 'v_offre_fonctionnalite : nombre de lignes', '28', (SELECT count(*) FROM v_offre_fonctionnalite)::text
  UNION ALL SELECT 33, 'v_offre_fonctionnalite : fonctionnalités par offre', 'club_coach=3,medias=2,federations=2',
         (SELECT string_agg(offre_cle || '=' || n, ',' ORDER BY o) FROM (SELECT offre_cle, count(*) AS n, min(offre_id) AS o FROM v_offre_fonctionnalite WHERE langue = 'fr' GROUP BY offre_cle) x)

  -- v_tableau : 8 lignes x 3 offres publiées x 4 langues
  UNION ALL SELECT 34, 'v_tableau : nombre de lignes', '96', (SELECT count(*) FROM v_tableau)::text
  UNION ALL SELECT 35, 'v_tableau : offre Scouting (brouillon)', '0', (SELECT count(*) FROM v_tableau WHERE offre_cle = 'scouting')::text
  UNION ALL SELECT 36, 'v_tableau : prix Club/Coach avec unité', '150.000 Ar /match',
         (SELECT texte FROM v_tableau WHERE ligne_ordre = 1 AND offre_cle = 'club_coach' AND langue = 'fr')
  UNION ALL SELECT 37, 'v_tableau : prix Fédérations sans unité (le prix seul, pas NULL)', '225.000 Ar',
         (SELECT texte FROM v_tableau WHERE ligne_ordre = 1 AND offre_cle = 'federations' AND langue = 'fr')
  UNION ALL SELECT 38, 'v_tableau : prix Médias dont l''unité n''est pas traduite en malgache', '300.000 Ar',
         (SELECT texte FROM v_tableau WHERE ligne_ordre = 1 AND offre_cle = 'medias' AND langue = 'mg')
  UNION ALL SELECT 39, 'v_tableau : ligne « Offre » calculée', 'Annotation de données / texte',
         (SELECT texte || ' / ' || type FROM v_tableau WHERE ligne_ordre = 2 AND offre_cle = 'club_coach' AND langue = 'fr')
  UNION ALL SELECT 40, 'v_tableau : types de cellule d''une ligne (Configuration tactique)', 'oui,non,vide',
         (SELECT string_agg(type, ',' ORDER BY offre_ordre) FROM v_tableau WHERE ligne_ordre = 6 AND langue = 'fr')
  UNION ALL SELECT 41, 'v_tableau : cellule « oui avec un mot »', 'oui_texte / Compétition',
         (SELECT type || ' / ' || texte FROM v_tableau WHERE ligne_ordre = 7 AND offre_cle = 'federations' AND langue = 'fr')
  UNION ALL SELECT 42, 'v_tableau : cellule absente (dernière ligne, Fédérations)', 'NULL / NULL',
         (SELECT COALESCE(type, 'NULL') || ' / ' || COALESCE(texte, 'NULL') FROM v_tableau WHERE ligne_ordre = 8 AND offre_cle = 'federations' AND langue = 'fr')
  UNION ALL SELECT 43, 'v_tableau : libellé de la ligne 3 en français', 'Accès au site',
         (SELECT libelle FROM v_tableau WHERE ligne_ordre = 3 AND offre_cle = 'club_coach' AND langue = 'fr')

  -- v_coordonnee : 4 coordonnées sur la page Contact + 2 dans le pied de page
  UNION ALL SELECT 44, 'v_coordonnee : nombre de lignes', '6', (SELECT count(*) FROM v_coordonnee)::text
  UNION ALL SELECT 45, 'v_coordonnee : page Contact dans l''ordre', 'email,linkedin,whatsapp,facebook',
         (SELECT string_agg(type, ',' ORDER BY ordre) FROM v_coordonnee WHERE emplacement = 'contact')
  UNION ALL SELECT 46, 'v_coordonnee : pied de page dans l''ordre', 'facebook,linkedin',
         (SELECT string_agg(type, ',' ORDER BY ordre) FROM v_coordonnee WHERE emplacement = 'pied')

  -- v_parametre : 8 paramètres x 4 langues ; un paramètre non traduit sort dans la langue par défaut
  UNION ALL SELECT 47, 'v_parametre : nombre de lignes', '32', (SELECT count(*) FROM v_parametre)::text
  UNION ALL SELECT 48, 'v_parametre : slogan traduit (anglais)', 'Trust the data.',
         (SELECT valeur FROM v_parametre WHERE cle = 'slogan' AND langue = 'en')
  UNION ALL SELECT 49, 'v_parametre : paramètre non traduit (espagnol = français)', '12',
         (SELECT valeur FROM v_parametre WHERE cle = 'duree_conservation_mois' AND langue = 'es')
  UNION ALL SELECT 50, 'v_parametre : délai du rapport en malgache', '3 andro',
         (SELECT valeur FROM v_parametre WHERE cle = 'delai_rapport' AND langue = 'mg')

  -- v_demande_a_purger : durée de conservation 12 mois, comptée depuis le traitement, ou depuis la création si jamais traitée
  UNION ALL SELECT 51, 'v_demande_a_purger : nombre de lignes', '3', (SELECT count(*) FROM v_demande_a_purger)::text
  UNION ALL SELECT 52, 'v_demande_a_purger : demandes à supprimer',
         'ancien.traite@exemple.test,jamais.traitee@exemple.test,limite.depassee@exemple.test',
         (SELECT string_agg(email, ',' ORDER BY email) FROM v_demande_a_purger)
  UNION ALL SELECT 53, 'v_demande_a_purger : statuts (traitée, puis deux jamais traitées)', 'traite,nouveau,nouveau',
         (SELECT string_agg(statut, ',' ORDER BY email) FROM v_demande_a_purger)
  UNION ALL SELECT 54, 'v_demande_a_purger : date de suppression = (traitement ou, à défaut, création) + 12 mois', '3',
         (SELECT count(*) FROM v_demande_a_purger WHERE date_suppression = COALESCE(date_traitement, date_creation) + INTERVAL '12 months')::text
) t
ORDER BY n;
