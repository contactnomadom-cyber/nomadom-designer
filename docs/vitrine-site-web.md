# Mettre la vitrine sur nomadom.be

La vitrine est **un seul fichier** : `dist/nomadom-vitrine.html` (≈ 1 Mo, ≈ 280 ko une fois compressé par le serveur).
Elle marche sans internet et sans extension WordPress : tout est dedans (moteur du dôme, scène 3D, prix).

## Fabriquer le fichier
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
