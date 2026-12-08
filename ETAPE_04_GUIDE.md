# Étape 04 : brancher le site vitrine sur l'API, pas à pas

Prérequis : l'API tourne (étape 02) dans sa fenêtre, et la base `db_efanamby` est chargée (étape 01).

## 04.0 Ce qui change, et ce qui ne change pas

**Avant.** Le site ne lisait aucune API : tous ses textes viennent de fichiers (`src/i18n/messages/fr.ts`, `en.ts`, `mg.ts`, `es.ts`).

**Maintenant.** Si la variable `EFANAMBY_API_URL` est renseignée, le site demande à l'API les textes de la vue `v_vitrine_message` (une ligne par clé et par langue, par exemple `home.heroText`) et ils **remplacent** ceux des fichiers, clé par clé. Trois sécurités :

- **API éteinte, lente ou en erreur** : le site marche exactement comme avant, avec les textes des fichiers (un avertissement dans le terminal, une seule fois).
- **Variable vide** : le site n'appelle jamais l'API.
- **Une clé que le site ne connaît pas, une valeur vide, ou une forme différente** (par exemple un texte à la place d'une liste) est ignorée : une erreur dans la base ne peut pas casser une page.

Les pages restent pré-rendues (rapides). En production, elles relisent l'API toutes les 60 secondes. En développement, chaque page relit l'API à chaque affichage, donc un texte modifié se voit aussitôt.

**Ce que ça couvre aujourd'hui.** Les textes enregistrés dans `t_message_vitrine`. Avec le jeu de test, ce sont **6 clés** (`home.heroTitle`, `home.heroText`, `nav.features`, `pricing.plans.0.tag`, `pricing.faq.0.q`, `pricing.rows.1.cells.0`) et une clé de test qui n'existe pas dans le site. Le reste des textes du site (292 au total) se charge à l'étape 06 : tant qu'il n'est pas chargé, tout le reste vient des fichiers. C'est normal.

## 04.1 Les fenêtres et les ports

Une fenêtre PowerShell fait tourner **une seule chose**. Pour cette étape :

| Fenêtre | Ce qu'elle fait | Adresse |
|---|---|---|
| 1 | l'API (`02_backend`) : **reste ouverte** | `http://localhost:8080/efanamby-v` |
| 2 | le site vitrine (`04_site_vitrine`) | `http://localhost:3001` |

Le back-office (`03_frontend_backoffice`, port 3000) n'est pas nécessaire ici : tu peux l'éteindre. Il reviendra à l'étape 05.

## 04.2 Lancer le site tel quel (contrôle de base)

Dans la fenêtre 2 :

```powershell
node -v
cd H:\habby\STAGE\efanamby-projet\04_site_vitrine
npm install
npx next dev -p 3001
```

- `node -v` doit afficher 20.9 ou plus.
- `npm install` est long la première fois.
- Le port 3001 évite le conflit avec le back-office, qui occupe le 3000.
- **Avant de taper `npx next dev`, regarde le début de la ligne : elle doit se terminer par `04_site_vitrine>`.** Si elle indique un autre dossier (par exemple `03_frontend_backoffice>`), le `cd` n'a pas été fait : Next.js se lancerait dans le mauvais projet et modifierait ses fichiers (c'est arrivé le 02/12).

Ouvre `http://localhost:3001` : le site arrive sur `/fr`, avec le titre « Les données entrent en jeu. » et le sélecteur de langue. À ce stade, **aucune API n'est utilisée** (la variable n'est pas réglée) : si le site ne s'affiche pas, le problème vient du site et pas du branchement.

## 04.3 Brancher le site sur l'API

La variable se règle dans `04_site_vitrine\.env.local` (un fichier qui n'est jamais publié) :

```
EFANAMBY_API_URL=http://localhost:8080/efanamby-v
```

**Depuis l'étape 07.5, ce n'est plus suffisant :** l'API refuse maintenant tout lecteur anonyme, et le site doit lui montrer une **clé** (ligne `EFANAMBY_API_KEY` du même fichier). Cette clé ne s'écrit pas à la main : le script `02_backend\creer_cle_site.ps1` la fabrique et la dépose à la fois dans l'API et dans ce fichier, sans l'afficher (voir `02_backend/ETAPE_07_GUIDE.md`, 07.5). Sans clé, le site reste utilisable avec les textes de ses fichiers (avertissement `HTTP 401` dans le terminal).

Tu as déjà un `.env.local` avec tes réglages d'e-mail : **on ajoute une ligne, on ne remplace rien**. Les variables ne sont lues qu'au démarrage : dans la fenêtre 2, fais `Ctrl + C`, puis relance `npx next dev -p 3001`, et ouvre `http://localhost:3001`.

Dans le terminal de la fenêtre 2, tu dois voir apparaître, après l'affichage de la page :

```
[e-Fanamby] textes de l'API (fr) : 6 remplacés, 1 ignorés (ex. test.messageFrancaisSeulement).
```

C'est **la preuve que le site lit bien l'API**. Les 6 textes remplacés sont identiques à ceux des fichiers (la base de test a été remplie avec les mêmes textes), donc **rien ne change à l'écran** : c'est attendu. La clé ignorée est la clé de test, qui n'existe pas dans le site. Fais la même chose avec `/en`, `/mg` et `/es` : même ligne dans le terminal pour chaque langue.

## 04.4 Contrôler le secours : l'API s'éteint

1. Dans la fenêtre 1 (l'API), fais `Ctrl + C`.
2. Rafraîchis `http://localhost:3001/fr` (`F5`) : le site s'affiche normalement.
3. Dans le terminal de la fenêtre 2, **un seul** avertissement apparaît :

```
[e-Fanamby] API des textes indisponible (fetch failed) : les textes des fichiers sont utilisés.
```

4. Relance l'API dans la fenêtre 1 (`.\mvnw.cmd spring-boot:run`) et attends `Started EfanambyVApplication`, puis rafraîchis la page : **le site reprend tout seul les textes de l'API**, sans redémarrage. Les messages du terminal (« textes de l'API… » et l'avertissement) ne s'affichent qu'une fois par démarrage du site : ne t'étonne pas de ne pas les revoir.

## 04.5 Si ça ne marche pas

| Ce que tu vois | Cause probable |
|---|---|
| `vite` ou `next` « n'est pas reconnu » | `npm install` pas terminé (ou lancé dans le mauvais dossier) |
| La ligne « textes de l'API » n'apparaît jamais | la ligne `EFANAMBY_API_URL=…` manque dans `.env.local`, ou le site n'a pas été redémarré après l'avoir ajoutée |
| `API des textes indisponible (fetch failed)` alors que l'API tourne | adresse fausse : vérifie le port (8080) et le chemin `/efanamby-v` ; teste `http://localhost:8080/efanamby-v/tlangues` dans le navigateur |
| `API des textes indisponible (HTTP 500)` | erreur côté API : regarde la fenêtre 1 |
| `API des textes indisponible (HTTP 401 : EFANAMBY_API_KEY absente ou différente…)` | (depuis 07.5) la clé manque dans `.env.local`, ou elle diffère de celle de l'API : relance `02_backend\creer_cle_site.ps1 -Remplacer`, puis redémarre l'API **et** le site |
| `Could not find the Next.js package`, ou la ligne commence par `…\03_frontend_backoffice>` | la commande a été lancée dans le mauvais dossier. Faire `cd H:\habby\STAGE\efanamby-projet\04_site_vitrine`. Next a pu créer `.next` et `next-env.d.ts` et modifier `tsconfig.json` dans le mauvais dossier : remettre le `tsconfig.json` d'origine et supprimer ces deux éléments (`Remove-Item -Recurse -Force .next, next-env.d.ts`) |
| `Port 3001 is in use` ou `Another next dev server is already running` | une ancienne fenêtre du site tourne encore : la fermer, ou utiliser `-p 3002` |
| `0 remplacés` | la base ne contient aucun message pour cette langue (jeu de test non chargé ?) |

Une réponse **404** de l'API sur les messages n'est pas une panne : cela veut dire « aucune ligne », et le site garde ses fichiers sans avertissement.

## 04.6 À savoir pour la mise en ligne (plus tard)

- Sur Vercel, `EFANAMBY_API_URL` doit être l'adresse **publique** de l'API, jamais `localhost`.
- Si l'API est éteinte au moment où une page se régénère, la page revient aux textes **des fichiers** (et non à la dernière version reçue de l'API). Tant que le contenu réel n'est pas géré uniquement par la base, il faut donc garder les fichiers à jour.
- L'API est protégée depuis l'étape 07 (connexion, rôles, clé du site). Sur Vercel, ajoute la variable `EFANAMBY_API_KEY` (même valeur que la clé de l'API, **sans** préfixe `NEXT_PUBLIC_`) ; côté API, la clé se donne par la variable d'environnement `APP_SECURITY_SITE_API_KEY`. Et l'API doit être en **HTTPS** : en HTTP, la clé voyagerait en clair.

## 04.7 Critères de réussite

L'étape 04 est réussie quand :
1. le site s'affiche sur `http://localhost:3001` sans l'API (04.2) ;
2. avec `EFANAMBY_API_URL`, le terminal affiche « textes de l'API (fr) : 6 remplacés » (04.3) ;
3. l'API éteinte, le site s'affiche quand même, avec un seul avertissement (04.4).

La preuve **visible** (je change un texte dans le back-office et il change sur le site) est l'objet de l'étape 05.

## Pour les curieux : le code

- `src/i18n/api.ts` : l'appel à l'API (`POST /vvitrinemessages/search`), jamais bloquant.
- `src/i18n/overlay.ts` : le remplacement des textes, avec ses règles de sûreté.
- `src/i18n/dictionaries.ts` : l'assemblage (fichiers, puis API par-dessus).
- `tests/overlay.test.ts` et `tests/api-messages.test.ts` : 22 tests. Pour tout vérifier : `npm run verify`.
