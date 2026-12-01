# Dynamisation de la vitrine e-Fanamby

La vitrine Next.js charge ses données depuis PostgreSQL 16 via un service Node local. Avant, chaque page lisait directement son dictionnaire TypeScript et les formulaires envoyaient un e-mail. En mode dynamique, une requête de page relit la base et un formulaire enregistre la demande avant l’envoi. Next.js définit la disposition des pages et les routes.

## Schéma PostgreSQL

Le [schéma de base](../backend/db/base/tables.sql) et ses [vues](../backend/db/base/vues.sql) sont chargés avant le [SQL d’intégration](../backend/db/integration.sql).

| Changement | Justification |
| --- | --- |
| Ajouter `t_message_vitrine` avec `chemin TEXT[]` et une FK `texte_id` vers `t_texte`. | Relier une clé Next.js comme `home.heroText` à ses valeurs dans `t_contenu`, une par langue. |
| Ajouter `t_offre.libelle_comparatif_id`, une FK facultative vers `t_texte`, et créer `v_vitrine_tableau`. | La carte Club/Coach affiche « Annotation de données » et le comparatif « Annotation des données de match ». Sans traduction dédiée au tableau, la vue reprend le libellé de la carte. |
| Créer `v_vitrine_offre` et la réutiliser pour les prix du comparatif. | Afficher les dix chiffres autorisés par `INTEGER`. La carte et le comparatif lisent un seul montant, `t_offre.prix`. |
| Ajouter `t_politique_demande` et remplacer `v_demande_a_purger`. | Valider la durée dès l’écriture, de 1 à 1 200 mois. La vue l’ajoute à la date de traitement ou, à défaut, à la date de création. La version de consentement est copiée dans chaque demande à l’enregistrement. |

La vue de purge calcule les échéances. Le service Node fournit la lecture de la vitrine et la création des demandes.

## Données d’amorçage

[`init-db.mjs`](../backend/init-db.mjs) initialise une base vide dans une transaction. Il charge le [référentiel de démonstration](../backend/db/references-demo.sql), puis les données du dépôt. Le [jeu de données SQL d’origine](../backend/db/base/06_donnees_test.sql) sert à la recette des vues dans un schéma séparé.

- **Langues et textes** — `t_langue`, `t_texte`, `t_contenu` et `t_message_vitrine` stockent les quatre langues, les textes traduits et les 231 chemins éditoriaux.
- **Pages et présentation** — `t_page` contient les neuf pages et leur SEO. `t_menu` et `t_media` contiennent 13 liens et 13 médias. Les fichiers image sont servis depuis `public/images`.
- **Offres** — `t_offre`, `t_offre_fonctionnalite`, `t_bloc`, `t_tableau_ligne` et `t_tableau_cellule` portent les quatre offres, leurs fonctionnalités et le comparatif. Les 68 cellules stockées couvrent 17 lignes. Deux lignes calculées complètent le tableau.
- **Coordonnées, chiffres et demandes** — `t_coordonnee`, `t_coordonnee_emplacement` et `t_chiffre` alimentent le site. `t_politique_demande` reçoit une durée de démonstration de 12 mois et la version de consentement `1`. Les lignes de `t_demande` sont créées par les formulaires.

## Lecture et écriture

**Lecture.** Le [client Next.js](../src/lib/vitrine-backend.ts) appelle `GET /content/:locale` côté serveur. [Node](../backend/server.mjs) vérifie le jeton, puis [lit la base](../backend/content.mjs) avec une requête paramétrée. Une langue fermée reçoit un `404`. La réponse contient `messages`, `pages`, `contacts`, `menu`, `photos` et `languages`.

Node recompose les objets et les listes à partir des chemins en base. Par exemple, `["home", "heroTitle", "0"]` devient `messages.home.heroTitle[0]`. Il construit `messages.pricing.plans` et `messages.pricing.rows` depuis les vues, et remplace le jeton `{prix:club_coach}` dans la FAQ avec le montant courant. [Le chargement des pages](../src/lib/page.ts) renvoie cet objet aux composants existants et vérifie que la page est publiée. Avec `cache: "no-store"`, une modification en base s’affiche au prochain chargement. En l’absence de `VITRINE_BACKEND_URL`, Next.js utilise les fichiers de langue.

**Écriture.** L’[action serveur du formulaire](../src/app/actions/send-form.ts) valide la saisie puis appelle `POST /requests`. Node insère une demande au statut `nouveau` avec la langue et la version du consentement. Next.js tente l’e-mail après le retour `201`. Une demande déjà enregistrée est confirmée à l’écran même si l’e-mail échoue. Le [rôle applicatif PostgreSQL](../backend/db/permissions.sql) peut insérer des demandes et lire les données publiques nécessaires. Les essais utilisent `MAIL_DRY_RUN=1`.

## Démarrage et vérification

Suivre le [guide de lancement local](../backend/README.md) et exécuter les commandes ci-dessous depuis la racine du dépôt.

- `npm run verify` vérifie les types, le lint et les tests unitaires.
- `npm --prefix backend run db:check` exécute les 54 contrôles de vues et les cas de purge et de prix dans un schéma temporaire.
- `node --env-file=.env.local backend/check-site.mjs` ouvre les 36 routes dans Chromium, vérifie qu’un changement temporaire en base apparaît sur le site et envoie une demande de test. Utiliser les identifiants PostgreSQL de la base de démonstration et démarrer les deux services avant de le lancer.
