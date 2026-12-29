// ---------------------------------------------------------
// prix.js — Prix estimatif de la vitrine (NOMAD-2026-010)
// Additionne les postes de la grille (tarifs.js) pour une configuration.
// Un poste sans prix reste « à chiffrer » : affiché, mais hors du total.
// Logique pure, testée sous Node (tests/node/client-prix.test.js).
// ---------------------------------------------------------
(function (global) {
  'use strict';

  // prix du kit pour un diamètre : interpolation linéaire entre les points de la grille
  function kitPrice(points, D) {
    if (!points || !points.length) return null;
    const pts = points.slice().sort((a, b) => a[0] - b[0]);
    const eps = 1e-9;
    if (D < pts[0][0] - eps || D > pts[pts.length - 1][0] + eps) return null;
    for (let i = 0; i < pts.length; i++) {
      if (Math.abs(pts[i][0] - D) < eps) return pts[i][1] === null ? null : pts[i][1];
      if (i + 1 < pts.length && D > pts[i][0] && D < pts[i + 1][0]) {
        const [d0, p0] = pts[i], [d1, p1] = pts[i + 1];
        if (p0 === null || p1 === null) return null;
        return p0 + (p1 - p0) * (D - d0) / (d1 - d0);
      }
    }
    return null;
  }

  const round = x => Math.round(x * 100) / 100;

  // cfg : { frequency, diameter, windows: [indices], entry, color }
  // opts.floorDiameter : diamètre au sol (m), nécessaire si la grille du kit est donnée au sol (kitDiametre 'sol')
  // renvoie { lines: [{ id, label, qty, amount|null }], total, missing, low, high, marge, affichage, presentation }
  function estimate(cfg, T, opts) {
    const lines = [], o = opts || {};
    const Dkit = T.kitDiametre === 'sol' ? o.floorDiameter : cfg.diameter;
    const kit = cfg.offCatalogue || Dkit === undefined || Dkit === null ? null : kitPrice(T.kit[cfg.frequency], Math.round(Dkit * 1000) / 1000);
    lines.push({ id: 'kit', label: (cfg.modelName ? 'Modèle « ' + cfg.modelName + ' » — ' : '') + 'Dôme ' + cfg.frequency + ' Ø ' + cfg.diameter.toFixed(2).replace('.', ',') + ' m (structure et toile)', qty: 1,
      amount: kit === null ? null : round(kit) });
    const n = (cfg.windows || []).length;
    if (n) lines.push({ id: 'fenetres', label: 'Fenêtres PVC cristal', qty: n, amount: T.fenetre === null || T.fenetre === undefined ? null : round(n * T.fenetre) });
    if (cfg.finish && global.CoverLayers) lines.push({ id: 'finition', label: 'Finition intérieure : ' + global.CoverLayers.finishOf(cfg.finish).label, qty: 1, amount: null });
    const no = (cfg.openers || []).length;
    if (no) lines.push({ id: 'ouvrants', label: 'Supplément fenêtres ouvrantes', qty: no, amount: T.ouvrant === null || T.ouvrant === undefined ? null : round(no * T.ouvrant) });
    const e = T.entrees.find(x => x.id === cfg.entry);
    if (e) lines.push({ id: 'entree', label: 'Entrée : ' + e.label, qty: 1, amount: e.prix === null || e.prix === undefined ? null : round(e.prix) });
    const c = T.couleurs.find(x => x.id === cfg.color);
    if (c) lines.push({ id: 'couleur', label: 'Couleur de toile : ' + c.label, qty: 1, amount: c.supplement === null || c.supplement === undefined ? null : round(c.supplement) });
    const b = cfg.build && (T.montage || []).find(x => x.id === cfg.build);
    if (b) lines.push({ id: 'montage', label: 'Montage : ' + b.label, qty: 1, amount: b.prix === null || b.prix === undefined ? null : round(b.prix) });
    const known = lines.filter(l => l.amount !== null);
    const step = T.arrondi || 0, sum = known.reduce((s, l) => s + l.amount, 0);
    const total = round(step ? Math.round(sum / step) * step : sum), fromOnly = T.presentation === 'a-partir-de';
    return { lines, total, missing: lines.length - known.length, presentation: fromOnly ? 'a-partir-de' : 'fourchette',
      low: fromOnly ? total : round(total * (1 - T.marge)), high: fromOnly ? null : round(total * (1 + T.marge)),
      marge: fromOnly ? 0 : T.marge, affichage: T.affichage };
  }

  // montant lisible : 12 345 €
  function euros(x) {
    const s = Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
    return s + ' €';
  }

  const Prix = { kitPrice, estimate, euros };
  if (typeof module !== 'undefined' && module.exports) module.exports = Prix;
  else global.Prix = Prix;
})(typeof window !== 'undefined' ? window : globalThis);
