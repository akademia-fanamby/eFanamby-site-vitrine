INSERT INTO t_utilisateur (id, nom, email, mot_de_passe_hash, role_code) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Administrateur test', 'admin.test@efanamby.test', '$2b$12$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'admin'),
  (2, 'Éditeur test', 'editeur.test@efanamby.test', '$2b$12$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'editeur');


INSERT INTO t_texte (id) OVERRIDING SYSTEM VALUE SELECT g FROM generate_series(1, 128) AS g;

INSERT INTO t_contenu (texte_id, langue_id, valeur)
SELECT v.texte_id, l.id, v.valeur
FROM (VALUES
  -- 1 : texte alternatif : laptopPlatform
  (1, 'fr', 'Un ordinateur portable affichant la plateforme e-Fanamby'),
  (1, 'en', 'A laptop showing the e-Fanamby platform'),
  (1, 'mg', 'Solosaina finday mampiseho ny sehatra e-Fanamby'),
  (1, 'es', 'Un ordenador portátil que muestra la plataforma e-Fanamby'),
  -- 2 : texte alternatif : ball
  (2, 'fr', 'Un ballon de football étoilé'),
  (2, 'en', 'A starred football'),
  (2, 'mg', 'Baolina kitra misy kintana'),
  (2, 'es', 'Un balón de fútbol con estrellas'),
  -- 3 : texte alternatif : notebook
  (3, 'fr', 'Un analyste prend des notes dans un carnet devant un ordinateur'),
  (3, 'en', 'An analyst taking notes in a notebook in front of a computer'),
  (3, 'mg', 'Mpandalina manoratra ao anaty kahie eo anoloan''ny solosaina'),
  (3, 'es', 'Un analista toma notas en un cuaderno delante de un ordenador'),
  -- 4 : texte alternatif : goal
  (4, 'fr', 'Un but de football vu d''en haut, sur un terrain'),
  (4, 'en', 'A football goal seen from above, on a pitch'),
  (4, 'mg', 'Baravarankely baolina kitra jerena avy eny ambony, eo an-kianja'),
  (4, 'es', 'Una portería de fútbol vista desde arriba, en un campo'),
  -- 5 : texte alternatif : jersey
  (5, 'fr', 'Un maillot de l''académie Fanamby posé sur l''herbe'),
  (5, 'en', 'An academy Fanamby jersey lying on the grass'),
  (5, 'mg', 'Akanjo an''ny akademia Fanamby apetraka eo ambony ahitra'),
  (5, 'es', 'Una camiseta de la academia Fanamby sobre el césped'),
  -- 6 : texte alternatif : keyboard
  (6, 'fr', 'Des mains tapent sur un clavier d''ordinateur'),
  (6, 'en', 'Hands typing on a computer keyboard'),
  (6, 'mg', 'Tanana mikitika amin''ny kitendry solosaina'),
  (6, 'es', 'Manos escribiendo en el teclado de un ordenador'),
  -- 7 : texte alternatif : pitch
  (7, 'fr', 'Des joueurs sur le terrain pendant une séance'),
  (7, 'en', 'Players on the pitch during a training session'),
  (7, 'mg', 'Mpilalao eo an-kianja mandritra ny fanazarana'),
  (7, 'es', 'Jugadores en el campo durante un entrenamiento'),
  -- 8 : SEO titre : home
  (8, 'fr', 'e-Fanamby · Parions sur la data'),
  (8, 'en', 'e-Fanamby · Trust the data'),
  (8, 'mg', 'e-Fanamby · Miantehera amin''ny angon-drakitra'),
  (8, 'es', 'e-Fanamby · Apostemos por los datos'),
  -- 9 : SEO description : home
  (9, 'fr', 'Football analytics, made in Madagascar. Analyse vidéo et statistiques de performance pour les clubs, staffs techniques, médias et fédérations.'),
  (9, 'en', 'Football analytics, made in Madagascar. Video analysis and performance statistics for clubs, coaching staff, media and federations.'),
  (9, 'mg', 'Football analytics, made in Madagascar. Fanadihadiana horonan-tsary sy antontanisa momba ny fahombiazana ho an''ny klioba, ny mpanazatra, ny haino aman-jery ary ny federasiona.'),
  (9, 'es', 'Football analytics, made in Madagascar. Análisis de vídeo y estadísticas de rendimiento para clubes, cuerpos técnicos, medios y federaciones.'),
  -- 10 : SEO titre : features
  (10, 'fr', 'Fonctionnalités'),
  (10, 'en', 'Features'),
  (10, 'mg', 'Endri-javatra'),
  (10, 'es', 'Funcionalidades'),
  -- 11 : SEO description : features
  (11, 'fr', 'Tout ce qu''il faut pour transformer un match en données exploitables, du coup d''envoi au rapport final.'),
  (11, 'en', 'Everything you need to turn a match into usable data, from kick-off to the final report.'),
  (11, 'mg', 'Izay rehetra ilaina hanovana ny lalao ho angon-drakitra azo ampiasaina, hatramin''ny fanombohana ka hatramin''ny tatitra farany.'),
  (11, 'es', 'Todo lo necesario para convertir un partido en datos aprovechables, del saque inicial al informe final.'),
  -- 12 : SEO titre : pricing
  (12, 'fr', 'Tarifs'),
  (12, 'en', 'Pricing'),
  (12, 'mg', 'Vidiny'),
  (12, 'es', 'Tarifas'),
  -- 13 : SEO description : pricing
  (13, 'fr', 'Prix indicatifs par offre : Club/Coach, Médias, Fédérations et Scouting.'),
  (13, 'en', 'Indicative prices by plan: Club/Coach, Media, Federations and Scouting.'),
  (13, 'mg', 'Vidiny manodidina isaky ny drafitra : Klioba/Mpanazatra, Haino aman-jery, Federasiona ary Scouting.'),
  (13, 'es', 'Precios orientativos por oferta: Club/Entrenador, Medios, Federaciones y Scouting.'),
  -- 14 : SEO titre : contact
  (14, 'fr', 'Contact'),
  (14, 'en', 'Contact'),
  (14, 'mg', 'Fifandraisana'),
  (14, 'es', 'Contacto'),
  -- 15 : SEO description : contact
  (15, 'fr', 'Une question avant de vous lancer ? Écrivez-nous.'),
  (15, 'en', 'A question before you get started? Write to us.'),
  (15, 'mg', 'Manana fanontaniana alohan''ny hanombohana ve ianao? Soraty aminay.'),
  (15, 'es', '¿Una pregunta antes de empezar? Escríbanos.'),
  -- 16 : SEO titre : trial
  (16, 'fr', 'Essai gratuit'),
  (16, 'en', 'Free trial'),
  (16, 'mg', 'Andrana maimaim-poana'),
  (16, 'es', 'Prueba gratuita'),
  -- 17 : SEO description : trial
  (17, 'fr', 'Votre premier match analysé : rapport, compilation vidéo et statistiques, sous {param:delai_rapport}.'),
  (17, 'en', 'Your first match analysed: report, video compilation and statistics, within {param:delai_rapport}.'),
  (17, 'mg', 'Ny lalaonao voalohany nodinihina : tatitra, fanangonana horonan-tsary ary antontanisa, afaka {param:delai_rapport}.'),
  (17, 'es', 'Su primer partido analizado: informe, recopilación de vídeo y estadísticas, en {param:delai_rapport}.'),
  -- 18 : SEO titre : legal
  (18, 'fr', 'Mentions légales'),
  (18, 'en', 'Legal notice'),
  (18, 'mg', 'Fanamarihana ara-dalàna'),
  (18, 'es', 'Aviso legal'),
  -- 19 : menu entete : home
  (19, 'fr', 'Accueil'),
  (19, 'en', 'Home'),
  (19, 'mg', 'Fandraisana'),
  (19, 'es', 'Inicio'),
  -- 20 : menu entete : features
  (20, 'fr', 'Fonctionnalités'),
  (20, 'en', 'Features'),
  (20, 'mg', 'Endri-javatra'),
  (20, 'es', 'Funcionalidades'),
  -- 21 : menu entete : pricing
  (21, 'fr', 'Tarifs'),
  (21, 'en', 'Pricing'),
  (21, 'mg', 'Vidiny'),
  (21, 'es', 'Tarifas'),
  -- 22 : menu entete : contact
  (22, 'fr', 'Contact'),
  (22, 'en', 'Contact'),
  (22, 'mg', 'Fifandraisana'),
  (22, 'es', 'Contacto'),
  -- 23 : menu entete_bouton : trial
  (23, 'fr', 'Essai gratuit'),
  (23, 'en', 'Free trial'),
  (23, 'mg', 'Andrana maimaim-poana'),
  (23, 'es', 'Prueba gratuita'),
  -- 24 : menu pied : features
  (24, 'fr', 'Fonctionnalités'),
  (24, 'en', 'Features'),
  (24, 'mg', 'Endri-javatra'),
  (24, 'es', 'Funcionalidades'),
  -- 25 : menu pied : pricing
  (25, 'fr', 'Tarifs'),
  (25, 'en', 'Pricing'),
  (25, 'mg', 'Vidiny'),
  (25, 'es', 'Tarifas'),
  -- 26 : menu pied : contact
  (26, 'fr', 'Contact'),
  (26, 'en', 'Contact'),
  (26, 'mg', 'Fifandraisana'),
  (26, 'es', 'Contacto'),
  -- 27 : menu pied_legal : legal
  (27, 'fr', 'Mentions légales'),
  (27, 'en', 'Legal notice'),
  (27, 'mg', 'Fanamarihana ara-dalàna'),
  (27, 'es', 'Aviso legal'),
  -- 28 : menu pied : LinkedIn
  (28, 'fr', 'LinkedIn'),
  (28, 'en', 'LinkedIn'),
  (28, 'mg', 'LinkedIn'),
  (28, 'es', 'LinkedIn'),
  -- 29 : bloc home/1 titre
  (29, 'fr', E'Les données\nentrent en jeu.'),
  (29, 'en', E'Data comes\ninto play.'),
  (29, 'mg', E'Miditra an-kianja\nny angon-drakitra.'),
  (29, 'es', E'Los datos\nentran en juego.'),
  -- 30 : bloc home/1 texte
  (30, 'fr', 'De l''analyse vidéo aux statistiques de performance, e-Fanamby accompagne vos décisions sur et en dehors du terrain.'),
  (30, 'en', 'From video analysis to performance statistics, e-Fanamby supports your decisions on and off the pitch.'),
  (30, 'mg', 'Hatramin''ny fanadihadiana horonan-tsary ka hatrany amin''ny antontanisa, e-Fanamby no miaraka aminao amin''ny fanapahan-kevitra, ao anaty kianja sy ivelan''ny kianja.'),
  (30, 'es', 'Del análisis de vídeo a las estadísticas de rendimiento, e-Fanamby acompaña sus decisiones dentro y fuera del campo.'),
  -- 31 : bouton home/1 : common.trial
  (31, 'fr', 'Essai gratuit'),
  (31, 'en', 'Free trial'),
  (31, 'mg', 'Andrana maimaim-poana'),
  (31, 'es', 'Prueba gratuita'),
  -- 32 : bouton home/1 : common.demo
  (32, 'fr', 'Voir une démo'),
  (32, 'en', 'Watch a demo'),
  (32, 'mg', 'Hijery fampisehoana'),
  (32, 'es', 'Ver una demo'),
  -- 33 : bloc home/2 titre
  (33, 'fr', 'Le football local n''a pas d''outils d''analyse.'),
  (33, 'en', 'Local football has no analysis tools.'),
  (33, 'mg', 'Tsy manana fitaovana famakafakana ny baolina kitra eto an-toerana.'),
  (33, 'es', 'El fútbol local no tiene herramientas de análisis.'),
  -- 34 : bloc home/2 texte
  (34, 'fr', 'Les clubs se retrouvent donc avec :'),
  (34, 'en', 'So clubs are left with:'),
  (34, 'mg', 'Noho izany, ireto no iainan''ny klioba :'),
  (34, 'es', 'Así, los clubes se quedan con:'),
  -- 35 : bloc home/3 titre
  (35, 'fr', 'e-Fanamby, c''est du'),
  (35, 'en', 'e-Fanamby is'),
  (35, 'mg', 'e-Fanamby dia'),
  (35, 'es', 'e-Fanamby es'),
  -- 36 : bloc home/3 accent
  (36, 'fr', 'football analytics.'),
  (36, 'en', 'football analytics.'),
  (36, 'mg', 'football analytics.'),
  (36, 'es', 'football analytics.'),
  -- 37 : bouton home/3 : common.seeFeatures
  (37, 'fr', 'Voir toutes les fonctionnalités'),
  (37, 'en', 'See all features'),
  (37, 'mg', 'Jereo ny endri-javatra rehetra'),
  (37, 'es', 'Ver todas las funcionalidades'),
  -- 38 : bloc home/4 titre
  (38, 'fr', 'Ils nous font déjà confiance'),
  (38, 'en', 'They already trust us'),
  (38, 'mg', 'Efa matoky anay izy ireo'),
  (38, 'es', 'Ya confían en nosotros'),
  -- 39 : bouton home/4 : common.seeReferences
  (39, 'fr', 'Voir nos références'),
  (39, 'en', 'See our references'),
  (39, 'mg', 'Jereo ny porofontsika'),
  (39, 'es', 'Ver nuestras referencias'),
  -- 40 : bloc home/5 titre
  (40, 'fr', 'Passez à l''analyse data.'),
  (40, 'en', 'Move on to data analysis.'),
  (40, 'mg', 'Mandalo amin''ny fanadihadiana angon-drakitra.'),
  (40, 'es', 'Pase al análisis de datos.'),
  -- 41 : bouton home/5 : common.trial
  (41, 'fr', 'Essai gratuit'),
  (41, 'en', 'Free trial'),
  (41, 'mg', 'Andrana maimaim-poana'),
  (41, 'es', 'Prueba gratuita'),
  -- 42 : bloc features/2 titre
  (42, 'fr', 'Tout le jeu,'),
  (42, 'en', 'The whole game,'),
  (42, 'mg', 'Ny lalao manontolo,'),
  (42, 'es', 'Todo el juego,'),
  -- 43 : bloc features/2 accent
  (43, 'fr', 'en données.'),
  (43, 'en', 'in data.'),
  (43, 'mg', 'ho angon-drakitra.'),
  (43, 'es', 'en datos.'),
  -- 44 : bloc pricing/1 titre
  (44, 'fr', 'Un prix pensé pour chaque contexte'),
  (44, 'en', 'A price designed for every context'),
  (44, 'mg', 'Vidiny natao ho an''ny toe-javatra tsirairay'),
  (44, 'es', 'Un precio pensado para cada contexto'),
  -- 45 : bloc pricing/1 texte
  (45, 'fr', 'Choisissez un plan qui vous convient'),
  (45, 'en', 'Choose the plan that suits you'),
  (45, 'mg', 'Misafidiana ny drafitra mifanaraka aminao'),
  (45, 'es', 'Elija el plan que le convenga'),
  -- 46 : bloc pricing/2 texte
  (46, 'fr', 'Fonctionnalités :'),
  (46, 'en', 'Features:'),
  (46, 'mg', 'Endri-javatra :'),
  (46, 'es', 'Funcionalidades:'),
  -- 47 : bouton pricing/2 : common.trial
  (47, 'fr', 'Essai gratuit'),
  (47, 'en', 'Free trial'),
  (47, 'mg', 'Andrana maimaim-poana'),
  (47, 'es', 'Prueba gratuita'),
  -- 48 : bloc pricing/3 titre
  (48, 'fr', 'Voir les fonctionnalités'),
  (48, 'en', 'See the features'),
  (48, 'mg', 'Jereo ny endri-javatra'),
  (48, 'es', 'Ver las funcionalidades'),
  -- 49 : bloc pricing/4 titre
  (49, 'fr', 'Des questions ?'),
  (49, 'en', 'Questions?'),
  (49, 'mg', 'Fanontaniana?'),
  (49, 'es', '¿Preguntas?'),
  -- 50 : bouton pricing/4 : common.seeFullFaq
  (50, 'fr', 'Voir la FAQ complète'),
  (50, 'en', 'See the full FAQ'),
  (50, 'mg', 'Jereo ny FAQ feno'),
  (50, 'es', 'Ver las preguntas frecuentes completas'),
  -- 51 : bouton pricing/4 : common.requestDemo
  (51, 'fr', 'Demander une démo'),
  (51, 'en', 'Request a demo'),
  (51, 'mg', 'Angataho ny fampisehoana'),
  (51, 'es', 'Solicitar una demo'),
  -- 52 : bloc contact/1 titre
  (52, 'fr', 'Parlons-en.'),
  (52, 'en', 'Let''s talk.'),
  (52, 'mg', 'Andao hiresaka.'),
  (52, 'es', 'Hablemos.'),
  -- 53 : bloc contact/1 texte
  (53, 'fr', 'Une question avant de vous lancer ? Écrivez-nous.'),
  (53, 'en', 'A question before you get started? Write to us.'),
  (53, 'mg', 'Manana fanontaniana alohan''ny hanombohana ve ianao? Soraty aminay.'),
  (53, 'es', '¿Una pregunta antes de empezar? Escríbanos.'),
  -- 54 : bloc trial/1 titre
  (54, 'fr', 'Votre premier match analysé.'),
  (54, 'en', 'Your first match, analysed.'),
  (54, 'mg', 'Ny lalaonao voalohany nodinihina.'),
  (54, 'es', 'Su primer partido analizado.'),
  -- 55 : bloc trial/1 texte
  (55, 'fr', 'Rapport, compilation vidéo et statistiques, sous {param:delai_rapport}.'),
  (55, 'en', 'Report, video compilation and statistics, within {param:delai_rapport}.'),
  (55, 'mg', 'Tatitra, fanangonana horonan-tsary ary antontanisa, afaka {param:delai_rapport}.'),
  (55, 'es', 'Informe, recopilación de vídeo y estadísticas, en {param:delai_rapport}.'),
  -- 56 : problème 1
  (56, 'fr', E'Analyse au\nressenti, sans\nhistorique'),
  (56, 'en', 'Gut-feeling analysis, no history'),
  (56, 'mg', 'Fanadihadiana araka ny fihetseham-po, tsy misy tantara'),
  (56, 'es', 'Análisis a ojo, sin historial'),
  -- 57 : problème 2
  (57, 'fr', E'Préparation\nadverse sans\ndonnées'),
  (57, 'en', 'Opposition prep without data'),
  (57, 'mg', 'Fanomanana fanoherana tsy misy angon-drakitra'),
  (57, 'es', 'Preparación del rival sin datos'),
  -- 58 : problème 3
  (58, 'fr', E'Montage vidéo\nlong et coûteux'),
  (58, 'en', 'Slow, costly video editing'),
  (58, 'mg', 'Fanaovana horonan-tsary lava sy lafo'),
  (58, 'es', 'Edición de vídeo larga y costosa'),
  -- 59 : problème 4
  (59, 'fr', E'Rien en\ntemps réel'),
  (59, 'en', 'Nothing in real time'),
  (59, 'mg', 'Tsy misy amin''ny fotoana tena izy'),
  (59, 'es', 'Nada en tiempo real'),
  -- 60 : [TEST] problème en brouillon
  (60, 'fr', '[TEST] Carte en brouillon : ne doit apparaître nulle part.'),
  -- 61 : chiffre 1 titre
  (61, 'fr', 'Matchs analysés'),
  (61, 'en', 'Matches analysed'),
  (61, 'mg', 'Lalao nodinihina'),
  (61, 'es', 'Partidos analizados'),
  -- 62 : chiffre 1 texte
  (62, 'fr', 'Des rencontres réelles, annotées action par action.'),
  (62, 'en', 'Real matches, annotated action by action.'),
  (62, 'mg', 'Fihaonana tena izy, voasoratra hetsika isan-tsaha.'),
  (62, 'es', 'Partidos reales, anotados acción por acción.'),
  -- 63 : chiffre 2 titre
  (63, 'fr', 'Indicateurs suivis'),
  (63, 'en', 'Indicators tracked'),
  (63, 'mg', 'Famantarana arahina'),
  (63, 'es', 'Indicadores seguidos'),
  -- 64 : chiffre 2 texte
  (64, 'fr', 'Passes, tirs, duels, corners et bien d''autres actions de jeu.'),
  (64, 'en', 'Passes, shots, duels, corners and many other in-game actions.'),
  (64, 'mg', 'Pasy, tifitra, tolona, kornera ary hetsika hafa maro.'),
  (64, 'es', 'Pases, tiros, duelos, córners y muchas otras acciones de juego.'),
  -- 65 : analytics 1 titre
  (65, 'fr', 'Pilotage global de l''équipe'),
  (65, 'en', 'Team management overview'),
  (65, 'mg', 'Fitantanana ankapobeny ny ekipa'),
  (65, 'es', 'Gestión global del equipo'),
  -- 66 : analytics 1 texte
  (66, 'fr', 'Taux de victoire, forme récente et classement, avec la liste des matchs filtrable par équipe, compétition et statut.'),
  (66, 'en', 'Win rate, recent form and standings, with a match list you can filter by team, competition and status.'),
  (66, 'mg', 'Isan-jaton''ny fandresena, fahaizana vao haingana ary filaharana, miaraka amin''ny lisitry ny lalao azo sivanina araka ny ekipa, ny fifaninanana ary ny toetra.'),
  (66, 'es', 'Porcentaje de victorias, forma reciente y clasificación, con la lista de partidos filtrable por equipo, competición y estado.'),
  -- 67 : analytics 2 titre
  (67, 'fr', 'Analyse de match en profondeur'),
  (67, 'en', 'In-depth match analysis'),
  (67, 'mg', 'Fanadihadiana lalina ny lalao'),
  (67, 'es', 'Análisis de partido en profundidad'),
  -- 68 : analytics 2 texte
  (68, 'fr', 'Statistiques détaillées d''une rencontre, analyse tactique avec lecture minute par minute, rapport de match en PDF/CSV.'),
  (68, 'en', 'Detailed statistics for a match, tactical analysis read minute by minute, and a match report in PDF/CSV.'),
  (68, 'mg', 'Antontanisa amin''ny antsipiriany momba ny lalao iray, fanadihadiana taktika voasokajy isaky ny minitra ary tatitra momba ny lalao amin''ny PDF/CSV.'),
  (68, 'es', 'Estadísticas detalladas de un encuentro, análisis táctico minuto a minuto e informe de partido en PDF/CSV.'),
  -- 69 : analytics 3 titre
  (69, 'fr', 'Suivi individuel & recrutement'),
  (69, 'en', 'Individual tracking & recruitment'),
  (69, 'mg', 'Fanaraha-maso tsirairay & fandraisana mpilalao'),
  (69, 'es', 'Seguimiento individual y fichajes'),
  -- 70 : analytics 3 texte
  (70, 'fr', 'Profil joueur (OVR, POT, attributs, historique), liste des joueurs de l''équipe et analyse multi-matchs pour suivre les tendances.'),
  (70, 'en', 'Player profile (overall rating, potential, attributes, history), the team''s player list and multi-match analysis to follow trends.'),
  (70, 'mg', 'Mombamomba ny mpilalao (OVR, POT, toetra, tantara), lisitry ny mpilalao ao amin''ny ekipa ary fanadihadiana lalao maro hanarahana ny fironana.'),
  (70, 'es', 'Perfil del jugador (OVR, POT, atributos, historial), lista de jugadores del equipo y análisis multipartido para ver tendencias.'),
  -- 71 : fonctionnalité 1 titre
  (71, 'fr', 'Multilingue'),
  (71, 'en', 'Multilingual'),
  (71, 'mg', 'Fiteny maro'),
  (71, 'es', 'Multilingüe'),
  -- 72 : fonctionnalité 1 texte
  (72, 'fr', 'Interface en français, malgache, anglais et espagnol'),
  (72, 'en', 'Interface in French, Malagasy, English and Spanish'),
  (72, 'mg', 'Fampiasana amin''ny teny frantsay, malagasy, anglisy ary espaniola'),
  (72, 'es', 'Interfaz en francés, malgache, inglés y español'),
  -- 73 : fonctionnalité 1 détail 1
  (73, 'fr', 'Quatre langues : français, malgache, anglais et espagnol'),
  (73, 'en', 'Four languages: French, Malagasy, English and Spanish'),
  (73, 'mg', 'Fiteny efatra : frantsay, malagasy, anglisy ary espaniola'),
  (73, 'es', 'Cuatro idiomas: francés, malgache, inglés y español'),
  -- 74 : fonctionnalité 1 détail 2
  (74, 'fr', 'Pensé pour le football malgache et africain'),
  (74, 'en', 'Built for Malagasy and African football'),
  (74, 'mg', 'Natao ho an''ny baolina kitra malagasy sy afrikanina'),
  (74, 'es', 'Pensado para el fútbol malgache y africano'),
  -- 75 : fonctionnalité 4 titre
  (75, 'fr', 'Stats par match'),
  (75, 'en', 'Stats per match'),
  (75, 'mg', 'Antontanisa isaky ny lalao'),
  (75, 'es', 'Estadísticas por partido'),
  -- 76 : fonctionnalité 4 texte
  (76, 'fr', 'Statistiques détaillées d''une rencontre'),
  (76, 'en', 'Detailed statistics for a single match'),
  (76, 'mg', 'Antontanisa amin''ny antsipiriany momba ny lalao iray'),
  (76, 'es', 'Estadísticas detalladas de un encuentro'),
  -- 77 : fonctionnalité 4 détail 1
  (77, 'fr', 'Plus de {chiffre:indicateurs|nombre} indicateurs suivis'),
  (77, 'en', '{chiffre:indicateurs|nombre}+ indicators tracked'),
  (77, 'mg', 'Famantarana mihoatra ny {chiffre:indicateurs|nombre} no arahina'),
  (77, 'es', 'Más de {chiffre:indicateurs|nombre} indicadores seguidos'),
  -- 78 : fonctionnalité 4 détail 2
  (78, 'fr', 'Tirs, duels, passes, centres, corners…'),
  (78, 'en', 'Shots, duels, passes, crosses, corners…'),
  (78, 'mg', 'Tifitra, tolona, pasy, kornera…'),
  (78, 'es', 'Tiros, duelos, pases, centros, córners…'),
  -- 79 : fonctionnalité 4 détail 3
  (79, 'fr', 'Deux équipes côte à côte, par mi-temps'),
  (79, 'en', 'Both teams side by side, by half'),
  (79, 'mg', 'Ekipa roa miaraka, isaky ny fizaràna'),
  (79, 'es', 'Los dos equipos lado a lado, por parte'),
  -- 80 : [TEST] sans détail : titre
  (80, 'fr', '[TEST] Carte sans détail, traduite en français seulement'),
  -- 81 : [TEST] sans détail : texte
  (81, 'fr', 'Les autres langues doivent sortir à NULL.'),
  -- 82 : [TEST] brouillon : titre
  (82, 'fr', '[TEST] Carte en brouillon avec un détail'),
  -- 83 : [TEST] brouillon : détail
  (83, 'fr', '[TEST] Détail d''une carte en brouillon : invisible.'),
  -- 84 : faq 1 question
  (84, 'fr', 'Comment sont facturées les offres ?'),
  (84, 'en', 'How are the plans billed?'),
  (84, 'mg', 'Ahoana no fandoavana ny drafitra?'),
  (84, 'es', '¿Cómo se facturan las ofertas?'),
  -- 85 : faq 1 réponse
  (85, 'fr', 'Club/Coach, Médias et Fédérations sont facturés au match : {prix:club_coach}, {prix:medias} et {prix:federations}. Scouting est facturé au joueur : {prix:scouting}. Ces prix sont indicatifs.'),
  (85, 'en', 'Club/Coach, Media and Federations are billed per match: {prix:club_coach}, {prix:medias} and {prix:federations}. Scouting is billed per player: {prix:scouting}. These prices are indicative.'),
  (85, 'mg', 'Ny Klioba/Mpanazatra, ny Haino aman-jery ary ny Federasiona dia aloa isaky ny lalao : {prix:club_coach}, {prix:medias} ary {prix:federations}. Ny Scouting kosa aloa isaky ny mpilalao : {prix:scouting}. Vidiny manodidina ireo.'),
  (85, 'es', 'Club/Entrenador, Medios y Federaciones se facturan por partido: {prix:club_coach}, {prix:medias} y {prix:federations}. Scouting se factura por jugador: {prix:scouting}. Estos precios son orientativos.'),
  -- 86 : faq 2 question
  (86, 'fr', 'Les médias ont-ils accès au site ?'),
  (86, 'en', 'Do media have access to the site?'),
  (86, 'mg', 'Afaka miditra amin''ny tranokala ve ny haino aman-jery?'),
  (86, 'es', '¿Los medios tienen acceso al sitio?'),
  -- 87 : faq 2 réponse
  (87, 'fr', 'Non. L''offre Médias est un livrable : vous recevez le package complet des données du match, faits de match inclus, sans accès au site.'),
  (87, 'en', 'No. The Media plan is a deliverable: you receive the complete match data package, match events included, without access to the site.'),
  (87, 'mg', 'Tsia. Vokatra alefa ny drafitra Haino aman-jery : mahazo ny fonosana feno ny angon-drakitry ny lalao ianao, anisan''izany ny hetsika, nefa tsy mahazo miditra amin''ny tranokala.'),
  (87, 'es', 'No. La oferta Medios es un entregable: usted recibe el paquete completo de datos del partido, hechos de partido incluidos, sin acceso al sitio.'),
  -- 88 : unité : club_coach
  (88, 'fr', '/match'),
  (88, 'en', '/match'),
  (88, 'mg', '/lalao'),
  (88, 'es', '/partido'),
  -- 89 : club_coach fonctionnalité 1
  (89, 'fr', 'Accès complet au site (rôle Coach)'),
  (89, 'en', 'Full access to the site (Coach role)'),
  (89, 'mg', 'Fidirana feno amin''ny tranokala (andraikitry ny Mpanazatra)'),
  (89, 'es', 'Acceso completo al sitio (rol de entrenador)'),
  -- 90 : club_coach fonctionnalité 2
  (90, 'fr', 'Gestion de son équipe, de ses joueurs et de ses matchs'),
  (90, 'en', 'Management of their team, players and matches'),
  (90, 'mg', 'Fitantanana ny ekipany, ny mpilalao ary ny lalao'),
  (90, 'es', 'Gestión de su equipo, sus jugadores y sus partidos'),
  -- 91 : club_coach fonctionnalité 3
  (91, 'fr', 'Création et modification de ses faits de match'),
  (91, 'en', 'Creation and editing of their match events'),
  (91, 'mg', 'Famoronana sy fanovana ny hetsika amin''ny lalao'),
  (91, 'es', 'Creación y modificación de sus hechos de partido'),
  -- 92 : nom de l'offre club_coach
  (92, 'fr', 'Club/Coach'),
  (92, 'en', 'Club/Coach'),
  (92, 'mg', 'Klioba/Mpanazatra'),
  (92, 'es', 'Club/Entrenador'),
  -- 93 : type d'offre club_coach
  (93, 'fr', 'Annotation de données'),
  (93, 'en', 'Data annotation'),
  (93, 'mg', 'Fanoratana angon-drakitra'),
  (93, 'es', 'Anotación de datos'),
  -- 94 : unité : medias (sans le malgache)
  (94, 'fr', '/match'),
  (94, 'en', '/match'),
  (94, 'es', '/partido'),
  -- 95 : medias fonctionnalité 1
  (95, 'fr', 'Pas d''accès au site, livrable uniquement'),
  (95, 'en', 'No access to the site, deliverable only'),
  (95, 'mg', 'Tsy misy fidirana amin''ny tranokala, vokatra alefa ihany'),
  (95, 'es', 'Sin acceso al sitio, solo entregable'),
  -- 96 : medias fonctionnalité 2
  (96, 'fr', 'Package complet des données du match, faits de match inclus'),
  (96, 'en', 'Complete match data package, match events included'),
  (96, 'mg', 'Fonosana feno ny angon-drakitry ny lalao, anisan''izany ny hetsika'),
  (96, 'es', 'Paquete completo de datos del partido, hechos de partido incluidos'),
  -- 97 : nom de l'offre medias
  (97, 'fr', 'Médias'),
  (97, 'en', 'Media'),
  (97, 'mg', 'Haino aman-jery'),
  (97, 'es', 'Medios'),
  -- 98 : type d'offre medias
  (98, 'fr', 'Statistiques de diffusion'),
  (98, 'en', 'Broadcast statistics'),
  (98, 'mg', 'Antontanisa ho an''ny fandefasana'),
  (98, 'es', 'Estadísticas de retransmisión'),
  -- 99 : federations fonctionnalité 1
  (99, 'fr', 'Accès limité à 1 compétition, avec gestion de cette compétition'),
  (99, 'en', 'Access limited to 1 competition, with management of that competition'),
  (99, 'mg', 'Fidirana voafetra amin''ny fifaninanana 1, miaraka amin''ny fitantanana an''io fifaninanana io'),
  (99, 'es', 'Acceso limitado a 1 competición, con gestión de esa competición'),
  -- 100 : federations fonctionnalité 2
  (100, 'fr', 'Consultation des équipes, joueurs, matchs, données et faits de match de la compétition'),
  (100, 'en', 'View the competition''s teams, players, matches, data and match events'),
  (100, 'mg', 'Fijerena ny ekipa, ny mpilalao, ny lalao, ny angon-drakitra ary ny hetsika amin''ny fifaninanana'),
  (100, 'es', 'Consulta de los equipos, jugadores, partidos, datos y hechos de partido de la competición'),
  -- 101 : nom de l'offre federations
  (101, 'fr', 'Fédérations'),
  (101, 'en', 'Federations'),
  (101, 'mg', 'Federasiona'),
  (101, 'es', 'Federaciones'),
  -- 102 : type d'offre federations
  (102, 'fr', 'Gestion de compétitions'),
  (102, 'en', 'Competition management'),
  (102, 'mg', 'Fitantanana fifaninanana'),
  (102, 'es', 'Gestión de competiciones'),
  -- 103 : unité : scouting
  (103, 'fr', '/joueur'),
  (103, 'en', '/player'),
  (103, 'mg', '/mpilalao'),
  (103, 'es', '/jugador'),
  -- 104 : scouting fonctionnalité 1
  (104, 'fr', 'Fiche technique joueur, en consultation uniquement'),
  (104, 'en', 'Player technical sheet, view only'),
  (104, 'mg', 'Taratasy teknika mpilalao, fijerena fotsiny'),
  (104, 'es', 'Ficha técnica del jugador, solo consulta'),
  -- 105 : nom de l'offre scouting
  (105, 'fr', 'Scouting'),
  (105, 'en', 'Scouting'),
  (105, 'mg', 'Scouting'),
  (105, 'es', 'Scouting'),
  -- 106 : type d'offre scouting
  (106, 'fr', 'Fiche technique joueur'),
  (106, 'en', 'Player technical sheet'),
  (106, 'mg', 'Taratasy teknika mpilalao'),
  (106, 'es', 'Ficha técnica del jugador'),
  -- 107 : tableau ligne 1 libellé
  (107, 'fr', 'Prix indicatif'),
  (107, 'en', 'Indicative price'),
  (107, 'mg', 'Vidiny manodidina'),
  (107, 'es', 'Precio orientativo'),
  -- 108 : tableau ligne 2 libellé
  (108, 'fr', 'Offre'),
  (108, 'en', 'Plan'),
  (108, 'mg', 'Drafitra'),
  (108, 'es', 'Oferta'),
  -- 109 : tableau ligne 3 libellé
  (109, 'fr', 'Accès au site'),
  (109, 'en', 'Site access'),
  (109, 'mg', 'Fidirana amin''ny tranokala'),
  (109, 'es', 'Acceso al sitio'),
  -- 110 : cellule 3 / club_coach
  (110, 'fr', 'Accès complet (rôle Coach)'),
  (110, 'en', 'Full access (Coach role)'),
  (110, 'mg', 'Fidirana feno (andraikitry ny Mpanazatra)'),
  (110, 'es', 'Acceso completo (rol de entrenador)'),
  -- 111 : cellule 3 / medias
  (111, 'fr', 'Pas d''accès au site – livrable uniquement'),
  (111, 'en', 'No site access – deliverable only'),
  (111, 'mg', 'Tsy misy fidirana – vokatra alefa ihany'),
  (111, 'es', 'Sin acceso al sitio – solo entregable'),
  -- 112 : cellule 3 / federations
  (112, 'fr', 'Accès limité à 1 compétition'),
  (112, 'en', 'Access limited to 1 competition'),
  (112, 'mg', 'Fidirana voafetra amin''ny fifaninanana 1'),
  (112, 'es', 'Acceso limitado a 1 competición'),
  -- 113 : cellule 3 / scouting
  (113, 'fr', 'Fiche joueur uniquement'),
  (113, 'en', 'Player sheet only'),
  (113, 'mg', 'Taratasy mpilalao ihany'),
  (113, 'es', 'Solo ficha del jugador'),
  -- 114 : tableau ligne 4 libellé
  (114, 'fr', 'Faits de match (création / modification)'),
  (114, 'en', 'Match events (creation / editing)'),
  (114, 'mg', 'Hetsika amin''ny lalao (famoronana / fanovana)'),
  (114, 'es', 'Hechos de partido (creación / modificación)'),
  -- 115 : cellule 4 / club_coach
  (115, 'fr', 'Ses propres faits'),
  (115, 'en', 'Their own events'),
  (115, 'mg', 'Ny hetsika nataony'),
  (115, 'es', 'Sus propios hechos'),
  -- 116 : tableau ligne 5 libellé
  (116, 'fr', 'Partage de rapports. Sur demande.'),
  (116, 'en', 'Report sharing. On request.'),
  (116, 'mg', 'Fizarana tatitra. Araka ny fangatahana.'),
  (116, 'es', 'Envío de informes. A petición.'),
  -- 117 : tableau ligne 6 libellé
  (117, 'fr', 'Configuration tactique'),
  (117, 'en', 'Tactical setup'),
  (117, 'mg', 'Fandrafetana taktika'),
  (117, 'es', 'Configuración táctica'),
  -- 118 : tableau ligne 7 libellé
  (118, 'fr', 'Gestion des compétitions'),
  (118, 'en', 'Competition management'),
  (118, 'mg', 'Fitantanana fifaninanana'),
  (118, 'es', 'Gestión de competiciones'),
  -- 119 : cellule 7 / federations
  (119, 'fr', 'Compétition'),
  (119, 'en', 'Competition'),
  (119, 'mg', 'Fifaninanana'),
  (119, 'es', 'Competición'),
  -- 120 : tableau ligne 8 libellé
  (120, 'fr', 'Compilations vidéo. Sur demande.'),
  (120, 'en', 'Video compilations. On request.'),
  (120, 'mg', 'Fanangonana horonan-tsary. Araka ny fangatahana.'),
  (120, 'es', 'Recopilaciones de vídeo. A petición.'),
  -- 121 : paramètre nom_site
  (121, 'fr', 'e-Fanamby'),
  -- 122 : paramètre slogan
  (122, 'fr', 'Parions sur la data.'),
  (122, 'en', 'Trust the data.'),
  (122, 'mg', 'Miantehera amin''ny angon-drakitra.'),
  (122, 'es', 'Apostemos por los datos.'),
  -- 123 : paramètre copyright
  (123, 'fr', '© e-Fanamby'),
  -- 124 : paramètre destinataire_formulaires
  (124, 'fr', 'efanamby2025@gmail.com'),
  -- 125 : paramètre delai_rapport
  (125, 'fr', '3 jours'),
  (125, 'en', '3 days'),
  (125, 'mg', '3 andro'),
  (125, 'es', '3 días'),
  -- 126 : paramètre legende_references
  (126, 'fr', '#POESAM2026'),
  -- 127 : paramètre duree_conservation_mois
  (127, 'fr', '12'),
  -- 128 : paramètre version_consentement
  (128, 'fr', '1')
) AS v (texte_id, langue, valeur)
JOIN t_langue l ON l.code = v.langue;

-- ---------------------------------------------------------------------
-- Images
-- ---------------------------------------------------------------------
INSERT INTO t_media (id, type_media_code, nom, fichier, largeur, hauteur, alt_id, decoratif) OVERRIDING SYSTEM VALUE VALUES
  (1, 'image', 'laptop_platform', '/images/ordinateur-plateforme-efanamby.webp', 836, 927, 1, FALSE),
  (2, 'image', 'ball', '/images/ballon-etoiles.webp', 314, 314, 2, FALSE),
  (3, 'image', 'notebook', '/images/analyste-notes-carnet.webp', 540, 460, 3, TRUE),
  (4, 'image', 'goal', '/images/but-de-football-vue-aerienne.webp', 1016, 1116, 4, FALSE),
  (5, 'image', 'jersey', '/images/maillot-academie-fanamby.webp', 1704, 581, 5, FALSE),
  (6, 'image', 'keyboard', '/images/mains-clavier-ordinateur.webp', 982, 1152, 6, FALSE),
  (7, 'image', 'pitch', '/images/joueurs-sur-le-terrain.webp', 2560, 1710, 7, TRUE);

-- ---------------------------------------------------------------------
-- Chiffres clés
-- ---------------------------------------------------------------------
INSERT INTO t_chiffre (id, cle, valeur, prefixe, suffixe) OVERRIDING SYSTEM VALUE VALUES
  (1, 'matchs_analyses', 23, NULL, NULL),
  (2, 'matchs_pfl_chan', 8, NULL, NULL),
  (3, 'indicateurs', 165, '+', NULL);

-- ---------------------------------------------------------------------
-- Pages
-- ---------------------------------------------------------------------
INSERT INTO t_page (id, type_page_code, slug, seo_titre_id, seo_description_id, image_partage_id, indexable, statut_code, cree_par, modifie_par) OVERRIDING SYSTEM VALUE VALUES
  (1, 'home', '/', 8, 9, 5, TRUE, 'publie', 1, 1),
  (2, 'features', '/fonctionnalites', 10, 11, NULL, TRUE, 'publie', 1, 1),
  (3, 'pricing', '/tarifs', 12, 13, NULL, TRUE, 'publie', 1, 1),
  (4, 'contact', '/contact', 14, 15, NULL, TRUE, 'publie', 1, 1),
  (5, 'trial', '/essai-gratuit', 16, 17, NULL, TRUE, 'brouillon', 1, 1),
  (6, 'legal', '/mentions-legales', 18, NULL, NULL, FALSE, 'archive', 1, 1);

-- ---------------------------------------------------------------------
-- Menu
-- ---------------------------------------------------------------------
INSERT INTO t_menu (libelle_id, page_id, lien_externe, emplacement_code, ordre, visible) VALUES
  (19, 1, NULL, 'entete', 1, TRUE),
  (20, 2, NULL, 'entete', 2, TRUE),
  (21, 3, NULL, 'entete', 3, TRUE),
  (22, 4, NULL, 'entete', 5, TRUE),
  (23, 5, NULL, 'entete_bouton', 1, TRUE),
  (24, 2, NULL, 'pied', 1, TRUE),
  (25, 3, NULL, 'pied', 2, TRUE),
  (26, 4, NULL, 'pied', 4, FALSE),
  (27, 6, NULL, 'pied_legal', 1, TRUE),
  (28, NULL, 'https://www.linkedin.com/company/e-Fanamby', 'pied', 5, TRUE);

-- ---------------------------------------------------------------------
-- Blocs, leurs images et leurs boutons
-- ---------------------------------------------------------------------
INSERT INTO t_bloc (id, page_id, type_bloc_code, variante_code, ordre, statut_code, titre_id, accent_id, texte_id, cree_par, modifie_par) OVERRIDING SYSTEM VALUE VALUES
  (1, 1, 'hero', NULL, 1, 'publie', 29, NULL, 30, 1, 1),
  (2, 1, 'cartes', 'probleme', 2, 'publie', 33, NULL, 34, 1, 1),
  (3, 1, 'cartes', 'ligne_detail', 3, 'publie', 35, 36, NULL, 1, 1),
  (4, 1, 'chiffres', NULL, 4, 'publie', 38, NULL, NULL, 1, 1),
  (5, 1, 'appel_action', NULL, 5, 'archive', 40, NULL, NULL, 1, 1),
  (6, 2, 'cartes', 'fonctionnalite', 1, 'publie', 42, 43, NULL, 1, 1),
  (7, 3, 'hero', NULL, 1, 'publie', 44, NULL, 45, 1, 1),
  (8, 3, 'offres', NULL, 2, 'publie', NULL, NULL, 46, 1, 1),
  (9, 3, 'tableau_offres', NULL, 3, 'publie', 48, NULL, NULL, 1, 1),
  (10, 3, 'faq', NULL, 4, 'publie', 49, NULL, NULL, 1, 1),
  (11, 4, 'hero', NULL, 1, 'publie', 52, NULL, 53, 1, 1),
  (12, 4, 'formulaire', 'contact', 2, 'publie', NULL, NULL, NULL, 1, 1),
  (13, 5, 'hero', NULL, 1, 'publie', 54, NULL, 55, 1, 1);
INSERT INTO t_bloc_media (bloc_id, media_id, role_media_code, ordre) VALUES
  (1, 1, 'principale', 1),
  (1, 2, 'secondaire', 2),
  (2, 3, 'principale', 1),
  (3, 4, 'principale', 1),
  (4, 5, 'principale', 1),
  (10, 6, 'principale', 1),
  (13, 7, 'principale', 1);
INSERT INTO t_bouton (bloc_id, libelle_id, lien, style_bouton_code, icone, ordre) VALUES
  (1, 31, '/essai-gratuit', 'plein', 'arrow-box', 1),
  (1, 32, '/essai-gratuit?formule=demo', 'contour', 'play', 2),
  (3, 37, '/fonctionnalites', 'lien', 'arrow-right', 1),
  (4, 39, '/references', 'lien', 'arrow-right', 1),
  (5, 41, '/essai-gratuit', 'plein', 'arrow-box', 1),
  (8, 47, '/essai-gratuit', 'violet', NULL, 1),
  (10, 50, '/references#faq', 'lien', 'arrow-right', 1),
  (10, 51, '/essai-gratuit?formule=demo', 'menthe', NULL, 2);

-- ---------------------------------------------------------------------
-- Éléments et détails
-- ---------------------------------------------------------------------
INSERT INTO t_element (id, bloc_id, ordre, statut_code, titre_id, texte_id, icone, style_element_code, media_id, chiffre_id, cree_par, modifie_par) OVERRIDING SYSTEM VALUE VALUES
  (1, 2, 1, 'publie', NULL, 56, NULL, 'violet', NULL, NULL, 1, 1),
  (2, 2, 2, 'publie', NULL, 57, NULL, 'contour', NULL, NULL, 1, 1),
  (3, 2, 3, 'publie', NULL, 58, NULL, 'contour', NULL, NULL, 1, 1),
  (4, 2, 4, 'publie', NULL, 59, NULL, 'violet', NULL, NULL, 1, 1),
  (5, 2, 5, 'brouillon', NULL, 60, NULL, 'violet', NULL, NULL, 1, 1),
  (6, 4, 1, 'publie', 61, 62, NULL, NULL, NULL, 1, 1, 1),
  (7, 4, 2, 'publie', 63, 64, NULL, NULL, NULL, 3, 1, 1),
  (8, 3, 1, 'publie', 65, 66, NULL, NULL, NULL, NULL, 1, 1),
  (9, 3, 2, 'publie', 67, 68, NULL, NULL, NULL, NULL, 1, 1),
  (10, 3, 3, 'publie', 69, 70, NULL, NULL, NULL, NULL, 1, 1),
  (11, 6, 1, 'publie', 71, 72, 'translate', NULL, NULL, NULL, 1, 1),
  (12, 6, 4, 'publie', 75, 76, 'stats', NULL, NULL, NULL, 1, 1),
  (13, 6, 10, 'publie', 80, 81, 'report', NULL, NULL, NULL, 1, 1),
  (14, 6, 11, 'brouillon', 82, NULL, 'players', NULL, NULL, NULL, 1, 1),
  (15, 10, 1, 'publie', 84, 85, NULL, NULL, NULL, NULL, 1, 1),
  (16, 10, 2, 'publie', 86, 87, NULL, NULL, NULL, NULL, 1, 1);
INSERT INTO t_element_detail (element_id, ordre, texte_id) VALUES
  (11, 1, 73),
  (11, 2, 74),
  (12, 1, 77),
  (12, 2, 78),
  (12, 3, 79),
  (14, 1, 83);

-- ---------------------------------------------------------------------
-- Offres, leurs fonctionnalités et le tableau comparatif
-- ---------------------------------------------------------------------
INSERT INTO t_offre (id, cle, nom_id, prix, devise_code, unite_id, type_offre_id, ordre, statut_code, cree_par, modifie_par) OVERRIDING SYSTEM VALUE VALUES
  (1, 'club_coach', 92, 150000, 'MGA', 88, 93, 1, 'publie', 1, 1),
  (2, 'medias', 97, 300000, 'MGA', 94, 98, 2, 'publie', 1, 1),
  (3, 'federations', 101, 225000, 'MGA', NULL, 102, 3, 'publie', 1, 1),
  (4, 'scouting', 105, 150000, 'MGA', 103, 106, 4, 'brouillon', 1, 1);
INSERT INTO t_offre_fonctionnalite (offre_id, ordre, texte_id) VALUES
  (1, 1, 89),
  (1, 2, 90),
  (1, 3, 91),
  (2, 1, 95),
  (2, 2, 96),
  (3, 1, 99),
  (3, 2, 100),
  (4, 1, 104);
INSERT INTO t_tableau_ligne (id, bloc_id, libelle_id, type_calcul_code, ordre) OVERRIDING SYSTEM VALUE VALUES
  (1, 9, 107, 'prix', 1),
  (2, 9, 108, 'offre', 2),
  (3, 9, 109, NULL, 3),
  (4, 9, 114, NULL, 4),
  (5, 9, 116, NULL, 5),
  (6, 9, 117, NULL, 6),
  (7, 9, 118, NULL, 7),
  (8, 9, 120, NULL, 8);
INSERT INTO t_tableau_cellule (ligne_id, offre_id, type_cellule_code, texte_id) VALUES
  (3, 1, 'texte', 110),
  (3, 2, 'texte', 111),
  (3, 3, 'texte', 112),
  (3, 4, 'texte', 113),
  (4, 1, 'texte', 115),
  (4, 2, 'non', NULL),
  (4, 3, 'non', NULL),
  (4, 4, 'non', NULL),
  (5, 1, 'oui', NULL),
  (5, 2, 'oui', NULL),
  (5, 3, 'oui', NULL),
  (5, 4, 'oui', NULL),
  (6, 1, 'oui', NULL),
  (6, 2, 'non', NULL),
  (6, 3, 'vide', NULL),
  (6, 4, 'non', NULL),
  (7, 1, 'non', NULL),
  (7, 2, 'non', NULL),
  (7, 3, 'oui_texte', 119),
  (7, 4, 'non', NULL),
  (8, 1, 'oui', NULL),
  (8, 2, 'oui', NULL);

-- ---------------------------------------------------------------------
-- Coordonnées
-- ---------------------------------------------------------------------
INSERT INTO t_coordonnee (id, type_coordonnee_code, libelle, lien) OVERRIDING SYSTEM VALUE VALUES
  (1, 'email', 'efanamby2025@gmail.com', 'mailto:efanamby2025@gmail.com'),
  (2, 'linkedin', 'linkedin.com/company/e-Fanamby', 'https://www.linkedin.com/company/e-Fanamby'),
  (3, 'whatsapp', '+261 34 77 155 08', 'https://wa.me/261347715508'),
  (4, 'facebook', 'e-Fanamby', 'https://www.facebook.com/profile.php?id=61591732342702');
INSERT INTO t_coordonnee_emplacement (coordonnee_id, emplacement_code, ordre) VALUES
  (1, 'contact', 1),
  (2, 'contact', 2),
  (2, 'pied', 2),
  (3, 'contact', 3),
  (4, 'contact', 4),
  (4, 'pied', 1);

-- ---------------------------------------------------------------------
-- Paramètres du site
-- ---------------------------------------------------------------------
INSERT INTO t_parametre (cle, valeur_id) VALUES
  ('nom_site', 121),
  ('slogan', 122),
  ('copyright', 123),
  ('destinataire_formulaires', 124),
  ('delai_rapport', 125),
  ('legende_references', 126),
  ('duree_conservation_mois', 127),
  ('version_consentement', 128);

-- ---------------------------------------------------------------------
-- Demandes reçues (dates relatives à la date du jour)
-- ---------------------------------------------------------------------
INSERT INTO t_demande (type_demande_code, nom, structure, email, message, langue_id, page_origine, consentement, date_consentement, version_consentement, date_creation, statut_demande_code, note_interne, traite_par, date_traitement) VALUES
  ('contact', 'Test Ancien Traité', 'FC Test', 'ancien.traite@exemple.test', 'Message de test : demande ancienne, traitée il y a 13 mois.', (SELECT id FROM t_langue WHERE code = 'fr'), '/contact', TRUE, now() - INTERVAL '14 months', '1', now() - INTERVAL '14 months', 'traite', NULL, 1, now() - INTERVAL '13 months'),
  ('essai', 'Test Récent Traité', 'Académie Test', 'recent.traite@exemple.test', NULL, (SELECT id FROM t_langue WHERE code = 'en'), '/essai-gratuit', TRUE, now() - INTERVAL '4 months', '1', now() - INTERVAL '4 months', 'traite', NULL, 2, now() - INTERVAL '3 months'),
  ('demo', 'Test Démo Jamais Traitée', 'Fédération Test', 'jamais.traitee@exemple.test', NULL, (SELECT id FROM t_langue WHERE code = 'mg'), '/essai-gratuit?formule=demo', TRUE, now() - INTERVAL '15 months', '1', now() - INTERVAL '15 months', 'nouveau', NULL, NULL, NULL),
  ('contact', 'Test En Cours', NULL, 'en.cours@exemple.test', 'Message de test : demande en cours, reçue il y a 5 mois.', (SELECT id FROM t_langue WHERE code = 'fr'), '/contact', TRUE, now() - INTERVAL '5 months', '1', now() - INTERVAL '5 months', 'en_cours', NULL, 2, NULL),
  ('essai', 'Test Limite Dépassée', NULL, 'limite.depassee@exemple.test', NULL, (SELECT id FROM t_langue WHERE code = 'es'), '/essai-gratuit', TRUE, now() - INTERVAL '12 months' - INTERVAL '1 day', '1', now() - INTERVAL '12 months' - INTERVAL '1 day', 'nouveau', NULL, NULL, NULL),
  ('contact', 'Test Vieille Demande Traitée Tard', NULL, 'traitee.tard@exemple.test', 'Message de test : reçue il y a 20 mois mais traitée il y a 2 mois, donc conservée.', (SELECT id FROM t_langue WHERE code = 'fr'), '/contact', TRUE, now() - INTERVAL '20 months', '1', now() - INTERVAL '20 months', 'traite', NULL, 1, now() - INTERVAL '2 months'),
  ('essai', 'Test Limite Non Atteinte', NULL, 'limite.non.atteinte@exemple.test', NULL, (SELECT id FROM t_langue WHERE code = 'fr'), '/essai-gratuit', TRUE, now() - INTERVAL '11 months 29 days', '1', now() - INTERVAL '11 months 29 days', 'nouveau', NULL, NULL, NULL);

-- ---------------------------------------------------------------------
-- Les compteurs des identifiants écrits en clair repartent à 1000
-- ---------------------------------------------------------------------
ALTER TABLE t_utilisateur ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_texte ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_media ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_chiffre ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_page ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_bloc ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_element ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_offre ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_tableau_ligne ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE t_coordonnee ALTER COLUMN id RESTART WITH 1000;
