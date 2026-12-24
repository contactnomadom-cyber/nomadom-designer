// ---------------------------------------------------------
// patrons.js — Bibliothèque de patrons pour s'exercer avec les chutes (NOMAD-2026-010).
// Données pures + schémas SVG, sans DOM, testées sous Node (tests/node/bibliotheque.test.js).
//
// Image : une étagère de moules à gâteau. Deux rayons :
//  - « Atelier » : patrons dessinés par nous, réglables (tu changes la taille, le patron se
//    redessine) et tracés à l'échelle 1:1 sur un fond millimétré, pour tracer ou imprimer.
//  - « Web » : fiches qui décrivent un patron publié par un autre auteur (niveau, dimensions,
//    note de compatibilité) avec un lien de recherche. Le patron lui-même n'est JAMAIS recopié :
//    il appartient à son auteur.
//
// Note de compatibilité (1 à 5) pour une toile ACRYLIQUE FINE ET SOUPLE, calculée à partir de
// ce que le patron exige (tenue de forme, charge, courbes serrées, thermocollant). Statut 🟠 :
// estimation didactique, à confirmer en essayant sur chutes.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const num = (v, d, lo, hi) => { let x = Number(v); if (!isFinite(x)) x = d; return Math.min(hi, Math.max(lo, x)); };

  // ---------- note de compatibilité ----------
  // needs = { body: 'souple'|'moyen'|'rigide', load: 'leger'|'moyen'|'lourd',
  //           curves: 'aucune'|'douces'|'serrees', interfacing: bool }
  function compat(needs) {
    const n = needs || {};
    let score = 5; const reasons = [], tips = [];
    if (n.body === 'rigide') { score -= 2; reasons.push('le patron demande un tissu qui tient sa forme tout seul'); tips.push('doubler ou renforcer avec une toile plus épaisse ou une mousse'); }
    else if (n.body === 'moyen') { score -= 1; reasons.push('il faut un peu de tenue de forme'); tips.push('doubler avec la même toile : deux couches donnent déjà du corps'); }
    if (n.load === 'lourd') { score -= 2; reasons.push('il porte une charge importante'); tips.push('renforcer les attaches de sangles (carré piqué en croix) et choisir un fil épais'); }
    else if (n.load === 'moyen') { score -= 1; reasons.push('charge moyenne sur les anses'); tips.push('renforcer les points d\'attache par un carré piqué en croix'); }
    if (n.curves === 'serrees') { score -= 1; reasons.push('courbes serrées : le tissu souple se plisse'); tips.push('crans réguliers dans la marge et points plus courts dans les courbes'); }
    if (n.interfacing) { score -= 1; reasons.push('thermocollant demandé : il accroche mal sur une acrylique et craint la chaleur du fer'); tips.push('remplacer le thermocollant par une couche de toile cousue'); }
    score = Math.max(1, score);
    const level = score >= 4 ? 'adapté' : (score >= 3 ? 'précautions' : 'déconseillé');
    return { score, level, reasons, tips, status: '🟠' };
  }

  // ---------- formes ----------
  // rectangle à coins arrondis (r = 0 : rectangle), points en mm, origine en haut à gauche
  // flatTop : les deux coins du haut restent droits (là où se pose la fermeture)
  function roundedRect(x, y, w, h, r, flatTop) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (r === 0) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const pts = [], seg = 10;
    const arc = (cx, cy, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + (Math.PI / 2) * (i / seg); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    if (flatTop) pts.push([x + w, y]); else arc(x + w - r, y + r, -Math.PI / 2);   // haut droit
    arc(x + w - r, y + h - r, 0);               // bas droit
    arc(x + r, y + h - r, Math.PI / 2);         // bas gauche
    if (flatTop) pts.push([x, y]); else arc(x + r, y + r, Math.PI);                // haut gauche
    return pts;
  }
  // une pièce : dimensions NETTES (w × h, r) ; le contour de coupe ajoute la marge sa de chaque côté
  function piece(id, name, qty, w, h, r, sa, how, flatTop) {
    return { id, name, qty, w, h, r, sa, how: how || '',
      cutW: w + 2 * sa, cutH: h + 2 * sa,
      cut: roundedRect(0, 0, w + 2 * sa, h + 2 * sa, r > 0 ? r + sa : 0, flatTop),
      seam: roundedRect(sa, sa, w, h, r, flatTop) };
  }

  // ---------- patrons de l'atelier ----------
  const WORKSHOP = {
    pochon: {
      cat: 'sac',
      name: 'Pochon à cordon', level: 1,
      analogy: 'Un sac de billes : un tube fermé en bas, et un cordon qui le ferme en haut en fronçant le tissu, comme une bourse.',
      needs: { body: 'souple', load: 'leger', curves: 'aucune', interfacing: false },
      goal: 'S\'exercer à la couture rabattue sur les deux côtés, avec une pièce droite et sans courbe.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 200, min: 80, max: 450 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 260, min: 100, max: 500 },
        { key: 'T', label: 'Hauteur du tunnel (mm)', def: 25, min: 12, max: 50 }
      ],
      build(p, sa) {
        return { pieces: [piece('corps', 'Face (avant et arrière)', 2, p.W, p.H + 2 * p.T, 0, sa, 'les marges latérales et du bas sont cousues, le haut est ourlé en tunnel')],
          extras: ['Cordon : environ ' + Math.round(2 * p.W + 200) + ' mm de long (2 × largeur + 200 mm pour les nœuds).'] };
      },
      steps: ['Ourler le haut de chaque face : replier de ' + '{T}' + ' mm deux fois pour former le tunnel, surpiquer près du bord.',
        'Superposer les deux faces endroit contre endroit, coudre les côtés et le bas, en laissant le tunnel ouvert de chaque côté (arrêter la couture sous le tunnel).',
        'Pour t\'exercer : refaire les côtés en couture rabattue (voir la fiche dans l\'onglet Coutures).',
        'Retourner, passer le cordon dans le tunnel avec une épingle de sûreté, nouer les extrémités.']
    },
    trousse: {
      cat: 'pochette',
      name: 'Trousse à fermeture éclair', level: 2,
      analogy: 'Deux feuilles de papier collées sur trois côtés, le quatrième ferme avec une fermeture, comme une enveloppe qui se rouvre.',
      needs: { body: 'moyen', load: 'leger', curves: 'aucune', interfacing: false },
      goal: 'Poser une fermeture éclair sur une toile fine, sans que le tissu ne ondule.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 200, min: 100, max: 400 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 120, min: 60, max: 300 }
      ],
      build(p, sa) {
        return { pieces: [piece('face', 'Face (avant et arrière)', 2, p.W, p.H, 0, sa, 'coudre la fermeture sur le bord du haut de chaque face')],
          extras: ['Fermeture éclair : ' + p.W + ' mm de longueur utile (une plus longue se raccourcit).', 'Pour donner du corps : doubler chaque face avec une deuxième couche de la même toile (4 pièces au lieu de 2).'] };
      },
      steps: ['Poser la fermeture endroit contre endroit sur le bord du haut de la face avant, piquer à ' + '{sa}' + ' mm du bord.',
        'Faire de même avec la face arrière de l\'autre côté de la fermeture.',
        'Ouvrir la fermeture aux deux tiers (indispensable pour retourner l\'ouvrage).',
        'Superposer les faces endroit contre endroit, coudre les trois côtés restants.',
        'Cranter les coins, retourner par la fermeture.']
    },
    cabas: {
      cat: 'sac',
      name: 'Cabas (sac fourre-tout)', level: 2,
      analogy: 'Une boîte à chaussures en tissu : deux grandes faces, un fond et deux anses pour la porter.',
      needs: { body: 'moyen', load: 'moyen', curves: 'aucune', interfacing: false },
      goal: 'Mettre en pratique la couture rabattue sur de plus grandes longueurs et renforcer des anses.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 380, min: 200, max: 500 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 340, min: 200, max: 500 },
        { key: 'L', label: 'Longueur des anses (mm)', def: 600, min: 300, max: 900 },
        { key: 'K', label: 'Largeur finie des anses (mm)', def: 30, min: 20, max: 50 }
      ],
      build(p, sa) {
        return { pieces: [piece('face', 'Face (avant et arrière)', 2, p.W, p.H, 0, sa, 'ourlet du haut de 30 mm déjà compris dans la hauteur'),
          piece('anse', 'Anse', 2, p.K * 3, p.L, 0, 0, 'bande pliée en trois dans la longueur, puis surpiquée des deux côtés')],
          extras: ['Chaque anse : bande de ' + p.K * 3 + ' mm de large pliée en trois (' + p.K + ' mm finis).', 'Les attaches d\'anse sont les points faibles : renforcer par un carré piqué en croix (' + p.K + ' × ' + p.K + ' mm).'] };
      },
      steps: ['Préparer les anses : plier en trois, surpiquer les deux bords.',
        'Poser les anses sur le haut de chaque face, renforcer l\'attache en croix.',
        'Ourler le haut des faces.',
        'Coudre les faces endroit contre endroit sur les côtés et le bas (rabattue pour s\'exercer).',
        'Retourner.']
    },
    banane: {
      cat: 'sac',
      name: 'Sac banane', level: 3,
      analogy: 'Un gros croissant de tissu : deux faces arrondies en bas, reliées par une bande souple sur les côtés et le fond.',
      needs: { body: 'moyen', load: 'leger', curves: 'douces', interfacing: false },
      goal: 'Travailler les courbes et la pose d\'une bande de gousset sur une toile fine.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 260, min: 160, max: 380 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 130, min: 90, max: 220 },
        { key: 'R', label: 'Rayon des coins du bas (mm)', def: 45, min: 20, max: 80 },
        { key: 'G', label: 'Épaisseur du gousset (mm)', def: 40, min: 20, max: 90 }
      ],
      build(p, sa) {
        const r = Math.min(p.R, p.W / 2 - 1, p.H - 1);
        const gl = (p.W - 2 * r) + 2 * (p.H - r) + Math.PI * r; // fond + deux côtés + deux quarts de cercle (π r)
        return { pieces: [piece('face', 'Face (avant et arrière)', 2, p.W, p.H, r, sa, 'bord du haut droit, deux coins arrondis en bas', true),
          piece('gousset', 'Bande de gousset', 1, Math.round(gl), p.G, 0, sa, 'se coud tout autour des faces (côtés et fond)')],
          extras: ['Longueur de la bande de gousset : ' + Math.round(gl) + ' mm (calculée avec les coins arrondis).', 'Fermeture éclair : ' + p.W + ' mm, posée sur le bord du haut. Ceinture : sangle de ' + 1100 + ' mm environ, ou une bande cousue.'] };
      },
      steps: ['Poser la fermeture éclair sur le haut de chaque face (voir la trousse).',
        'Coudre la bande de gousset autour de la face avant, en cranter la marge dans les courbes.',
        'Coudre la face arrière de l\'autre côté de la bande.',
        'Retourner par la fermeture éclair, poser la ceinture.']
    },
    pochette: {
      cat: 'pochette', name: 'Pochette à rabat', level: 1,
      analogy: 'Une enveloppe en tissu : une feuille pliée en deux, cousue sur les côtés, fermée par un rabat.',
      needs: { body: 'souple', load: 'leger', curves: 'aucune', interfacing: false },
      goal: 'Premier ouvrage : coutures droites sur les côtés (bon terrain pour la couture rabattue), un seul pli.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 220, min: 120, max: 400 },
        { key: 'H', label: 'Hauteur de la poche (mm)', def: 150, min: 80, max: 300 },
        { key: 'F', label: 'Hauteur du rabat (mm)', def: 70, min: 40, max: 120 }
      ],
      build(p, sa) {
        return { pieces: [piece('corps', 'Corps (plié en deux)', 1, p.W, 2 * p.H, 0, sa, 'se plie au milieu : le pli est le fond de la poche'),
          piece('rabat', 'Rabat', 1, p.W, p.F, Math.min(30, p.F / 2), sa, 'bord du haut droit (côté couture), deux coins arrondis en bas', true)],
          extras: ['Fermeture : bouton-pression, bande auto-agrippante, ou un bouton avec une ganse.'] };
      },
      steps: ['Plier le corps en deux, endroit contre endroit, le pli en bas.',
        'Coudre les deux côtés (couture rabattue pour s\'exercer), retourner.',
        'Coudre le rabat endroit contre endroit sur trois côtés, retourner, surpiquer le contour.',
        'Poser le rabat sur l\'arrière de la poche, bord droit contre bord droit, à {sa} mm du haut, surpiquer.',
        'Poser la fermeture sous le rabat.']
    },
    'sac-a-dos': {
      cat: 'sac', name: 'Petit sac à dos', level: 4,
      analogy: 'Un sac banane qui se tient debout : deux faces, une bande qui fait le tour, un rabat qui couvre l\'ouverture et deux bretelles.',
      needs: { body: 'moyen', load: 'moyen', curves: 'douces', interfacing: false },
      goal: 'Assembler un volume complet : faces, gousset, rabat, poche et bretelles renforcées.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 260, min: 180, max: 360 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 380, min: 250, max: 500 },
        { key: 'G', label: 'Épaisseur du gousset (mm)', def: 100, min: 60, max: 160 },
        { key: 'R', label: 'Rayon des coins du bas (mm)', def: 60, min: 20, max: 110 },
        { key: 'K', label: 'Largeur finie des bretelles (mm)', def: 45, min: 30, max: 60 },
        { key: 'L', label: 'Longueur des bretelles (mm)', def: 650, min: 450, max: 900 }
      ],
      build(p, sa) {
        const r = Math.min(p.R, p.W / 2 - 1, p.H - 1);
        const gl = Math.round((p.W - 2 * r) + 2 * (p.H - r) + Math.PI * r);
        return { pieces: [piece('face', 'Face (avant et arrière)', 2, p.W, p.H, r, sa, 'haut droit, deux coins arrondis en bas', true),
          piece('gousset', 'Bande de gousset', 1, gl, p.G, 0, sa, 'fait le tour des côtés et du fond'),
          piece('rabat', 'Rabat', 1, p.W, Math.round(p.H * 0.45), Math.min(60, p.W / 2), sa, 'bord du haut droit, coins du bas arrondis', true),
          piece('poche', 'Poche avant', 1, Math.round(p.W * 0.8), Math.round(p.H * 0.4), 20, sa, 'ourlet du haut déjà compris dans la hauteur', true),
          piece('bretelle', 'Bretelle', 2, 2 * p.K, p.L, 0, 0, 'pliée en deux dans la longueur, endroit contre endroit, coudre le long côté, retourner')],
          extras: ['Bande de gousset : ' + gl + ' mm (calculée avec les coins arrondis).', 'Prévoir 2 boucles de réglage de ' + p.K + ' mm et 2 anneaux ; carré de renfort piqué en croix à chaque attache de bretelle.', 'Avec une toile fine : doubler les faces et le fond avec une deuxième couche, sinon le sac s\'affaisse.'] };
      },
      steps: ['Ourler le haut de la poche avant, la poser et la surpiquer sur la face avant, à égale distance des côtés.',
        'Coudre les bretelles : plier en deux, coudre le long côté, retourner, surpiquer. Les renforcer à leurs attaches.',
        'Coudre le rabat sur le haut de la face arrière.',
        'Coudre la bande de gousset autour de la face avant, en cranter la marge dans les courbes.',
        'Coudre la face arrière de l\'autre côté de la bande. Poser les bretelles au bas du dos et au sommet.',
        'Retourner, poser le système de fermeture sous le rabat.']
    },
    seau: {
      cat: 'sac', name: 'Sac seau à cordon', level: 2,
      analogy: 'Un seau en tissu : un disque pour le fond, un grand rectangle enroulé pour la paroi, un cordon pour fermer.',
      needs: { body: 'souple', load: 'leger', curves: 'douces', interfacing: false },
      goal: 'Coudre un fond rond sur une paroi droite : le geste de base de tous les volumes arrondis.',
      params: [
        { key: 'D', label: 'Diamètre du fond (mm)', def: 200, min: 120, max: 320 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 240, min: 120, max: 400 },
        { key: 'T', label: 'Hauteur du tunnel (mm)', def: 30, min: 15, max: 50 }
      ],
      build(p, sa) {
        const cir = Math.round(Math.PI * p.D);
        return { pieces: [piece('fond', 'Fond (disque)', 1, p.D, p.D, p.D / 2, sa, 'repérer quatre points (haut, bas, gauche, droite) pour l\'assembler'),
          piece('paroi', 'Paroi (rectangle)', 1, cir, p.H + p.T, 0, sa, 'longueur = π × diamètre = ' + cir + ' mm ; une seule couture verticale')],
          extras: ['Cordon : environ ' + Math.round(Math.PI * p.D + 300) + ' mm.', 'Repérer 4 points égaux sur le fond et sur le bas de la paroi : on les fait coïncider avant de piquer.'] };
      },
      steps: ['Coudre la paroi en tube : bord contre bord, couture verticale (rabattue pour s\'exercer).',
        'Ourler le haut en tunnel de {T} mm, laisser deux ouvertures pour le cordon.',
        'Repérer quatre points sur le fond et quatre sur le bas du tube, les faire coïncider.',
        'Coudre le fond sur le tube, paroi dessus, en cranter la marge tous les 20 mm.',
        'Retourner, passer le cordon.']
    },
    baguette: {
      cat: 'rangement', name: 'Sac long à cordon (baguette, piquets)', level: 1,
      analogy: 'Un étui à parapluie : un long tube fermé en bas, serré en haut par un cordon.',
      needs: { body: 'souple', load: 'moyen', curves: 'aucune', interfacing: false },
      goal: 'Longues coutures droites régulières ; utile pour ranger piquets, tubes ou une baguette de pain.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 130, min: 80, max: 220 },
        { key: 'H', label: 'Longueur finie (mm)', def: 600, min: 300, max: 900 },
        { key: 'T', label: 'Hauteur du tunnel (mm)', def: 30, min: 15, max: 50 }
      ],
      build(p, sa) {
        return { pieces: [piece('corps', 'Face (avant et arrière)', 2, p.W, p.H + p.T, 0, sa, 'tunnel en haut, bas fermé par couture')],
          extras: ['Cordon : environ ' + Math.round(2 * p.W + 200) + ' mm.', 'Charge au bout : renforcer le fond d\'une deuxième couche si tu y mets des piquets pointus.'] };
      },
      steps: ['Ourler le haut de chaque face en tunnel de {T} mm.',
        'Coudre les deux faces endroit contre endroit sur les côtés et le bas, en laissant libre le tunnel.',
        'Cranter les angles du bas, surfiler les marges ({sa} mm) si la toile s\'effiloche.',
        'Retourner, passer le cordon dans le tunnel et nouer les deux bouts.']
    },
    etui: {
      cat: 'pochette', name: 'Étui à lunettes', level: 2,
      analogy: 'Un gant pour lunettes : deux pochettes jumelles, l\'une glissée dans l\'autre, qui protègent les verres.',
      needs: { body: 'moyen', load: 'leger', curves: 'douces', interfacing: false },
      goal: 'Travailler une petite pièce arrondie doublée : précision des courbes et retournement.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 90, min: 70, max: 130 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 180, min: 140, max: 230 },
        { key: 'R', label: 'Rayon des coins du bas (mm)', def: 35, min: 10, max: 45 }
      ],
      build(p, sa) {
        const r = Math.min(p.R, p.W / 2);
        return { pieces: [piece('face', 'Face extérieure', 2, p.W, p.H, r, sa, 'haut droit, coins du bas arrondis', true),
          piece('doublure', 'Doublure', 2, p.W, p.H, r, sa, 'même forme que la face', true)],
          extras: ['Pour protéger les verres, ajouter entre face et doublure une couche de molleton ou de feutre.'] };
      },
      steps: ['Coudre les deux faces extérieures endroit contre endroit sur les côtés et le bas, cranter les courbes.',
        'Faire de même avec la doublure, en laissant 60 mm ouverts dans le bas.',
        'Glisser la poche extérieure dans la doublure, endroit contre endroit, coudre le tour du haut.',
        'Retourner par l\'ouverture, fermer à la main ou à la machine, rentrer la doublure.']
    },
    monnaie: {
      cat: 'pochette', name: 'Porte-monnaie rond à fermeture', level: 2,
      analogy: 'Deux galettes cousues bord à bord, qui s\'ouvrent comme une coquille grâce à la fermeture.',
      needs: { body: 'moyen', load: 'leger', curves: 'serrees', interfacing: false },
      goal: 'Poser une fermeture éclair sur un contour courbe : le test des courbes serrées.',
      params: [
        { key: 'D', label: 'Diamètre fini (mm)', def: 110, min: 80, max: 160 }
      ],
      build(p, sa) {
        return { pieces: [piece('disque', 'Disque extérieur', 2, p.D, p.D, p.D / 2, sa, 'deux disques identiques'),
          piece('doublure', 'Doublure', 2, p.D, p.D, p.D / 2, sa, 'deux disques identiques')],
          extras: ['Fermeture éclair de ' + Math.round(p.D * 0.9) + ' mm, à poser sur la moitié du contour.', 'Cranter régulièrement la marge pour que la courbe épouse la fermeture.'] };
      },
      steps: ['Poser la fermeture sur la moitié du contour du premier disque, endroit contre endroit, avec la doublure par-dessus : coudre.',
        'Faire de même avec le second disque de l\'autre côté de la fermeture.',
        'Ouvrir la fermeture aux deux tiers.',
        'Coudre tout le contour restant, cranter les courbes, retourner par la fermeture.']
    },
    housse: {
      cat: 'maison', name: 'Housse de coussin à recouvrement', level: 1,
      analogy: 'Une taie d\'oreiller sans fermeture : le dos est en deux morceaux qui se chevauchent, comme deux volets de porte.',
      needs: { body: 'souple', load: 'leger', curves: 'aucune', interfacing: false },
      goal: 'Un grand carré : s\'exercer à la droiture des coutures et au recouvrement.',
      params: [
        { key: 'S', label: 'Côté du coussin (mm)', def: 400, min: 250, max: 600 },
        { key: 'O', label: 'Recouvrement du dos (mm)', def: 100, min: 60, max: 160 }
      ],
      build(p, sa) {
        const back = Math.round(p.S / 2 + p.O / 2 + 40);
        return { pieces: [piece('face', 'Face', 1, p.S, p.S, 0, sa, 'carré'),
          piece('dos', 'Dos (deux morceaux)', 2, p.S, back, 0, sa, 'le bord du milieu comprend 40 mm d\'ourlet (replié deux fois)')],
          extras: ['Chaque morceau du dos mesure ' + back + ' mm : demi-coussin + moitié du recouvrement + ourlet de 40 mm.'] };
      },
      steps: ['Ourler le bord du milieu de chaque morceau du dos (replier 20 mm deux fois), surpiquer.',
        'Poser la face à plat, endroit vers le haut.',
        'Poser les deux dos dessus, endroit contre endroit, ourlets au centre, qui se chevauchent de {O} mm.',
        'Coudre le tour complet, cranter les coins, retourner.']
    },
    panier: {
      cat: 'rangement', name: 'Panier / boîte en tissu', level: 2,
      analogy: 'Une boîte à chaussures : un fond plat, une bande qui l\'entoure.',
      needs: { body: 'rigide', load: 'leger', curves: 'aucune', interfacing: false },
      goal: 'Assembler un fond rectangulaire et une bande : coins à angle droit bien nets.',
      params: [
        { key: 'L', label: 'Longueur du fond (mm)', def: 250, min: 120, max: 400 },
        { key: 'l', label: 'Largeur du fond (mm)', def: 180, min: 100, max: 300 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 150, min: 80, max: 300 }
      ],
      build(p, sa) {
        const per = 2 * (p.L + p.l);
        return { pieces: [piece('fond', 'Fond', 1, p.L, p.l, 0, sa, 'rectangle'),
          piece('bande', 'Bande (tour)', 1, per, p.H, 0, sa, 'longueur = périmètre du fond = ' + per + ' mm')],
          extras: ['Avec une toile fine souple : doubler fond et bande avec une deuxième couche, ou coudre de la sangle plate le long du haut pour que la boîte tienne.'] };
      },
      steps: ['Fermer la bande en anneau par une couture verticale.',
        'Marquer les quatre coins du fond et de la bande aux repères d\'angle.',
        'Coudre la bande sur le fond, en pivotant dans chaque coin (aiguille piquée, pied levé).',
        'Retourner, replier le haut sur 30 mm vers l\'intérieur, surpiquer.']
    },
    rouleau: {
      cat: 'atelier', name: 'Rouleau à outils', level: 2,
      analogy: 'Un trousseau de pinceaux roulé : une feuille avec des poches en rangées, qu\'on enroule et qu\'on ficelle.',
      needs: { body: 'moyen', load: 'moyen', curves: 'aucune', interfacing: false },
      goal: 'Piqués réguliers pour former des poches : s\'entraîner à la précision de la couture droite.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 400, min: 250, max: 600 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 280, min: 150, max: 400 },
        { key: 'N', label: 'Nombre de poches', def: 4, min: 2, max: 8, step: 1 }
      ],
      build(p, sa) {
        const n = Math.max(2, Math.round(p.N));
        return { pieces: [piece('fond', 'Fond', 1, p.W, p.H, 0, sa, 'toile de base du rouleau'),
          piece('poche', 'Panneau de poches', 1, p.W, Math.round(p.H / 2), 0, sa, 'se pose à moitié de hauteur, piqué en lignes verticales'),
          piece('laniere', 'Lanière', 1, 30, 600, 0, sa, 'à plier en trois dans la longueur')],
          extras: ['Écart entre les piqûres verticales : ' + Math.round(p.W / n) + ' mm (' + n + ' poches).'] };
      },
      steps: ['Ourler le haut du panneau de poches.',
        'Le poser sur le fond, bords du bas alignés, surpiquer le bas.',
        'Tracer les lignes verticales pour {N} compartiments, piquer de bas en haut avec un point d\'arrêt en haut.',
        'Coudre la lanière au milieu d\'un côté, border le contour, rouler et ficeler.']
    },
    ceinture: {
      cat: 'atelier', name: 'Poche à ceinture', level: 3,
      analogy: 'Une poche de tablier de menuisier : un fond, une poche devant, un passant derrière pour la ceinture.',
      needs: { body: 'moyen', load: 'moyen', curves: 'aucune', interfacing: false },
      goal: 'Poser un passant solide et renforcer les points de tension de la poche.',
      params: [
        { key: 'W', label: 'Largeur finie (mm)', def: 220, min: 150, max: 300 },
        { key: 'H', label: 'Hauteur finie (mm)', def: 260, min: 160, max: 350 },
        { key: 'B', label: 'Largeur de la ceinture (mm)', def: 50, min: 30, max: 80 }
      ],
      build(p, sa) {
        return { pieces: [piece('dos', 'Dos', 1, p.W, p.H, 0, sa, 'la pièce qui touche le corps'),
          piece('poche', 'Poche avant', 1, p.W, Math.round(p.H * 0.6), 0, sa, 'haut ourlé, soufflet de 20 mm de chaque côté'),
          piece('passant', 'Passant de ceinture', 1, p.B + 30, Math.round(p.H * 0.8), 0, sa, 'se replie en double : largeur ceinture + 30 mm')],
          extras: ['Renforcer le haut des côtés de la poche d\'un point d\'arrêt en carré de 15 × 15 mm.'] };
      },
      steps: ['Ourler le haut de la poche avant.',
        'Faire un pli de soufflet de 20 mm de chaque côté, le tenir en place.',
        'Poser la poche sur le dos, côtés et bas alignés, coudre le tour (couture rabattue pour s\'exercer).',
        'Poser le passant sur le dos, plié en double, coudre en haut et en bas avec un carré de renfort.']
    },
    galette: {
      cat: 'maison', name: 'Galette d\'assise ronde', level: 2,
      analogy: 'Un biscuit épais : deux disques reliés par une petite bande, que l\'on garnit de mousse.',
      needs: { body: 'moyen', load: 'moyen', curves: 'douces', interfacing: false },
      goal: 'Coudre deux disques à une bande : réutiliser les chutes en garnissage.',
      params: [
        { key: 'D', label: 'Diamètre fini (mm)', def: 350, min: 250, max: 450 },
        { key: 'E', label: 'Épaisseur (mm)', def: 40, min: 20, max: 80 }
      ],
      build(p, sa) {
        const cir = Math.round(Math.PI * p.D);
        const litres = Math.round(Math.PI * p.D * p.D / 4 * p.E / 1000000 * 10) / 10;
        return { pieces: [piece('disque', 'Disque (dessus et dessous)', 2, p.D, p.D, p.D / 2, sa, 'deux disques identiques'),
          piece('bande', 'Bande de bord', 1, cir, p.E, 0, sa, 'longueur = π × diamètre = ' + cir + ' mm')],
          extras: ['Garnissage : mousse de ' + p.E + ' mm découpée en disque, ou chutes de toile (environ ' + litres + ' litres).'] };
      },
      steps: ['Fermer la bande en anneau par une couture.',
        'Coudre un disque à la bande, 4 repères alignés, cranter la marge.',
        'Coudre le second disque en laissant 150 mm ouverts.',
        'Retourner, garnir, fermer l\'ouverture à la main.']
    },
    gourde: {
      cat: 'atelier', name: 'Porte-gourde à bandoulière', level: 2,
      analogy: 'Une chaussette cylindrique pour bouteille, que l\'on porte comme un sac à épaule.',
      needs: { body: 'souple', load: 'moyen', curves: 'douces', interfacing: false },
      goal: 'Un tube avec fond rond et une sangle : utile à l\'atelier comme en randonnée.',
      params: [
        { key: 'D', label: 'Diamètre de la bouteille (mm)', def: 80, min: 60, max: 120 },
        { key: 'H', label: 'Hauteur de la bouteille (mm)', def: 220, min: 120, max: 320 },
        { key: 'S', label: 'Longueur de la sangle (mm)', def: 800, min: 500, max: 1100 }
      ],
      build(p, sa) {
        const Dp = p.D + 20, cir = Math.round(Math.PI * Dp);
        return { pieces: [piece('fond', 'Fond (disque)', 1, Dp, Dp, Dp / 2, sa, 'diamètre = bouteille + 20 mm d\'aisance'),
          piece('paroi', 'Paroi', 1, cir, p.H + 30, 0, sa, 'longueur = π × ' + Dp + ' mm ; hauteur = bouteille + 30 mm'),
          piece('sangle', 'Sangle', 1, 30, p.S, 0, 0, 'plier en trois dans la longueur, surpiquer')],
          extras: ['Pour une toile fine : coudre un double fond (deux disques) pour résister au poids de la bouteille.'] };
      },
      steps: ['Fermer la paroi en tube (couture verticale).',
        'Coudre le fond sur le tube en cranter la marge, 4 repères alignés.',
        'Ourler le haut sur 15 mm.',
        'Coudre la sangle de part et d\'autre du haut, avec un carré de renfort croisé.']
    }
  };

  // ---------- mise en page à plat sur un plan ----------
  // renvoie la liste des pièces placées (une copie par exemplaire) et la taille du plan
  function layout(id, params, sa) {
    const P = WORKSHOP[id]; if (!P) return null;
    const p = {}; P.params.forEach(d => { p[d.key] = num(params && params[d.key], d.def, d.min, d.max); });
    const margin = num(sa, 15, 5, 50);
    const built = P.build(p, margin);
    const gap = 12, maxRow = 640, placed = [];
    let x = 10, y = 10, rowH = 0, maxX = 0;
    built.pieces.forEach(pc => {
      for (let i = 0; i < pc.qty; i++) {
        if (x + pc.cutW > maxRow && x > 10) { x = 10; y += rowH + gap; rowH = 0; }
        placed.push({ id: pc.id, name: pc.name, copy: i + 1, qty: pc.qty, x, y, w: pc.cutW, h: pc.cutH, netW: pc.w, netH: pc.h, sa: pc.sa, how: pc.how,
          cut: pc.cut.map(q => [q[0] + x, q[1] + y]), seam: pc.seam.map(q => [q[0] + x, q[1] + y]) });
        x += pc.cutW + gap; rowH = Math.max(rowH, pc.cutH); maxX = Math.max(maxX, x);
      }
    });
    const w = Math.ceil((Math.max(maxX, 120) - gap + 10) / 10) * 10, h = Math.ceil((y + rowH + 10) / 10) * 10;
    return { id, name: P.name, params: p, sa: margin, pieces: placed, width: w, height: h, extras: built.extras };
  }

  // pas à pas du patron, avec les chiffres du réglage en cours ({T}, {sa}…)
  function steps(id, lay) {
    const P = WORKSHOP[id]; if (!P || !lay) return [];
    return P.steps.map(t => t.replace(/\{(\w+)\}/g, (m, k) => k === 'sa' ? lay.sa : (lay.params[k] != null ? lay.params[k] : m)));
  }

  // ---------- dessin sur fond millimétré (1 unité = 1 mm) ----------
  const f1 = n => (Math.round(n * 10) / 10);
  function svg(lay, opt) {
    opt = opt || {};
    if (!lay) return '';
    const W = lay.width, H = lay.height, real = !!opt.real;
    const pts = a => a.map(q => f1(q[0]) + ',' + f1(q[1])).join(' ');
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" ' + (real ? 'width="' + W + 'mm" height="' + H + 'mm"' : 'width="100%"') + ' class="bib-plan" role="img" aria-label="Patron ' + String(lay.name).replace(/[<>&"]/g, '') + ' à l\'échelle 1:1 sur fond millimétré">' +
      '<defs>' +
      '<pattern id="mm1" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#9ab" stroke-width="0.04"/></pattern>' +
      '<pattern id="mm10" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#6a8aa8" stroke-width="0.12"/></pattern>' +
      '<pattern id="mm100" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#2f5f8f" stroke-width="0.3"/></pattern>' +
      '</defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#fbfdff"/>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#mm1)"/>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#mm10)"/>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#mm100)"/>';
    for (let cm = 100; cm < W; cm += 100) s += '<text x="' + (cm + 1) + '" y="5" font-size="4" fill="#2f5f8f" font-family="sans-serif">' + (cm / 10) + ' cm</text>';
    for (let cm = 100; cm < H; cm += 100) s += '<text x="1" y="' + (cm - 1) + '" font-size="4" fill="#2f5f8f" font-family="sans-serif">' + (cm / 10) + ' cm</text>';
    lay.pieces.forEach(pc => {
      const cx = pc.x + pc.w / 2, top = pc.y + pc.h * 0.2;
      s += '<polygon points="' + pts(pc.cut) + '" fill="rgba(217,139,58,0.10)" stroke="#3b2a18" stroke-width="0.6"/>' +
        '<polygon points="' + pts(pc.seam) + '" fill="none" stroke="#c0392b" stroke-width="0.45" stroke-dasharray="3 2"/>' +
        '<line x1="' + f1(cx) + '" y1="' + f1(pc.y + pc.h * 0.65) + '" x2="' + f1(cx) + '" y2="' + f1(pc.y + pc.h * 0.35) + '" stroke="#3b2a18" stroke-width="0.5"/>' +
        '<polygon points="' + f1(cx) + ',' + f1(pc.y + pc.h * 0.31) + ' ' + f1(cx - 2.2) + ',' + f1(pc.y + pc.h * 0.37) + ' ' + f1(cx + 2.2) + ',' + f1(pc.y + pc.h * 0.37) + '" fill="#3b2a18"/>' +
        '<text x="' + f1(cx) + '" y="' + f1(top) + '" font-size="6" text-anchor="middle" fill="#3b2a18" font-family="sans-serif">' + String(pc.name).replace(/[<>&]/g, '') + (pc.qty > 1 ? ' (' + pc.copy + '/' + pc.qty + ')' : '') + '</text>' +
        '<text x="' + f1(cx) + '" y="' + f1(top + 8) + '" font-size="4.5" text-anchor="middle" fill="#3b2a18" font-family="sans-serif">coupe ' + Math.round(pc.w) + ' × ' + Math.round(pc.h) + ' mm · fini ' + Math.round(pc.netW) + ' × ' + Math.round(pc.netH) + ' mm</text>';
    });
    s += '</svg>';
    return s;
  }

  // ---------- fiches du web (description + lien de recherche, jamais le patron) ----------
  // Les notes sont des ESTIMATIONS d'après le type de sac (estimated: true) : lire le patron avant.
  const WEB = [
    { id: 'banane-2', name: 'Sac banane n°2', source: 'tuto « Sac banane – patron gratuit PDF »', type: 'sac banane', level: 2, size: 'environ 37 × 15 cm fini', scrap: 'chutes d\'environ 40 × 40 cm', q: 'tuto sac banane patron gratuit pdf banane n°2', needs: { body: 'moyen', load: 'leger', curves: 'douces', interfacing: false } },
    { id: 'banane-xxl', name: 'Sac banane XXL ou normal adulte', source: 'tuto « Patron gratuit et vidéo explicative »', type: 'sac banane', level: 2, size: 'deux tailles', scrap: 'selon la taille', q: 'tuto sac banane patron gratuit banane XXL vidéo', needs: { body: 'moyen', load: 'leger', curves: 'douces', interfacing: false } },
    { id: 'banane-fransi', name: 'Sac banane « Fransi » (avec ou sans franges)', source: 'patron gratuit « Fransi »', type: 'sac banane', level: 3, size: 'à lire dans le patron', scrap: 'à lire dans le patron', q: 'patron gratuit sac banane Fransi franges', needs: { body: 'moyen', load: 'leger', curves: 'douces', interfacing: false } },
    { id: 'banane-sans-couture', name: 'Sac banane, finition sans couture apparente', source: 'Emilie Lancelot', type: 'sac banane', level: 3, size: 'à lire dans le tuto', scrap: 'à lire dans le tuto', q: 'Emilie Lancelot tuto sac banane patron pdf gratuit', needs: { body: 'moyen', load: 'leger', curves: 'douces', interfacing: false } },
    { id: 'sacs-mercerine', name: 'Sacs divers : banane, cabas, voyage, hobo (plus de 15 tutos)', source: 'Mercerine', type: 'sacs', level: 2, size: 'niveau et métrage indiqués par modèle', scrap: 'selon le modèle', q: 'Mercerine tuto sac patron gratuit 15 patrons', needs: { body: 'moyen', load: 'moyen', curves: 'aucune', interfacing: false } },
    { id: 'grace-tote', name: 'Grace Tote Bag (sac à cordon, deux tailles)', source: 'sewingtimes', type: 'sac à cordon', level: 1, size: 'deux tailles', scrap: 'chutes moyennes', q: 'Grace Tote Bag drawstring free pattern sewingtimes', needs: { body: 'souple', load: 'leger', curves: 'aucune', interfacing: false } },
    { id: 'hazel-zip', name: 'Hazel Zipper Bag (pochette avec poche zippée devant, 3 tailles)', source: 'sewingtimes', type: 'pochette', level: 3, size: 'trois tailles', scrap: 'selon la taille', q: 'Hazel Zipper Bag boxy pouch front zipper pocket sewingtimes', needs: { body: 'rigide', load: 'leger', curves: 'aucune', interfacing: true } },
    { id: 'finch-crossbody', name: 'Sew Finch Crossbody Bag', source: 'sewingtimes', type: 'sac bandoulière', level: 3, size: 'à lire dans le patron', scrap: 'à lire dans le patron', q: 'Sew Finch Crossbody Bag free pattern sewingtimes', needs: { body: 'moyen', load: 'moyen', curves: 'douces', interfacing: false } },
    { id: 'pochettes-pression', name: 'Deux pochettes doublées (pression ou auto-agrippant)', source: 'Sparrow Refashion', type: 'pochette', level: 1, size: 'deux modèles', scrap: 'petites chutes', q: 'Sparrow Refashion fabric pouches snap velcro free PDF pattern', needs: { body: 'souple', load: 'leger', curves: 'aucune', interfacing: false } },
    { id: 'pillbox', name: 'Petite trousse à fermeture en forme de pilulier', source: 'SewCanShe (100 patrons pour chutes)', type: 'trousse', level: 2, size: 'petite', scrap: 'petites chutes', q: 'SewCanShe scrap fabric free sewing patterns pillbox zipper pouch', needs: { body: 'moyen', load: 'leger', curves: 'aucune', interfacing: false } },
    { id: 'bandana', name: 'Bandana pour chien', source: 'Heather Handmade', type: 'accessoire', level: 1, size: 'petit', scrap: 'petites chutes', q: 'Heather Handmade free dog bandana sewing pattern', needs: { body: 'souple', load: 'leger', curves: 'aucune', interfacing: false } },
    { id: 'web-panier', name: 'Panier ou boîte en tissu', source: 'Heather Handmade', type: 'rangement', level: 2, size: 'selon le modèle', scrap: 'chutes moyennes', q: 'Heather Handmade free fabric basket box sewing pattern', needs: { body: 'rigide', load: 'leger', curves: 'aucune', interfacing: true } },
    { id: 'web-sac-a-dos', name: 'Petit sac à dos', source: 'à rechercher (plusieurs auteurs)', type: 'sac à dos', level: 4, size: 'selon le modèle', scrap: 'plusieurs chutes de grande taille', q: 'patron gratuit petit sac à dos tuto couture pdf', needs: { body: 'rigide', load: 'lourd', curves: 'douces', interfacing: false } }
  ];
  const searchUrl = e => 'https://www.google.com/search?q=' + encodeURIComponent(e.q);

  // ---------- « ma chute » : combien de chutes de cette taille faut-il ? ----------
  // Rangement simple par étagères (les pièces peuvent pivoter d'un quart de tour : à éviter si le droit-fil compte).
  // Renvoie { bins, rotated } ou null si une pièce est plus grande que la chute.
  function fit(id, scrapW, scrapH, params, sa) {
    const lay = layout(id, params, sa); if (!lay) return null;
    const W = Number(scrapW), H = Number(scrapH);
    if (!(W > 0 && H > 0)) return null;
    const items = lay.pieces.map(pc => ({ w: pc.w, h: pc.h })).sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h));
    const bins = []; let rotated = 0;
    const tryPlace = (bin, w, h) => {
      for (const sh of bin.shelves) if (sh.x + w <= W && h <= sh.h) { sh.x += w; return true; }
      if (bin.y + h <= H && w <= W) { bin.shelves.push({ y: bin.y, h, x: w }); bin.y += h; return true; }
      return false;
    };
    for (const it of items) {
      const fitsUpright = it.w <= W && it.h <= H, fitsTurned = it.h <= W && it.w <= H;
      if (!fitsUpright && !fitsTurned) return null;
      const orients = fitsUpright ? [[it.w, it.h, false], [it.h, it.w, true]] : [[it.h, it.w, true]];
      let done = false;
      for (const bin of bins) { for (const o of orients) { if ((o[0] <= W && o[1] <= H) && tryPlace(bin, o[0], o[1])) { if (o[2]) rotated++; done = true; break; } } if (done) break; }
      if (!done) { const bin = { shelves: [], y: 0 }; bins.push(bin); const o = orients.filter(q => q[0] <= W && q[1] <= H)[0]; tryPlace(bin, o[0], o[1]); if (o[2]) rotated++; }
    }
    return { bins: bins.length, rotated };
  }

  const CATEGORIES = { sac: 'Sacs', pochette: 'Pochettes', rangement: 'Rangement', maison: 'Maison', atelier: 'Atelier et plein air' };

  // ---------- catalogue unifié ----------
  function catalogue() {
    const out = [];
    Object.keys(WORKSHOP).forEach(id => { const w = WORKSHOP[id];
      out.push({ id, shelf: 'atelier', cat: w.cat || 'sac', name: w.name, level: w.level, type: 'patron de l\'atelier', compat: compat(w.needs), analogy: w.analogy, goal: w.goal }); });
    WEB.forEach(e => out.push({ id: e.id, shelf: 'web', cat: 'web', name: e.name, level: e.level, type: e.type, source: e.source, size: e.size, scrap: e.scrap, url: searchUrl(e), compat: compat(e.needs), estimated: true }));
    return out;
  }

  const Patrons = { WORKSHOP, WEB, CATEGORIES, compat, layout, steps, fit, svg, catalogue, searchUrl, roundedRect };
  if (typeof module !== 'undefined' && module.exports) module.exports = Patrons;
  else global.Patrons = Patrons;
})(typeof window !== 'undefined' ? window : globalThis);
