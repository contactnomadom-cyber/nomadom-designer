// ---------------------------------------------------------
// tarifs.js — Grille de prix de la vitrine (NOMAD-2026-010)
// SEUL FICHIER À MODIFIER POUR CHANGER LES PRIX. Aucun calcul ici.
//  - montants en euros, HORS TVA (décision de Nathan du 24/12/2026) ;
//  - null = « à chiffrer » : le poste s'affiche sans montant et n'entre pas dans le total ;
//  - aucun prix n'a été inventé : tout est à remplir par Nathan.
// Après modification : node scripts/build.mjs --manifest build/manifest.client.json
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const Tarifs = {
    affichage: 'HTVA',        // prix affichés hors TVA
    marge: 0.15,              // fourchette affichée : total ± 15 % (à confirmer par Nathan)

    // kit du dôme : [diamètre de la sphère (m), prix (€)] ; entre deux diamètres,
    // le prix est interpolé en ligne droite. Un point à null rend le kit « à chiffrer » autour de lui.
    kit: {
      '3V': [[3, null], [4, null], [5, null], [6, null]],
      '4V': [[6, null], [7, null], [8, null]]
    },

    // prix d'un triangle de toile remplacé par une fenêtre en PVC cristal (€ par triangle)
    fenetre: null,

    // entrées proposées (réponse de Nathan du 24/12/2026)
    entrees: [
      { id: 'aplomb', label: 'Porte d\'aplomb', detail: 'porte verticale en bois', prix: null },
      { id: 'sas',    label: 'Sas d\'entrée',   detail: 'entrée prolongée en tunnel', prix: null },
      { id: 'zip',    label: 'Ouverture zippée', detail: 'porte souple en toile, fermeture éclair', prix: null }
    ],

    // couleurs de toile : teintes PROVISOIRES, à confirmer avec le fournisseur ;
    // supplement = surcoût éventuel de la couleur (€), null = à chiffrer
    couleurs: [
      { id: 'ecru',  label: 'Écru',  hex: '#ece4d0', supplement: null },
      { id: 'sable', label: 'Sable', hex: '#d9c39a', supplement: null },
      { id: 'gris',  label: 'Gris',  hex: '#a9aaa6', supplement: null }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Tarifs;
  else global.Tarifs = Tarifs;
})(typeof window !== 'undefined' ? window : globalThis);
