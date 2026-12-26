# Mettre la vitrine sur nomadom.be

La vitrine est **un seul fichier** : `dist/nomadom-vitrine.html` (≈ 1 Mo, ≈ 280 ko une fois compressé par le serveur).
Elle marche sans internet et sans extension WordPress : tout est dedans (moteur du dôme, scène 3D, prix).

## Fabriquer le fichier
**Avec tes modèles (recommandé, NOMAD-2026-014)** : dans Nomad'Om Designer, onglet **Vitrine** :
1. coche les projets enregistrés (onglet Projet) à montrer ; règle leur nom affiché, une description courte et la couleur de toile ;
2. « 👁 Voir la vitrine » pour l'essayer dans l'onglet ;
3. « ⬇ Publier le fichier de la vitrine » : le navigateur enregistre `nomadom-vitrine.html`, à mettre en ligne comme ci-dessous.

La vitrine reprend de chaque projet : la forme (Base), les ouvertures tracées (une ouverture qui touche le sol devient l'entrée,
avec sa porte d'aplomb ou son sas ; les autres deviennent des fenêtres), les portes et fenêtres posées dans le Design, les meubles
du Design (pas ceux de la mezzanine), les objets de la bibliothèque de décor (intérieur et extérieur, avec leur modèle 3D .glb ;
au-delà d'environ 18 Mo de modèles, les suivants sont montrés en volume simple) et la couleur. Choisir un modèle montre son aménagement à lui,
sans le décor proposé par la vitrine. Depuis NOMAD-2026-015, le modèle est montré **avec le rendu 3D de l'onglet Design**
(Kumiko, mezzanine, plancher, portes, ouvertures, meubles) : il est fixé, le visiteur choisit seulement la couleur de la toile,
ou « Configurer un autre dôme » pour repartir du configurateur simple.
Un modèle hors du catalogue de vente (ex. 2V) s'affiche « sur devis, à valider en atelier », prix du kit « à chiffrer ».
Rien de la fabrication n'est publié ; un nom qui contient un mot d'atelier est refusé.

**Sans modèle** (vitrine seule, pour les tests) :
```bash
node scripts/build.mjs --manifest build/manifest.client.json
```

## Le mettre en ligne (une fois par version)
1. Envoyer `nomadom-vitrine.html` sur l'hébergement OVH, par exemple dans `/public_html/vitrine/`
   (gestionnaire de fichiers OVH ou FileZilla). Adresse obtenue : `https://nomadom.be/vitrine/nomadom-vitrine.html`.
   La médiathèque WordPress refuse souvent les fichiers `.html` : passer par l'hébergement.
2. Dans la page « Dômes géodésiques » (Elementor), ajouter un bloc **HTML** et coller :

```html
<iframe src="/vitrine/nomadom-vitrine.html" title="Composez votre dôme"
        style="width:100%;height:85vh;min-height:620px;border:0;border-radius:12px"
        loading="lazy" allow="fullscreen"></iframe>
```

Sur téléphone, la vue 3D passe au-dessus et les étapes en dessous : garder `height:85vh` au minimum.

## Bon à savoir
- **Lien de reprise** : il ouvre la vitrine seule (pas la page WordPress) avec la même configuration.
- **Appareils sans 3D** : la vitrine affiche d'elle-même le dessin simplifié. On peut le forcer avec `?vue=2d` à la fin de l'adresse.
- **Prix** : `src/client/tarifs.js`, puis refaire le fichier et le renvoyer sur l'hébergement.
- **Aucune donnée de fabrication** dans ce fichier : le test « coffre-fort » le vérifie à chaque contrôle (ADR-0004).
