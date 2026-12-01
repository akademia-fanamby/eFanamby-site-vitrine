# e-Fanamby Vitrine

## Contexte à valider

Ce dossier contient les scripts PostgreSQL du schéma de la vitrine et du back office e-Fanamby. Le modèle couvre les pages et contenus multilingues, les offres et leur comparatif, les médias et le suivi des demandes publiques. Le document de cadrage décrit la version 5.1 et l'historique des corrections.

- [Mapping page par page et schéma v5.1](https://docs.google.com/document/d/10DbZ8fB_qlZiltMUvzHnP6CuMlegWvm4gTTJ1zzvhHM/edit?tab=t.0#heading=h.8mtxu5v876jp)
- Les pièces présentes sont `tables.sql`, `vues.sql`, `06_donnees_test.sql` et `verification_vues.sql`.
- Le référentiel de démonstration se trouve dans `../references-demo.sql` et les ajouts à la vitrine dans `../integration.sql`.

## Build et tests

Version cible PostgreSQL 16. Depuis la racine, `npm --prefix backend run db:check` exécute les contrôles dans un schéma isolé.

Le document décrit l'ordre de chargement suivant sur une base de test vide. Charger le DDL des tables, les données de référence et les langues, puis les vues. Charger ensuite le jeu de test et lancer les vérifications. Utiliser une instance isolée pour le jeu de test. Vérifier les parcours concernés au navigateur lorsqu'une instance de la vitrine ou du back office est disponible.

## Conventions

Préserver la rétrocompatibilité des scripts et des vues consommées. Utiliser une syntaxe moderne et lisible. Signaler les failles de sécurité confirmées et soumettre leur traitement à décision.
