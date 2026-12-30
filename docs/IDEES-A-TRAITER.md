# Idées à traiter — base de travail des prochaines versions

Carnet d'idées de Nathan, à reprendre version après version. **Toute nouvelle idée de Nathan s'ajoute ici** (même pas encore mûre), avec la date, ce qui est décidé, et les questions encore ouvertes. Une idée réalisée passe en bas (« Fait »), avec la version.

Règle de tri : **étanchéité avant tout** (ADR-0002) — faisabilité technique → performance → écoulement des eaux → étanchéité, puis présentation, esthétique, économie.

Statuts : 💡 idée · ❓ questions ouvertes · ⏸ en suspens · 🛠 en cours · ✅ fait

---

## 1. Pivoter / retourner un gabarit sur une chute de toile — ⏸ en suspens (30/10/2026)

**Besoin** : dans la fiche d'un morceau, pouvoir le retourner (symétrie) ou le faire pivoter autour d'un point, pour le placer sur une chute de travers, et obtenir la **fiche de traçage selon l'angle réel de pose** sur la toile.

**Points de vigilance (ADR-0002)**
- **Miroir** : la toile a un endroit. Tracé en miroir sur l'endroit, le morceau devient « l'autre main » et ne se pose plus. Juste seulement s'il est tracé **sur l'envers** (comme le gabarit retourné ⇋ actuel).
- **Rotation / droit-fil** : une toile tissée se déforme en biais (un torchon tiré en diagonale). Un morceau posé de travers peut gondoler, tirer sur les coutures et former des plis où l'eau stagne → seuils d'avertissement et de blocage à prévoir.

**Questions ouvertes ❓**
1. Le miroir se trace-t-il sur l'**envers** de la toile ?
2. Tolérance d'angle par rapport au droit-fil pour la toile acrylique (Dickson Orchestra) : seuil d'avertissement ? seuil de blocage (sans fiche de traçage) ?
3. Repère sur la chute : lisière restante, bord coupé droit, ou ligne tracée au cordeau ?
4. Pivot : angle tapé en degrés ou poignée à tourner ? Centré sur un point P choisi ou sur le centre du morceau ?

---

## 2. Mode client / mode expert, devis et documents publics — 💡 (30/10/2026)

**Besoin** : les plans montrés à l'extérieur (devis, tout document public) **diffèrent** des plans internes de l'atelier Nomadome Design, pour éviter le **rétro-engineering** par la concurrence. Image : la photo du plat sur la carte du restaurant, la recette reste en cuisine.

**Décidé (Nathan, 30/10/2026)**
- Deux modes : **client** (présentation) et **expert** (atelier), comme prévu pour Nomad Vision (déverrouillage par code PIN court).
- Sur le **devis** apparaît la vue de la découpe « ⛔ Gabarits alignés sur les axes » (pelure en 5 quartiers droits) — **jamais** la découpe réelle de fabrication (« Moins de gabarits », coutures décalées).
- Nathan fournira un **devis type déjà envoyé** : le futur devis de l'appli se calera sur son design.

**Questions ouvertes ❓**
1. Infos publiques : uniquement l'image, sans cotes ni nœuds ? Ou aussi des chiffres généraux (diamètre, hauteur, surface de toile en m²) ?
2. En mode client, masquer tout ce qui est fabrication (vraie découpe, cotes, fiches de traçage, CSV, plan de coupe) et ne le déverrouiller qu'avec le code PIN ?
3. D'abord une simple **image exportable** à coller dans les devis, ou directement l'export de devis complet ?
4. Mention sous l'image, proposée : « vue d'illustration, découpe réelle différente » (un devis engage : éviter qu'un client conteste une toile différente du plan). À valider.

**En attente** : devis type de Nathan.

---

## 3. Panneaux Kumiko dans l'aménagement Design — ✅ aperçu fait en 0.9.15 · 💡 liste de débit à venir (30/10/2026, mis à jour le 01/11/2026)

**Besoin** : intégrer les panneaux décoratifs Kumiko (lattes de bois assemblées en motifs japonais, posées dans les triangles) comme **option de l'aménagement Design** (`src/products/habitat/`), pas comme produit séparé. Vocabulaire conservé : kumiko, waku (cadre), jigumi (grille), tsukeko (pièces du motif).

**Décidé (Nathan, 30/10/2026)**
- Kumiko est une option de Design.
- Point de départ : le moteur et les tests Kumiko du projet Claude « Acidome Cover+ » — ils fonctionnaient ; voir s'ils peuvent être améliorés avant intégration.
- Mission pilote de la gouvernance multi-IA (ADR-0003), découpée en deux fiches : NOMAD-2026-002 (moteur seul, niveau Technique) puis NOMAD-2026-003 (interface Design, niveau Visuel avec revue Gemini).

**Décidé (Nathan, 01/11/2026)**
- Panneaux posés **triangle par triangle** sur le dôme (fenêtres, motifs choisis).
- Première version (NOMAD-2026-003) : **aperçu seulement** — motif visible sur le dôme et plan de chaque panneau, cotes indicatives (🟠). La liste de débit viendra avec les sections réelles des lattes.
- Moteur NOMAD-2026-002 fusionné dans `main`, interface NOMAD-2026-003 publiée en 0.9.15.
- Revue visuelle Gemini **reportée** à une étape plus avancée du projet ; dossier de revue prêt (captures + questions).

**Bilan du moteur (NOMAD-2026-002, 01/11/2026)**
- Juste pour ce qu'il fait : motif défini une fois en barycentriques, projeté sur le triangle réel ; biseaux recalculés sur le vrai triangle (sur la référence 3V Ø 5 m, ils vont de 25° à 35°, pas 30° partout). 25 tests sur 25.
- **Cotes d'axe à axe** : lattes, cadre (waku) et montants sont traités comme des traits sans épaisseur. Les longueurs de coupe réelles seront plus courtes (de l'ordre de la largeur de latte divisée par le sinus de l'angle de rencontre). → À corriger avant toute liste de débit.
- Le panneau prend le triangle **nœud à nœud** ; le vrai cadre se loge entre les montants (triangle réduit de la demi-section du montant). → Idem.
- Unités en mm (le reste de l'appli est en mètres, ADR-0001 § 7) : conversion faite à l'entrée et à la sortie du moteur, sans le modifier.
- Motifs validés : mitsukude (grille seule), asa-no-ha. À définir avec Nathan avant usage : goma, rindō, kikkō.
- Exemple, référence 3V Ø 5 m, asa-no-ha densité 2 : 12 tsukeko par panneau, de 224 à 314 mm selon le triangle (T1, T2, T3).

**Questions ouvertes ❓**
1. Sections réelles : largeur et épaisseur des lattes, section des montants (pour passer de l'aperçu à la liste de débit).
2. Définition des motifs goma, rindō, kikkō.

## 4. Ouvertures « intelligentes » : porte d'aplomb, sas, tunnel géodésique, efforts, menuiserie — 🛠 étape 1 en cours (01/11/2026)
Outil **didactique** : chaque calcul explique ce qu'il fait (retour de connaissances).

**Décidé (Nathan, 01–02/11/2026)**
- « Ajouter une porte » : porte posée **d'aplomb** (verticale), alignée sur la structure ; calcul de la structure **à l'aplomb du haut de la porte** (linteau → montants du dôme) pour créer sas, raccord ou fermeture.
- Deux options par porte : **sas vers l'intérieur** du dôme, ou **avant-corps vers l'extérieur** ; l'extérieur peut aller jusqu'à un **sas vestiaire** (ex. 2,50 m).
- **Tunnel géodésique** : on « tire » la forme de l'ouverture choisie (ex. pentagone) comme le pousser-tirer de SketchUp → prisme droit, longueur réglable, dehors ou dedans.
- **Efforts** calculés, affichés 🟠 indicatifs (pas une note d'ingénieur).
- **Bibliothèque de menuiserie** didactique.
- Le **kit d'essai** n'est pas à faire.

**Plan** : 1) porte d'aplomb + cadre jusqu'aux montants (NOMAD-2026-005) · 2) tirer l'ouverture en tunnel · 3) montants, toile et raccords du tunnel · 4) efforts indicatifs et bibliothèque de menuiserie.

**Étape 1 — premiers résultats (moteur `src/geometry/door.js`, 26 tests)**
- Sur la référence 3V Ø 5 m, une porte 0,90 × 2,00 m demande une ouverture de 9 triangles (seuil d'un seul montant B, 956 mm). Hauteur maxi pour 0,90 de large : 2,37 m.
- Au-dessus du linteau, le cadre du dôme est **en retrait d'environ 0,90 m** derrière le plan de la porte (la paroi penche) : la fermeture n'est donc pas un simple tympan plat, c'est un petit « toit » de 0,9 m de profondeur — ou bien on recule la porte (sas intérieur).

**Structure 3D de la porte (demande du 02/11/2026)** — modélisée dans la 3D de l'onglet Base, aperçu 🟠, section 45 × 70 mm en attendant les vraies : huisserie, chevêtre posé sur le linteau avec ses 2 appuis jusqu'au dôme, potelets, rampants (bord haut dans le plan de porte), chevrons horizontaux jusqu'aux montants du dôme, toit de l'avant-corps. Chaque chevron et appui finit sur un montant du cadre (vérifié par test). Longueurs d'axe, sans les coupes d'assemblage.

**Choix constructifs, raccords, bibliothèque (demande du 02–03/11/2026)**
- Tenue de l'avant-corps au choix : poteaux d'angle + lisses basses (défaut) · parois latérales fermées · porte-à-faux (⛔ déconseillé, avertissement, pas de document de fabrication).
- Accroche au dôme au choix, pièce par pièce : appuis et chevrons « sur le montant » (n'importe où) ou « sur un nœud seulement » (contrefiches).
- **Aucune pièce volante** : chaque bout de pièce est classé (sol, nœud du dôme, montant du dôme, autre pièce : angle, T, oblique, posé sur) ; le logiciel vérifie que chaque pièce rejoint le sol ou le dôme par une chaîne de raccords (testé sur 72 combinaisons : 2 diamètres × 3 reculs × 3 tenues × 2 × 2 accroches).
- Bibliothèque `src/fabrication/joinery.js` : 14 fiches didactiques 🟠 (analogie, quand, limites, outillage, étapes, schéma) — bois-bois (tenon-mortaise, mi-bois, embrèvement, entaille), quincaillerie (sabot, équerre, vis structurelle, boulon), dôme (platine sur nœud, moisage, cale biaise), sol (pied de poteau, platine sur plancher, lisse ancrée). Un assemblage choisi par famille de raccord ; les moises se dessinent en 3D.
- Questions : sections réelles ; type de connecteur des nœuds (pour la platine) ; ancrage au sol réel (dalle, plots, terrasse).

**Questions ouvertes ❓**
1. ✅ Position du plan de porte : réglée porte par porte (curseur de recul) — décision du 02/11/2026.
2. ✅ « Ajouter une porte » dans l'onglet Base, sous chaque ouverture fermée par le sol — décision du 02/11/2026.
3. Sections des bois de l'huisserie (dormant, linteau, potelets).

---

## 6. Sas d'entrée : l'ouverture prolongée en tunnel — 🛠 aperçu fait (NOMAD-2026-007, 03/11/2026)
Demande de Nathan : l'option sas d'entrée, avec une deuxième porte ; le sas doit pouvoir être un prolongement de l'ouverture faite dans la structure du dôme (étape 2 du plan « ouvertures intelligentes »).

**Fait (aperçu 🟠)** — dans la fiche porte (onglet Base), choix « Sas : aucun · vers l'extérieur · vers l'intérieur »
- Prisme droit : la forme de l'ouverture (ramenée sur le plan de la porte) est prolongée à l'horizontale, perpendiculaire à la porte, sur une longueur réglable (2,50 m par défaut, 0,60 à 6 m).
- Une panne part de chaque nœud du contour de l'ouverture (raccord au nœud du dôme) jusqu'au bout du sas ; cadres de la même forme tous les 1,20 m (réglable) ; huisserie, chevêtre et potelets pour chaque porte ; porte 2 réglable (largeur, hauteur, décalage) et vérifiée dans la section.
- Quantités : section, volume, couverture (toit + parois), plancher du sas, pignon et cloison. Toujours « aucune pièce volante » (raccords contrôlés).
- Toit et parois dessinés en toile ; avec un plancher sur pilotis, des pilotis sous chaque cadre du sas extérieur.

**Toile, charges, Cover+ (demande du 03/11/2026 : « les 3 ») — fait (aperçu 🟠)**
- Toile du sas (`src/textile/sas-toile.js`) : chaque face plate du tunnel déroulée en trapèze ; surplus (coutures A/B, ourlet de pied, couture avec le pignon ou ourlet sur l'huisserie) ; **rabat de 100 mm sous la toile du dôme** le long de chaque montant du cadre ; recouvrements dans le sens de l'eau (la pièce du haut par-dessus) et bande de faîtage ; pignon autour de la porte 2 (en lés si plus large que la laize) ; consommation de rouleau. Sas intérieur : toile seulement entre la porte 1 et les montants.
- Charges du sas (bois, toile, plancher, occupation, neige) : dans la fiche porte ; avec un plancher, réparties sur les pilotis du sas et comptées dans la portance.
- Cover+ : patrons du sas sous les ouvertures, sas dessiné dans la 3D. Pas encore : placement sur le rouleau avec le dôme (nesting) ni fiches de traçage / export.

**Présence dans les onglets (vérifiée le 03/11/2026, tests navigateur)**
- Base : réglages, calculs, 3D. Design : 3D et plan (sol du sas, pannes, portes P1 / P1·2, pilotis en pointillé). Informations : récapitulatif (pièces, sas, plancher, charges). Cover+ : patrons de la toile du sas et sas en 3D. Quadrisphère : sans objet.

**Questions ouvertes ❓**
1. Forme : avec une ouverture étroite au sol (9 triangles, seuil de 956 mm), le sas s'évase vers le haut — garder cette forme exacte, ou proposer aussi un sas rectangulaire calé sur l'ouverture ?
2. 🛠 Raccord toile du sas / toile du dôme (05/11/2026, 0.9.21) : Nathan veut **le choix** — rabat glissé dessous (défaut), rabat cousu, bande auto-agrippante, jonc dans un rail ; la toile du dôme reste toujours par-dessus. Coins hauts : Nathan ne sait pas encore → l'appli présente 3 solutions (chapeau, soufflet, onglet + bande) avec pour/contre. ❓ À essayer en atelier : quel raccord et quel coin retenir ? largeur réelle du Velcro, modèle de rail et de jonc ?
3. Charges du sas (neige, vent) et pilotis comptés dans la portance.

---

## 5. Plancher et soubassement du dôme — 🛠 aperçu fait (NOMAD-2026-006, 03/11/2026)
Demande de Nathan : l'option plancher, avec des choix combinables.

**Décidé (Nathan, 03/11/2026)**
- Soubassement **pilotis** : 15 pilotis sous les nœuds de base (rangée extérieure) + **calcul de charge et de portance**.
- Soubassement **pentagone + triangle central** : un sommet du pentagone tous les 3 nœuds de base ; 2ᵉ rangée de pilotis au milieu de chaque côté du pentagone et sous les 3 pointes du triangle ; le petit triangle (cercle de Ø 1 à 1,5 m) reprend les charges de tout le « camembert ».
- Plancher **plein** ; plancher **en étoile** (triangles qui suivent la géodésie, 2 modèles, pièce centrale pleine de Ø 0,80 à 1 m).
- Plancher **en diaphragme** : plus tard.
- Toutes les combinaisons soubassement × plancher.
- Fondations, procédé de Nathan : décaisser 15 à 30 cm jusqu'au sol rocheux, géotextile, gravier de nivellement, bloc béton 39 × 29 × 19 couché, puis blocs 39 × 19 × 19 selon le terrain ; **toujours au moins 30 cm de vide ventilé**.

**Fait dans l'aperçu** (`src/products/habitat/floor.js`, fiche dans l'onglet Base, dessin 3D)
- Plan vu de dessus, quantités, empilement de blocs par pilotis selon la pente (blocs entiers au point le plus haut, calage ailleurs), charges par zone d'influence (dôme, neige, plancher, occupation, blocs) et pression sous le bloc de 39 × 29 comparée à un sol choisi (roche, grave, argile) — 🟠 ordres de grandeur.
- Plancher plein : les solives parallèles ont une portée libre de 3,9 à 4,7 m sur le dôme de référence → signalé ; il faudra une poutre de reprise.

**Questions ouvertes ❓**
1. Sections réelles : poutres (ceinture, pentagone, triangle), solives, panneaux ; aujourd'hui 75 × 195 et 45 × 145 provisoires.
2. Plancher plein : quelle poutre de reprise (sous quel axe, sur quels pilotis) ?
3. Charges à retenir : neige du site, poids réel du dôme (section des montants, toile), occupation.
4. ✅ Porte + plancher sur pilotis : chaque poteau d'angle de l'avant-corps hors du plancher reçoit son propre pilotis, avec la charge de l'avant-corps (0.9.20, 05/11/2026). Porte reculée : les poteaux posent sur le plancher.
5. Plancher en diaphragme.

---

## 7. Refonte de l'interface : mode Atelier + mode Présentation — ❓ maquettes à valider (03/11/2026)
Demande de Nathan : « une version orientée UI, une belle interface », sur toute l'application, avant de valider la 0.9.17.

**Décidé (03/11/2026)** : deux modes, avec un bouton pour passer de l'un à l'autre.
- **A — Atelier bois** (pour travailler) : bandeau de navigation en noyer à gauche (onglets = outils), fond contreplaqué clair, actions en vert forêt ; 3D en grand au centre avec un **mètre pliant** gradué (échelle réelle) ; réglages à droite en sections dépliables ; chiffres clés en bandeau sous la vue. Police Barlow (embarquée, hors ligne).
- **C — Vitrine client** (pour montrer) : 3D plein écran, une phrase et trois chiffres parlants, options en pastilles, « Préparer le devis » ; les réglages techniques sont masqués.
- B (Pro technique) écarté.
- Maquettes : `docs/maquettes/ui-2026-11/` (A1 Base, A2 Cover+, A3 Design, C1 Votre dôme, C2 Aménagement, B pour mémoire).

**Mise à jour (04/11/2026)** : trois niveaux d'interface — **Développeur** (l'actuelle, la plus simple et détaillée ; seul changement : faire défiler les options en gardant le dôme visible, cadres de la vue et des options réglables), **Atelier = maquette B**, **Client = maquette C**. Brouillon de mission : `docs/maquettes/ui-2026-11/NOMAD-2026-008-fiche.md`.

**Questions ouvertes ❓**
1. Validation des maquettes A et C (écrans Base, Cover+, Design ; Quadrisphère et Informations suivront le même modèle).
2. Mode Présentation : quels onglets montrer au client (Votre dôme, Toile, Aménagement, Pavillon) et le bouton « Préparer le devis » (le devis n'existe pas encore : idée n° 2).
3. ✅ Revue visuelle Gemini avant de coder (décision du 03/11/2026) — paquet : `docs/maquettes/ui-2026-11/REVUE-GEMINI.md`.

---

## 8. Rendus plus beaux : rendu photo, ambiances, aménagement approfondi, ouvertures optimisées — 🛠 rendu photo (0.9.18), ambiances (0.9.19), site et soleil, aération, vue, débits, solidité, ossature de mezzanine (0.9.21)

**Besoin** : des images plus belles pour les devis, le site nomadom.be et la présentation client (Nathan trouve que la Quadrisphère « manque de classe », dans sa forme comme dans son rendu) ; des rendus 3D plus esthétiques avec des **choix d'ambiance**, un aménagement intérieur plus poussé (ossature CLS + mobilier, liste de débits et angles « façon SketchUp »), des ouvertures pensées avec le soleil. Réutiliser des briques existantes plutôt que tout développer.

**Décidé**
- Rendu photo par lancer de rayons (three-gpu-pathtracer, hors ligne) dans l'onglet Design : bouton « 📷 Rendu photo », progression en %, export PNG ; bouger la vue revient à la 3D (0.9.18).
- 05/11/2026 : les deux travaux d'ambiances (vue 3D et rendu photo) sont réunis en **une seule liste** (plein jour, matin, coucher de soleil, ciel couvert, nuit avec lampe intérieure), valable pour la vue 3D et pour la photo (0.9.19). Rendu photo de la Quadrisphère **remis à plus tard**.
- Étape 1 (branche `feature/ambiances-rendu`) : menu « Ambiance » du rendu réaliste — plein jour, matin, coucher de soleil, ciel couvert, nuit (lampe intérieure). Tout calculé avec le ciel Three.js déjà intégré : **aucun fichier d'image**, reste hors ligne (les ciels HDRI Poly Haven auraient ajouté ≈ 1,5 Mo chacun).
- Matériaux de l'aménagement : CLS sapin blanc raboté (38 × 63 à 38 × 235), OSB, multiplex, Agepan ; fournisseur de référence Bourguignon Bois (longueurs CLS 2,10 à 5,40 m suivant stock).
- Briques repérées (licences à vérifier) : SunCalc (soleil → ouvertures), three-bvh-csg (découpes 3D), pmndrs postprocessing, three-gpu-pathtracer (images finales), OpenCutList et DomeCalc (débits), Blueprint3D (inspiration).

- Étape 2 (branche `feature/soleil-ouvertures`, 04/11/2026) : barre « Site et soleil » — lieu par ville (liste intégrée, hors ligne), nord sur le plan (flèche tournée à l'écran et à l'impression, gardé dans l'aménagement), soleil réel par date et heure belge, arcs du 21 décembre et du 21 juin, carte des faces (bilan fenêtres hiver − été, soleil d'hiver, soleil d'été) et lecture « meilleurs côtés ». Statut 🟡 calculé : rayonnement direct par ciel clair, sans ombre du terrain ni des arbres.
- Critères de Nathan pour les ouvertures (04/11/2026) : lumière en hiver, pas de surchauffe l'été, ventilation, vue — les quatre comptent.
- Étape 3 (branche `feature/aeration`, 04/11/2026) : barre « Aération » — coupole zénitale = pentagone du sommet (reconnue dès 60 % de la hauteur), porte = ouverture fermée par le sol, fenêtre sinon ; case « ouvrable » par ouverture (porte et coupole cochées, fenêtres fixes par défaut), gardée dans l'aménagement ; renouvellements d'air par effet cheminée (été ΔT 3 °C, mi-saison ΔT 10 °C), dimensionnement des entrées basses pour un objectif (5/h par défaut), alerte d'équilibre, rappel pluie quand la coupole est ouvrable (avertir seulement, choix de Nathan), flèches d'air en 3D. Statut 🟡 calculé : sans vent. Part ouvrante par ouverture (5 à 100 %, 100 % par défaut) pour une coupole à charnière ou une fenêtre à soufflet, gardée dans l'aménagement (05/11/2026).
- Étape 4 (branche `feature/vue`, 05/11/2026) : « Vue principale » dans la barre Site et soleil — direction (16 points cardinaux) et largeur (20 à 180°, 90° par défaut), gardées dans l'aménagement ; secteur « Vue » dessiné sur le plan ; carte des faces « Vue principale » ; lecture croisée vue + soleil (faces qui regardent la vue, dont conseillées pour le soleil, dont à protéger de la surchauffe).
- Aménagement, étape 1 (branche `feature/debits-cls`, 05/11/2026) : liste de débits du plancher (onglet Base) — pièces repérées par section (poutres, solives), longueur d'axe et à couper (pointe longue), onglets des cadres (ceinture, pentagone 36°, triangle 60°), barres à commander optimisées (longueurs 2,10 à 5,40 m par 30 cm, trait de scie 4 mm), plan de coupe des barres, panneaux de plancher (2,44 × 1,22, chute 12 %). 🟠 longueurs et formats à confirmer chez Bourguignon Bois ; sections du plancher (75 × 195, 45 × 145) toujours provisoires.
- Choix du bois (branche `feature/debits-choix`, 05/11/2026, demande de Nathan « je veux pouvoir choisir ») : section des poutres et des solives au choix (provisoires d'origine, CLS 38 × 63 à 38 × 235, KVH 60 × 120 à 100 × 200 — 🟠 à confirmer chez le fournisseur) et assemblage des cadres en onglet ou en about (coupe d'équerre, pièces raccourcies, jour extérieur signalé). Gardés dans les choix du plancher ; la 3D et les quantités suivent.
- Solidité (branche `feature/portees`, 05/11/2026) : tableau « Solidité » dans la fiche plancher — solives et poutres (ceinture, intérieures), taux de travail en flexion, cisaillement et flèche finale ≤ portée/300 (Eurocode 5 simplifié, kmod 0,8, γM 1,3, fluage compris ; plancher 0,5 + habitation 2 kN/m²) ; CLS supposé C16, KVH et sections d'origine C24 (🟠 à confirmer) ; section conseillée quand ça ne passe pas ; liste de débits masquée tant qu'une pièce est 🔴 (ADR-0002). Statut 🟡 calculé. Constat : le plancher plein (portée 3,9 m) ne passe pas avec la solive d'origine 45 × 145.
- Aménagement, étape 2 (branche `feature/mezz-ossature`, 05/11/2026) : ossature de la mezzanine (onglet Design, barre « Ossature mezzanine ») — solives parallèles à l'orientation, réparties régulièrement (entraxe 30 à 60 cm), de la poutre de rive à la paroi (lambourde sur les montants, 🟠 à vérifier : la charge passe dans le dôme) ; bord libre parallèle = solive de rive ; arc remplacé par des cordes ; poteaux aux angles libres et poteaux intermédiaires ajoutés tant que la poutre ne passe pas ; contrôles flexion / cisaillement / flèche et poteaux en compression avec flambement (🟡 calculé) ; section conseillée ; épaisseur conseillée (bouton) ; liste de débits (biais en plan contre la paroi) et panneaux ; débits masqués si 🔴. Sections de poteau KVH 80 × 80 à 120 × 120 ajoutées.
- Appui côté paroi (branche `feature/mezz-paroi`, 05/11/2026) : choix « Poutre + poteaux (indépendante du dôme) » — par défaut, la paroi ne porte rien, poteaux rentrés de 12 cm et contrôlés au sol, contreventement rappelé — ou « Lambourde sur les montants » (🟠 charge dans le dôme, non vérifiée : section et bois des montants inconnus de l'appli).
- Ossature de la mezzanine dans la 3D (branche `feature/mezz-3d`, 05/11/2026) : panneau de plancher seul, solives, poutres et poteaux dessinés sous la mezzanine ; la 3D suit les choix (sections, appui côté paroi).

**Questions ouvertes ❓**
1. Mémoriser l'ambiance choisie avec l'aménagement ?
2. Part ouvrante typique de la coupole Nomad'Om (charnière ou soulevée sur le tour) pour la proposer par défaut ?
3. Ajouter les ombres du terrain (arbres, bâtiments) ? Une ville absente de la liste : coordonnées GPS en option ?
4. Formats exacts des panneaux et longueurs de CLS chez Bourguignon Bois (OSB, multiplex, Agepan) ; classe réelle du CLS chez Bourguignon (C16 ou C24) ?
5. Aménagement, étape 3 : cloisons en CLS, puis le mobilier en multiplex. Appui sur les montants : section et bois des montants à renseigner pour vérifier la charge reprise par le dôme.
6. Temps de calcul du rendu photo acceptable sur la tablette de présentation ? Faut-il un réglage Rapide / Normal / Soigné ?
7. Rendu photo et ambiances étendus à la Quadrisphère (branche `feature/quadri-rendu`, demande de Nathan du 06/11/2026) ; reste : Nomad Vision et la forme de la Quadrisphère.
8. La coupe « voir dedans » n'est pas encore rendue en photo : à traiter ?

---

- Kumiko « disparu » (06/11/2026) : barre poussée hors de l'écran par Site et soleil et Aération ; ces deux barres sont désormais repliables, fermées par défaut, avec un résumé sur une ligne (branche `feature/quadri-rendu`).


## 9. Mode tuilage : sens de l'eau et côté DESSUS / DESSOUS des gabarits — 🛠 fait sur `feature/tuilage` (06/11/2026)
Demande de Nathan : « un mode tuilage qui donne le sens d'écoulement des eaux et quel côté du gabarit se met en haut ou en bas, de manière claire ».
- Décidé : bouton « 💧 Tuilage » dans Cover+ ; visible sur le dôme 3D, les patrons 2D (morceau, vue aplatie, pelure) et les fiches de traçage imprimées.
- Marquage : couleurs + mots. Bleu **DESSUS** = ce bord recouvre le voisin (côté A, recouvrant) ; orange **DESSOUS** = ce bord passe sous le voisin (côté B, recouvert) ; gris OURLET. Une flèche « l'eau descend » par triangle, calculée sur la pente réelle de la face.
- Contrôle d'étanchéité ajouté (test `tuilage`) : sur chaque couture d'étage, le DESSUS est le bord bas du morceau du haut (comme une tuile) ; chaque couture a un DESSUS face à un DESSOUS ; vérifié sur les deux dômes de référence, toutes les découpes.
- Vérifié le 06/11 par découpe (Moins de coutures, Moins de gabarits, Axes, Triangle par triangle, Moins de toile, base en secteurs) et par type d'ouverture de la pelure (1, 5 sur les arêtes, 5 décalées, 10, spirale, zigzag) : flèches d'eau toujours du sommet vers le bord ; une fente qui traverse un morceau (« à casser ») reçoit DESSUS du côté qui commence après la coupe, DESSOUS de l'autre.
- Constat à trancher : les coupes montantes ne recouvrent pas toutes dans le même sens de rotation (étages du haut : sens antihoraire vu du dessus ; étages du bas : sens horaire). Sans effet sur l'écoulement vertical, mais une fente alignée sur plusieurs étages change de sens de rabat en chemin.
- Questions ouvertes : faut-il aussi le sens du vent dominant pour les coupes montantes (aujourd'hui : le début d'un morceau recouvre la fin du précédent) ? Le même mode servira aux futures couvertures solides (bardeaux).

## 10. Bibliothèque de couture : fiches de coutures et patrons pour s'exercer — 🛠 16 patrons + filtre de chute sur `feature/bibliotheque-coutures` (0.9.26, 02/12/2026)
Demande de Nathan : un outil qui apprend en même temps qu'il calcule ; une section où l'on choisit un type de couture et obtient la marche à suivre de A à Z (sens des toiles, pliage, assemblage), qui s'adapte aux options de Cover+ ; et une bibliothèque de patrons, indépendante dans le programme, sur fond millimétré, pour utiliser les chutes (sac banane, petit sac à dos…).
- Décidé : onglet « Bibliothèque » séparé ; une fiche par assemblage de Cover+ (4) ; fiches **modulaires** réécrites avec les réglages ; écartement des deux aiguilles = paramètre réglable ; machine industrielle à double aiguille ; fil résistant aux UV ; toile acrylique très fine et souple ; patrons « atelier » dessinés par nous (réglables, 1:1) et fiches « web » avec lien, **sans recopier** les patrons d'autrui (droits) ; note de compatibilité sur 5 ; Nathan a validé le type de fiche le 02/12/2026 (fiche de la couture rabattue).
- Fait : voir CHANGELOG 0.9.25 (`src/textile/coutures.js`, `src/textile/patrons.js`, `src/ui/bibliotheque-ui.js`).
- Questions ouvertes ❓
  1. Étapes de la couture rabattue : la fiche de l'onglet suit la méthode « piquer sur la ligne, coucher les marges, envelopper, surpiquer » (couture rabattue classique). Elle remplace la première version rédigée dans le chat (recouvrement puis rabat sans piqûre préalable). À valider en atelier sur chutes.
  2. Les chutes de patrons à 1:1 dépassent la largeur d'une feuille A4 : faut-il un découpage du plan en pages à assembler ?
  3. Ajouter ses propres patrons à la bibliothèque (nom, dimensions, lien, note) ?
  4. Fiches suivantes : ourlet du bas, fermeture de l'anneau, angles très aigus chanfreinés (hors de cette première version).
  5. Liens du web : aujourd'hui une recherche ; coller ensuite les adresses exactes que Nathan retient.

## 11. Panneaux Cover+ : gabarit d'un groupe de triangles, matière, exemplaires, copies sur le dôme — 🛠 fait (0.9.27, 10/12/2026)
Demande de Nathan (10/12/2026) : « Créer panneau » doit permettre de sélectionner des triangles qui donnent un gabarit, choisir le nombre d'exemplaires, le **positionner sur le dôme** et dire s'il s'agit de **PVC cristal transparent** ou de **toile**. Ajout : couture à l'anglaise dans la bibliothèque de couture.
- Décidé : copies posées sur d'autres groupes de triangles de **même forme** (réponse de Nathan) ; matière toile / PVC cristal ; ◀ ▶ pour déplacer une copie ; une couture à l'anglaise ajoutée aux fiches (5 types).
- Fait : `src/fabrication/panneaux.js`, interface dans `src/app/app.js` (liste `#panelsReadout`).
- Questions ouvertes ❓
  1. Le PVC cristal remplace-t-il les triangles de la toile (trou dans la toile + cadre/bavette) ? Aujourd'hui le panneau n'est qu'un repère : la découpe de la toile et le plan de coupe ne changent pas.
  2. Fiche de fabrication par panneau (cotes du gabarit, marges toile ou soudure PVC) et export DXF/PDF.
  3. Les copies « retournées » (miroir) sont acceptées comme emplacements : à confirmer pour la toile (envers/endroit).
  4. Mémoriser les panneaux dans le projet enregistré (aujourd'hui vidés au changement de dôme).

## 12. Projet : enregistrer les paramètres sous un nom, historique de configurations, retour à l'une d'elles — 🛠 fait (0.9.31, 10/12/2026)
- Demande de Nathan (10/12/2026) : « une option enregistrer les paramètres … historique de configuration pour l'ensemble des onglets … lui donner un nom … un onglet Projet pour en sélectionner un et revenir aux paramètres de celui-ci ».
- Décidé ✅ : photo de tous les onglets (Base/Cover+, ouvertures, portes, plancher, panneaux, Quadrisphère, Design, Bibliothèque) ; historique sans écrasement ; copie automatique « Avant restauration » ; export/import .json ; stockage dans le navigateur (`nomadom.projets.v1`).
- Questions ouvertes ❓
  1. Modèles 3D importés dans Design : non gardés (poids) ; les garder dans l'export .json seulement ?
  2. Plafond de 60 configurations : suffisant ?
  3. Comparer deux configurations côte à côte (différences de réglages) ?
  4. Enregistrement automatique périodique (« brouillon ») en plus des enregistrements nommés ?

## 13. Fiches de traçage : points dans l'ordre de l'axe X — 🛠 fait (0.9.32, 10/12/2026)
- Demande de Nathan (10/12/2026) : les points des fiches se suivent par rapport à l'axe X (modification déjà demandée une fois, introuvable dans l'historique Git : probablement perdue avant le dépôt). Décidé ✅ : étapes de traçage de gauche à droite, panneaux et pièces de toile.
- Question ouverte ❓ : renuméroter aussi les repères P1, P2… par X (aujourd'hui : le contour d'abord, puis l'intérieur) ?

## 14. Panneaux : essayer un gabarit sur un rouleau (laize, lisière, marge) — 🛠 fait (0.9.34, 10/12/2026)
- Demande de Nathan (10/12/2026) : dans « Créer panneau », jouer avec laize et marge de couture pour savoir si le gabarit entre dans la laize d'un rouleau d'une autre couleur ou d'une autre matière (ex. PVC cristal).
- Décidé ✅ : essai par panneau, indépendant de Cover+, avec nom de rouleau libre ; verdict, laize minimale, marge maximale, tableau des marges ; bouton pour appliquer la marge au panneau.
- Questions ouvertes ❓
  1. Garder une liste de rouleaux réutilisables (laize et lisière du PVC cristal, de la toile bleue…) à choisir d'un clic ?
  2. Tester plusieurs panneaux ensemble sur un même rouleau (placement côte à côte, longueur de rouleau) ?
  3. Marges différentes selon les côtés (couture d'un côté, soudure de l'autre) ?

## 15. Onglet « Gabarits » (remplace « Panneaux ») : laize, marges et laize manquante par gabarit — 🛠 en cours (18/12/2026)
- Demande de Nathan (18/12/2026) : travailler gabarit par gabarit. Libellés « Panneaux » → « Gabarits » ; laize saisie en mm par gabarit (défaut = laize globale) ; marges de couture par gabarit avec exception par côté (défaut = réglages globaux) ; « laize manquante » : coupe à la largeur max sur une arête, voisines agrandies, marges recalculées, avertissements ; intégration au plan de coupe et au métrage des Étages.
- Décidé ✅ (18/12/2026) : plan en 6 étapes, une étape testable à la fois. Étape 0 faite : « Développer » garde la sélection après « Étages (par rangée) » et affiche un message quand rien n'est sélectionné. Plusieurs laizes : un plan de coupe par laize. Voisines : option A (la voisine s'élargit pour prendre la bande manquante).
- Étapes faites : 0 (retour « Développer »), 1 (libellés « Gabarit #n »), 2 (laize par gabarit), 3 (marges A/B/ourlet par gabarit, exception par côté), 4 (laize manquante : découpe, voisine, avertissements), 5 (gabarits dans le plan de coupe), 5 bis (un rouleau séparé par laize, avec son métrage ; avertissement seulement si le gabarit ne tient pas dans sa propre laize).
- Reste à faire : test navigateur du cas « réussi » de l'étape 4 ; export CSV et fiches de traçage sans les gabarits du rouleau ; défaut connu : premier clic perdu après modification de la laize globale (la liste se redessine au blur) ; vérifier visuellement la règle A/B (gabarit plus haut que la voisine).
- Questions ouvertes ❓
  1. Étape 0 : test navigateur dédié à ajouter pour le retour « Développer » ?
  2. Gabarit trop large pour une voisine elle-même trop étroite : avertissement seul, ou autre solution à décider ?

## 16. Habillage de l'interface, piste A (couleurs, formes, boutons) — 🛠 en cours (24/12/2026)
- Demande de Nathan (24/12/2026) : rendre l'interface plus belle, en s'inspirant du calculateur de Domos Chajá, sans rien perdre des fonctions ni des réglages.
- Décidé ✅ (24/12/2026) : piste A, habillage seul. Même disposition, mêmes menus et réglages ; palette crème et brun espresso, boutons en pilule, cartes arrondies et ombres légères. Aucun élément HTML ni script changé.
- Piste B (disposition façon calculateur : étapes visibles, dôme au centre, résumé fixe) : non retenue pour l'instant, à reprendre plus tard si besoin.
- Reste à faire : valider le rendu sur les autres onglets (Cover+, Design, Quadrisphère, Bibliothèque, Projet, Informations) ; vérifier les contrastes des badges de statut.
- Police : tranché (Avenir Next / Trebuchet MS, repli Segoe UI, 0.9.36).
- Questions ouvertes ❓
  1. Vérifier le rendu des autres onglets et les contrastes des badges de statut.

## 17. Onglet Design : bibliothèque d'objets et de décor extérieur (plantes, arbres, piscine, étang) — 💡 (25/12/2026)
- Demande de Nathan (25/12/2026) : dans l'onglet Design, une bibliothèque d'objets et de décor extérieur, style plantes, arbres, piscine ou étang.
- Décidé (25/12/2026) : modèles 3D (.glb), sur le même principe que l'import .glb existant de l'aménagement Design. Le lit, la chaise et la mezzanine actuels restent des blocs dessinés par le code (dimensions et couleurs), pas des fichiers 3D.
- Précisions de Nathan (25/12/2026) : le décor doit être **intégré à l'application** (dans la bibliothèque) **et** pouvoir être **importé** depuis l'ordinateur. Il doit aussi pouvoir **gérer** la bibliothèque (ajouter ou supprimer des éléments intégrés).
- Parcours voulu : 1) choisir une archive locale ; 2) la prévisualiser, choisir les extensions acceptées et sélectionner les objets à importer dans la bibliothèque ; 3) gérer la bibliothèque et supprimer des éléments.
- Décidé (25/12/2026) : conservation en **combinaison** : (a) dans le navigateur pour l'usage courant ; (b) export de la bibliothèque en `.zip` pour la sauvegarde ; (c) objets utilisés dans un projet inclus dans son fichier `.json`, pour que la visionneuse client les affiche. Formats : toutes les extensions acceptées, à l'intérieur d'une archive `.zip` (`.glb`, `.gltf` avec ses fichiers, `.obj`, `.fbx`).
- Point de vigilance : `.fbx` et `.obj` demandent chacun un lecteur supplémentaire, qui alourdit l'application. À mesurer avant de l'accepter définitivement.
- État (25/12/2026) : étapes 1 à 4 faites en version locale (archive .zip lue, aperçu avec vignettes, ajout et suppression, export de la bibliothèque en .zip, objets copiés dans l'aménagement et donc dans le .json). Reste : lecture des .obj et .fbx ; objets de base intégrés à l'application (aucun fichier fourni pour l'instant) ; test sur un vrai pack Megakit converti.
- Questions ouvertes ❓
  1. Nathan a-t-il déjà des fichiers .glb de plantes, arbres, piscine, étang, ou faut-il en chercher de libres de droits ?
  2. Faut-il ajouter les lecteurs `.obj` et `.fbx` dès le départ, ou d'abord `.glb` et `.gltf`, puis les autres après mesure du poids ?
  2. Ces objets se posent-ils sur le plan au sol, dans la vue 3D, ou les deux ?

## 18. Export de projet pour la visionneuse client du site web — 💡 (25/12/2026)
- Demande de Nathan (25/12/2026) : un export de projet qui pourra être intégré à la visionneuse client sur le site web.
- Décidé : rien pour l'instant.
- Questions ouvertes ❓
  1. Quel format attendu par la visionneuse du site : un fichier de projet à importer, ou une page autonome à intégrer ?
  2. Que doit voir le client : la vue 3D seule, le plan, le statut et les chiffres clés, ou aussi le devis ?

## 17. Design : aménager aussi l'extérieur du dôme — 🛠 vitrine faite (NOMAD-2026-011, 25/12/2026) · atelier à faire (24/12/2026)
- Fait dans la vitrine (décor seulement, sans prix ni débit) : terrasse en bois, transats, salon de jardin, brasero, jardinières, arbres, étang.
- Demande de Nathan (24/12/2026) : « dans Design je veux avoir du contenu pour aménager l'extérieur aussi », pas seulement l'intérieur.
- Questions ouvertes ❓
  1. Quels éléments : terrasse, plancher extérieur, auvent, escalier, mobilier, végétation, autre ?
  2. Pour l'atelier seulement, ou aussi pour la vitrine publique (ADR-0004) ?
  3. Simple décor (aperçu 3D), ou avec des calculs et des débits (terrasse, auvent) ?

## 18. Simulateur public inspiré de domoschaja.com — 🛠 étapes 1 et 2 faites (3D : `feature/nomad-2026-011-vitrine-3d`) sur `feature/nomad-2026-010-vitrine-prix` (NOMAD-2026-010, 24/12/2026) · prix du kit repris de nomadom.be
- Demande de Nathan (24/12/2026) : « une analyse approfondie de domoschaja.com car je veux le même simulateur ».
- Décidé : s'en inspirer pour les fonctions (ce que le visiteur choisit et voit), **sans recopier** son code, ses images ni sa marque (droits, même règle que l'idée 10). Base de départ : la vitrine (NOMAD-2026-009, ADR-0004).
- Analyse faite le 24/12/2026 (fonctions + technique) : parcours en 7 étapes (Usage, Taille, Ouvertures, Entrée, Finition, Chantier, Devis) ; Three.js 0.160 avec ombres, paysage, mobilier intérieur et extérieur, jour/nuit, vue en coupe « 7 couches », vue de l'intérieur ; prix = kit selon la taille + ouvertures × prix unitaire + entrée + finitions extérieure et intérieure, clé en main au m², transport selon la distance (carte OpenStreetMap) ; fin du parcours par un message WhatsApp pré-rempli et un lien qui rouvre la configuration.
- Décidé : la vitrine affichera un **prix estimatif** (réponse de Nathan, 24/12/2026), le devis définitif restant envoyé par e-mail.
- Questions ouvertes ❓
  1. Grille de prix Nomad'Om à fournir par Nathan : kit par taille, prix par ouverture, entrée, finitions, pose, transport.
  2. Étapes suivantes possibles : décor extérieur (idée 17), choix « kit / pose / clé en main », carte et transport, étape « Usage ».
  3. Prix du kit repris du simulateur de nomadom.be (24/12/2026) : « à partir de », au diamètre au sol, 5 à 9 m (13 450 à 22 100 € HTVA, ébène ou vert). Fenêtres PVC et entrées : à chiffrer par Nathan.
  4. Écarts entre le site et le moteur : le simulateur du site sous-estime la hauteur du 5/9 (2,80 m au lieu de 3,02 m pour 5 m au sol) ; il passe en 4V à 6,5 m au sol (la vitrine à 6 m de sphère) ; il propose un 6V (non vérifié dans le moteur). À aligner ?
  5. Le dôme « sans connecteur » (isolé, livré monté, à partir de 48 700 € HTVA) n'est pas dans la vitrine : à ajouter comme choix de produit ?
  6. Scène 3D de la vitrine (NOMAD-2026-011, 25/12/2026) : ciel, jour / nuit, paysage, vues extérieur / intérieur / coupe, aménagement intérieur (séjour, chambre, bureau, bien-être) et extérieur (terrasse, transats, salon, brasero, jardinières), animations. Écrite pour Nomad'Om (pas de copie du concurrent). Mise en ligne : `docs/vitrine-site-web.md`.
  7. Phase 2 des prix : fenêtres, entrées, couleurs, transport, montage ; comparer au concurrent (page privée d'étude des prix).
  8. Rendu refait (NOMAD-2026-012, 25/12/2026), après analyse du configurateur concurrent en captures d'écran : fond crème qui se fond dans la page, panneau flottant, titres à empattements, prix toujours visible ; toile tendue (creusée entre les barres), fenêtres à cadre noir, terrasse ronde, herbe en touffes, lavandes, oliviers ; étape Taille avec cotes sur l'ossature ; vue « par dedans » plongeante avec étiquettes ; corrigé : plancher à moitié invisible en coupe, couleur de toile fidèle à la pastille.
  9. Fait en NOMAD-2026-013 (25/12/2026, branche `feature/nomad-2026-013-vitrine-parcours`) : écran d'accueil avec la gamme des tailles ; étape « Usage » (hébergement, habitation, bureau, bien-être, salle, je ne sais pas) qui propose taille et aménagement ; pastilles de diamètre ; aménagement « Suite » (cloison, salle d'eau, kitchenette, lit) ; compteur de fenêtres −/+ ; entrées dessinées ; étape « Qui le monte ? » (kit compris, pose et clé en main à chiffrer) ; bornes lumineuses la nuit ; couleurs de toile fidèles au nuancier.
  10. Pas repris (à décider) : vue « couches de la paroi » (composition de la toile Nomad'Om à fournir), voiture pour l'échelle, mezzanine, lanterneau, profils de fenêtre noirs ou blancs.
  11. À décider par Nathan : libellés et prix du montage (« Montage par Nomad'Om », « Clé en main ») ; tailles proposées pour chaque usage (hébergement 3V 6 m, habitation 4V 7 m, bureau 3V 4,5 m, bien-être 3V 5,5 m, salle 4V 8 m).
  12. Fait en NOMAD-2026-014 (25/12/2026, branche `feature/nomad-2026-014-vitrine-modeles`) — idée de Nathan du 25/12/2026 : « vitrine intégrée dans un onglet de Nomad'Om Designer qui expose les modèles enregistrés, et reprend toutes les ouvertures et la configuration depuis Base ». Onglet **Vitrine** de l'atelier : choix des projets enregistrés (nom, description, couleur), aperçu de la vitrine dans l'onglet, publication du fichier `nomadom-vitrine.html` ; la vitrine reprend forme, ouvertures et porte (Base), portes et fenêtres du Design, meubles du Design ; modèle hors catalogue montré « sur devis, à valider en atelier ».
  12 bis. Retour de Nathan du 26/12/2026 : « partir d'un de nos modèles » doit donner les mêmes ouvertures et le même aménagement intérieur ET extérieur. Fait : branche fusionnée avec `claude/awesome-knuth-s5tam9` (bibliothèque de décor intérieur / extérieur) ; la vitrine reprend les objets de décor avec leur zone et leur modèle 3D .glb (≈ 18 Mo de .glb au plus dans le fichier du site, au-delà volume simple) ; choisir un modèle retire le décor ajouté par la vitrine (terrasse, transats…).
  12 ter. Retour de Nathan du 26/12/2026 : « Rien enregistré : mémoire du navigateur pleine » et dôme de Base absent de la vitrine. Cause : les modèles 3D des objets de décor étaient copiés dans la mémoire courte du navigateur (≈ 5 Mo) par le Design et par chaque projet. Fait : référence seule (« lib-… ») dans le carnet et la mémoire courte, modèle repris de la bibliothèque de décor ; anciens projets allégés à l'enregistrement ; onglet Vitrine : choix « Dôme en cours » sans enregistrer. Reste : un .glb importé hors bibliothèque (bouton « Modèle 3D » d'un meuble) reste copié en entier.
  12 quater. Retour de Nathan du 26/12/2026 : « la vitrine écrase les données de l'atelier », elle doit hériter de tout (Kumiko, mezzanine, ouvertures, plancher…). Décidé : moteur de l'atelier dans la vitrine, modèle fixé, couleur seule modifiable (NOMAD-2026-015, ADR-0004). Fait : rendu de l'onglet Design publié en triangles colorés, affiché par le moteur 3D de l'atelier. Reste : rendu « Photo » (lancer de rayons) dans la vitrine ; vue sur téléphone à vérifier par Nathan.
  12 quinquies. Retour de Nathan du 26/12/2026 : dans le Design, les objets importés devenaient des lits (plan et 3D) ; il veut une vraie vue 2D. Fait : modèle 3D retrouvé après une restauration, vue de dessus du .glb dans le plan (et le PDF), volume simple tant que le modèle n'est pas lu.
  12 sexies. Idée de Nathan du 26/12/2026 : « nourrir le Design avec des agencements et du mobilier comme chez Domos Chajá ». Décidé : nos propres agencements (pas de copie de leurs modèles ni de leurs rendus), avec la bibliothèque Design, qui s'adaptent au diamètre et à l'entrée. Fait : Suite (lit + bain), Studio avec cuisine, Séjour / salon, Yoga / atelier — bouton « Poser » de l'onglet Design ; meubles modifiables, objets de décor et mezzanine gardés, zone de sécurité du poêle et passage de l'entrée respectés. Puis (même jour) : « Sauvegarder l'agencement » — l'aménagement actuel rejoint la liste après les prêts à l'emploi (mémoire du navigateur), reposé tourné vers l'entrée et à la même place relative au diamètre ; objets de décor gardés par référence. Puis : la pose d'un agencement choisit ce qu'elle efface — l'intérieur, l'extérieur ou tout. Puis : les éléments des agencements (chevet, penderie, cloison, guéridon, table basse, fauteuil, étagère, rangement, tapis) sont proposés dans « Ajouter un élément ». Puis : 8 vrais meubles dans la bibliothèque Design (chevet, fauteuil, table basse, tapis, penderie, étagère, rangement, cloison), chacun avec son symbole de plan et sa forme 3D ; les agencements les utilisent. Questions ouvertes : d'autres agencements (bureau, deux lits, mezzanine meublée) ; mobilier 3D libre de droits (CC0) importé dans la bibliothèque de décor.
  13. Questions ouvertes : montrer les meubles de la mezzanine (la vitrine n'a pas encore de mezzanine) ; plusieurs entrées sur un même dôme (aujourd'hui : la première, les autres restent en toile) ; prix propre à chaque modèle (aujourd'hui : prix du kit selon la taille).
- Fait (NOMAD-2026-010) : parcours Taille → Ouvertures → Entrée → Finition → Devis ; clic sur un triangle = fenêtre PVC cristal (avertissement « à valider en atelier ») ; entrées porte d'aplomb, sas, ouverture zippée ; couleurs provisoires écru, sable, gris ; prix HTVA, fourchette ± 15 % ; grille `src/client/tarifs.js` (tout à null = « à chiffrer ») ; e-mail avec lien qui rouvre la configuration. Décisions de Nathan du 24/12/2026 : HTVA, fenêtres sans restriction de triangles.


## 19. Couverture au choix dans Base : toile ou liège projeté — 🛠 étape 1 faite (NOMAD-2026-017, 26/12/2026)
- Idée de Nathan (26/12/2026) : choisir dans les visionneuses la couverture toile ou liège projeté. Les deux n'impliquent pas les mêmes matériaux (isolation, structure). Le choix se fait dans **Base** car il influence la structure. Avec la toile, on voit les coutures du gabarit choisi dans Cover+.
- Décidé : visionneuses Base, Design et vitrine client ; liège = aspect + support (panneaux posés sur les montants, liège projeté par-dessus) ; coutures = celles du plan de découpe Cover+ (et des gabarits) ; avec le liège, aucune fiche de toile (traçage, CSV, gabarits), message clair, statut 🟠.
- Fait (étape 1) : sélecteur « Couverture » dans Base (enregistré dans le projet) ; 3D de Base, de Design et vitrine : toile avec coutures ou liège continu sur support ; le choix de couverture séparé du Design est retiré.
- Questions ouvertes : matériaux et épaisseurs réels du support (aujourd'hui hypothèse 🟠 : panneau 18 mm, liège 20 mm) ; isolation ; étanchéité du liège projeté (sous-couche ? pente mini ?) ; structure renforcée pour le poids ; liste de débit des panneaux support ; couleur de toile du client sans effet sur le liège.


## 20. Améliorations Design : mezzanine, niveaux extérieurs, plein écran — 🛠 fait (NOMAD-2026-018, 26/12/2026)
- Idée de Nathan (26/12/2026) : la mezzanine ne doit pas sortir du dôme et ses découpes doivent être ajustées ; l'ajout d'un plancher provoque une erreur de niveaux pour le décor extérieur ; améliorer l'interface, entrer et sortir d'un plein écran du plan 2D ou du rendu 3D.
- Fait : garde-corps de la mezzanine qui suit la pente du dôme (barreaux arrêtés sous la couverture) ; objets extérieurs posés sur le sol (plus bas que le plancher sur pilotis) dans l'atelier et la vitrine ; bouton ⛶ sur chaque vue dessinée (Design plan et 3D, Base, Cover+), sortie par le bouton ou Échap.
- Puis (même jour) : « le plancher aussi » — plancher de mezzanine arrêté contre la face intérieure des montants + 1 cm de jeu (nouveau réglage Base « Épaisseur des montants », 95 mm par défaut 🟠), sur toute l'épaisseur du panneau ; plan de découpe des panneaux 2,44 × 1,22 (rangées en travers des solives, joints décalés, chaque panneau numéroté et coté en mm).
- Puis : tous les groupes de réglages de toutes les fenêtres se replient d'un clic sur leur titre, comme « Bibliothèque de décor » (ouverts par défaut, état gardé dans le navigateur).
- Questions ouvertes : épaisseur réelle des montants ; réemploi des chutes de panneaux entre morceaux ; joints de bout sur solive (entraxe adapté au panneau) ; autres améliorations d'interface souhaitées.

## Fait
- ✅ 0.9.16 — Porte d'aplomb (NOMAD-2026-005, étape 1) : calcul, structure 3D, choix constructifs, raccords sans pièce volante, bibliothèque de 14 assemblages (aperçu 🟠).
- ✅ 0.9.15 — Kumiko dans le Design, aperçu (NOMAD-2026-002 moteur, NOMAD-2026-003 interface) : pose triangle par triangle dans la 3D, tableau et plan du panneau, statut 🟠.
- ✅ 0.9.14 — M1 : données sûres dans l'aménagement Design (imports .json et .glb contrôlés, texte échappé, sauvegarde illisible mise de côté).
- ✅ 0.9.13 — A10 : architecture restructurée (objet dôme unique, calculs dans des modules testés, interface < 2 000 lignes) ; Ø affiché = Ø calculé.
- ✅ 0.9.12 — Pelure « 5 fentes — suivant les gabarits (zigzag) » ; découpe « axes » gardée avec avertissement et sans document de fabrication ; ADR-0002 étanchéité avant tout.

## 2026-12-27 — Sélecteur de fenêtres avancé et vue éclatée de la couverture
- Décidé (NOMAD-2026-019, fait) : à l'étape Ouvertures de la vitrine, choix **châssis fixe** ou **ouvrant** ; le triangle survolé s'allume en rouge (présélection), un clic ajoute la fenêtre du type choisi, un clic sur une fenêtre la retire. Ouvrant dessiné avec un battant et une poignée ; gardé dans le lien de reprise et l'e-mail de devis ; supplément « sur devis » (grille `ouvrant: null`) ; avertissement étanchéité 🟠.
- Fait (NOMAD-2026-020) : **vue éclatée** des couches (couches écartées + étiquettes, curseur « Écarter », rotation), bouton dans Base et dans la vitrine (étape Couleur et abords). Couches données par Nathan (29/12/2026), de l'intérieur vers l'extérieur : finition au choix (coton · tri-pli · tri-pli + liège · argile, aussi sous la toile) · pare-vapeur · montants 95 mm + isolant 80 mm · membrane pare-pluie · lattage (lame d'air) · OSB 18 · couche d'imperméabilisation · liège projeté 20. Épaisseurs 🟠 réglables dans Base (groupe « Couches de la couverture liège ») ; finition dans le devis et le lien de reprise.
- Questions ouvertes (couches) : épaisseurs réelles du lattage, de l'imperméabilisation et des finitions ; produit d'imperméabilisation ; isolant (fibre de bois, laine, liège ?) ; prix des finitions ; finition sous toile : lame d'air entre doublure et toile (condensation).
- Questions ouvertes : prix d'un ouvrant ; type d'ouverture (à l'italienne, à projection) ; ouvrants côté atelier (Cover+, Design) ; survol sur téléphone (pas de souris : le toucher valide directement).

## 2026-12-30 — Marges du test de laize d'un gabarit
- Constat (vérification demandée par Nathan) : le « Tester laize / marge » d'un gabarit en toile mettait une marge unique sur tous les bords, alors que la fiche de traçage prend A (recouvrant), B (recouvert) et l'ourlet ; et « Appliquer cette marge au panneau » ne changeait rien pour la toile.
- Fait (NOMAD-2026-021) : verdict avec les marges réelles du gabarit (A / B / ourlet, bords réglés à part) ; tableau devenu « même marge sur tous les bords » ; bouton « Appliquer » gardé pour le PVC seul ; « Lisière » renommée « Lisière du rouleau, perdue (par côté) — pas une marge de couture ».
- Décision de Nathan (30/12/2026) : **les fenêtres en PVC cristal sont cousues dans la toile.** Fait (NOMAD-2026-022) : un gabarit PVC a les mêmes marges que la toile (A recouvrant, B recouvert, ourlet, bord par bord) ; fiche de traçage et test de laize les reprennent ; une marge unique saisie sur un ancien gabarit PVC est reprise sur A, B et l'ourlet. Questions ouvertes : pas de point, aiguille, fil et tenue du PVC au froid ; marge différente du PVC côté toile ?

