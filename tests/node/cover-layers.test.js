// Couches de la couverture et morceau de paroi de la vue éclatée (NOMAD-2026-019)
// Usage : node tests/node/cover-layers.test.js <dossier des modules>
'use strict';
const path = require('path');
const dir = process.argv[2] || path.resolve(__dirname, '../../src/client');
const CL = require(path.join(dir, 'cover-layers.js')), E = require(path.join(dir, path.basename(dir) === 'client' ? '../core/dome-engine.js' : 'dome-engine.js'));
let nFail = 0; const check = (c, m) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m); if (!c) nFail++; };

// 1. ordre des couches liège, de l'intérieur vers l'extérieur (liste donnée par Nathan, 29/12/2026)
const L = CL.layers('liege', 'aucune').map(l => l.id);
check(L.join() === 'pare-vapeur,structure,pare-pluie,lattage,osb,impermeable,liege', 'liège : ' + L.join(' → '));
const st = CL.layers('liege', 'aucune').find(l => l.id === 'structure');
check(Math.abs(st.t - 0.095) < 1e-9 && Math.abs(st.insulation - 0.080) < 1e-9, 'structure 95 mm, isolant 80 mm entre les pièces');
const d = CL.layers('liege', 'aucune', { structure: 0.145, insulation: 0.2, batten: 0.04, panel: 0.022, seal: 0.003, cork: 0.03 });
check(Math.abs(CL.total(d) - (0.145 + 0.04 + 0.022 + 0.003 + 0.03 + 0.001)) < 1e-9, 'épaisseurs réglées dans Base reprises (total ' + Math.round(CL.total(d) * 1000) + ' mm)');
check(d.find(l => l.id === 'structure').insulation === 0.145, 'isolant jamais plus épais que la structure');
// 2. finitions, aussi sous la toile
check(CL.FINISHES.map(f => f.id).join() === 'aucune,coton,tripli,tripli-liege,argile', 'finitions : ' + CL.FINISHES.map(f => f.label).join(', '));
const tl = CL.layers('liege', 'tripli-liege').map(l => l.id);
check(tl[0] === 'liege-int' && tl[1] === 'tripli' && tl[2] === 'pare-vapeur', 'tri-pli + liège : côté pièce, avant le pare-vapeur');
const toile = CL.layers('toile', 'coton').map(l => l.id);
check(toile.join() === 'coton,structure,toile', 'toile avec finition coton : ' + toile.join(' → '));
check(CL.layers('toile', 'inconnue').map(l => l.id).join() === 'structure,toile', 'finition inconnue : aucune');
check(CL.layers('liege', 'argile').every(l => l.t > 0 && l.label && l.color), 'chaque couche a un nom, une épaisseur, une couleur');
// 3. morceau de paroi : une face et ses voisines, sur les deux dômes de référence
[['3V Kruschke 7/12 Ø 5 m', { subdivMethod: 'Kruschke', detail: 3, radius: 2.5, partial: '7/12' }], ['2V Chords 1/2 Ø 5,30 m', { subdivMethod: 'Chords', detail: 2, radius: 2.65, partial: '1/2' }]].forEach(([name, p]) => {
  const dome = E.generateDome(Object.assign({ base: 'Icosahedron', subdivClass: 'I' }, p)), tris = CL.patch(dome);
  check(tris.length === 4, name + ' : morceau de 4 triangles (' + tris.length + ')');
  const ys = dome.points.map(q => q.y), cy = tris[0].reduce((s, q) => s + q.y, 0) / 3, h = (cy - Math.min(...ys)) / (Math.max(...ys) - Math.min(...ys));
  check(h > 0.15 && h < 0.8, name + ' : face à mi-hauteur (' + h.toFixed(2) + ')');
});
// 4. vitrine : aucun terme de fabrication
const FAB = /patron|gabarit|découpe|laize|couture|plan de coupe|montant|débit/i;
check(!CL.layers('liege', 'tripli-liege').concat(CL.layers('toile', 'argile')).some(l => FAB.test(l.label + ' ' + (l.role || ''))), 'noms des couches sans terme de fabrication');
console.log(nFail ? '\n' + nFail + ' échec(s)' : '\nTOUT PASSE'); process.exit(nFail ? 1 : 0);
