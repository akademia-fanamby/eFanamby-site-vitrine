# Guide d'utilisation — site vitrine e-Fanamby

Pour ne pas se perdre : où est chaque chose, comment la modifier, comment vérifier que rien n'est cassé.
Dernière mise à jour : 17/12/2026 (version v4.6 : images envoyées depuis le back-office, voir « Images envoyées depuis le back-office (v4.6) » en section 3 ; v4.5 : pages libres, voir « Une page libre (créée dans le back-office) »). Le site est **déployé sur l'adresse de test *.vercel.app** (pas encore de nom de domaine, fermé aux moteurs de recherche) : le code du responsive, des formulaires (avec e-mail de confirmation) et des animations est fait ; le déploiement a démarré pas à pas (section 11), les essais réels (envoi Gmail, vrais téléphones, section 10) se font sur l'adresse de test.

Autres fichiers utiles : `README.md` (résumé technique), `docs/decisions.md` (ce qu'il reste à trancher), `docs/design-system-jetons.txt` (valeurs du design system), `docs/registre-images.txt` (légende et origine de chaque photo).

---

## 1. Démarrer en 5 minutes

Il faut Node 20.9 ou plus (`node -v` pour vérifier).

```bash
npm install
```

Créer un fichier **`.env.local`** à la racine (même niveau que `package.json`) avec ces deux lignes :

```
NEXT_PUBLIC_PREVIEW=1
MAIL_DRY_RUN=1
```

Puis :

```bash
npm run dev
```

Ouvrir http://localhost:3000 (redirige vers `/fr`).

- `NEXT_PUBLIC_PREVIEW=1` ouvre aussi l'anglais, le malgache et l'espagnol (en brouillon).
- `MAIL_DRY_RUN=1` : les formulaires **n'envoient rien** (le message s'affiche seulement dans le terminal). C'est un réglage de test : pour recevoir de vrais e-mails, il faut le **retirer** (voir section 6).
- Après avoir changé `.env.local`, **arrêter et relancer** `npm run dev` (Ctrl + C, puis `npm run dev`).
- `.env.local` n'est jamais envoyé sur GitHub (déjà dans `.gitignore`). Ne jamais y mettre autre chose que ce dont on a besoin, et ne jamais coller un mot de passe dans le code.

### Vérifier qu'on a la dernière version

Après avoir remplacé les fichiers par ceux d'un nouveau zip :
1. Arrêter `npm run dev` (Ctrl + C).
2. Supprimer le dossier **`.next`** (il garde en mémoire l'ancienne version) : dans l'Explorateur, ou `rmdir /s /q .next` sous Windows (PowerShell : `Remove-Item -Recurse -Force .next`).
3. Garder son `.env.local` (le zip n'en contient pas) puis relancer `npm run dev`.
4. Regarder la **premières lignes du terminal** : `[e-Fanamby] Version du site : 19/11/2026, soir (v3) …`. Elle vient du fichier `VERSION.txt` (visible aussi à la racine du dossier). Si cette ligne est absente ou plus ancienne, les nouveaux fichiers ne sont pas en place (par exemple copiés dans un autre dossier).
5. Autre repère, côté formulaires : à chaque envoi, le terminal écrit `e-mail envoyé à l'équipe, destinataire …` (sans « destinataire », c'est une ancienne version).

---

## 2. Carte du dossier

```
site/
├─ GUIDE.md, README.md          ← ces fichiers
├─ docs/                        ← décisions, design system, registre des images (images-retirees/ : photos plus utilisées)
├─ public/
│  ├─ images/                   ← les photos (WebP)
│  └─ logo/                     ← logo SVG, favicon
├─ src/
│  ├─ app/
│  │  ├─ [lang]/                ← LES PAGES (un dossier = une page)
│  │  │  ├─ page.tsx            ← Accueil
│  │  │  ├─ fonctionnalites/    ├─ tarifs/   ├─ references/
│  │  │  ├─ contact/            ├─ essai-gratuit/
│  │  │  ├─ mentions-legales/, cgu/, confidentialite/   ← textes d'attente
│  │  │  └─ [...rest]/          ← les PAGES LIBRES créées dans le back-office (sinon : 404)
│  │  ├─ medias/[fichier]/route.ts ← sert les images ENVOYÉES depuis le back-office (/medias/nom-1a2b3c4d5e6f.webp), lues chez l'API
│  │  ├─ actions/send-form.ts   ← réception des formulaires (anti-spam)
│  │  ├─ globals.css            ← COULEURS, polices, rayons, styles communs
│  │  ├─ sitemap.ts, robots.ts  ← référencement
│  │  └─ global-not-found.tsx   ← 404 hors langue
│  ├─ components/
│  │  ├─ layout/                ← en-tête, pied de page, menus, scroll-reveal.tsx (apparition au défilement)
│  │  ├─ forms/                 ← formulaire (request-form.tsx) + libellés
│  │  ├─ sections/              ← blocs réutilisables (bandeau d'appel, page légale, page 404)
│  │  ├─ ui/                    ← bouton, FAQ, photo, count-up.tsx (chiffres qui « montent »), photo-media.tsx et galerie.tsx (images envoyées)
│  │  ├─ icons.tsx              ← icônes (Phosphor)
│  │  └─ logo.tsx
│  ├─ i18n/
│  │  ├─ config.ts              ← liste des langues, lesquelles sont ouvertes
│  │  ├─ dictionaries.ts        ← charge le bon fichier de textes
│  │  └─ messages/fr|en|mg|es.ts ← TOUS LES TEXTES
│  ├─ lib/
│  │  ├─ site.ts                ← adresses des pages, contacts, destinataire
│  │  ├─ images.ts              ← liste des images + dimensions
│  │  ├─ images-blocs.ts        ← image de chaque bloc (T média de bloc : fichier, dimensions, texte alternatif ; secours : image du code) et galeries d'images des sections
│  │  ├─ medias.ts              ← règles des images envoyées : noms de fichier acceptés, adresse /medias/…, image de partage
│  │  ├─ mail.ts, validation.ts ← envoi (équipe + confirmation) et contrôle des formulaires
│  │  ├─ demande.ts, historique.ts ← dépôt de la demande dans le back-office (API) ; historique de l'adresse renvoyé par l'API et sa phrase dans le mail (R4)
│  │  ├─ offres.ts              ← cartes des offres + tableau comparatif de Tarifs (lus dans le back-office ; secours : fichiers de langue)
│  │  ├─ boutons.ts             ← boutons et liens d'appel à l'action des pages (T bouton : libellé, adresse, style, icône ; secours : boutons du code)
│  │  ├─ pages-libres.ts        ← pages libres du back-office (étape 15.3) : lesquelles existent dans quelle langue, leurs sections, leur contenu
│  │  ├─ selecteur-langue.ts    ← adresse du sélecteur de langue (une page libre absente d'une langue mène à l'accueil de cette langue)
│  │  └─ page.ts, paths.ts      ← aides pour les pages
│  └─ proxy.ts                  ← redirection vers la bonne langue (adresse sans langue → /fr, /en…)
├─ tests/                       ← tests unitaires (rapides)
├─ e2e/                         ← tests dans un vrai navigateur
└─ scripts/                     ← check-launch.ts (liste avant mise en ligne), test-mail.ts (essai d'envoi réel), e2e.mjs
```

Règle simple : **le texte est dans `src/i18n/messages/`, l'apparence est dans la page et `globals.css`, les adresses et contacts sont dans `src/lib/site.ts`.**

---

## 3. « Je veux… → je modifie… »

### Changer un texte, un prix, un chiffre
1. Ouvrir `src/i18n/messages/fr.ts`, chercher le texte (Ctrl + F) et le changer.
2. Si c'est un **prix, un chiffre ou un sigle**, le changer **à l'identique dans les 4 fichiers** (`fr`, `en`, `mg`, `es`) : un test vérifie que les nombres sont les mêmes partout.
3. Si tu **ajoutes ou retires** une ligne (une clé, un élément d'une liste), refaire la même chose dans les 3 autres langues, sinon `npm run verify` échoue (et c'est voulu : ça évite une page à moitié traduite).
4. `npm run verify`.

> **Page Tarifs, quand le site est branché au back-office (étape 10.5.3).** Le **prix**, les **cartes des offres** (nom, unité, type, liste de fonctionnalités) et le **tableau comparatif** viennent alors du back-office (T offre, T offre fonctionnalité, T tableau ligne, T tableau cellule). Les `pricing.plans` et `pricing.rows` des fichiers de langue ne servent plus que de **secours** (API éteinte, `EFANAMBY_API_URL` vide, bloc de la page en brouillon). Pour changer un prix « en vrai » : le back-office. Pour que le secours reste à jour, le changer aussi dans les 4 fichiers. **La FAQ de Tarifs cite les prix par des repères** (`{prix:club_coach}`, `{prix:medias}`, `{prix:federations}`, `{prix:scouting}`, étape 10.5.4) que le site remplace par le prix de l'offre : un prix changé dans T offre change aussi la phrase de la FAQ. Détail : `05_documentation/ETAPE_10_GUIDE.md`, sections 10.5.3 et 10.5.4.

> **Boutons et bandeaux d'appel à l'action (étape 10.4.4).** Les boutons de l'Accueil (en-tête, deux liens, bandeau final), de Tarifs (cartes, FAQ) et de Références (FAQ, bandeau final) viennent du back-office (T bouton : libellé, adresse, style, icône), avec `src/lib/boutons.ts` et les composants `src/components/ui/bouton-site.tsx` et `src/components/sections/cta-band.tsx`. La **taille** et la **position** de chaque bouton restent dans le code ; sans réponse de l'API (ou si le bloc de la page est absent), la page garde ses boutons du code, **identiques** à ceux d'avant. Détails et mode d'emploi : `05_documentation/ETAPE_10_GUIDE.md`, section 10.4.4.

> **Images des blocs (étape 10.4.3).** La photo de chaque bloc (l'ordinateur et le ballon de l'en-tête de l'Accueil, le carnet, le but, le maillot, l'ordinateur de Fonctionnalités, la cérémonie et le tableau tactique de Références, le clavier de Tarifs, le terrain d'Essai gratuit) est choisie dans le back-office (T média de bloc → T média : fichier, dimensions, texte alternatif en 4 langues), avec `src/lib/images-blocs.ts` et le composant `Photo` (propriété `image`). Les **fichiers** restent dans `public/images/` : le back-office choisit, il n'envoie rien. Sans réponse de l'API, ou si le lien est supprimé, la page garde l'image du code (`src/lib/images.ts`), **identique** à celle d'avant. Les 3 photos des publics de Fonctionnalités suivent toujours le nom du public (`src/lib/photos-publics.ts`). Détails et mode d'emploi : `05_documentation/ETAPE_10_GUIDE.md`, section 10.4.3.

### Ajouter ou modifier une question de la FAQ
Deux FAQ : Références (`references.faq`) et Tarifs (`pricing.faq`). Chaque question est `{ q: "…", a: "…" }`.
- `a: null` = réponse **pas encore écrite** : elle est masquée en production, et visible avec une mention en mode aperçu. (Depuis le 19/11 au soir, les cinq réponses de Références sont écrites : plus aucune `null` aujourd'hui.)
- Ajouter la question dans les 4 langues (au pire avec `a: null` en attendant).

### Changer une couleur, une police, un arrondi
`src/app/globals.css`, bloc `@theme` en haut. Changer la valeur **là** : tout le site suit.
Couleurs : `navy` #06062D · `green` #2FDE97 · `violet` #411AFF · `mint` #EBFFF7 · `alert` #FF1D1D. Police : Mozilla Text (fichiers dans `src/fonts/`).
Les valeurs que j'ai estimées (pas dans la maquette) sont notées « à confirmer » dans `docs/design-system-jetons.txt`.

### Arrondir les coins coupés (maquette)
Règle en vigueur (demande du 19/11 au soir) : **cartes, lignes et cartes à coin coupé à 16 px ; boutons et champs à 10 px, sur leurs QUATRE coins, y compris les coins coupés.** Elle prime sur les rayons mesurés dans les exports de la maquette. Des tests automatiques (« Angles arrondis relevés sur les maquettes ») vérifient chaque valeur ci-dessous, y compris les lignes de l'Accueil une fois ouvertes.
- **16 px** : lignes « football analytics » de l'Accueil (fermées **et ouvertes**), cartes « problèmes » et cartes de chiffres de l'Accueil, questions fréquentes (Tarifs), cartes de prix, **tableau comparatif (les quatre coins)**, section violette et panneau de photo des Tarifs, hero de Références, cartes de cas et photo du tableau de Références, cartes « verre » de Références et de Fonctionnalités, tuiles de la grille de Fonctionnalités, bandeau marine de fin de page.
- **10 px** : tous les boutons (`src/components/ui/button.tsx`) et champs de formulaire. Forme et coupe des boutons : voir « Forme unique des boutons » juste après.
- **Rayons du design system conservés** (la maquette les définit : 20, 24, 30 px ; à dire si ceux-là aussi doivent passer à 16 px) : panneaux de formulaire Contact et Essai gratuit, panneau marine de Fonctionnalités, photo « maillot » de l'Accueil : 20 px ; photo « but » de l'Accueil : 30 px ; panneau marine « football analytics » de l'Accueil, feuille claire (haut) et pied de page : 24 px.
Les panneaux « verre » n'ont plus de contour (la maquette n'en a pas).

**Forme unique des boutons** (demande du 27/11) : tous les boutons, pleins ou à contour, ont la forme du bouton « Envoyer » de la maquette : quatre coins arrondis de 10 px et **coin bas-droit coupé et arrondi** (classes `cut-br rc`, sommets arrondis à 10 px). La coupe garde la proportion de la maquette (14 px pour 60 px de haut, soit ≈ 23 %) : 9 px (en-tête, taille `nav`, 40 px), 10 px (`sm` et `md`, 42 px), 12 px (`lg`, 50 px), 14 px (60 px : boutons de l'Accueil sur mobile). Plus aucun bouton n'a de coupe haut-droit / bas-gauche (les options `cut` et `tight` n'existent plus dans `button.tsx`). Bouton « Voir une démo » (variante `outline-light`) : même forme, contour de **0,5 px** (`[--lw:0.5px]` dans `button.tsx` ; sur un écran non Retina le trait est très fin, passer à 1 px si besoin). Des tests vérifient sur toutes les pages que chaque bouton est de cette forme (coupe = 20 à 27 % de la hauteur, jamais de coin vif).

Les cartes de la maquette ont un coin coupé **aux sommets arrondis**. Ajouter la classe `rc` à côté de `cut-tr-bl` ou `cut-br` : `className="cut-tr-bl rc rounded-[16px] … [--cut:30px] [--r:16px]"`. `--cut` = taille de la coupe, `--r` = rayon des sommets (par défaut 0,45 × `--cut`). Avec un contour fin (`lined`), un anneau suit la forme (cartes « outline » de l'Accueil et bouton « Voir une démo », `--rb` = rayon des coins droits, 16 px par défaut, 10 px pour les boutons). Le CSS correspondant (`.rc`, polygones) est **généré** par `python3 scripts/gen-rounded-cuts.py` : pour changer la forme, modifier le script et recoller sa sortie dans `globals.css`, pas les polygones à la main.

### Première section de chaque page : remplir l'écran (demande du 27/11)
Sur ordinateur (≥ 1024 px de large), la première section d'une page remplit la hauteur visible de l'écran, quel que soit l'écran : hauteur mini = écran − en-tête (76 px) + recouvrement de la feuille claire (40 px) − dépassement visible de la feuille (24 px). On voit donc le hero entier, plus l'arrondi de la feuille claire au bas de l'écran, **jamais un titre coupé à moitié**. Si le contenu est plus grand que l'écran (petit portable), la section s'agrandit : rien n'est coupé. Sous 1024 px (tablette, téléphone) la mise en page est empilée et c'est le contenu qui décide.
- **Classes** (`src/app/globals.css`) : `.hero-fill` (hero sombre suivi d'une feuille claire : Accueil, Fonctionnalités, Références) et `.hero-fill-plain` (Tarifs : pas de feuille, la section remplit simplement l'écran). Réglages : variables `--header-h` (76 px), `--sheet-overlap` (40 px, aussi utilisée par `.sheet`) et **`--peek`** (24 px ; mettre `0px` pour que le hero remplisse l'écran sans laisser voir la feuille suivante).
- **Contenu** : centré dans la hauteur puis **remonté au centre optique** (v3.9) : un bloc posé au centre géométrique paraît trop bas. Accueil : marge basse du bloc de texte `lg:pb-[clamp(40px,12svh,150px)]` (≈ 47 px de remontée à 784 px de haut). Fonctionnalités : même principe sur le groupe titre + texte + deux modes (`lg:pb-[clamp(24px,10svh,120px)]`, 125 px entre texte et cartes à 784 px de haut). Les images (ordinateur + rocher de l'Accueil, ordinateur + mains de Fonctionnalités) sont **posées sur le bas du hero**, contre la feuille claire, parce que leur bord bas est net ; la carte photo de Références s'étire (502 px au minimum).
- **Fonctionnalités, même échelle que l'Accueil** (v3.9) : texte de 18 px (comme l'Accueil), cartes de modes 264 × 108 px dès 1440 px de large (238 × 95 en dessous), **ordinateur agrandi** : sa largeur suit la hauteur de l'écran, variable `--lh-w` = 1,68 × (hauteur d'écran − 156 px), plafonnée à droite pour ne jamais toucher le texte ou les cartes (73,6 % de la largeur − 9 px, ou − 94 px dès 1440 px), jamais sous 920 px ni au-delà de 1240 px (≈ 1030 px à 1526×784). Le débord à droite (les mains) garde la même proportion (11,2 % de la largeur). Pour agrandir ou réduire l'image : changer le 156 px (plus petit = plus grande) dans `src/app/[lang]/fonctionnalites/page.tsx`.
- **Ton écran réel** : une capture de 1907×980 pixels prise avec l'affichage Windows à 125 % correspond à **1526×784 pixels CSS** (le bouton de l'en-tête, 40 px, mesure 50 px sur la capture). Les tests couvrent donc 1526×784 et 1534×781 : ce sont les tailles à regarder en priorité.
- **Contact et Essai gratuit** (v3.9) : variantes Tailwind `short` (écran de moins de 881 px de haut), `tiny` (moins de 767 px) et `mini` (moins de 701 px), déclarées dans `globals.css` (ordre short → tiny → mini : la plus étroite l'emporte), actives seulement à partir de 1024 px de large. **`short` remonte seulement** les blocs (marges du haut et du bas) : les tailles d'origine sont conservées (titre 64 px, champs 62 px, message 116 px, « Envoyer » 42 px). À 1526×784 : titre centré à ≈ 137 px, étiquette « Nom » à ≈ 122 px, bas du panneau à 750 px, ligne Facebook à ≈ 736 px, la section finit à 782 px : on voit tout sans défiler (comme sur ta capture du 27/11). `tiny` et `mini` ne réduisent les tailles que sur un écran vraiment bas : champs 56 px (≤ 766 px de haut) puis 48 px (≤ 700 px), message 104 puis 84 px, titre 56 puis 48 px. Sur un grand écran (plus de 880 px de haut) l'espacement d'origine de la maquette est conservé. (La v3.8 réduisait les tailles dès 1046 px de haut : c'était une erreur de lecture de ton écran, corrigée.)
- **404** : contenu centré dans la hauteur libre. Tests : « Première section adaptée à n'importe quel écran » (10 tailles, de 1024×768 à 2560×1300, dont 1526×784 et 1534×781).

### Modifier l'en-tête fixe ou les langues du menu mobile
- **En-tête fixe** (demande du 20/11) : l'en-tête reste collé en haut de l'écran pendant le défilement, sur ordinateur et sur mobile (`src/components/layout/header.tsx`, classes `sticky top-0 z-50`). Sa hauteur (76 px) sert aussi au panneau du menu mobile (`top-[76px]` dans `mobile-menu.tsx`) et à `scroll-padding-top` dans `globals.css` : si on change la hauteur de l'en-tête, changer ces trois endroits ensemble. Pour le rendre non fixe : remplacer `sticky top-0 z-50` par `relative z-40`.
- **Langues du menu mobile** : initiales seulement (Fr En Mg Es), sur une seule ligne, zones tactiles de 44 px (`variant="list"` dans `src/components/layout/language-menu.tsx`). Le nom complet reste lu par les lecteurs d'écran et s'affiche au survol. Depuis le 20/11 les quatre langues sont ouvertes : toutes sont des liens. Si une langue est repassée à `live: false`, elle est grisée et une ligne dessous l'explique (par exemple « MG — bientôt »). Le menu déroulant des ordinateurs garde les noms complets.

### Fond sous le pied de page (bande claire sur iPhone)
Retours iPhone des 20 et 22/11 : une bande claire (menthe) apparaissait sous le pied de page, derrière la barre d'outils flottante de Safari, sur toutes les pages sauf Contact et Essai gratuit. Première tentative (20/11) : fond marine sur `<html>` seulement, **insuffisante** : Safari sur iPhone prolonge la couleur du **`<body>`**, pas celle de `<html>`. Correction définitive (`src/app/globals.css` et `src/app/[lang]/layout.tsx`) : **`<body>` est marine sur toutes les pages** ; la couleur menthe des pages claires est portée par une enveloppe `.page-body` qui contient `<main>` et le pied de page et se termine exactement en bas du pied de page. Sur les pages qui finissent en marine (`.page-ends-navy` : Contact, Essai gratuit, 404), l'enveloppe est marine elle aussi. Ne pas remettre de fond menthe sur `<body>` ni retirer le marine de `<html>`. Chromium ne reproduit pas ce défaut : seul un iPhone le confirme. Tests : `e2e/site.spec.ts`, « fond sous le pied de page » (body marine partout, enveloppe menthe sur les pages claires, marine sur Contact, Essai gratuit et 404).

### Modifier le menu mobile
`src/components/layout/mobile-menu.tsx` (+ `nav-links.tsx` pour la ligne de lien). Il suit la maquette iPhone 13/14 du 18/11 : cinq liens ancrés en bas, lignes de 54 px espacées de 24 px, filet de 0,5 px, texte de 32 px (26 px sous 390 px), flèche ↗ de 40 px, croix de fermeture de 36 px. La maquette ne montre que les cinq liens ; « Essai gratuit » et la langue sont gardés en haut du panneau (écart assumé, à confirmer). Il n'y a **plus de « Se connecter »** (retiré du site vitrine le 22/11). Le panneau se ferme au clic sur **n'importe quel lien** (y compris « Essai gratuit »). Un test (`e2e/site.spec.ts`, « Menu mobile : maquette ») vérifie ces mesures.

### Changer un contact (e-mail, WhatsApp, LinkedIn, Facebook)
`src/lib/site.ts`, bloc `CONTACT`. La page Facebook : `facebookHref` (renseigné depuis le 18/11 ; s'il est vidé, le nom s'affiche sans lien).
L'adresse qui **reçoit** les formulaires : par défaut `CONTACT.email`, ou la variable `MAIL_TO` si elle est renseignée.

### Ajouter ou remplacer une image
1. Préparer une image **WebP, moins de 200 Ko**, nom en minuscules avec des tirets, la mettre dans `public/images/`.
2. `src/lib/images.ts` : ajouter une ligne `nom: { src: "/images/fichier.webp", width: …, height: … }` avec les **dimensions réelles** (elles évitent que la page « saute » au chargement).
3. Ajouter le texte alternatif (`alt`) dans les 4 fichiers de textes, dans le bloc `alt`.
4. L'utiliser avec le composant `Photo` (voir un exemple dans `fonctionnalites/page.tsx`).
5. Noter la légende et l'origine (site, lien, licence) dans `docs/registre-images.txt`.

**Depuis l'étape 10.4.3**, pour qu'un bloc affiche une autre image **sans toucher au code** : ranger le fichier dans `public/images/` (les points 1 à 3 ci-dessus restent utiles pour le **secours** du code), puis dans le back-office créer l'image dans T média (nom, fichier `/images/…`, largeur et hauteur réelles, texte alternatif relié à un texte) et la choisir dans la ligne de T média de bloc du bloc. Vérifier d'abord que `http://localhost:3001/images/mon-image.webp` s'ouvre : le site ne peut pas contrôler que le fichier existe.

### Images envoyées depuis le back-office (v4.6)
Depuis la v4.6 (étape 14.3), une image **envoyée** dans le back-office (écran « Images du site ») se voit sur le site **sans toucher au code ni au dossier `public/images/`**. Le fichier vit chez l'API (dossier `medias`), la base garde son nom (`/medias/mon_image-1a2b3c4d5e6f.webp`), et le site le sert par sa propre adresse `/medias/…` (`src/app/medias/[fichier]/route.ts`) : il le lit chez l'API avec la **clé du site**, qui reste sur le serveur (jamais envoyée au navigateur). Le nom du fichier est contrôlé avant tout appel (lettres minuscules, chiffres, `_`, 12 signes hexadécimaux, `.webp`, `.png` ou `.jpg`) ; le type est déduit de l'extension, jamais de ce que répond l'API ; la réponse se garde un an (le nom change quand l'image change). Un fichier absent donne 404, une API en panne 503 : **jamais mis en cache**.
- **Un emplacement des 9 pages du code** (ordinateur de l'Accueil, carnet, but, maillot, etc.) : si le back-office y a choisi une image envoyée, elle remplace l'image du code. Si son fichier manque (disque de l'API vidé), le navigateur remet **l'image d'origine du code** (`src/components/ui/photo-media.tsx`) : la mise en page ne dépend jamais d'un fichier absent.
- **Une galerie** : les images ajoutées à un bandeau ou à un texte libre d'une **page libre** s'affichent en grille (rôle `galerie`, 12 au plus, dans l'ordre du back-office) : une image seule en pleine largeur et à ses proportions ; deux images sur deux colonnes ; trois et plus sur trois colonnes (deux sur tablette, une sur téléphone), recadrées en 4:3. Dans un bandeau, la grille est sous le titre ; dans un texte libre, sous le texte. Une image dont le fichier manque est **masquée** et la grille se recompose ; si toutes manquent, rien ne s'affiche. Composant : `src/components/ui/galerie.tsx`.
- **L'image de partage** d'une page (réglée dans « Pages du site ») devient `og:image` et `twitter:image` (carte `summary_large_image`) : pour les 9 pages du code comme pour les pages libres. Une page sans image propre prend celle de l'Accueil ; si l'Accueil n'en a pas non plus, aucune balise d'image n'est écrite. Code : `src/lib/page.ts` (`metadonneesPartage`).
- **Texte alternatif** : celui de la langue de la page ; absent dans une langue, l'image s'affiche sans texte alternatif (avertissement dans le journal du serveur). Une image « décorative » n'a pas de texte alternatif.
- **Limite connue** : sur l'offre gratuite de Render, le disque de l'API est **effacé à chaque redémarrage** : les images envoyées disparaissent (les emplacements du code retrouvent leur image d'origine, les galeries se vident). Sur le serveur définitif (VPS), le dossier `medias` doit être **sauvegardé avec la base**.
- **À surveiller** : LinkedIn et certains réseaux sociaux ne lisent pas toujours une `og:image` au format WebP ; le back-office réduit les photos en WebP. À vérifier avec l'outil « Post Inspector » de LinkedIn une fois le site en ligne sur une adresse publique.
- Tests : `tests/medias.test.ts`, `tests/medias-route.test.ts` (route), `tests/images-envoyees.test.ts` (emplacements et galeries), `tests/pages.test.ts` et `tests/pages-libres.test.ts` (image de partage).

### Changer le logo
`src/components/logo.tsx` (celui qu'on voit sur le site) **et** les fichiers de `public/logo/` (favicon, usages externes). Le logo existe en deux endroits : les modifier ensemble.

### Cartes « Fonctionnalités » (survol sur ordinateur, clic sur téléphone et tablette)
Modèle suivi : le fichier Figma « MacBook Air - 1 » du 23/11 (carte « Multilingue » de 366 × 305 px). Les mesures du site ont été comparées au SVG pixel par pixel (forme, marges, tailles de texte, position du titre, de la flèche et des puces : écart nul ou de 1 px).
- **Au repos** : fond `#DDECF4`, pastille d'icône violette, titre et texte en bas, flèche ↗ violette.
- **Ouverte** : fond violet `#411AFF`, pastille inversée (fond menthe, icône violette), flèche ↙, le titre et le texte remontent et les lignes de détail apparaissent dessous.
- **Ordinateur (souris)** : la carte s'ouvre au survol, et aussi quand on arrive dessus avec la touche Tab. **Un clic sur la carte (flèche comprise) l'épingle** : elle reste ouverte sur son détail quand la souris la quitte, jusqu'à un second clic sur elle (elle revient tout de suite à l'état normal, même si la souris est encore dessus, et reste fermée jusqu'à ce que la souris la quitte) ou un clic sur une autre carte (survoler une autre carte l'ouvre seulement le temps du survol). Au clavier : Entrée sur le titre épingle la carte, Entrée à nouveau la referme. **Téléphone et tablette** : un clic ouvre la carte, un second clic la referme ; une seule carte est ouverte à la fois.
- **Le détail est toujours dans la page** (replié, pas supprimé) : Google et les lecteurs d'écran le lisent, carte ouverte ou non.
- **Où modifier** : les lignes de détail sont dans les 4 fichiers de textes, `features.items[i].details` (2 ou 3 lignes courtes par carte, même nombre dans les 4 langues : un test le vérifie). Le composant est `src/components/sections/feature-cards.tsx`, le style est le bloc « Cartes Fonctionnalités » à la fin de `src/app/globals.css` (classes `.fc…`).
- **Couleurs et marges** : en haut de la règle `.fc` (`--fc-rest`, `--fc-on`, `--fc-px`, `--fc-pt`, `--fc-pb`). **Forme** : `python3 scripts/gen-feature-card-shape.py` affiche la valeur de `clip-path` à coller dans `.fc`.
- **Hauteur** : 305 px comme le modèle, mais toutes les cartes prennent la hauteur de la plus chargée une fois ouverte (mesurée au chargement, selon la langue et la largeur d'écran) : aucune carte ne grandit au survol. Une ligne de détail trop longue ou un titre sur deux lignes peut donc agrandir **toutes** les cartes d'une vingtaine de pixels : garder les lignes courtes (environ 44 caractères, une seule ligne).
- ⚠ Les icônes sont associées aux cartes **par leur position dans la liste** : `ICON_ORDER` (dans `feature-cards.tsx`) doit avoir autant d'éléments que `features.items` (9), dans le même ordre. La grille est dessinée pour 9 cartes (3 × 3) : en ajouter une demande un ajustement de la mise en page.
- Étapes pour une nouvelle carte : texte + détail dans les 4 langues → icône dans `FeatureIcons` (`components/icons.tsx`) → ligne dans `ICON_ORDER`.
- **Acronymes des attributs (carte « Profil joueur »)** : ils suivent la langue du site : FR « TIR, PAS, DRI, DEF, PHY, GK » ; EN et MG « SHO, PAS, DRI, DEF, PHY, GK » ; ES « TIR, PAS, REG, DEF, FÍS, POR ». Vérifié sur des sources publiques le 24/11 : l'abréviation anglaise de *tir* est bien **SHO** (jeu EA Sports FC : PAC, SHO, PAS, DRI, DEF, PHY) et les abréviations espagnoles sont TIR, PAS, REG, DEF, FIS (guide mejoress.com, équivalents anglais SHO, DRI, PHY) ; « POR » (portero) pour le gardien est une abréviation courante, sans source officielle trouvée. **À confirmer avec Nomena** : ce que la plateforme affiche réellement (la page de connexion de la plateforme n'affiche que « FR » : si l'interface n'existe qu'en français, les acronymes réels sont français), et ce que veut dire « GK » dans les six attributs. Un test vérifie seulement que les langues ne se mélangent pas.
- **OVR et POT en anglais** (demande du 24/11) : écrits en toutes lettres dans les textes anglais de l'Accueil et de Fonctionnalités (« Overall rating, potential, attributes and history ») ; « OVR » et « POT » restent dans les textes français, espagnols et malgaches, et dans le tableau des Tarifs. Un test interdit « OVR » et « POT » dans l'anglais de l'Accueil et de Fonctionnalités.
- **Pas de doublon** : la ligne de détail ne répète pas le texte court de la carte (ex. « Filtrer par équipe, compétition, statut » reste sur la carte « Liste des matchs » ; le détail donne les statuts et l'historique).
- **Aucun mot rogné** : le détail est dans une boîte qui masque ce qui dépasse (`.fc-more-in`) ; le retrait négatif de droite (`--fc-bleed`) est donc posé **sur cette boîte** et non sur la liste (sinon le dernier mot, « and » en anglais, est coupé). Un test vérifie 4 langues × 6 largeurs.
- **« Sur demande »** : le partage des rapports par WhatsApp et les compilations vidéo se font à la demande du client, pas automatiquement. Formules : FR « sur demande », EN « on request », ES « a petición », MG « araka ny fangatahana ». Appliqué à la carte « Rapport de match », au tableau des Tarifs, aux lignes des formules et à la FAQ des Tarifs.
- Source du contenu des lignes de détail : « site actuel » (texte déjà validé) ou « plateforme » (fiche plateforme et publications, **à re-confirmer avec Nomena**). Les 4 lignes sans source de la maquette du 23/11 ont été retirées. Les traductions malgaches sont à faire relire par une personne de langue malgache (étape 7).

### Titre et phrase de transition de l'Accueil (au-dessus des quatre cartes « problèmes »)
Titre (demande du 24/11) : « Le football local n'a pas d'outils d'analyse. » (EN « Local football has no analysis tools. », ES « El fútbol local no tiene herramientas de análisis. », MG à faire relire). Il dit la cause ; la phrase juste dessous dit la conséquence : « Les clubs se retrouvent donc avec : », puis les quatre cartes. Textes : `home.problemsTitle` et `home.problemsIntro` dans les 4 fichiers de textes ; affichés par `src/app/[lang]/page.tsx`. Ne pas remettre dans la phrase une idée déjà dite par le titre (un test le vérifie). Un test vérifie aussi que la phrase est visible, sous le titre et au-dessus de la première carte, dans les 4 langues.

### Cartes de cas de la page Références
Texte : `references.cases` dans les 4 fichiers de textes (**4 cas**, dans cet ordre : Barea vs Guinée-Bissau (qualifications CAN 2027), CFFA vs COSFA, Toki Rakotondraibe, Disciples FC). Icônes et couleurs : `CASE_STYLE` dans `src/app/[lang]/references/page.tsx` (même ordre que la liste). Mise en page (inchangée depuis la maquette) : sur ordinateur, première rangée = titre, Barea (carte sombre, ballon), CFFA (carte claire, trophée) ; deuxième rangée = photo du tableau tactique, Toki, Disciples ; en dessous de 1280 px, deux colonnes (Barea, CFFA, Disciples, Toki, puis la photo) ; sur mobile, une seule colonne sans la photo.
- Le 24/11, la carte « Barea vs Burkina Faso - CHAN 2024 » a été **remplacée** par « Barea vs Guinée-Bissau - Qualifications CAN 2027 » (même place, même icône ballon) ; la grande carte ajoutée le 23/11 a été **retirée** (demande de la stagiaire).
- Le 27/11, les deux premières cartes ont **échangé icône et texte** (demande de la stagiaire) : la carte sombre (1re) montre Barea avec le ballon, la carte claire (2e) montre CFFA vs COSFA avec le trophée ; les fonds restent attachés à la position. Dans `references/page.tsx`, `CASE_STYLE[0]` = ballon (fond sombre), `CASE_STYLE[1]` = trophée (fond clair) ; dans les 4 fichiers de textes, `cases[0]` = Barea, `cases[1]` = CFFA.
- « CFFA vs COSFA » précise le stade de la compétition : « Quart de finale : … ».
- Règle de contenu : une carte ne cite **aucun chiffre** qui ne soit pas confirmé (pour les Barea, seuls « duels et tirs » sont annoncés, comme dans les publications). Un nouveau cas : une entrée de plus dans les 4 langues + une ligne dans `CASE_STYLE` ; la grille est dessinée pour 4 cartes : en ajouter une demande un ajustement de la mise en page.
- Rappel : le compteur « 8 matchs PFL/CHAN annotés » (en-tête de la page) n'a pas changé (l'Accueil affiche **23 matchs analysés** depuis le 27/11, `home.stats[0]` dans les 4 fichiers de textes ; question ouverte : aligner les deux) ; à recompter avec Nomena, car les matchs des Barea ne sont peut-être pas tous dedans.

### Section « Témoignage » de Références : retirée (décision du chef, 23/11)
La page Références ne contient plus le témoignage du Coach Lalaina (COSFA) : le texte (`references.testimonial`), la photo de poignée de main et son texte alternatif ont été supprimés des 4 langues, et la description de la page (balise SEO) ne parle plus de témoignage. La photo est rangée dans `docs/images-retirees/` (hors du site). **Pour remettre la section** : retrouver le bloc dans l'historique git (commit d'avant le 23/11, fichier `src/app/[lang]/references/page.tsx`), remettre `testimonial` dans les 4 fichiers de textes, `handshake` dans `src/lib/images.ts` + `alt.handshake`, recopier la photo dans `public/images/`, puis mettre à jour les tests (un test vérifie aujourd'hui l'absence du témoignage).

### Ajouter une page
1. `src/lib/site.ts` : ajouter l'adresse dans `PAGES` (et dans `NAV_KEYS` si elle va dans le menu).
2. Textes, dans les 4 langues : `seo.<clé>` (titre, description) et `nav.<clé>` si dans le menu, plus le contenu de la page.
3. Créer `src/app/[lang]/<adresse>/page.tsx` : copier `contact/page.tsx` (page simple) ou `mentions-legales/page.tsx` (page minimale).
4. Pied de page : `components/layout/footer.tsx`.
5. Référencement : ajouter la clé dans `INDEXED` de `src/app/sitemap.ts` (sinon la page n'est pas dans le sitemap).
6. `npm run verify` puis `npm run test:e2e` : les tests de navigation prennent la nouvelle page automatiquement.

### Une page libre (créée dans le back-office)
Depuis la v4.5 (étape 15.3), une page peut être ajoutée **sans toucher au code** : on la crée dans le back-office (« Pages du site » → « Nouvelle page »), puis on lui ajoute ses sections dans « Contenu des pages ». Le site la construit tout seul : `src/app/[lang]/[...rest]/page.tsx` lit `src/lib/pages-libres.ts`, et `src/components/sections/page-libre.tsx` dessine les six familles de sections (bandeau, texte libre, cartes dépliables, chiffres, questions fréquentes, appel à l'action) dans l'ordre choisi là-bas.
- **Adresse** : un seul niveau (`/partenaires`), choisie à la création, jamais modifiée ensuite. Les 9 pages du code gardent leur dossier et leurs textes : **rien ne change pour elles**.
- **Existe dans une langue** seulement si son **titre pour les moteurs de recherche** y est rédigé **et** si au moins une section **publiée** y a son texte principal (le texte pour un texte libre, le titre pour les autres familles). Sinon : 404 dans cette langue, et la page disparaît du menu, du plan du site et des alternatives de langue de cette langue. Dans le sélecteur de langue, la langue concernée mène à **l'accueil** de cette langue.
- **Brouillon, archivée, adresse inconnue, adresse à plusieurs niveaux** : 404. Une page libre n'a **aucun texte de secours** dans le code : si l'API est éteinte, elle n'existe pas (les 9 pages du code, elles, s'affichent toujours).
- **En-tête de la page** : si la première section est un bandeau, son titre est le titre H1 ; sinon l'en-tête marine porte le titre de la page. Un bandeau placé plus bas s'affiche comme un bloc marine au milieu de la page.
- **Menu et boutons** : un lien de menu ou un bouton peut viser une page libre. Il n'apparaît que dans les langues où elle existe. Un bouton s'écrit avec l'adresse de la page (`/partenaires`).
- **Référencement** : titre et description de la base, adresse canonique, alternatives de langue (hreflang) **seulement pour les langues où la page existe**, `noindex` si la case « indexable » est décochée, présence dans le plan du site si elle est cochée.
- **Limite connue** : un visiteur qui tape une adresse **sans langue** dont le début est `api`, `images`, `logo`, `favicon`, `sitemap` ou `robots` (par exemple `/images-de-match`) n'est pas redirigé vers `/fr/…` (règle de `src/proxy.ts`) ; les liens du site portent toujours la langue.
- Tests : `tests/pages-libres.test.ts` (adresses, langues, sections, menu, boutons, sélecteur, métadonnées).

### Ouvrir ou refermer une langue
**Depuis le 20/11, anglais, malgache et espagnol sont ouverts** (`live: true` dans `src/i18n/config.ts`), sur décision de la stagiaire, **sans relecture par un locuteur natif** : `npm run check:launch` le rappelle (« à valider »). Pour refermer une langue en urgence : repasser son `live` à `false` et redéployer ; elle répond alors 404, quitte le sitemap et le sélecteur l'affiche « bientôt ». Attention : le test `tests/i18n.test.ts` et les tests de production (`e2e/prod.spec.ts`) attendent quatre langues ouvertes et devront être ajustés.

### Ajouter une langue
`src/i18n/config.ts` (`LOCALES` + `LOCALE_INFO`), `src/i18n/dictionaries.ts`, nouveau fichier `src/i18n/messages/<code>.ts` (même structure que `fr.ts`).

### Changer le destinataire des formulaires
Variable `MAIL_TO` (dans `.env.local` en local, dans Vercel en production). Pas de modification du code.

### Changer le texte de l'e-mail de confirmation
Bloc `mail` de `src/i18n/messages/fr.ts` (objet, « Bonjour », message, signature…), et les mêmes clés dans les 3 autres langues. La personne reçoit l'e-mail dans la langue de la page qu'elle utilisait. Le texte du message de succès affiché sur le site est `form.successConfirmation`.

### Choisir quels formulaires envoient une confirmation
`CONFIRMED_KINDS` dans `src/lib/validation.ts` : aujourd'hui `["trial", "demo"]` (essai gratuit et démo). Ajouter `"contact"` pour que le formulaire Contact en envoie aussi une ; retirer `"demo"` pour que la démo n'en envoie pas.

### Une liste qui peut compter moins d'éléments (règle du 13/12/2026)
Règle : **quand un élément est masqué ou retiré depuis le back-office, le design suit.** Les éléments qui restent **gardent la taille qu'ils ont quand la grille est pleine**. Rien n'est à faire à la main : la mise en page se recalcule à chaque affichage. Où se placent les éléments restants dépend de la liste (décisions du chef de projet, 13/12/2026) :
- **Cartes d'offres de la page Tarifs** : **centrées**, de la largeur d'une colonne sur 4, avec plus d'espace entre elles quand il y en a moins (17 px × (5 − nombre de cartes) : 34 px pour 3, 51 px pour 2). Sur tablette, une carte seule en bout de rangée se place au centre. Les cartes gardent toutes la même hauteur. Classe `.offres-cartes` dans `src/app/globals.css` ; la page `tarifs/page.tsx` lui donne le nombre de cartes (`--n`) et l'espace (`--gx`). Le tableau comparatif suit tout seul (une colonne par offre).
- **Cartes de Fonctionnalités** (`components/sections/feature-cards.tsx`) et **chiffres de l'Accueil** : une grille ordinaire. Les éléments restent **alignés à gauche, dans l'ordre** ; la dernière rangée incomplète commence à gauche (un seul élément : à gauche). Les cartes de Fonctionnalités sont dessinées pour **3 colonnes** (366 px) : passer à 4 colonnes demande de redessiner leurs proportions (marges, tailles de texte, hauteur), pas seulement de changer le nombre de colonnes.
- **Photos des publics** (page Fonctionnalités) : **calées à droite** du cadre, à côté du titre qui reste à gauche, à leur taille d'origine ; quand la section s'empile (moins de 1280 px), elles s'alignent à gauche sous le titre. Classe `grille-souple` : colonnes de largeur fixe, avec `[--cols:3]` (colonnes), `[--gx:28px]` (espace), `[--gy:…]` (espace entre rangées, sinon le même) et `[--just:flex-end]` (alignement : `flex-start` à gauche, `flex-end` à droite, `center` au centre). On les change par largeur d'écran comme le reste : `max-xl:[--just:flex-start] max-md:[--cols:1]`. À réutiliser pour toute nouvelle liste d'éléments de largeur fixe.
- Les compositions dessinées à la main (mosaïque « problèmes » de l'Accueil avec sa photo, cartes de cas de Références, éléments du premier écran) ne sont **pas** concernées : leur disposition est faite pour un nombre précis d'éléments. Leur règle en cas d'élément masqué est à décider avec le design.

### Animer un nouvel élément (apparition au défilement)
Ajouter l'attribut `data-reveal` à l'élément (et `data-reveal-delay="1"`, `"2"` ou `"3"` pour le décaler dans une rangée de cartes). Rien d'autre. Distance, durée et courbe : variables `--reveal-*` dans `globals.css`.
Pour un chiffre qui « monte » : `<CountUp value="+165" />` (composant `ui/count-up.tsx`) ; seuls les textes de la forme « préfixe + chiffres + suffixe » s'animent.

---

## 4. Vérifier que rien n'est cassé

| Commande | Ce qu'elle vérifie | Durée |
|---|---|---|
| `npm run verify` | TypeScript + règles de code + 648 tests (traductions identiques, chiffres, détail des cartes, formulaires, e-mails) | quelques secondes |
| `npm run test:e2e` | 421 tests dans un vrai navigateur : toutes les pages × toutes les langues, 16 largeurs d'écran sans débordement, cartes Fonctionnalités (forme, survol, clic sur la flèche, clavier, aucun mot rogné, 4 langues × 5 largeurs), page Références (4 cas dont les Barea CAN 2027, sans témoignage), première section de chaque page à 10 tailles d'écran (1024×768 à 2560×1300, dont ton écran réel 1526×784), page Contact à tailles d'origine et entière dans l'écran, Accueil et Fonctionnalités (bloc remonté, ordinateur agrandi sans toucher le texte, FR/EN/ES), forme unique des boutons, menu, formulaires, animations, FAQ, SEO, accessibilité | plusieurs minutes |
| `npm run check:launch` | liste ce qui bloque encore la mise en ligne | instantané |
| `npm run test:mail -- adresse@exemple.com` | envoie un **vrai** e-mail à l'équipe + une confirmation à l'adresse donnée (voir section 6) | quelques secondes |

À faire **après chaque modification de texte ou de code** : `npm run verify`.
À faire **avant de livrer** : `npm run test:e2e`.

Avant `test:e2e` :
- la première fois : `npx playwright install chromium` ;
- **arrêter** `npm run dev` (Ctrl + C) et **supprimer le dossier `.next`** (PowerShell : `Remove-Item -Recurse -Force .next` ; Mac/Linux : `rm -rf .next`). Les tests reconstruisent le site eux-mêmes ; un `.next` laissé par `dev` les fait échouer. Si le message de sécurité de Next.js interrompt le lancement, relancer la même commande **sans** supprimer `.next` à nouveau.

Les tests automatiques tournent dans Chromium (Chrome). Ils ne remplacent pas : un essai à la main sur de **vrais téléphones** (Safari iPhone en particulier, qui n'a pas pu être testé), un essai au clavier (touche Tab), et la relecture des textes.

---

## 5. Les langues

- Le **français** est la source. Les 3 autres suivent exactement la même structure.
- Depuis le 20/11, **les quatre langues sont publiques** (voir « Ouvrir ou refermer une langue »). La relecture native de l'anglais, du malgache et de l'espagnol reste à faire.
- Le visiteur arrivant sur `/` est dirigé vers sa langue de navigateur (en, es, mg), sinon vers le français.
- Les textes ne se « traduisent » pas tout seuls : si tu changes `fr.ts`, pense à `en`, `mg`, `es` (le test te le rappelle quand la structure change, pas quand seul le sens d'une phrase change).
- Trois textes sont en français en dur, volontairement : la page 404 hors langue (`global-not-found.tsx`), la mention « À rédiger… » visible en aperçu seulement, et l'e-mail reçu par l'équipe (`mail.ts`). L'e-mail de confirmation envoyé au visiteur, lui, est traduit (bloc `mail` des fichiers de textes) ; la version malgache est un brouillon à faire relire.

---

## 6. Les formulaires

**Comment ça marche.** Les deux formulaires (Contact, et Essai gratuit qui propose aussi une démo) envoient un e-mail à l'équipe **et**, depuis l'étape 10.6.2, déposent la demande dans le back-office (page « Demandes ») quand `EFANAMBY_API_URL` et `EFANAMBY_API_KEY` sont renseignées ; les deux se font en même temps, et la demande est réussie si **au moins l'un des deux** a réussi (l'échec de l'autre est écrit dans le terminal, ligne `[form]`, sans nom ni adresse). L'objet de l'e-mail est `[e-Fanamby] <type> – <nom>`. L'adresse de la personne est en « répondre à » : on répond directement depuis Gmail.

**Un seul essai gratuit par adresse e-mail (remarque R2, 13/12/2026).** Pour un **essai gratuit** uniquement (pas pour la démo ni pour Contact), le site dépose la demande **d'abord**, puis envoie l'e-mail à l'équipe : l'API répond « 409 » avec le code `essai_deja_utilise` si cette adresse (espaces de bord ignorés ; **la casse compte**, `Rado@x.mg` et `rado@x.mg` sont deux adresses, décision du 15/12/2026) a déjà une demande d'essai. Dans ce cas la personne voit « Cette adresse e-mail a déjà utilisé l'essai gratuit. Vous pouvez demander une démo ou nous écrire depuis la page Contact. », **rien n'est envoyé à l'équipe**, rien n'est enregistré, et le terminal écrit une ligne `[form] trial : refusé…` sans donnée personnelle. Si l'API ne répond pas, ou n'est pas configurée, ou répond un autre échec : l'e-mail part comme avant et l'essai n'est **pas** bloqué (le contrôle ne vit que dans l'API). Une demande d'essai supprimée du back-office, ou purgée au bout de 12 mois, libère l'adresse. Le texte est la clé `form.errorTrialUsed` (4 langues ; à charger aussi dans la base en ligne avec `08_contenu_reel.sql`).

**Le mail à l'équipe dit si l'adresse a déjà écrit (remarque R4, 15/12/2026).** Pour **tous** les formulaires (Contact, Essai gratuit, Démo), le site dépose maintenant la demande **d'abord**, puis écrit le mail ; la personne attend donc le dépôt puis le mail, l'un après l'autre (avant R4, Contact et Démo les lançaient en même temps : quelques centaines de millisecondes de plus en temps normal, jusqu'à 8 secondes si l'API se réveille). L'API répond, en plus du « 201 », ce que la **même adresse** (espaces de bord ignorés, casse comptée) avait déjà demandé **avant** cette demande : nombre par type, type et date de la plus récente. Le mail commence par une ligne, suivie d'une ligne vide : « Historique de cette adresse : première demande. », ou « Historique de cette adresse : 3 demandes déjà reçues (2 démos, 1 message Contact). Dernière : démo, le 10/12/2026. », ou « Historique de cette adresse : indisponible (le back-office n'a pas pu le calculer). » quand l'API n'a pas répondu ou n'a pas pu le calculer (le mail part quand même). Si l'API n'est pas configurée (`EFANAMBY_API_URL` ou `EFANAMBY_API_KEY` vide), il n'y a pas de ligne. L'objet du mail ne change pas. **Les démos ne sont pas limitées** : elles sont seulement comptées (choix de Mialisoa, 15/12/2026). Le code est dans `src/lib/historique.ts` (lecture de la réponse de l'API et phrase), `src/lib/demande.ts` et `src/app/actions/send-form.ts`. Le texte du mail est en français quelle que soit la langue du visiteur (c'est un mail interne).
Protections : case de consentement obligatoire (le bouton « Envoyer » reste grisé tant qu'elle n'est pas cochée, avec une phrase d'aide ; le serveur refuse de toute façon un envoi sans consentement), champ-piège invisible, délai minimal de 2 secondes, 5 envois maximum par 10 minutes et par adresse IP.
⚠ Une soumission en moins de 2 secondes (ou avec le champ-piège rempli) affiche « merci » **sans rien envoyer**. Pour un essai manuel, remplir normalement.

**Les mots interdits (remarque R3, 15/12/2026).** Quand le nom, la structure ou le message d'un formulaire (Contact, Essai gratuit, Démo) contient un mot ou une expression de la liste tenue dans le back-office (page « Mots interdits », rubrique Administration), l'API répond « 422 » avec le code `mot_interdit`. Le site reconnaît ce code (`src/lib/demande.ts`, statut `forbidden`), **n'envoie aucun e-mail** (ni à l'équipe, ni de confirmation), garde ce que la personne a saisi (et la case de consentement) et affiche, en haut du formulaire, « Le texte saisi contient des termes que nous n'acceptons pas. Merci de le reformuler. » (texte `form.errorForbidden`, modifiable dans la page « Textes du site » du back-office ; **le texte malgache est à faire relire**). Le mot refusé n'est **jamais** cité, ni à l'écran, ni dans le terminal. Un « 422 » sans ce code, ou toute autre erreur de l'API, reste un échec ordinaire (« envoi impossible, écrivez-nous à l'adresse directe »). La comparaison ignore les majuscules et les accents et ne retient que les **mots entiers**. Le site ne connaît **pas** la liste : elle est lue par l'API seulement (la clé du site ne peut pas la lire). Une liste illisible ou absente ne bloque rien : la demande est acceptée.

**« Succès » affiché mais aucun e-mail reçu : que vérifier (dans cet ordre).**
1. Avec `npm run dev`, le formulaire affiche maintenant, sous le message de succès, un encadré jaune « Mode développement : … » qui donne la raison (mode test, anti-robot). Le terminal écrit aussi une ligne `[form] …` : « e-mail envoyé à l'équipe » (parti pour de vrai), « MODE TEST (MAIL_DRY_RUN=1), rien n'a été envoyé » ou « ignoré : … anti-robot ».
2. Cas le plus fréquent : `MAIL_DRY_RUN=1` est resté dans `.env.local` (section 1 le demande pour les essais sans envoi). Le retirer, renseigner `SMTP_*` (ci-dessous), puis **relancer** `npm run dev`.
3. Si le terminal dit « e-mail envoyé » : regarder les courriers **indésirables** et « Tous les messages » de efanamby2025@gmail.com. Un message envoyé depuis ce compte vers lui-même peut ne pas déclencher de notification sur le téléphone, mais il apparaît dans la boîte.
4. `npm run test:mail -- ton-adresse@…` envoie sans passer par le site et nomme la cause d'un échec.
5. **Essai gratuit / démo : deux e-mails partent, vers deux endroits différents** (depuis le 19/11 au soir, le terminal le dit ligne par ligne) : `e-mail envoyé à l'équipe, destinataire …` = la demande, qui va à `MAIL_TO` (ou, s'il est absent, à efanamby2025@gmail.com : **sans `MAIL_TO`, rien n'arrive dans la boîte de test**) ; `confirmation acceptée par le serveur d'envoi pour x***@…` = la confirmation, envoyée à l'adresse saisie dans le formulaire. Si la ligne dit `confirmation NON envoyée`, la cause est écrite (limite de 2 par adresse et par heure, ou erreur `[mail] confirmation impossible`). Si elle dit « acceptée » et que rien n'arrive : regarder les **courriers indésirables** de l'adresse saisie (Yahoo en particulier, qui range volontiers dans le spam un premier message venu d'un nouvel expéditeur), puis les **messages envoyés** de la boîte expéditrice (ils y sont tous) et sa boîte de réception (un refus du destinataire y revient sous forme d'un message « Delivery Status Notification »).
L'encadré jaune n'existe qu'avec `npm run dev` : jamais sur le site publié.

**Confirmation rangée dans les courriers indésirables (essai du 19/11, Yahoo).** L'envoi fonctionne : la confirmation arrive, mais **dans le spam** de l'adresse Yahoo. C'est attendu avec un compte Gmail personnel comme expéditeur : Yahoo ne connaît pas encore cet expéditeur, et le message est court et automatique. Déjà fait côté code : expéditeur nommé « e-Fanamby », en-tête « Auto-Submitted: auto-generated » (message automatique correctement déclaré). Ce qui règle le problème pour de bon, au lancement : (1) envoyer depuis une **adresse du domaine** (ex. contact@e-fanamby.mg, une fois le domaine acheté) ; (2) activer **SPF, DKIM et DMARC** sur ce domaine (chez l'hébergeur du domaine, ou via un service d'envoi comme Brevo, Resend ou Mailjet, qui donne les trois lignes à copier) ; (3) changer seulement `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` et `MAIL_FROM` dans les variables d'environnement. En attendant : « Ce n'est pas du spam » dans Yahoo, puis ajouter l'expéditeur aux contacts, et garder la phrase « pensez à vérifier vos courriers indésirables » affichée après l'envoi (elle l'est déjà).

**E-mail de confirmation (décision du 18/11).** Pour l'**essai gratuit** et la **démo**, la personne reçoit aussi un e-mail de confirmation, dans la langue de la page. Il ne reprend aucun texte saisi par le visiteur (pas d'usage du site pour envoyer du contenu à des tiers), il est marqué « message automatique », et « répondre » écrit à l'équipe. Maximum 2 confirmations par adresse et par heure. Si la confirmation échoue, la demande part quand même à l'équipe et le visiteur voit le message de succès simple ; la phrase « un e-mail de confirmation vous a été envoyé » ne s'affiche que s'il est réellement parti. Le formulaire **Contact** n'en envoie pas (voir `CONFIRMED_KINDS`).

**Test à blanc (sans e-mail)** : `.env.local` avec `MAIL_DRY_RUN=1`, `npm run dev`, remplir le formulaire sur `/fr/contact`. Le message apparaît dans le terminal, ligne `[mail:dry-run]`.

**Test réel (Gmail)** — à faire une fois le compte prêt (accès au compte : toi et Nomena) :
1. Sur efanamby2025@gmail.com : activer la validation en 2 étapes, puis créer un **mot de passe d'application** (16 caractères).
2. `.env.local` : supprimer `MAIL_DRY_RUN`, ajouter
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=efanamby2025@gmail.com
   SMTP_PASS=<le mot de passe d'application>
   ```
3. **Essai direct, sans le site** : `npm run test:mail -- une-adresse-a-toi@exemple.com`. Il envoie un message « TEST » à l'équipe et une confirmation à l'adresse donnée, et dit clairement ce qui a marché ou non (✓ / ✗ avec la cause probable). Avec `MAIL_DRY_RUN=1`, rien n'est envoyé : les messages s'affichent dans le terminal.
4. Puis, par le site : `npm run dev`, envoyer l'**essai gratuit** et vérifier les **deux** réceptions (équipe + confirmation) et les courriers indésirables.
5. Ne jamais envoyer ce mot de passe par message ni le mettre dans un fichier du projet autre que `.env.local`.

**Si Google bloque la connexion à efanamby2025** (« Impossible de valider votre identité ») : ne pas réessayer en boucle ni passer par un VPN. Faire l'étape 1 depuis l'appareil et le navigateur déjà utilisés pour ce compte, sur le Wi-Fi habituel (Essayer autrement, puis mettre à jour le numéro de récupération). En attendant, tester avec un autre compte Gmail dont on a le contrôle : `SMTP_USER=` son adresse, `SMTP_PASS=` son mot de passe d'application et `MAIL_TO=` la même adresse (ainsi les deux e-mails arrivent dans une boîte qu'on peut ouvrir). Le code ne change pas : au passage sur efanamby2025, on remplace seulement ces trois variables (et on retire `MAIL_TO`).

**Résultat des essais réels du 19/11** (compte Gmail personnel de la stagiaire comme expéditeur et destinataire) : `npm run test:mail` envoie bien les deux e-mails (équipe + confirmation, texte conforme) ; le formulaire **Contact** envoie bien à l'équipe, y compris avec une adresse Gmail et une adresse Yahoo saisies par le visiteur (ces deux adresses ne reçoivent **rien**, c'est voulu : Contact n'envoie pas de confirmation). Reste à vérifier : l'essai gratuit et la démo par le site (deux e-mails chacun), une confirmation vers une adresse tierce (Outlook / Yahoo, pour le spam), puis le même test avec efanamby2025 une fois l'accès au compte rétabli.

⚠ Le code est couvert par des tests (102 tests unitaires, dont l'envoi simulé) ; l'envoi réel ne peut pas être fait depuis l'environnement de développement (réseau limité), il se teste sur ton ordinateur comme ci-dessus.

**À contrôler à la main sur chaque formulaire** : champs vides, e-mail invalide, trop long, case non cochée, succès (avec et sans la phrase de confirmation), erreur d'envoi (mettre un mauvais `SMTP_PASS` exprès), clavier seul, téléphone, lecteur d'écran. Sur l'essai gratuit : la confirmation arrive-t-elle, dans la bonne langue, hors spam ?

---

## 7. Le responsive

Le site a été dessiné **desktop d'abord**, puis adapté. Points d'arrêt (classes Tailwind) :

| Classe | Écran |
|---|---|
| `max-xl:` | moins de 1280 px |
| `max-lg:` | moins de 1024 px |
| `max-md:` | moins de 768 px |

Appareils visés (18/11) : **iPhone 15 (393 px)** et **Samsung Galaxy S24 Ultra (≈ 412 px)** en priorité, mais le site doit rester correct sur iPhone XR (414 px), tout Android et toute largeur de 320 à 1920 px.
Le test automatique `e2e/site.spec.ts` vérifie, pour **chaque page × chaque langue**, qu'il n'y a pas de défilement horizontal à 16 largeurs : 320, 360, 375, 390, 393, 412, 414, 430, 600, 768, 820, 1024, 1180, 1280, 1440, 1920. Il vérifie aussi que les zones tactiles (pied de page, coordonnées de Contact, liens texte) font au moins 32 px de haut, et la taille du texte des tarifs sur tablette.
Dans Chrome : F12 → icône « appareil » → choisir l'appareil ou la largeur.

Checklist par page : pas de défilement horizontal · texte lisible sans zoomer · boutons assez grands pour le doigt (viser ≈ 44 px ; le test impose 32 px au minimum) · aucune image coupée au mauvais endroit · formulaire utilisable avec le clavier du téléphone · menu qui s'ouvre et se ferme.

⚠ Limite : les tests simulent les téléphones dans Chromium. **Safari sur iPhone** (moteur WebKit) n'a pas pu être testé depuis l'environnement de développement : à vérifier sur un vrai iPhone 15 (hauteur d'écran avec la barre d'adresse, clavier qui masque un champ, zoom automatique sur les champs, défilement). Idem sur le S24 Ultra et l'iPhone XR.

Pièges déjà rencontrés : un calque en dégradé (absolu) peut se peindre **par-dessus** le contenu voisin ; les dégradés demandent des rayons en pixels sur mobile ; `overflow-hidden` et `overflow-clip` ne se comportent pas pareil ; les classes personnalisées de `globals.css` l'emportent sur les classes Tailwind.

---

## 8. Les animations

Niveau choisi le 18/11 (D1, option 2 : « léger ») : la maquette Figma ne contient pas d'animations, donc c'est un ajout sobre, sans bibliothèque.

1. **Apparition douce au défilement** : les sections et les cartes glissent de 18 px et apparaissent en 0,6 s quand elles arrivent à l'écran (`data-reveal`, composant `ScrollReveal`, réglages `--reveal-*` dans `globals.css`).
2. **Chiffres qui montent** : « +165 », « 8 » etc. sur l'Accueil et Références (`CountUp`).
3. Les micro-transitions existantes (survol des boutons, flèche du sélecteur de langue, halo vert des champs, cartes Tarifs).

Garde-fous (ne pas les casser) :
- Un élément `data-reveal` est **visible par défaut** : sans JavaScript, à l'impression, pour Google et les lecteurs d'écran, rien n'est caché. Le script ne cache que ce qui est sous la ligne de flottaison, après l'affichage de la page.
- Les chiffres contiennent déjà la **vraie valeur** dans le HTML ; l'animation est purement visuelle.
- `prefers-reduced-motion` : aucune animation pour les personnes qui ont demandé « réduire les animations ».
- Aucun décalage de mise en page : on anime seulement l'opacité et la position, jamais la taille.
- Si ça saccade sur un téléphone modeste : augmenter `--reveal-duration` n'aide pas ; **retirer `data-reveal`** des éléments concernés, ou retirer `<ScrollReveal />` de `src/app/[lang]/layout.tsx` pour tout couper d'un coup.
Des tests de navigateur vérifient : visible sans JavaScript, visible avec « réduire les animations », aucun élément resté caché après défilement, chiffres corrects à la fin.

Pour aller plus loin que ce niveau (parallaxe, terrain animé…) : c'était l'option 3 de D1, écartée pour l'instant (plus de travail, risque de lenteur sur mobile).

---

## 9. Pièges connus

- Un changement de texte en `fr.ts` peut demander 4 fichiers (prix, structure) : les tests protègent, ne les contourne pas.
- Les variables `NEXT_PUBLIC_*` sont **figées à la construction** : après changement, il faut reconstruire (`npm run build`) ou relancer `dev`.
- Le dossier `.next` est partagé entre `dev` et les tests : supprimer avant `test:e2e`.
- Limite d'envois par IP en mémoire : suffisante contre un envoi en boucle simple, pas une protection absolue (sur Vercel, chaque instance a sa propre mémoire).
- Next.js est passé en **16.4.6** le 18/11 (D9, avis de sécurité corrigé). **`npm audit` : lire le bon chiffre.** `npm audit --omit=dev` (ce qui tourne réellement sur le site) = **0 vulnérabilité**. `npm audit` tout court inclut les outils de test et de lint et signale **18 alertes** (18/11, base d'avis mise à jour depuis) : elles ne concernent que `vitest` et la chaîne `eslint-config-next` / `typescript-eslint` / `picomatch`, jamais le code envoyé aux visiteurs. **Ne pas lancer `npm audit fix --force`** : il rétrograderait `eslint-config-next` en 16.3.8 (incompatible avec Next 16.4.6) et passerait Vitest en version 5 sans prévenir. Voir `docs/decisions.md`, B9. Les versions de `next` et `eslint-config-next` sont figées dans `package.json` : ne pas les changer sans relancer `npm run verify` et `npm run test:e2e`. Si un message de sécurité de Next.js interrompt `dev`, `build` ou `test:e2e`, relancer **la même commande, sans supprimer `.next` entre les deux**.
- Avant de relancer `dev`/`build`/`test:e2e`, vérifier qu'aucun ancien serveur ne tourne encore (sinon : erreurs 500 ou « ChunkLoadError » dans le navigateur). Arrêter avec Ctrl + C dans la fenêtre du terminal concernée.
- **Ne pas appeler `headers()` ni `cookies()` dans une page, un layout ou un `not-found`.** Cela rend toutes les pages « dynamiques » (rendues à chaque visite, sans cache) : c'est ce qui était arrivé avec la page 404 (corrigé le 18/11). Contrôle : dans le tableau de `npm run build`, les pages `[lang]/…` doivent porter `●` (pré-rendues), pas `ƒ`. Seule la page « adresse inconnue » (`[...rest]`) est `ƒ`, c'est normal.
- Les icônes viennent **uniquement** de Phosphor. Pas d'autre jeu d'icônes.
- `<html>` porte `suppressHydrationWarning` et `data-scroll-behavior="smooth"` (`src/app/[lang]/layout.tsx`) : le premier évite l'erreur « hydration mismatch » causée par des extensions de navigateur qui ajoutent des attributs sur `<html>` ; le second est demandé par Next.js car le CSS active le défilement doux. Ne pas les retirer.
- La lueur de la page d'accueil (derrière les cartes « problèmes ») reprend la forme exacte de la maquette (Figma « Vector 27 ») : un tracé SVG `#411AFF` à 32 % d'opacité flouté de 72 px, calé sur la grille de cartes (`src/app/[lang]/page.tsx`, chercher `home-glow`). Pour la changer : le tracé `d`, `fillOpacity` ou `stdDeviation`. Sur mobile (cartes empilées), cette tache serait écrasée : une lueur radiale douce la remplace (`max-md`). Elle est **derrière** les cartes, et le panneau marine suivant est `relative` donc passe par-dessus : garder ce principe (pas de `blur` CSS géant sur un élément qui déborde). Un test automatique (« Accueil : lueur violette de la maquette ») vérifie qu'elle teinte le fond entre les cartes et que le panneau marine reste uni.

---

## 10. Où on en est

Fait (19/11) : 9 pages en 4 langues, formulaires par e-mail **avec confirmation pour l'essai gratuit et la démo**, animations légères, responsive vérifié de 320 à 1920 px (zones tactiles, texte, aucun débordement), contenus mis à jour (« 8 » matchs analysés, lien Facebook), Next.js 16.4.6, 85 tests unitaires, 336 tests de navigateur (315 en mode aperçu + 21 en mode production), accessibilité automatique, référencement (canonique, hreflang, sitemap, robots).

Reste **avant** de parler de déploiement :
1. Essai réel de l'envoi Gmail : **commencé le 19/11** (`test:mail` et formulaire Contact OK avec un compte de test). Reste : essai gratuit et démo par le site, confirmation vers une adresse tierce (spam), récupération de l'accès à efanamby2025 puis même test avec ce compte (section 6).
2. Essai sur de vrais téléphones : iPhone 15, Samsung S24 Ultra, iPhone XR / un Android quelconque.
3. Les réponses encore ouvertes de `docs/decisions.md` (D7, fin de D8).
4. Valeurs du design system estimées (D6) : tu les ajusteras dans le code si besoin.
5. Relecture native de l'anglais, du malgache (y compris l'e-mail de confirmation) et de l'espagnol : ces langues sont **déjà ouvertes** depuis le 20/11, la relecture se fera en ligne.

Déploiement (Vercel + e-fanamby.mg) : **démarré le 20/11, pas à pas** (section 11).

---

## 11. Mettre en ligne pas à pas

Chaque étape se termine par une case cochée avant de passer à la suivante. La feuille de route complète est dans le Project (« Déploiement pas à pas »).

1. **Sécuriser l'e-mail** : révoquer le mot de passe d'application Gmail qui a été partagé, en créer un nouveau, le mettre seulement dans `.env.local` puis, soi-même, dans Vercel.
2. **Dépôt GitHub privé** : `git init`, vérifier que `git status` ne liste pas `.env.local`, premier commit, `git push`.
3. **Premier déploiement sur Vercel** (adresse *.vercel.app) avec les variables `NEXT_PUBLIC_SITE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (+ `MAIL_TO`, `MAIL_FROM` si besoin). Ne **jamais** y mettre `NEXT_PUBLIC_PREVIEW` ni `MAIL_DRY_RUN`.
4. **Essais réels** sur cette adresse : pages, téléphones, formulaires et e-mails de confirmation.
5. **Domaine** e-fanamby.mg (revendeur accrédité NIC.MG, délai à anticiper) puis DNS dans Vercel.
6. **E-mail de domaine** (contact@…) avec SPF/DKIM/DMARC.
7. **Contenus** : textes légaux, FAQ restantes, relecture des langues.
8. **Jour J** : `npm run check:launch -- --strict` sans bloquant, puis `ALLOW_INDEXING=1` dans Vercel (Production) et nouveau déploiement ; Search Console ; réseaux sociaux.

**Protection des déploiements Vercel (décision du 20/11 au soir, remplace celle du matin).** Le site doit pouvoir être ouvert par n'importe qui avec son adresse, sans compte Vercel : Settings → Deployment Protection → **Standard Protection** (les adresses de production sont publiques ; les aperçus de branches restent protégés). Si on choisit « All Deployments », les visiteurs voient une page de connexion Vercel : à éviter. Le site reste invisible des moteurs de recherche grâce à `ALLOW_INDEXING` (ci-dessous).

**Interrupteur d'indexation.** Tant que la variable `ALLOW_INDEXING` n'est pas réglée à `1`, `robots.txt` interdit l'exploration, même sur la production : le premier déploiement sur l'adresse *.vercel.app ne sera donc pas référencé par Google. On l'active à l'étape 8, pas avant. Un test automatique (`tests/robots.test.ts`) vérifie les quatre cas (production fermée sans interrupteur, ouverte avec, aperçu fermé, mode aperçu des langues fermé).
