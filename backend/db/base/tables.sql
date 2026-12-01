CREATE DOMAIN d_cle AS VARCHAR(40)
  CHECK (VALUE ~ '^[a-z0-9_]+$');
CREATE DOMAIN d_slug AS VARCHAR(60)
  CHECK (VALUE ~ '^/([a-z0-9-]+)?$');
CREATE DOMAIN d_lien AS VARCHAR(500)
  CHECK (VALUE ~ '^(/|https?://|mailto:)');
CREATE DOMAIN d_lien_externe AS VARCHAR(500)
  CHECK (VALUE ~ '^(https?://|mailto:)');

CREATE TABLE t_langue (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code        VARCHAR(5)  NOT NULL UNIQUE,
  nom         VARCHAR(40) NOT NULL,
  ordre       INTEGER NOT NULL,
  ouverte     BOOLEAN NOT NULL DEFAULT FALSE,
  par_defaut  BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT ux_langue_ordre UNIQUE (ordre) DEFERRABLE INITIALLY DEFERRED
);
CREATE UNIQUE INDEX ux_langue_defaut ON t_langue (par_defaut) WHERE par_defaut;

CREATE TABLE t_role (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_statut (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_statut_demande (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_page (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_bloc (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_variante_bloc (
  type_bloc_code  VARCHAR(30) NOT NULL REFERENCES t_type_bloc (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  code            VARCHAR(30) NOT NULL,
  libelle         VARCHAR(80) NOT NULL,
  PRIMARY KEY (type_bloc_code, code)
);

CREATE TABLE t_emplacement (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_style_bouton (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_style_element (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_cellule (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_calcul (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_coordonnee (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_demande (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_type_media (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_role_media (
  code     VARCHAR(30) PRIMARY KEY,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_devise (
  code     VARCHAR(3)  PRIMARY KEY,
  symbole  VARCHAR(10) NOT NULL,
  libelle  VARCHAR(80) NOT NULL
);

CREATE TABLE t_utilisateur (
  id                        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom                       VARCHAR(100) NOT NULL,
  email                     VARCHAR(254) NOT NULL,
  mot_de_passe_hash         VARCHAR(255) NOT NULL,
  role_code                 VARCHAR(30) NOT NULL REFERENCES t_role (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  actif                     BOOLEAN NOT NULL DEFAULT TRUE,
  date_derniere_connexion   TIMESTAMP,
  echecs_connexion          INTEGER NOT NULL DEFAULT 0,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ck_utilisateur_hash CHECK (mot_de_passe_hash ~ '^\$(2[aby]|argon2(id|i|d))\$'),
  CONSTRAINT ck_utilisateur_echecs CHECK (echecs_connexion >= 0)
);
CREATE UNIQUE INDEX ux_utilisateur_email ON t_utilisateur (lower(email));
CREATE INDEX ix_utilisateur_role ON t_utilisateur (role_code);

CREATE TABLE t_texte (
  id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY
);

CREATE TABLE t_contenu (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  texte_id   INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE CASCADE,
  langue_id  INTEGER NOT NULL REFERENCES t_langue (id) ON DELETE RESTRICT,
  valeur     TEXT NOT NULL,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_contenu UNIQUE (texte_id, langue_id)
);
CREATE INDEX ix_contenu_langue ON t_contenu (langue_id);

CREATE TABLE t_media (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_media_code  VARCHAR(30) NOT NULL REFERENCES t_type_media (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  nom           d_cle NOT NULL UNIQUE,
  fichier       VARCHAR(255) NOT NULL UNIQUE,
  largeur       INTEGER,
  hauteur       INTEGER,
  alt_id        INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  decoratif     BOOLEAN NOT NULL DEFAULT FALSE,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ck_media_dimensions CHECK ((largeur IS NULL AND hauteur IS NULL) OR (largeur IS NOT NULL AND hauteur IS NOT NULL AND largeur > 0 AND hauteur > 0))
);
CREATE INDEX ix_media_type ON t_media (type_media_code);

CREATE TABLE t_page (
  id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_page_code      VARCHAR(30) NOT NULL UNIQUE REFERENCES t_type_page (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  slug                d_slug NOT NULL UNIQUE,
  seo_titre_id        INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  seo_description_id  INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  image_partage_id    INTEGER REFERENCES t_media (id) ON DELETE RESTRICT,
  indexable           BOOLEAN NOT NULL DEFAULT TRUE,
  statut_code         VARCHAR(30) NOT NULL REFERENCES t_statut (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT
);
CREATE INDEX ix_page_partage ON t_page (image_partage_id);

CREATE TABLE t_menu (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  libelle_id     INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  page_id        INTEGER REFERENCES t_page (id) ON DELETE RESTRICT,
  lien_externe   d_lien_externe,
  emplacement_code VARCHAR(30) NOT NULL REFERENCES t_emplacement (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  ordre          INTEGER NOT NULL,
  visible        BOOLEAN NOT NULL DEFAULT TRUE,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_menu_ordre UNIQUE (emplacement_code, ordre) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT ck_menu_cible CHECK ((page_id IS NULL) <> (lien_externe IS NULL))
);
CREATE INDEX ix_menu_page ON t_menu (page_id);

CREATE TABLE t_bloc (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  page_id       INTEGER NOT NULL REFERENCES t_page (id) ON DELETE RESTRICT,
  type_bloc_code  VARCHAR(30) NOT NULL REFERENCES t_type_bloc (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  variante_code   VARCHAR(30),
  ordre           INTEGER NOT NULL,
  statut_code     VARCHAR(30) NOT NULL REFERENCES t_statut (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  titre_id      INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  accent_id     INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  texte_id      INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_bloc_ordre UNIQUE (page_id, ordre) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT fk_bloc_variante FOREIGN KEY (type_bloc_code, variante_code) REFERENCES t_variante_bloc (type_bloc_code, code) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT ck_bloc_accent CHECK (accent_id IS NULL OR titre_id IS NOT NULL)
);

CREATE TABLE t_bloc_media (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bloc_id        INTEGER NOT NULL REFERENCES t_bloc (id) ON DELETE RESTRICT,
  media_id       INTEGER NOT NULL REFERENCES t_media (id) ON DELETE RESTRICT,
  role_media_code  VARCHAR(30) NOT NULL REFERENCES t_role_media (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  ordre          INTEGER NOT NULL,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_bloc_media_ordre UNIQUE (bloc_id, ordre) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT ux_bloc_media UNIQUE (bloc_id, media_id)
);
CREATE INDEX ix_bloc_media_media ON t_bloc_media (media_id);

CREATE TABLE t_bouton (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bloc_id          INTEGER NOT NULL REFERENCES t_bloc (id) ON DELETE RESTRICT,
  libelle_id       INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  lien             d_lien NOT NULL,
  style_bouton_code  VARCHAR(30) NOT NULL REFERENCES t_style_bouton (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  icone            VARCHAR(30),
  ordre            INTEGER NOT NULL,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_bouton_ordre UNIQUE (bloc_id, ordre) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE t_chiffre (
  id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cle      d_cle NOT NULL UNIQUE,
  valeur   INTEGER NOT NULL,
  prefixe  VARCHAR(10),
  suffixe  VARCHAR(10),
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ck_chiffre_valeur CHECK (valeur >= 0)
);

CREATE TABLE t_element (
  id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bloc_id           INTEGER NOT NULL REFERENCES t_bloc (id) ON DELETE RESTRICT,
  ordre             INTEGER NOT NULL,
  statut_code         VARCHAR(30) NOT NULL REFERENCES t_statut (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  titre_id          INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  texte_id          INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  icone             VARCHAR(30),
  style_element_code  VARCHAR(30) REFERENCES t_style_element (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  media_id          INTEGER REFERENCES t_media (id) ON DELETE RESTRICT,
  chiffre_id        INTEGER REFERENCES t_chiffre (id) ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_element_ordre UNIQUE (bloc_id, ordre) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT ck_element_contenu CHECK (statut_code <> 'publie' OR titre_id IS NOT NULL OR texte_id IS NOT NULL)
);
CREATE INDEX ix_element_media ON t_element (media_id);
CREATE INDEX ix_element_chiffre ON t_element (chiffre_id);

CREATE TABLE t_element_detail (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  element_id  INTEGER NOT NULL REFERENCES t_element (id) ON DELETE RESTRICT,
  ordre       INTEGER NOT NULL,
  texte_id    INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_element_detail_ordre UNIQUE (element_id, ordre) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE t_offre (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cle            d_cle NOT NULL UNIQUE,
  nom_id         INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  prix           INTEGER NOT NULL,
  devise_code    VARCHAR(3) NOT NULL REFERENCES t_devise (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  unite_id       INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  type_offre_id  INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  ordre          INTEGER NOT NULL,
  statut_code    VARCHAR(30) NOT NULL REFERENCES t_statut (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_offre_ordre UNIQUE (ordre) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT ck_offre_prix CHECK (prix >= 0)
);
CREATE INDEX ix_offre_devise ON t_offre (devise_code);

CREATE TABLE t_offre_fonctionnalite (
  id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  offre_id  INTEGER NOT NULL REFERENCES t_offre (id) ON DELETE RESTRICT,
  ordre     INTEGER NOT NULL,
  texte_id  INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_offre_fonctionnalite_ordre UNIQUE (offre_id, ordre) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE t_tableau_ligne (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bloc_id          INTEGER NOT NULL REFERENCES t_bloc (id) ON DELETE RESTRICT,
  libelle_id       INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  type_calcul_code VARCHAR(30) REFERENCES t_type_calcul (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  ordre            INTEGER NOT NULL,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_ligne_ordre UNIQUE (bloc_id, ordre) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE t_tableau_cellule (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ligne_id         INTEGER NOT NULL REFERENCES t_tableau_ligne (id) ON DELETE RESTRICT,
  offre_id         INTEGER NOT NULL REFERENCES t_offre (id) ON DELETE RESTRICT,
  type_cellule_code  VARCHAR(30) NOT NULL REFERENCES t_type_cellule (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  texte_id         INTEGER REFERENCES t_texte (id) ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_cellule UNIQUE (ligne_id, offre_id),
  CONSTRAINT ck_cellule_texte CHECK ((type_cellule_code IN ('texte', 'oui_texte')) = (texte_id IS NOT NULL))
);
CREATE INDEX ix_cellule_offre ON t_tableau_cellule (offre_id);

CREATE TABLE t_coordonnee (
  id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_coordonnee_code  VARCHAR(30) NOT NULL REFERENCES t_type_coordonnee (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  libelle               VARCHAR(150) NOT NULL,
  lien                  d_lien_externe,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT
);
CREATE INDEX ix_coordonnee_type ON t_coordonnee (type_coordonnee_code);

CREATE TABLE t_coordonnee_emplacement (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  coordonnee_id   INTEGER NOT NULL REFERENCES t_coordonnee (id) ON DELETE RESTRICT,
  emplacement_code  VARCHAR(30) NOT NULL REFERENCES t_emplacement (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  ordre           INTEGER NOT NULL,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ux_coordonnee_emplacement UNIQUE (coordonnee_id, emplacement_code),
  CONSTRAINT ux_coordonnee_emplacement_ordre UNIQUE (emplacement_code, ordre) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE t_parametre (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cle        d_cle NOT NULL UNIQUE,
  valeur_id  INTEGER NOT NULL REFERENCES t_texte (id) ON DELETE RESTRICT,
  date_creation     TIMESTAMP NOT NULL DEFAULT now(),
  date_modification TIMESTAMP NOT NULL DEFAULT now(),
  cree_par          INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  modifie_par       INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT
);

CREATE TABLE t_demande (
  id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type_demande_code     VARCHAR(30) NOT NULL REFERENCES t_type_demande (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  nom                   VARCHAR(100) NOT NULL,
  structure             VARCHAR(120),
  email                 VARCHAR(254) NOT NULL,
  message               TEXT,
  langue_id             INTEGER NOT NULL REFERENCES t_langue (id) ON DELETE RESTRICT,
  page_origine          VARCHAR(200),
  consentement          BOOLEAN NOT NULL,
  date_consentement     TIMESTAMP NOT NULL,
  version_consentement  VARCHAR(20) NOT NULL,
  date_creation         TIMESTAMP NOT NULL DEFAULT now(),
  statut_demande_code   VARCHAR(30) NOT NULL REFERENCES t_statut_demande (code) ON UPDATE CASCADE ON DELETE RESTRICT,
  note_interne          TEXT,
  traite_par            INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  date_traitement       TIMESTAMP,
  date_modification     TIMESTAMP NOT NULL DEFAULT now(),
  modifie_par           INTEGER REFERENCES t_utilisateur (id) ON DELETE RESTRICT,
  CONSTRAINT ck_demande_consentement CHECK (consentement),
  CONSTRAINT ck_demande_message CHECK (message IS NULL OR char_length(message) <= 2000),
  CONSTRAINT ck_demande_message_contact CHECK (type_demande_code <> 'contact' OR (message IS NOT NULL AND btrim(message) <> '')),
  CONSTRAINT ck_demande_traitement CHECK (statut_demande_code <> 'traite' OR date_traitement IS NOT NULL)
);
CREATE INDEX ix_demande_statut ON t_demande (statut_demande_code, date_creation);
CREATE INDEX ix_demande_traitement ON t_demande (date_traitement) WHERE date_traitement IS NOT NULL;
CREATE INDEX ix_demande_traite_par ON t_demande (traite_par);
CREATE INDEX ix_demande_langue ON t_demande (langue_id);
