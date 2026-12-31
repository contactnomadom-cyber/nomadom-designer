# Journal des versions — Nomad'Om Designer

## Outillage (30/10/2026, sans changement de l'application)
- `CLAUDE.md` : procédure d'économie de tokens pour toutes les sessions, avec l'exception « LECTURE APPROFONDIE AUTORISÉE » accordée par Nathan.
- `scripts/code-map.mjs` (carte du code) et `test-all.mjs --only` (tests ciblés).
- Gouvernance multi-IA (mission NOMAD-2026-001) : ADR-0003 (Nathan décide ; Claude Code développe et intègre ; ChatGPT et Gemini conseillent ; dépôt public volontaire ; formulation de la référence 3V en vérification) et `docs/equipe-ia/` (rôles, circuit, fiche de mission, fiche de revue, contexte court). Section « Équipe IA » dans `CLAUDE.md`. Application inchangée (HTML assemblé identique).

Format : ce qui change pour l'utilisateur, puis les contrôles. Détail des tests de la série 0.9 : `docs/validation/historique-tests-beta-0.9.md`.

## 0.9.37 — 30/12/2026 (vitrine client, couverture, Design, gabarits — missions NOMAD-2026-009 à 022)
- **Vitrine client** (fichier séparé `nomadom-vitrine.html`, sans code de fabrication) : parcours guidé en étapes, scène 3D, prix estimatif du kit, lien de reprise et e-mail de devis ; onglet Vitrine de l'atelier qui y expose les projets enregistrés, montrés avec le rendu 3D de l'atelier.
- **Fenêtres (vitrine)** : châssis fixe ou ouvrant ; le triangle survolé s'allume en rouge, un clic ajoute, un clic retire ; supplément ouvrant sur devis.
- **Couverture au choix dans Base** : toile (coutures Cover+ visibles en 3D) ou liège projeté sur support (feuilles de toile bloquées avec avertissement) ; **vue éclatée des couches** de la paroi, avec épaisseurs 🟠 réglables et **finition intérieure** (coton, tri-pli, tri-pli + liège, argile), aussi dans la vitrine.
- **Bibliothèque de décor** : archives .zip, modèles .glb, colonnes Intérieur / Extérieur.
- **Design** : agencements prêts à l'emploi et sauvegarde d'agencement (pose : efface intérieur, extérieur ou tout), 8 meubles réels, objets importés réparés ; mezzanine contenue dans le dôme (garde-corps suivant la pente), plancher arrêté aux montants + 1 cm et plan de découpe des panneaux 2,44 × 1,22 ; décor extérieur posé au sol sous un plancher sur pilotis.
- **Interface** : bouton ⛶ plein écran sur chaque vue, groupes de réglages repliables partout.
- **Gabarits** : test de laize avec les marges réelles A / B / ourlet ; **fenêtres PVC cristal cousues** comme la toile (marges A / B / ourlet, fiche de traçage).
- Nouveau réglage Base « Épaisseur des montants » (95 mm 🟠).
- Contrôles : contrôle complet (voir le commit de publication). Dômes de référence inchangés.
- Publication : `dist/nomadom-designer.html` et, à la demande de Nathan (31/12/2026), la vitrine client `dist/nomadom-vitrine.html` (coffre-fort OK : aucun code ni terme de fabrication).

## 0.9.36 — 24/12/2026 (nouvel habillage de l'interface, piste A)
- Nouvelle apparence : fond crème, barre de titre brun espresso, boutons en pilule, panneaux arrondis avec une ombre légère, accent brun.
- Nouvelle police de texte : Avenir Next (Mac) ou Trebuchet MS (Windows), avec Segoe UI en secours. Les chiffres et tableaux restent en police à chasse fixe.
- Aucune fonction, aucun réglage et aucune disposition changés : seul le style a été touché.
- Contrôle complet : 56 suites OK.

## 0.9.35 — 11/12/2026 (vue aplatie : le menu « Type d'ouverture » ne disparaît plus sans explication)
- Avec une découpe qui permet la pelure d'orange, le menu **reste affiché même si le type choisi se recouvre à plat** : on peut en essayer un autre (avant, il disparaissait avec la pelure).
- Avec « Moins de morceaux » ou « Moins de toile », la vue aplatie explique que le choix du type d'ouverture n'existe qu'avec « Moins de gabarits », « Triangle par triangle » ou « Gabarits alignés sur les axes ».
- Contrôles : `t_panneaux` (2 vérifications de plus).

## 0.9.34 — 10/12/2026 (« Créer panneau » : test de laize et de marges sur un rouleau)
- **Nouveau bouton « 📏 Tester laize / marges »** sur chaque panneau : on indique le rouleau (nom libre : « PVC cristal 1400 », « toile bleue »…), sa **laize**, la **lisière par côté** et la **marge de couture**. L'appli dit tout de suite si le gabarit rentre (✅ / ⛔ avec le reste ou le dépassement en mm), donne la **laize minimale**, la **marge maximale possible** dans cette laize et un **tableau marge → largeur de coupe → laize minimale** (0 à 50 mm).
- C'est un essai indépendant : les réglages de Cover+ ne bougent pas. « Appliquer cette marge au panneau » reprend la marge essayée pour la fiche de traçage. Les essais sont gardés dans le projet enregistré.
- Contrôles : `panneaux` (11 vérifications de plus), `t_panneaux` (essai complet), `projets`.

## 0.9.33 — 10/12/2026 (laize trop étroite : on voit quel gabarit est trop grand)
- Quand le plan de coupe est refusé parce que la laize est trop étroite, le message nomme maintenant **le ou les gabarits trop grands** (ex. « G6 »), avec leur couleur du dôme, le nom du morceau, **les numéros de triangles** et le dépassement en mm. Le gabarit est aussi rappelé dans la zone de développement 2D.
- Contrôles : `t_laize` (2 vérifications de plus).

## 0.9.32 — 10/12/2026 (fiches de traçage : les points se suivent selon l'axe X)
- **Sur toutes les fiches de traçage** (panneaux et pièces de toile) : on part du point le plus à gauche et chaque nouveau point tracé est, parmi ceux qu'on peut tracer, celui qui a le plus petit X — on avance de gauche à droite le long de la toile. Avant, l'ordre suivait celui des triangles. Les contrôles de triangle viennent juste après le dernier point du triangle.
- Contrôles : `panneaux` (2 vérifications de plus), `textile`, `plan`, `t_beta`, `t_laize`.

## 0.9.31 — 10/12/2026 (onglet Projet : enregistrer et retrouver ses configurations, NOMAD-2026-012)
- **Nouvel onglet « Projet »** et bouton **💾 Enregistrer** (en haut, toujours visible) : on donne un nom, et l'appli garde une « photo » de TOUS les réglages — Base et Cover+ (dôme, laize, coutures, découpe, ourlets), ouvertures, portes, plancher, panneaux, Quadrisphère, Design et Bibliothèque.
- **Historique** : même nom = nouvelle ligne (rien n'est écrasé), le plus récent en haut, 60 configurations au plus. Pour chacune : ↩ Restaurer, ✏️ Renommer, ⬇ Exporter (.json), 🗑 Supprimer (avec confirmation).
- **Restaurer** remet tout comme à l'enregistrement, en un seul recalcul. Une case (cochée par défaut) garde d'abord une copie « Avant restauration » de l'état actuel : on peut toujours revenir en arrière. Ce qui ne peut pas être repris est annoncé, jamais caché.
- **Copie de sécurité** : export/import en fichier .json (la mémoire du navigateur peut être vidée). Un fichier douteux est refusé en entier, avec la raison, sans rien changer.
- Limite connue : les modèles 3D importés dans Design ne sont pas gardés dans la photo (trop lourds) ; à réimporter. 🟠 non testé sur des gros projets Design.
- Contrôles : `projets` (29 vérifications), `t_projets` (enregistrer → modifier → restaurer, ouvertures, panneaux, Quadrisphère, renommer, supprimer, export/import, rechargement).

## 0.9.30 — 10/12/2026 (fiches de traçage des panneaux, NOMAD-2026-011)
- **Chaque panneau a sa fiche de traçage** (bouton « 🖨 Fiche de traçage » sur le panneau, et « Toutes les fiches » quand il y en a plusieurs) : page A4 prête à imprimer, dans la même méthode que les fiches de morceaux. Elle donne le coupon à couper (toile : longueur de rouleau pour tous les exemplaires, lisière de référence ; PVC cristal : pièce à préparer, sans rouleau), le **tracé par deux arcs à la corde ET par équerre** (X, Y depuis K1) pour chaque point, les contrôles de longueurs et d'angles, les points du trait de coupe, et **où va chaque exemplaire sur le dôme** (triangles, copie retournée en miroir signalée).
- **Marge de coupe réglable** par panneau (par défaut : marge A de Cover+ pour la toile, 20 mm pour le PVC cristal, 🟠 à valider). Marge, matière et nombre d'exemplaires se reflètent dans la fiche.
- Marche pour n'importe quel groupe de triangles connectés (y compris avec nœuds intérieurs). Un panneau percé ou pincé est signalé.
- Contrôles : `panneaux` (28 contrôles, dont la fiche : longueurs à plat = longueurs réelles, sommet en haut, tracé complet), `t_panneaux` (fiche ouverte depuis le panneau), `bibliotheque`, `t_beta`, `t_names`, `t_cleanup`.

## 0.9.29 — 10/12/2026 (gabarits de panneaux retrouvés dans la vue aplatie, NOMAD-2026-011)
- **Vue aplatie** : les gabarits créés avec « Créer panneau » s'ajoutent à la suite des morceaux, dans une rangée « Panneaux créés dans Cover+ » : triangles dépliés à plat, bords extérieurs cotés en mm, matière en couleur (toile beige, PVC cristal bleu), nom, nombre d'exemplaires, dimensions hors tout et surface. Une case **« Panneaux dans la vue aplatie »** les montre ou les cache (mémorisée, cochée par défaut). Non montrés pour l'instant dans la présentation « pelure d'orange » : un message le dit.
- **Liste des panneaux** : elle a maintenant son propre cadre et ne disparaît plus quand aucun triangle n'est sélectionné (le tableau des triangles de base la remplaçait).
- Contrôles : `t_panneaux` (vue aplatie, case à cocher), `panneaux`, `bibliotheque`, `t_bibliotheque`, `t_beta`, `t_names`, `t_cleanup`, `t_status`, `t_laize`, `t_bottom`.

## 0.9.28 — 10/12/2026 (parcours « Créer panneau » corrigé, NOMAD-2026-011)
- **Cover+ › « Créer panneau »** ouvre maintenant un **mode sélection de triangles** : un simple clic ajoute un triangle, un second clic le retire (plus besoin de Maj). Un cadre propose **Gabarit** (crée le panneau et affiche son gabarit déplié en 2D, à la couleur de la matière), **Vider la sélection** et **Annuler** (Échap aussi). Triangles qui ne se touchent pas : message, pas de panneau.
- Le reste de 0.9.27 est inchangé (matière toile / PVC cristal, exemplaires, copies sur triangles identiques, couture à l'anglaise).
- Contrôles : `t_panneaux` (15 contrôles de parcours), `panneaux`, `bibliotheque`, `t_bibliotheque`, `t_beta`, `t_names`.

## 0.9.27 — 10/12/2026 (Panneaux Cover+ et couture à l'anglaise, NOMAD-2026-011)
- **Cover+ › « Créer panneau »** devient un vrai gabarit : on choisit des triangles qui se touchent, puis la **matière** (**toile** ou **PVC cristal transparent**) et le **nombre d'exemplaires**. Le programme cherche sur le dôme les autres groupes de triangles **exactement de même forme** et y pose les copies (modèle orange, copies en couleur de la matière : beige pour la toile, bleu cristal pour le PVC). Chaque copie se **déplace** d'un emplacement identique au suivant (◀ ▶) et se **montre** sur le dôme ; surface en m² par exemplaire et au total. Si le dôme n'a pas assez d'emplacements identiques, un avertissement l'indique. Dôme ou ouvertures modifiés : les panneaux sont vidés (les numéros de triangles changent).
- Les gabarits du panneau (« Développer ») prennent la couleur de la matière. Statut 🟠 : les notes de matière (PVC non cousu, à souder ou cadrer) sont à valider en atelier.
- **Bibliothèque › Coutures : couture à l'anglaise** (couture enfermée : envers contre envers, rogner, endroit contre endroit, repiquer). La largeur de bande finie et les marges minimales se calculent avec l'écartement des aiguilles (ex. 6 mm → bande 12 mm, marges ≥ 18 mm). Avertissement d'étanchéité : 4 couches percées par la 2e piqûre, moins étanche qu'une rabattue.
- Tuilage : les bords bleu/orange se coupent déjà avec le bouton 💧 Tuilage (rien à changer).
- Contrôles : suites `bibliotheque` (136), `panneaux` (16), `t_bibliotheque`, `t_panneaux`, `t_beta`, `t_names`. Contrôle complet non lancé.

## 0.9.26 — 02/12/2026 (Bibliothèque de patrons élargie, NOMAD-2026-010)
- **16 patrons originaux réglables, directement dans le programme** (plus besoin de chercher sur le web) : pochon, pochette à rabat, trousse, étui à lunettes, porte-monnaie, sac banane, sac à dos, sac seau, cabas, sac long à cordon, porte-gourde, poche à ceinture, rouleau à outils, panier, housse de coussin, galette d'assise. Chacun sur fond millimétré, avec dimensions réglables, marge de couture, pièces à couper, pas à pas et note de 1 à 5 pour ta toile acrylique fine.
- **Filtre par catégorie** et **« Ma chute »** (largeur × hauteur en cm) : chaque patron indique s'il tient dans ta chute, s'il en faut plusieurs, ou si une pièce est trop grande ; case « Seulement ceux qui tiennent ».
- Les fiches du web deviennent des « Inspirations » (liens externes, rayon à part). Seuls des dessins originaux sont intégrés : aucun patron tiers n'est copié.
- Contrôles : suite `bibliotheque` (129 contrôles), `t_bibliotheque`, `t_beta` : OK. Contrôle complet non lancé.

## 0.9.25 — 02/12/2026 (Bibliothèque de couture, NOMAD-2026-010)
- **Nouvel onglet « Bibliothèque »**, indépendant de Cover+, en deux parties : **Coutures** et **Patrons**.
- **Coutures** : une fiche pas à pas par assemblage de Cover+ (simple, rabattue, recouvrement / soudure, personnalisé) avec schémas en coupe, sens des toiles (A dessus, B dessous, marges couchées vers le bas du dôme), pliage, étapes et conseils pour toile acrylique fine et souple. La fiche **se réécrit avec les chiffres choisis** : marges A et B (reprises de Cover+ par le bouton « Reprendre les réglages »), **écartement des deux aiguilles** de la machine industrielle (réglable, mémorisé), distance de sécurité au bord. Avertissements : écartement trop grand pour la zone de piqûre, A plus petite que B (l'eau ne s'écoulerait plus du dessus vers le dessous), rabattue avec A < 2 × B, couture simple (moins étanche). Statut 🟠 : à valider sur chutes.
- **Patrons** : 4 patrons dessinés par nous et **réglables** (pochon à cordon, trousse à fermeture, cabas, sac banane), tracés **à l'échelle 1:1 sur fond millimétré** (traits de 1, 10 et 100 mm), avec ligne de coupe, ligne de couture, sens du fil, tableau des pièces, pas à pas. Case « Taille réelle 1:1 », téléchargement du plan en SVG, impression à 100 %. Plus 13 **fiches de patrons du web** (niveau, dimensions, chutes à prévoir) avec un lien de recherche : le patron d'un autre auteur n'est jamais recopié.
- **Note de compatibilité de 1 à 5** avec une toile acrylique fine et souple, calculée selon ce que demande le patron (tenue de forme, charge, courbes serrées, thermocollant), avec les raisons et les précautions. Estimation 🟠 pour les fiches du web.
- Aucun changement du moteur, de Cover+ ni des dômes de référence.
- Contrôles : nouvelles suites `bibliotheque` (66 contrôles) et `t_bibliotheque` (navigateur : onglet, lien avec Cover+, redessin au changement de taille, fond millimétré, fermeture dans les autres onglets).

## 0.9.24 — 06/11/2026 (Cover+ : mode tuilage)
- **Bouton 💧 Tuilage** (Cover+, gardé d'une visite à l'autre) : sur le **dôme 3D**, une flèche « l'eau descend » par face et, en découpe par morceaux, un liseré **bleu DESSUS** (ce bord recouvre le voisin) / **orange DESSOUS** (ce bord passe sous le voisin) le long de chaque couture ; légende en bas à gauche.
- **Patrons 2D** (morceau seul, vue aplatie par rangées, pelure d'orange) : bords colorés avec le mot DESSUS / DESSOUS / OURLET et une flèche d'eau par triangle, calculée sur la pente réelle de la face. Pelure : une fente qui traverse un morceau (« à casser ») reçoit DESSUS du côté qui commence après la coupe, DESSOUS de l'autre.
- **Fiches de traçage imprimées** : toujours les mots et couleurs DESSUS / DESSOUS sur les bords, une flèche d'eau par triangle, légende, et « DESSUS — A (recouvrant) » / « DESSOUS — B (recouvert) » dans le tableau des marges.
- Le dôme 3D affiche les couleurs des morceaux dès la fin du calcul de la découpe (avant : seulement après avoir bougé la vue).
- Contrôles : nouvelle suite `tuilage` (59 contrôles : sur les deux références, toutes découpes et les 6 types d'ouverture de la pelure, DESSUS en bas du morceau du haut à chaque couture d'étage, un DESSUS face à un DESSOUS à chaque couture, eau jamais vers le haut) et test navigateur `t_tuilage`.

## 0.9.23 — 06/11/2026 (Quadrisphère : ambiances et rendu photo ; Kumiko de nouveau visible)
- **Quadrisphère** : menu **Ambiance** (plein jour, matin, coucher de soleil, ciel couvert, nuit avec lampe), partagé avec l'onglet Design ; « plein jour » garde la lumière d'origine. Bouton **📷 Rendu photo** (lancer de rayons, progression, ⬇ PNG ; bouger la vue revient à la 3D).
- **Design** : les barres **Site et soleil** et **Aération** sont repliables, fermées par défaut, avec un résumé sur une ligne ; la barre **Kumiko**, poussée hors de l'écran depuis la 0.9.21, est de nouveau visible sans défiler.
- Contrôles : nouvelle suite `t_quadri_rendu` ; `t_soleil` et `t_aeration` ouvrent la barre repliée.

## 0.9.22 — 05/11/2026 (raccord toile du sas / toile du dôme)
- Fiche porte, sas : nouveau choix **« Toile au dôme »** — **rabat glissé dessous** (défaut, comme avant), **rabat cousu** (non démontable, couture double), **bande auto-agrippante** (crochets sur le rabat, velours sous la toile du dôme), **jonc dans un rail** vissé sur les montants (fourreau de 30 mm au lieu du rabat de 100 mm). Dans tous les cas la toile du dôme reste par-dessus, comme les tuiles.
- Cover+, toile du sas : le raccord choisi, s'il est démontable, le matériel à prévoir (sangles, mètres de couture, de bande, de jonc et de rail) et ses remarques d'étanchéité.
- **Coins hauts du raccord** (là où deux rabats se croisent) : nombre de coins et trois solutions à essayer en atelier — pièce de renfort en chapeau, soufflet, coin en onglet + bande d'étanchéité — chacune avec son analogie, ses avantages et ses limites. 🟠 non vérifié en atelier.
- Contrôles : `sas_toile` +9 vérifications, `t_door` vérifie le choix et son effet dans Cover+. 43 suites ; dômes de référence inchangés.
## 0.9.21 — 05/11/2026 (site et soleil, aération, vue, débits, solidité, ossature de mezzanine)
- **Site et soleil** (Design, 🟡 calculé) : lieu par ville (39 villes, hors ligne), nord sur le plan (flèche tournée à l'écran et à l'impression), soleil réel par date et heure belge, arcs du 21 décembre et du 21 juin, carte des faces (bilan fenêtres hiver − été, soleil d'hiver, soleil d'été) et lecture « meilleurs côtés ».
- **Vue principale** : direction et largeur du paysage, secteur sur le plan, carte « vue », lecture croisée vue + soleil.
- **Aération** (🟡) : coupole zénitale, porte et fenêtres reconnues, case « ouvrable » et part ouvrante (%), renouvellements d'air par effet cheminée (été, mi-saison), surface d'entrées basses pour un objectif, alerte d'équilibre, rappel pluie, flèches d'air en 3D.
- **Plancher** (Base) : sections au choix (provisoires, CLS, KVH) et cadres en onglet ou en about ; **solidité** des solives et poutres (flexion, cisaillement, flèche, Eurocode 5 simplifié) avec section conseillée ; **liste de débits** (pièces repérées, onglets, barres à commander, plan de coupe, panneaux), masquée si une pièce est 🔴 (ADR-0002). Le plancher plein avec les sections d'origine est désormais 🔴 (solive sur 3,9 m).
- **Ossature de la mezzanine** (Design) : solives, poutres de rive, poteaux (flambement), entraxe, épaisseur conseillée, appui côté paroi indépendant (par défaut) ou sur les montants (🟠), liste de débits, ossature dessinée dans la 3D.
- 🟠 Longueurs de barres et formats de panneaux à confirmer chez Bourguignon Bois ; CLS supposé C16, KVH C24.
- Contrôles : nouvelles suites `sun`, `vent`, `lumber`, `mezz_frame`, `t_soleil`, `t_aeration`, `t_debits`, `t_mezz_frame` ; dômes de référence inchangés.

## 0.9.20 — 05/11/2026 (poteaux de porte sur pilotis)
- Porte d'aplomb + plancher sur pilotis : les **poteaux d'angle de l'avant-corps** tombaient juste hors du plancher, dans le vide ventilé. Chacun reçoit maintenant **son propre pilotis** (mêmes blocs, même calage selon la pente), visible sur le plan et en 3D.
- La charge de l'avant-corps (bois, toile du toit et des parois, neige) est reportée en entier sur ces pilotis — côté sûr, les appuis sur le dôme en reprennent en réalité une part 🟠. Elle s'affiche dans « Charges et portance » ; les pilotis sont comptés à part (« + 2 sous les poteaux de porte »).
- Porte reculée vers l'intérieur : les poteaux posent sur le plancher, pas de pilotis en plus. Porte-à-faux : pas de poteau, pas de pilotis. Sas : inchangé (ses pilotis existaient déjà).
- Contrôles : nouvelle suite `porte_pilotis` (11 vérifications) ; `t_door` vérifie les 2 pilotis et leurs blocs dans la 3D. 35 suites ; dômes de référence inchangés.

## 0.9.19 — 05/11/2026 (ambiances du rendu)
- Onglet Design, style Réaliste : menu **Ambiance** — **Plein jour**, **Matin** (soleil bas et doré), **Coucher de soleil** (lumière orangée, lampe intérieure allumée), **Ciel couvert** (lumière douce, sans ombre dure), **Nuit** (lampe chaude au centre, le dôme brille comme une lanterne). Tout est calculé : marche sans internet. Menu masqué en style Maquette.
- **Le rendu photo suit l'ambiance choisie** ; le PNG porte son nom (ex. `rendu-dome-nuit.png`).
- Les triangles mal orientés sont corrigés à la source : le dessus du plancher et la pelouse reçoivent bien le soleil (ombres des montants au sol).
- Réunit deux travaux menés en parallèle (branches `feature/ambiances-rendu` et `feature/ambiances-photo`).
- Contrôles : nouvelle suite `t_ambiance` ; `t_photo` vérifie le menu des 5 ambiances et fait le rendu au coucher de soleil. 34 suites ; dômes de référence inchangés.

## 0.9.18 — 04/11/2026 (rendu photo du Design)
- Onglet Design : bouton **« 📷 Rendu photo »**. L'image réaliste (ombres douces, reflets, lumière du ciel) se calcule progressivement, avec la progression en % ; bouton **« ⬇ PNG »** pour l'enregistrer (devis, site, présentation client). Bouger la vue revient à la 3D habituelle. Fonctionne hors ligne. La coupe « voir dedans » n'est pas encore rendue en photo (toile entière, avec un avertissement).
- Moteur 3D : three.js reste en 0.169 ; ajout de three-gpu-pathtracer 0.0.23 dans `vendor/three/` (+ ≈ 180 Ko), recette de régénération dans `vendor/three/README.md`.
- Contrôles : nouvelle suite navigateur `t_photo` (rendu terminé, image pas noire, retour à la 3D intacte). 33 suites au total ; dômes de référence inchangés.
- Outillage : `test-all.mjs --parallel=1` (ou `TEST_PARALLEL=1`) lance les tests navigateur un par un, pour les petites machines (2 processeurs) où trois navigateurs en parallèle font dépasser les délais. Par défaut : 3, comme avant.

## 0.9.17 — 04/11/2026 (NOMAD-2026-006, 007 et 008 Lot 1 : plancher, sas, cadres réglables)
- **Plancher et soubassement** (aperçu 🟠, NOMAD-2026-006) : plancher sur pilotis en blocs (pentagone + triangle, étoile, plein), poutres, solives, charges ; visible dans la 3D de Base et du Design.
- **Sas d'entrée** (aperçu 🟠, NOMAD-2026-007) : l'ouverture prolongée en prisme droit avec une deuxième porte ; **toile du sas** (patrons, rabat sous le dôme, recouvrements) ; charges du sas comptées dans la portance ; sas affiché dans la 3D de Cover+.
- Porte, sas et plancher visibles dans tous les onglets : plan du Design, récapitulatif Informations, signalement dans Cover+.
- **Cadres réglables** (NOMAD-2026-008, Lot 1) : dans Base, Cover+, Design et Quadrisphère, la vue reste fixe à l'écran pendant que les réglages défilent à droite. Cover+ : dôme 3D en haut, patron 2D en bas ; Design : plan en haut, rendu 3D en bas. Poignée pour régler la largeur (double-clic = taille par défaut), boutons pour replier un cadre ; taille et repli mémorisés par onglet sur cet ordinateur. Aucun réglage, texte ni chiffre retiré.
- Contrôles : nouvelles suites `floor`, `sas-toile`, `t_floor` et `t_ui_levels` (navigateur : cadres des quatre onglets, mémoire, mêmes chiffres). 32 suites au total, toutes vertes ; dômes de référence inchangés.

## 0.9.16 — 03/11/2026 (NOMAD-2026-005 : porte d'aplomb, structure 3D, assemblages)
- Onglet Base : sous chaque ouverture qui touche le sol, **« Ajouter une porte d'aplomb »**. Largeur, hauteur, décalage et recul vers l'intérieur (réglé porte par porte). L'outil dit si la porte passe (🟡) ou non (🔴, avec la hauteur et la largeur maxi), donne l'huisserie, les potelets, la surface à fermer et l'ébrasement.
- **Structure de la porte en 3D** (aperçu 🟠, section provisoire 45 × 70 mm) : huisserie, chevêtre posé sur le linteau et ses appuis, potelets, rampants, chevrons jusqu'au cadre du dôme, toit de l'avant-corps.
- **Choix constructifs** : tenue de l'avant-corps (poteaux d'angle et lisses basses · parois latérales · porte-à-faux ⛔ déconseillé, sans document de fabrication) ; accroche au dôme des appuis et des chevrons (sur le montant ou sur un nœud seulement, avec contrefiches).
- **Aucune pièce volante** : chaque raccord est classé (sol, nœud, montant du dôme, angle, T, biais, posé sur) et l'outil vérifie que chaque pièce rejoint le sol ou le dôme par une chaîne de raccords.
- **Bibliothèque d'assemblages** didactique (14 fiches 🟠 : schéma, analogie, quand, limites, outillage, étapes) : tenon-mortaise, mi-bois, embrèvement, entaille, sabot, équerre, vis structurelle, boulon, platine sur nœud, moisage, cale biaise, pied de poteau, platine sur plancher, lisse ancrée. Un assemblage au choix par type de raccord ; les moises se dessinent en 3D.
- Efforts et sections réelles pas encore calculés (étapes suivantes).
- Contrôles : nouvelles suites `door` (43), `joinery` (56) et `t_door` (navigateur, 21). 28 suites au total.

## 0.9.15 — 01/11/2026 (NOMAD-2026-002 et 003 : Kumiko dans le Design, aperçu)
- Onglet Design : nouvelle barre **Kumiko**. On choisit un motif (asa-no-ha ou mitsukude), une densité (1 à 6) et le centre du motif, puis « Poser des panneaux » : un clic sur un triangle du rendu 3D pose un panneau, un second clic le retire.
- Les lattes apparaissent dans le rendu 3D (côté intérieur, sous les montants). Un tableau liste les panneaux (triangle, motif, cadre, lattes, tsukeko, longueurs, biseaux) et montre le plan du panneau choisi, vu de l'intérieur.
- **Aperçu 🟠** : cotes d'axe à axe, lattes sans épaisseur, panneau pris nœud à nœud. Aucune liste de débit tant que les sections réelles des lattes et des montants ne sont pas fournies.
- Les panneaux sont repérés par leurs trois nœuds : ils suivent un changement de diamètre ; si la géométrie change (fréquence, coupe), ils sont gardés et signalés « absent de ce dôme ». Ils sont sauvegardés, exportés et réimportés avec l'aménagement (contrôlés comme le reste, M1).
- Moteur Kumiko (NOMAD-2026-002) repris du projet Claude, logique inchangée.
- Revue visuelle Gemini reportée par Nathan à une étape plus avancée du projet (01/11/2026).
- Contrôles : nouvelles suites `kumiko` (moteur, 25), `kumiko_layout` (pose, 19), `design` étendue (57) et `t_kumiko` (navigateur, 19). 25 suites au total.

## 0.9.14 — 01/11/2026 (M1 : données sûres dans l'aménagement Design)
- Import d'un aménagement (.json) : un fichier mal formé, d'une autre version, avec des valeurs impossibles ou de plus de 50 Mo est **refusé en entier**, avec la raison (« Import refusé — … »). L'aménagement en cours et la sauvegarde du navigateur ne changent pas.
- Un fichier incomplet est complété avec les dimensions de la bibliothèque (comme avant).
- Les noms d'éléments et de modèles 3D sont toujours affichés comme du texte (liste, propriétés, annulation, plans imprimés) : un fichier ne peut plus injecter de code dans la page.
- Modèle 3D (.glb) : un fichier de plus de 15 Mo, sans signature glTF ou tronqué est refusé (« Import impossible — … ») sans toucher l'élément. Les vrais .glb s'importent comme avant.
- Sauvegarde du navigateur illisible : gardée de côté (clé `coverplus-design-v1.mis-de-cote-…`) au lieu d'être écrasée, avec un avertissement dans le Design.
- Contrôles : nouvelles suites `design` (Node, 51 contrôles) et `t_design_import` (navigateur, 43 contrôles ; 20 échouaient sur la 0.9.13). 22 suites au total.

## 0.9.13 — 30/10/2026 (A10 : architecture restructurée)
- Aucun changement visible, sauf une correction : quand la case Ø est vide, l'en-tête, les fiches de traçage imprimées et le tableau des triangles de base affichaient « ØNaN m » ; ils affichent maintenant le Ø réellement calculé (5,00 m).
- Objet dôme unique (`src/core/dome-state.js`) : dômes calculés, toile, découpe et ouvertures au même endroit ; plus de réglages en double.
- Calculs sortis de l'interface vers des modules testés sous Node : `src/geometry/unfold.js` (triangles de base, dépliage), `src/core/status.js` (statuts 🟢🟡🟠🔴, barrière avant patrons et exports), `src/fabrication/plan-rules.js` (laize, ourlets de la rangée du bas, comparatif, CSV). Affichage de la vue aplatie et du plan de coupe rangé dans `src/rendering/view2d.js`. `app.js` : 2 601 → 1 946 lignes.
- Équivalence prouvée avec la 0.9.12 : 377 cas (dépliage), 12 973 cas sur 2 162 dômes (statuts), 763 cas (fabrication, CSV caractère pour caractère), 16 vues 2D identiques au pixel.
- Contrôles : nouvelles suites `state`, `unfold`, `status`, `plan` (Node) et `t_openings`, `t_diameter` (navigateur) ; 20 suites au total.

## 0.9.12 — 30/10/2026 (étanchéité avant tout)
- Vue aplatie : nouveau type d'ouverture « 5 fentes — suivant les gabarits (zigzag) ». Les fentes tombent sur les jonctions entre gabarits : aucun morceau cassé (3V Ø5 m « Moins de gabarits » : 0 au lieu de 11 à 20), 5 pétales identiques.
- Vue aplatie : charnières choisies sans chevauchement, la même pour les 5 pétales (48 pelures améliorées, aucune dégradée).
- Découpe « ⛔ Gabarits alignés sur les axes — DÉCONSEILLÉ » : coutures montantes alignées du sommet au sol. Visible pour comparer, avec avertissement, sans fiche de traçage ni CSV.
- ADR-0002 : étanchéité avant tout (faisabilité → performance → écoulement des eaux → étanchéité), pour la toile et les futures couvertures solides.
- Contrôles : nouvelles suites `peel` (Node) et `t_axes_block` (navigateur).

## 0.9.11 — 30/10/2026 (première version du dépôt Git)
- Retirés : « Dôme complet (auto) », « Fleur », « Bandes/Gores » et les boutons inactifs (Symétrie, Marge, Couture, Export SVG/PDF/DXF/CSV). Gardés : Triangle, Créer panneau, Développer, Étages, Plan de coupe, Vue aplatie.
- Réglages de toile regroupés dans un seul objet figé (`FABRIC`), repris par la clé de découpe.
- Dépôt : le HTML est désormais assemblé depuis `src/` (identique octet pour octet à la 0.9.11 publiée) et contrôlé par `scripts/test-all.mjs`.

## 0.9.10 — 30/10/2026
- Arcs 3V identique à Antiprism → 🟢 ; Arcs 4V–6V → 🟡 (longueurs à 0,03 % près).
- Kruschke 3V 5/12 = Domerama « 3V 4/9 » (30/30/50/10) → 🟢.

## 0.9.9 — 30/10/2026
- Double nom de coupe (Acidome / Domerama) dans le menu, l'en-tête et l'aide.
- Mexican retirée des menus.
- Toile 🔴 (patrons bloqués) en Triad, Cross et sphère entière, en attendant l'étape 9.

## 0.9.8 — 30/10/2026
- Statut de confiance 🟢🟡🟠🔴 affiché (en-tête, onglet Base, fiches) ; 🔴 bloque patrons et exports.

## 0.9.7 — 30/10/2026
- « Aligner la base » disponible en Kruschke ; alignement refusé s'il retourne des triangles (18 combinaisons sur 360, aucune en Pentad).
- Fusion avec la 0.9.6 d'une autre session (ouvertures, onglet Quadrisphère).

## 0.9.6 — 30/10/2026 (autre session)
- Ouvertures tracées sur la structure ; onglet Quadrisphère.

## 0.9.3 — 30/10/2026
- Marges propres à la rangée du bas (marge A, marge B, ourlet) ; le refus propose l'ourlet maximal.

## 0.9.2 — 30/10/2026
- Laize trop étroite : plan de coupe, fiches et exports refusés, avec la laize minimale.

## 0.9.1 — 30/10/2026
- Clé de dôme unique : « moins de toile » ne réaffiche plus les patrons d'un autre dôme (défaut bloquant de l'audit).

## 0.9 — 30/10/2026
- Le prototype Cover+ devient « Nomad'Om Designer Beta ».
