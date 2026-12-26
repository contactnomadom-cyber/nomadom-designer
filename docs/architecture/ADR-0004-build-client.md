# ADR-0004 — Build « Client » : une vitrine séparée de l'atelier

| Rubrique | Contenu |
|---|---|
| Date | 10/11/2026 |
| Statut | Accepté (fiche NOMAD-2026-009, autorisée par Nathan le 10/11/2026) — texte rédigé par Claude Code d'après la fiche, **à relire par Nathan** |
| Liens | ADR-0001 (dépôt et assemblage), ADR-0002 (priorités), décision du 30/10/2026 (jamais de découpe atelier en public) |

## Contexte
Nathan veut montrer l'appli sur nomadom.be (WordPress, OVH). Le fichier actuel `dist/nomadom-designer.html` contient toute la fabrication : toile Cover+, patrons, plans de coupe, débits. `src/app/app.js` dépend de tous ces modules : on ne peut pas « cacher » une partie, il faut ne pas l'inclure.

Analogie : l'atelier et la vitrine d'un magasin. On ne met pas l'établi et les gabarits en vitrine ; on y pose le meuble fini, et un bouton « commander ».

## Décision
1. **Deux fichiers produits par le même assembleur.** `scripts/build.mjs` accepte `--manifest <fichier>`. Sans option, rien ne change (`build/manifest.json` → `dist/nomadom-designer.html`, même empreinte sha256). Avec `build/manifest.client.json`, il produit `dist/nomadom-vitrine.html`.
2. **Le manifeste client est une liste blanche.** Il ne peut contenir que :
   - `src/core/dome-engine.js` (géométrie, déjà validée par les deux références) ;
   - `src/core/status.js` (statuts 🟢🟡🟠🔴, logique pure) ;
   - `src/client/client-app.js` (interface de la vitrine, nouvelle).
   Tout le reste est interdit, en particulier `src/app/`, `src/textile/`, `src/fabrication/`, `src/products/`, `src/geometry/unfold.js`. Un test « coffre-fort » (`tests/node/t_client_vault.test.js`) le vérifie sur le manifeste **et** sur le fichier produit.
3. **Catalogue limité aux dômes vérifiés**, réglé par Nathan :
   - 3V Kruschke 7/12 (Pentad), Ø 3,00 à 6,00 m — statut 🟢 (référence Domerama) ;
   - 4V, Ø 6,00 à 8,00 m — **Chords 1/2 (Pentad)**, statut 🟢 (longueurs et comptages Domerama). Le 4V Kruschke est 🟡 dans le moteur : il n'est pas proposé tant qu'il n'est pas vérifié.
   - Pas de 2V.
4. **Aucune donnée de fabrication en public** : ni longueurs de montants, ni patrons, ni angles. La vitrine montre le dôme en 3D, son diamètre, sa hauteur et son statut.
5. **Rendu 3D léger, sans Three.js** : dessin en perspective sur un `canvas` (faces ombrées, rotation à la souris ou au doigt). Le fichier reste petit pour le site (≈ 50 ko au lieu de 1,8 Mo).
6. **Demande de devis** : un lien `mailto:contact.nomadom@gmail.com` dont l'objet et le corps contiennent la configuration (`produit`, `frequence`, `methode`, `coupe`, `diametre`). L'adresse cible est une constante unique de `client-app.js`, pour passer plus tard à une page du site.

## Conséquences
- Le build atelier reste intact ; le contrôle complet assemble aussi la vitrine et lance le test coffre-fort.
- Ajouter un module à la vitrine demande de modifier la liste blanche du test : ce changement se voit en revue et doit être justifié.
- Une évolution du moteur se répercute automatiquement dans la vitrine (même source).
- Hors périmètre : Nomad Vision (NV1), intégration WordPress, mise en ligne.

## Amendement — NOMAD-2026-011 (25/12/2026), à valider par Nathan
Le point 5 (« rendu 3D léger, sans Three.js ») est remplacé, à la demande de Nathan (scène 3D du niveau des simulateurs concurrents) :
- la vitrine embarque **Three.js** (`vendor/three/threekit-r169.js`, bibliothèque publique sous licence MIT, déjà utilisée par l'atelier) et sa scène `src/client/scene3d.js` (ciel, jour / nuit, paysage, aménagement intérieur et extérieur, vues extérieur / intérieur / coupe) ;
- le dessin 2D reste en **secours** (appareil sans WebGL, ou `?vue=2d`) ;
- le fichier passe d'environ 50 ko à environ 1 Mo (≈ 280 ko compressé) ;
- le coffre-fort admet Three.js **par son nom exact** (liste `LIBS`) ; tout autre fichier de `vendor/` reste refusé ; la liste blanche compte 6 modules Nomad'Om : dome-engine, status, tarifs, prix, scene3d, client-app.

## Amendement — NOMAD-2026-014 (25/12/2026), à valider par Nathan
- Deux modules s'ajoutent à la liste blanche de la vitrine : `src/client/catalogue.js` (pur : forme, indices des triangles ouverts, entrée, couleur, meubles)
  et son catalogue `src/client/catalogue-vide.json` (vide à l'assemblage).
- Le catalogue n'est rempli que par l'onglet **Vitrine** de l'atelier, à partir des projets enregistrés. Le coffre-fort (`tests/node/t_client_vault.test.js`)
  contrôle que le catalogue ne contient que ces clés et aucun terme d'atelier ; l'onglet refuse un nom ou une description qui en contient.
- L'atelier embarque la page et les modules de la vitrine (≈ 155 ko) et refait le fichier de la vitrine **à l'identique octet pour octet**
  quand le catalogue est vide (tests/node/client-catalogue.test.js).

## Amendement — NOMAD-2026-015 (26/12/2026), décision de Nathan : « moteur atelier »

- Demande : la vitrine montre un modèle **tel qu'il sort de l'atelier** (Kumiko, mezzanine, ouvertures, plancher, portes, meubles).
- Décidé : l'atelier calcule le rendu 3D de l'onglet Design et n'en publie que les **triangles colorés** (13 octets par point,
  précision 2 mm, compressés) et la place des objets de décor .glb. Aucun nom, aucune cote, aucune liste de pièces.
- La vitrine reçoit le **seul moteur d'affichage** de l'atelier (`src/rendering/design3d-three.js`, exception nommée dans le
  coffre-fort, sans aucun terme de fabrication). Le constructeur de scène (`design3d.js`) et les modules de fabrication restent interdits.
- Visiteur : modèle fixé, seule la couleur de la toile change ; « Configurer un autre dôme » revient au configurateur simple.
- Limite assumée : un visiteur averti peut extraire la forme 3D visible (comme d'une photo en 3D) ; pas les plans ni les débits.

