# Backend local de la vitrine

Node 22.18+ et PostgreSQL 16. Le backend écoute sur `127.0.0.1:4316`.

1. Dans une base vide, exécuter `npm --prefix backend ci` puis `npm --prefix backend run db:init` avec les variables PostgreSQL de l’administrateur (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`). L’initialisation importe le contenu du dépôt et son référentiel de démonstration en une transaction.
2. Créer un rôle d’application avec connexion, puis appliquer `psql -v role=<rôle> -f backend/db/permissions.sql` dans cette base. Le rôle peut insérer des demandes sans les relire.
3. Dans `backend/.env.local`, renseigner les variables PostgreSQL du rôle et `VITRINE_API_TOKEN`. Dans `.env.local` à la racine, définir le même jeton, `VITRINE_BACKEND_URL=http://127.0.0.1:4316` et `MAIL_DRY_RUN=1` pour les essais.
4. Lancer `npm --prefix backend start` et `npm run dev -- -H 127.0.0.1 -p 3100`. Le mode historique par fichiers de langue reste disponible si `VITRINE_BACKEND_URL` est vide.

`npm --prefix backend run db:check` exécute la recette SQL dans un schéma isolé, annulé en fin de test. Utiliser un compte autorisé à créer un schéma dans la base de test.

`node --env-file=.env.local backend/check-site.mjs` vérifie le site local dans Chromium, avec le compte PostgreSQL de recette et les services démarrés. Il teste une modification temporaire du contenu et du prix, puis envoie une demande fictive en mode test et la retire.
