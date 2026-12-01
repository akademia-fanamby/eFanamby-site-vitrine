-- psql -v role=role_vitrine -f backend/db/permissions.sql
GRANT CONNECT ON DATABASE :"DBNAME" TO :"role";
GRANT USAGE ON SCHEMA public TO :"role";
GRANT SELECT ON t_langue, t_page, t_bloc, t_message_vitrine, t_contenu, t_chiffre, t_media,
  t_politique_demande, v_page, v_offre_fonctionnalite, v_vitrine_offre,
  v_vitrine_tableau, v_coordonnee, v_menu TO :"role";
GRANT INSERT (type_demande_code, nom, structure, email, message, langue_id, page_origine,
  consentement, date_consentement, version_consentement, statut_demande_code)
  ON t_demande TO :"role";
