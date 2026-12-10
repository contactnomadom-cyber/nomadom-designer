// NOMAD-2026-011 — Panneaux Cover+ : copies identiques, matière, surface (panneaux.js)
// Usage : node tests/node/panneaux.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const req = (f, d) => { try { return require(path.join(SRC, f)); } catch (e) { return require(path.resolve(d, f)); } };
const E = req('dome-engine.js', 'src/core'), PN = req('panneaux.js', 'src/fabrication');
const fails = []; let n = 0;
const check = (ok, msg) => { n++; console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) fails.push(msg); };

const dome = E.generateDome({ base: 'Icosahedron', subdivClass: 'I', detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', radius: 2.5 });
const F = dome.faces;
check(F.length > 50 && dome.faceAdjacency && dome.pointById, 'dôme de référence 3V Kruschke 7/12 chargé');

// un triangle seul : les copies sont les triangles de même forme, jamais lui-même
const one = [F[10].index];
const c1 = PN.candidates(dome, one);
check(c1.length >= 5 && c1.every(c => c.faces.length === 1 && c.faces[0] !== one[0]), 'un triangle : plusieurs emplacements identiques, jamais lui-même (' + c1.length + ')');
// chaque copie a bien les mêmes côtés (au millimètre)
const sides = id => { const f = F.find(x => x.index === id), P = f.pointIds.map(i => dome.pointById.get(i)); return [0, 1, 2].map(i => Math.hypot(P[i].x - P[(i + 1) % 3].x, P[i].y - P[(i + 1) % 3].y, P[i].z - P[(i + 1) % 3].z)).sort((a, b) => a - b); };
check(c1.every(c => sides(c.faces[0]).every((v, i) => Math.abs(v - sides(one[0])[i]) < 0.002)), 'copies d\'un triangle : trois côtés égaux au modèle (< 2 mm)');

// un groupe de deux triangles voisins
const a = F[10].index, nb = dome.faceAdjacency[a][0].neighbor, pair = [a, nb].sort((x, y) => x - y);
const c2 = PN.candidates(dome, pair);
check(PN.connected(dome, pair) && c2.length >= 1 && c2.every(c => c.faces.length === 2 && PN.connected(dome, c.faces)), 'groupe de 2 triangles : copies de 2 triangles voisins (' + c2.length + ')');
const pl = PN.place(dome, pair, c2, 3);
const all = pl.flat();
check(pl.length === 3 && new Set(all).size === all.length, 'qté 3 : le modèle + 2 copies, aucun triangle utilisé deux fois');
check(PN.place(dome, pair, c2, 1).length === 1, 'qté 1 : le modèle seul');
const big = PN.place(dome, pair, c2, 500);
check(big.length === 1 + new Set(big.slice(1).flat()).size / 2 && new Set(big.flat()).size === big.flat().length, 'qté excessive : on s\'arrête aux emplacements libres, sans chevauchement');

// déplacement d'une copie
const mv = PN.move(dome, pl, 1, c2, 1);
check(mv.length === 3 && mv[0].join() === pair.join() && new Set(mv.flat()).size === mv.flat().length, 'déplacer la copie 2 : modèle inchangé, pas de chevauchement');
check(PN.move(dome, pl, 0, c2, 1) === pl, 'le modèle (copie 1) ne se déplace pas');

// groupe non connecté : aucune copie
const far = [F[0].index, F[F.length - 1].index];
check(!PN.connected(dome, far) && PN.candidates(dome, far).length === 0, 'groupe non connecté : refusé, aucune copie');
check(PN.candidates(dome, []).length === 0, 'groupe vide : aucune copie');

// surface
const tri = PN.area(dome, one);
check(tri > 0.05 && tri < 1 && Math.abs(PN.area(dome, pair) - (PN.area(dome, [pair[0]]) + PN.area(dome, [pair[1]]))) < 1e-9, 'surface : positive et additive');

// matières et HTML
check(PN.MATERIALS.toile && PN.MATERIALS.pvc && /cristal/i.test(PN.MATERIALS.pvc.label), 'deux matières : toile et PVC cristal transparent');
const p1 = PN.make(1, pair); p1.material = 'pvc'; p1.qty = 3; p1.copies = pl;
const h = PN.html([p1, PN.make(2, one)], dome, '1:1');
check(h.includes('Panneau #1') && h.includes('data-pn-mat="1"') && h.includes('data-pn-qty="1"') && h.includes('value="3"') && h.includes('PVC cristal') && h.includes('data-pn-move="1:1:1"') && h.includes('Total'), 'liste HTML : matière, exemplaires, copies, total');
const p3 = PN.make(3, pair); p3.qty = 5;
check(PN.html([p3], dome).includes('emplacement(s) identique(s) libre(s)'), 'moins d\'emplacements que d\'exemplaires : avertissement');
check(PN.html([], dome) === '', 'aucun panneau : rien à afficher');
console.log('\n' + (fails.length ? fails.length + ' échec(s) sur ' + n : 'TOUT PASSE (' + n + ' contrôles)'));
process.exit(fails.length ? 1 : 0);
