// Couches de la couverture, de l'intérieur vers l'extérieur (NOMAD-2026-019).
// Données pures, partagées par l'atelier (onglet Base) et la vitrine : noms montrés au client, épaisseurs en mètres.
// Image : un millefeuille — chaque couche a son rôle (étanchéité à l'air, isolation, pluie, air qui sèche, support, finition).
// Toutes les épaisseurs sont des hypothèses 🟠 à confirmer en atelier ; celles de la couverture liège se règlent dans Base.
(function (global) {
  'use strict';

  // finitions intérieures possibles (sous la toile comme sous le liège), de la pièce vers la structure
  const FINISHES = [
    { id: 'aucune', label: 'Sans finition intérieure', layers: [] },
    { id: 'coton', label: 'Tenture coton', layers: [{ id: 'coton', label: 'Tenture coton', t: 0.003, color: '#efe7d8' }] },
    { id: 'tripli', label: 'Panneaux tri-pli', layers: [{ id: 'tripli', label: 'Panneau tri-pli bois', t: 0.019, color: '#e3c393' }] },
    { id: 'tripli-liege', label: 'Tri-pli + liège', layers: [
      { id: 'liege-int', label: 'Liège intérieur', t: 0.010, color: '#a9764b' },
      { id: 'tripli', label: 'Panneau tri-pli bois', t: 0.019, color: '#e3c393' }] },
    { id: 'argile', label: 'Enduit argile', layers: [{ id: 'argile', label: 'Enduit argile', t: 0.020, color: '#c79b74' }] },
  ];
  // couverture liège : épaisseurs par défaut 🟠 (réglables dans Base)
  const DEFAULTS = { structure: 0.095, insulation: 0.080, batten: 0.027, panel: 0.018, seal: 0.002, cork: 0.020 };
  const FILM = 0.0005;   // pare-vapeur, pare-pluie, toile : un film (épaisseur dessinée agrandie)

  const finishOf = id => FINISHES.find(f => f.id === id) || FINISHES[0];
  const mm = t => Math.round(t * 1000) + ' mm';

  // liste des couches, de l'intérieur vers l'extérieur : { id, label, t, color, film, role, kind }
  // kind : 'slab' (plaque continue), 'frame' (ossature + isolant entre les pièces), 'battens' (lattes, lame d'air)
  function layers(cover, finishId, dims) {
    const d = Object.assign({}, DEFAULTS, dims || {}), out = [];
    finishOf(finishId).layers.forEach(l => out.push(Object.assign({ kind: 'slab', role: 'finition intérieure' }, l)));
    if (cover === 'liege') {
      out.push({ id: 'pare-vapeur', label: 'Pare-vapeur', t: FILM, film: true, color: '#9fb4c2', kind: 'slab', role: 'arrête l\'humidité de la pièce' });
      out.push({ id: 'structure', label: 'Structure bois, isolant ' + mm(Math.min(d.insulation, d.structure)) + ' entre les pièces',
        t: d.structure, insulation: Math.min(d.insulation, d.structure), color: '#c8955c', fill: '#e8d9a8', kind: 'frame', role: 'porte le dôme et isole' });
      out.push({ id: 'pare-pluie', label: 'Membrane pare-pluie', t: FILM, film: true, color: '#f1f1ec', kind: 'slab', role: 'arrête l\'eau, laisse sortir la vapeur' });
      out.push({ id: 'lattage', label: 'Lattage — lame d\'air ventilée', t: d.batten, color: '#d6ad78', kind: 'battens', role: 'l\'air qui circule sèche la paroi' });
      out.push({ id: 'osb', label: 'Panneau OSB', t: d.panel, color: '#d8b67f', kind: 'slab', role: 'support du liège' });
      out.push({ id: 'impermeable', label: 'Couche d\'imperméabilisation', t: Math.max(d.seal, FILM), film: d.seal < 0.001, color: '#56606a', kind: 'slab', role: 'étanchéité sous le liège' });
      out.push({ id: 'liege', label: 'Liège projeté', t: d.cork, color: '#8a5a37', kind: 'slab', role: 'peau extérieure' });
    } else {
      out.push({ id: 'structure', label: 'Structure bois', t: d.structure, color: '#c8955c', kind: 'frame', role: 'porte le dôme' });
      out.push({ id: 'toile', label: 'Toile', t: FILM, film: true, color: '#ece4d0', kind: 'slab', role: 'peau extérieure tendue' });
    }
    return out;
  }
  const thickness = l => l.film ? 'film' : mm(l.t);
  const total = ls => ls.reduce((s, l) => s + l.t, 0);

  // morceau de paroi à montrer : une face à mi-hauteur et ses voisines (côté par côté), en coordonnées du dôme.
  // dome = { points: [{ _id, x, y, z }], faces: [{ pointIds }] } ; le centre de la sphère est l'origine.
  function patch(dome, yaw) {
    const P = new Map(dome.points.map(p => [p._id, p])), F = dome.faces.map(f => f.pointIds.map(id => P.get(id)));
    const ys = dome.points.map(p => p.y), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const dir = [Math.sin(yaw || 0.6), Math.cos(yaw || 0.6)];
    let best = 0, score = -Infinity;
    F.forEach((t, i) => { const c = cen(t), r = Math.hypot(c.x, c.z) || 1, h = (c.y - y0) / ((y1 - y0) || 1);
      const s = (c.x * dir[0] + c.z * dir[1]) / r - 2 * Math.abs(h - 0.45); if (s > score) { score = s; best = i; } });
    const key = (a, b) => a._id < b._id ? a._id + '-' + b._id : b._id + '-' + a._id, mine = new Set([0, 1, 2].map(k => key(F[best][k], F[best][(k + 1) % 3])));
    const tris = [F[best]];
    F.forEach((t, i) => { if (i !== best && [0, 1, 2].some(k => mine.has(key(t[k], t[(k + 1) % 3])))) tris.push(t); });
    return tris.map(t => t.map(p => ({ x: p.x, y: p.y, z: p.z })));
  }
  function cen(t) { return { x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3, z: (t[0].z + t[1].z + t[2].z) / 3 }; }

  const CoverLayers = { FINISHES, DEFAULTS, layers, thickness, total, patch, finishOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = CoverLayers;
  global.CoverLayers = CoverLayers;
})(typeof window !== 'undefined' ? window : globalThis);
