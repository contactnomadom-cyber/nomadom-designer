// ---------------------------------------------------------
// coutures.js — Banque de fiches de coutures (bibliothèque de couture, NOMAD-2026-010).
// Données pures + schémas SVG, sans DOM, testées sous Node (tests/node/bibliotheque.test.js).
//
// Image : c'est un classeur de recettes dont les quantités se règlent toutes seules.
// La fiche n'est pas figée : elle est ÉCRITE à partir des réglages de Cover+ (type
// d'assemblage, marge A recouvrante, marge B recouverte) et de ceux de l'atelier
// (écartement des deux aiguilles, distance de sécurité au bord, fil, toile).
//
// Conventions (les mêmes que Cover+, voir toile.js SEAM_PRESETS) :
//   A = marge du morceau du DESSUS (recouvrant : l'eau coule de A vers B, comme les tuiles d'un toit)
//   B = marge du morceau du DESSOUS (recouvert)
// Statut : 🟠 fiches didactiques, non vérifiées en atelier ; la mesure sur chutes fait foi.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const TYPES = {
    simple: { label: 'Couture simple' },
    rabattue: { label: 'Couture rabattue' },
    recouvrement: { label: 'Recouvrement / soudure' },
    perso: { label: 'Personnalisé' },
    anglaise: { label: 'Couture à l\'anglaise' }
  };

  const DEFAULTS = { A: 20, B: 20, gap: 6, edge: 3, hem: 50 };
  // mêmes valeurs par défaut que Toile.SEAM_PRESETS (vérifié par le test)
  const PRESETS = { simple: { A: 20, B: 20 }, rabattue: { A: 40, B: 20 }, recouvrement: { A: 40, B: 0 }, perso: { A: 20, B: 20 }, anglaise: { A: 20, B: 20 } };
  // Couture à l'anglaise (couture enfermée) : 1re piqûre à P1 du bord brut, marge rognée à TRIM, puis 2e piqûre dans une bande de D2 de large
  const ENGLISH = { p1: 6, trim: 3, d2min: 8 };
  const englishBand = (gap, edge) => Math.max(ENGLISH.d2min, (gap > 0 ? gap : 0) + 2 * edge);

  const num = (v, d) => { const x = Number(v); return isFinite(x) && x >= 0 ? x : d; };
  const mm = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

  // Un « perso » se range dans la famille de gestes la plus proche de ses marges.
  function classify(type, A, B) {
    if (type !== 'perso') return type;
    if (B <= 0 && A > 0) return 'recouvrement';
    if (Math.abs(A - B) <= 1) return 'simple';
    if (A > B) return 'rabattue';
    return 'simple';
  }

  // Largeur de la zone où les couches se superposent (là où l'on peut piquer) et écartement maxi des aiguilles.
  function zoneWidth(kind, A, B) {
    if (kind === 'rabattue') return Math.min(B, Math.max(0, A - B));
    if (kind === 'recouvrement') return A;
    return Math.min(A, B);
  }
  const maxGap = (zone, edge) => Math.max(0, zone - 2 * edge);

  // ---------- schémas en coupe (SVG propre : pas de script, pas d'évènement) ----------
  const COL_A = '#3b6ea5', COL_B = '#d98b3a', INK = '#3b2a18';
  function drawing(kind, stage, A, B, gap, extra) {
    extra = extra || {};
    const W = 260, H = 120, span = Math.max(A + B, A, 10) + 70;
    const s = Math.min(2.4, (W - 30) / span), ox = 80, oy = 62, th = 5;
    const X = v => (ox + s * v).toFixed(1);
    const L = (x1, x2, lvl, col) => '<rect x="' + X(x1) + '" y="' + (oy - lvl * (th + 0.8)).toFixed(1) + '" width="' + (s * (x2 - x1)).toFixed(1) +
      '" height="' + th + '" fill="' + col + '" stroke="' + INK + '" stroke-width="0.5"/>';
    const stitch = x => '<line x1="' + X(x) + '" y1="' + (oy - 30) + '" x2="' + X(x) + '" y2="' + (oy + 14) + '" stroke="#c0392b" stroke-width="1.1" stroke-dasharray="2.5 1.8"/>';
    const T = (x, y, t) => '<text x="' + x + '" y="' + y + '" font-size="7" fill="' + INK + '" font-family="sans-serif">' + t + '</text>';
    const seam = '<line x1="' + X(0) + '" y1="' + (oy - 36) + '" x2="' + X(0) + '" y2="' + (oy + 18) + '" stroke="#555" stroke-width="0.6" stroke-dasharray="1 2"/>' + T(+X(0) - 18, oy + 27, 'ligne de couture');
    let b = '';
    const g = gap > 0 ? gap : 0;
    const two = (c) => g > 0 ? stitch(c - g / 2) + stitch(c + g / 2) : stitch(c);
    if (kind === 'anglaise') {
      const d2 = extra.d2, M = Math.min(A, B), p1 = ENGLISH.p1, tr = ENGLISH.trim;
      const two2 = c => g > 0 ? stitch(c - g / 2) + stitch(c + g / 2) : stitch(c);
      if (stage === 1) b = L(-35, M, 2, COL_A) + L(-35, M, 1, COL_B) + stitch(M - p1) + seam + T(6, 14, 'Étape 1 : ENVERS contre ENVERS, piquer à ' + mm(p1) + ' mm du bord brut') + T(6, 24, 'bords bruts alignés (marges ' + mm(A) + ' / ' + mm(B) + ')');
      else if (stage === 2) b = L(-35, M - p1 + tr, 2, COL_A) + L(-35, M - p1 + tr, 1, COL_B) + stitch(M - p1) + seam + T(6, 14, 'Étape 2 : rogner la marge à ' + mm(tr) + ' mm de la piqûre') + T(6, 24, 'ciseaux bien affûtés, sans entailler la piqûre');
      else b = L(-35, d2, 1, COL_B) + L(-35, d2, 2, COL_A) + '<rect x="' + X(d2 - tr) + '" y="' + (oy - 3 * (th + 0.8)).toFixed(1) + '" width="' + (s * tr).toFixed(1) + '" height="' + th + '" fill="#999" stroke="' + INK + '" stroke-width="0.5"/>' + two2(d2 / 2) + seam + T(6, 14, 'Étape 3 : retourner, endroit contre endroit, repiquer') + T(6, 24, 'bande finie ' + mm(d2) + ' mm : bords bruts enfermés (en gris)');
    } else
    if (kind === 'recouvrement') {
      b = L(-35, A, 2, COL_A) + L(0, A + 35, 1, COL_B) + two(A / 2) + seam +
        T(6, 14, 'A (dessus) recouvre B sur ' + mm(A) + ' mm') + T(6, 24, 'l\'eau descend de A vers B →');
    } else if (stage === 1) {
      // deux morceaux endroit contre endroit, corps à gauche, marges qui dépassent à droite de la ligne de piqûre
      b = L(-35, A, 2, COL_A) + L(-35, B, 1, COL_B) + stitch(0) + seam +
        T(6, 14, 'Étape 1 : endroit contre endroit, piquer sur la ligne') + T(6, 24, 'marge A = ' + mm(A) + ', marge B = ' + mm(B) + ' (dépassent à droite)');
    } else if (kind === 'simple' || stage === 2) {
      if (kind === 'simple') {
        b = L(-35, 0, 1, COL_A) + L(0, 35, 1, COL_B) + L(0, A, 3, COL_A) + L(0, B, 2, COL_B) + two(Math.min(A, B) / 2) + seam +
          T(6, 14, 'Étape 2 : marges couchées vers le bas du dôme') + T(6, 24, 'surpiqûre à ' + (g > 0 ? 'deux lignes' : 'une ligne'));
      } else {
        b = L(-35, 0, 1, COL_A) + L(0, 35 + B, 1, COL_B) + L(0, B, 2, COL_B) + L(0, A, 3, COL_A) + seam +
          T(6, 14, 'Étape 2 : ouvrir, coucher les marges vers B (le bas)') + T(6, 24, 'A (' + mm(A) + ') dépasse B (' + mm(B) + ')');
      }
    } else {
      // rabattue, étape 3 : A enveloppe B ; le surplus de A est replié dessous
      const t = Math.max(0, A - B);
      b = L(-35, 0, 1, COL_A) + L(0, 35 + B, 1, COL_B) + L(0, B, 2, COL_B) + L(0, B, 3, COL_A) + L(B - t, B, 1.5 + 0.01, COL_A) +
        '<path d="M ' + X(B) + ' ' + (oy - 3 * (th + 0.8)) + ' q ' + (4 * s / 2.4).toFixed(1) + ' 5 0 ' + ((th + 0.8) * 1.5 + 1).toFixed(1) + '" stroke="' + COL_A + '" fill="none" stroke-width="1.2"/>' +
        two(Math.max(0, B - t / 2 - 0)) + seam +
        T(6, 14, 'Étape 3 : A enveloppe B, bord brut replié dessous') + T(6, 24, 'bande finie ' + mm(B) + ' mm ; piqûre dans la zone à 3 couches');
    }
    const legend = '<rect x="6" y="' + (H - 12) + '" width="10" height="5" fill="' + COL_A + '"/>' + T(19, H - 7.5, 'A, dessus (recouvrant)') +
      '<rect x="112" y="' + (H - 12) + '" width="10" height="5" fill="' + COL_B + '"/>' + T(125, H - 7.5, 'B, dessous (recouvert)') +
      '<line x1="214" y1="' + (H - 9.5) + '" x2="226" y2="' + (H - 9.5) + '" stroke="#c0392b" stroke-width="1.1" stroke-dasharray="2.5 1.8"/>' + T(229, H - 7.5, 'piqûre');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg">' + b + legend + '</svg>';
  }

  // ---------- conseils pour la toile fine et souple, machine industrielle double aiguille ----------
  function machineAdvice(o) {
    const g = o.gap;
    return [
      'Aiguille : fine, à pointe ronde ou légèrement boule (jamais une grosse aiguille : chaque trou est une entrée d\'eau possible).',
      'Fil : ' + (o.thread || 'résistant aux UV') + ', d\'un diamètre proportionné à la finesse de la toile.',
      'Machine : ' + (o.machine || 'industrielle à double aiguille') + (g > 0 ? ', écartement ' + mm(g) + ' mm.' : ', une seule aiguille utilisée.'),
      'Longueur de point : moyenne, environ 3 mm. Trop court : la toile se perfore comme un pointillé ; trop long : manque de tenue.',
      'Pression du pied réduite et entraînement du dessus si la machine en a un : la couche du dessus ne doit pas avancer plus vite que celle du dessous.',
      'Toile souple : ne jamais tirer ni retenir en piquant, laisser la machine avancer. Pas d\'épingles (elles laissent des trous) : pinces ou ruban double-face de couture.',
      'Toujours un point d\'arrêt de 3 à 5 points en début et fin de ligne.'
    ];
  }

  // ---------- la fiche ----------
  // o = { type, A, B, gap (écartement des aiguilles, mm), edge (distance de sécurité au bord, mm), thread, machine }
  function sheet(o) {
    o = o || {};
    const type = TYPES[o.type] ? o.type : 'rabattue';
    const A = num(o.A, PRESETS[type].A), B = num(o.B, PRESETS[type].B);
    const gap = num(o.gap, DEFAULTS.gap), edge = num(o.edge, DEFAULTS.edge);
    const kind = classify(type, A, B);
    const d2 = englishBand(gap, edge), need = ENGLISH.p1 + d2;
    const zone = kind === 'anglaise' ? d2 : zoneWidth(kind, A, B), gmax = kind === 'anglaise' ? d2 - 2 * edge : maxGap(zone, edge);
    const warnings = [];

    if (A <= 0) warnings.push('La marge A est à 0 : il n\'y a rien à coudre côté recouvrant.');
    if (kind !== 'recouvrement' && A < B) warnings.push('A (' + mm(A) + ' mm) est plus petite que B (' + mm(B) + ' mm) : le morceau du dessus ne recouvre plus le dessous. Pour l\'écoulement de l\'eau, A doit être au moins égale à B.');
    if (kind === 'rabattue' && A < 2 * B) warnings.push('Marge A (' + mm(A) + ' mm) inférieure à 2 × B (' + mm(2 * B) + ' mm) : le bord brut est enveloppé sur seulement ' + mm(Math.max(0, A - B)) + ' mm. La zone de piqûre à trois couches se réduit à ' + mm(zone) + ' mm.');
    if (kind === 'rabattue' && A <= B) warnings.push('A doit dépasser B pour pouvoir envelopper son bord brut : cette couture ne peut pas être rabattue.');
    if (gap > 0 && gap > gmax) warnings.push('Écartement des aiguilles (' + mm(gap) + ' mm) trop grand : la zone de piqûre fait ' + mm(zone) + ' mm et il faut ' + mm(edge) + ' mm de sécurité de chaque côté, soit ' + mm(gmax) + ' mm au maximum. Réduire l\'écartement ou augmenter les marges.');
    if (kind === 'simple') warnings.push('Couture simple : les bords bruts restent apparents du côté des marges et la ligne de piqûre perce toute l\'épaisseur. Moins étanche qu\'une couture rabattue : à réserver aux zones peu exposées, ou à recouvrir d\'une bande.');
    if (type === 'perso') warnings.push('Personnalisé : fiche rattachée au geste « ' + TYPES[kind].label + ' » le plus proche de tes marges (A ' + mm(A) + ' mm, B ' + mm(B) + ' mm).');

    if (kind === 'anglaise' && Math.min(A, B) < need) warnings.push('Couture à l\'anglaise : il faut au moins ' + mm(need) + ' mm de marge de chaque côté (' + mm(ENGLISH.p1) + ' mm avant la première piqûre + ' + mm(d2) + ' mm pour la bande finie avec tes aiguilles). Tes marges (A ' + mm(A) + ', B ' + mm(B) + ') sont trop courtes.');
    if (kind === 'anglaise') warnings.push('Couture à l\'anglaise : la bande finie fait ' + mm(d2) + ' mm et reste visible, bords bruts enfermés. La 2e piqûre traverse 4 couches : sur une toile qui doit rester étanche, passer un produit d\'étanchéité de couture ou un ruban sur l\'extérieur. Moins étanche qu\'une couture rabattue sur le dôme.');
    const lines = gap > 0 ? 'deux lignes parallèles (double aiguille, écart ' + mm(gap) + ' mm)' : 'une seule ligne';
    const dir = 'Sens des toiles : le morceau A (dessus, côté faîte) recouvre le morceau B (dessous, côté sol) ; les marges se couchent toujours vers le bas du dôme.';
    let steps, analogy, goal;

    if (kind === 'anglaise') {
      analogy = 'Comme on range une feuille volante dans une pochette : on pique d\'abord à l\'envers, on rogne, puis on referme la pochette autour des bords bruts qui ne se voient plus.';
      goal = 'Une couture sans aucun bord brut, ni à l\'endroit ni à l\'envers : les franges de la toile acrylique ne peuvent plus s\'effilocher.';
      steps = [
        'Préparer : couper chaque morceau avec ses marges (A ' + mm(A) + ' mm, B ' + mm(B) + ' mm, au moins ' + mm(need) + ' mm). Tracer la ligne de couture sur l\'endroit et faire un cran de 3 mm aux nœuds.',
        'Superposer ENVERS contre ENVERS (l\'inverse d\'une couture normale), bords bruts alignés, A dessus. Maintenir avec des pinces.',
        'Première piqûre à ' + mm(ENGLISH.p1) + ' mm du bord brut, une ligne, sans tirer.',
        'Rogner les deux marges à ' + mm(ENGLISH.trim) + ' mm de la piqûre.',
        'Ouvrir, puis replier le tout pour mettre ENDROIT contre ENDROIT, le pli exactement sur la première piqûre. Bien aplatir au doigt ou au fer très doux (jamais chaud sur l\'acrylique).',
        'Deuxième piqûre à ' + mm(d2) + ' mm du pli, à ' + lines + ' : les bords rognés se retrouvent enfermés dans la bande.',
        'Ouvrir et coucher la bande vers le bas du dôme (côté B). Contrôler : aucun bord brut visible, bande plate, pli tourné vers le haut du dôme.'
      ];
    } else if (kind === 'rabattue') {
      analogy = 'Comme on referme une enveloppe : le rabat le plus long (A) vient envelopper le bord court (B), puis se replie sur lui-même pour cacher la tranche brute.';
      goal = 'Aucun bord brut visible, l\'eau passe par-dessus la bande sans rencontrer de tranche ouverte.';
      steps = [
        'Préparer : couper chaque morceau avec ses marges (A ' + mm(A) + ' mm, B ' + mm(B) + ' mm). Repérer l\'endroit de la toile, tracer la ligne de couture et faire un cran de 3 mm au droit de chaque nœud.',
        'Superposer endroit contre endroit, ligne de couture sur ligne de couture, marges du même côté. A sur le dessus. Maintenir avec des pinces.',
        'Piquer une première ligne exactement sur la ligne de couture, sans tirer.',
        'Ouvrir à plat, puis coucher les deux marges ensemble vers le morceau B (le bas du dôme). A (' + mm(A) + ' mm) dépasse B (' + mm(B) + ' mm) de ' + mm(Math.max(0, A - B)) + ' mm.',
        'Rabattre A : le replier sur B, envelopper le bord brut de B, puis replier le surplus de A (' + mm(Math.max(0, A - B)) + ' mm) vers la ligne de couture. La bande visible fait ' + mm(B) + ' mm.',
        'Surpiquer à ' + lines + ' dans la zone à trois couches (' + mm(zone) + ' mm), à au moins ' + mm(edge) + ' mm de chaque bord de la zone.',
        'Contrôler : aucun bord brut à l\'endroit, bande plate sans pli, bord replié orienté vers le bas du dôme.'
      ];
    } else if (kind === 'recouvrement') {
      analogy = 'Comme les tuiles d\'un toit : le morceau du dessus (A) pose son bord sur le morceau du dessous (B), et l\'eau glisse de l\'un à l\'autre sans pouvoir remonter.';
      goal = 'Un seul recouvrement de ' + mm(A) + ' mm, rapide à faire et sans pli, avec le bord brut tourné vers le bas.';
      steps = [
        'Préparer : couper A avec sa marge de ' + mm(A) + ' mm. B n\'a pas de marge (le bord net de B est la ligne de couture). Tracer et crans de 3 mm aux nœuds.',
        'Poser B à plat, endroit vers le haut. Poser A par-dessus, endroit vers le haut, de façon que le bord de A recouvre B sur ' + mm(A) + ' mm.',
        'Maintenir avec ruban double-face de couture ou pinces (pas d\'épingles).',
        'Assemblage : sur une toile acrylique tissée, on COUD (' + lines + ' dans le recouvrement) ou on colle au double-face ; la soudure thermique ne convient qu\'aux toiles enduites PVC et pas à une acrylique tissée.',
        'Contrôler : le bord de A est tourné vers le bas du dôme, le recouvrement est plat, les deux lignes sont parallèles à ' + mm(gap) + ' mm.'
      ];
    } else {
      analogy = 'Comme deux feuilles posées dos à dos puis ouvertes comme un livre : on pique à la reliure, puis on couche les marges d\'un même côté.';
      goal = 'Couture rapide et nette, à finir par une surpiqûre qui plaque les marges vers le bas du dôme.';
      steps = [
        'Préparer : couper chaque morceau avec sa marge (A ' + mm(A) + ' mm, B ' + mm(B) + ' mm). Tracer la ligne de couture et faire un cran de 3 mm aux nœuds.',
        'Superposer endroit contre endroit, ligne sur ligne. A sur le dessus. Maintenir avec des pinces.',
        'Piquer sur la ligne de couture, une ligne.',
        'Ouvrir à plat, coucher les deux marges ensemble vers le bas du dôme (côté B).',
        'Surpiquer les marges à plat à ' + lines + ', dans la largeur des marges (' + mm(zone) + ' mm), à au moins ' + mm(edge) + ' mm des bords.',
        'Contrôler : marges couchées dans le bon sens, bords bruts tournés vers le bas du dôme.'
      ];
    }

    const stages = kind === 'recouvrement' ? [1] : (kind === 'rabattue' || kind === 'anglaise' ? [1, 2, 3] : [1, 2]);
    const svgs = stages.map(st => drawing(kind, st, A, B, gap, { d2 }));

    return {
      type, kind, label: TYPES[type].label, A, B, gap, edge, zone, maxGap: gmax,
      ok: warnings.every(w => !/trop grand|ne peut pas|plus petite|trop courtes/.test(w)),
      status: '🟠', analogy, goal, direction: dir, steps, svgs, warnings,
      advice: machineAdvice(o),
      summary: 'A ' + mm(A) + ' mm · B ' + mm(B) + ' mm · zone de piqûre ' + mm(zone) + ' mm · aiguilles ' + (gap > 0 ? mm(gap) + ' mm' : 'une seule')
    };
  }

  const Coutures = { TYPES, DEFAULTS, PRESETS, ENGLISH, englishBand, classify, zoneWidth, maxGap, sheet };
  if (typeof module !== 'undefined' && module.exports) module.exports = Coutures;
  else global.Coutures = Coutures;
})(typeof window !== 'undefined' ? window : globalThis);
