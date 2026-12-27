// ---------------------------------------------------------
// tarifs.js — Grille de prix de la vitrine (NOMAD-2026-010)
// SEUL FICHIER À MODIFIER POUR CHANGER LES PRIX. Aucun calcul ici.
//  - montants en euros, HORS TVA (décision de Nathan du 24/12/2026) ;
//  - null = « à chiffrer » : le poste s'affiche sans montant et n'entre pas dans le total ;
//  - aucun prix inventé : les prix viennent de nomadom.be (24/12/2026), le reste est à chiffrer.
// Après modification : node scripts/build.mjs --manifest build/manifest.client.json
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const Tarifs = {
    affichage: 'HTVA',        // prix affichés hors TVA
    marge: 0.15,              // utilisé seulement avec presentation 'fourchette' : total ± 15 %

    // présentation du total : 'a-partir-de' (comme nomadom.be) ou 'fourchette' (total ± marge)
    presentation: 'a-partir-de',
    arrondi: 50,              // total arrondi à 50 € (comme le simulateur de nomadom.be)

    // kit du dôme « avec connecteurs » (ossature et toile, coloris ébène ou vert) :
    // [diamètre AU SOL (m), prix « à partir de » (€ HTVA)], entre deux diamètres interpolé en ligne droite.
    // Source : simulateur de la page https://nomadom.be/domes-geodesiques/ (relevé le 24/12/2026).
    // Hors 5 à 9 m au sol : « sur devis » (à chiffrer), comme sur le site.
    kitDiametre: 'sol',
    kit: {
      '3V': [[5, 13450], [6, 14550], [7, 16700], [8, 18600], [9, 22100]],
      '4V': [[5, 13450], [6, 14550], [7, 16700], [8, 18600], [9, 22100]]
    },

    // prix d'un triangle de toile remplacé par une fenêtre en PVC cristal (€ par triangle)
    fenetre: null,
    // supplément d'une fenêtre ouvrante par rapport à un châssis fixe (€ par fenêtre) ; null = sur devis
    ouvrant: null,

    // entrées proposées (réponse de Nathan du 24/12/2026)
    entrees: [
      { id: 'aplomb', label: 'Porte d\'aplomb', detail: 'porte verticale en bois', prix: null },
      { id: 'sas',    label: 'Sas d\'entrée',   detail: 'entrée prolongée en tunnel', prix: null },
      { id: 'zip',    label: 'Ouverture zippée', detail: 'porte souple en toile, fermeture éclair', prix: null }
    ],

    // qui monte le dôme (NOMAD-2026-013) : libellés et prix À CONFIRMER par Nathan.
    // 'kit' = prix du kit seul (0 € en plus) ; les deux autres sont à chiffrer.
    montage: [
      { id: 'kit',  label: 'Je le monte moi-même', detail: 'kit livré, à monter avec vos proches', prix: 0 },
      { id: 'pose', label: 'Montage par Nomad\'Om', detail: 'nous montons le dôme chez vous', prix: null },
      { id: 'cle',  label: 'Clé en main',          detail: 'plateau, montage et finitions sur devis', prix: null }
    ],

    // couleurs de toile : les prix « à partir de » de nomadom.be s'entendent en ébène ou vert (nuancier Dickson),
    // donc supplément 0 pour ces deux-là ; écru, sable, gris (choix de Nathan du 24/12/2026) : supplément à chiffrer.
    // Teintes (hex) PROVISOIRES, à confirmer avec le nuancier Dickson.
    couleurs: [
      { id: 'ebene', label: 'Ébène', hex: '#3b3632', supplement: 0 },
      { id: 'vert',  label: 'Vert',  hex: '#55684c', supplement: 0 },
      { id: 'ecru',  label: 'Écru',  hex: '#ece4d0', supplement: null },
      { id: 'sable', label: 'Sable', hex: '#d9c39a', supplement: null },
      { id: 'gris',  label: 'Gris',  hex: '#a9aaa6', supplement: null }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Tarifs;
  else global.Tarifs = Tarifs;
})(typeof window !== 'undefined' ? window : globalThis);
