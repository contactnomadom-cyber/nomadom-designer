// NOMAD-2026-011 — Panneaux Cover+ : copies identiques, matière, surface (panneaux.js)
// Usage : node tests/node/panneaux.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const req = (f, d) => { try { return require(path.join(SRC, f)); } catch (e) { return require(path.resolve(d, f)); } };
const E = req('dome-engine.js', 'src/core'), PN = req('panneaux.js', 'src/fabrication'), PF = req('panneau-fiche.js', 'src/fabrication');
const deps = { Unfold: req('unfold.js', 'src/geometry'), Toile: req('toile.js', 'src/textile'), Export: req('export.js', 'src/fabrication') };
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
check(h.includes('Gabarit #1') && h.includes('data-pn-mat="1"') && h.includes('data-pn-qty="1"') && h.includes('value="3"') && h.includes('PVC cristal') && h.includes('data-pn-move="1:1:1"') && h.includes('Total'), 'liste HTML : matière, exemplaires, copies, total');
const p3 = PN.make(3, pair); p3.qty = 5;
check(PN.html([p3], dome).includes('emplacement(s) identique(s) libre(s)'), 'moins d\'emplacements que d\'exemplaires : avertissement');
check(PN.html([], dome) === '', 'aucun panneau : rien à afficher');

// ---- fiche de traçage d'un panneau (panneau-fiche.js) ----
const sh = PF.sheet(dome, pair, deps, 0.02);
check(sh && sh.triangles.length === 2 && sh.points.length === 4 && sh.nOut === 4 && !sh.holes, 'fiche : 2 triangles voisins → losange de 4 points de contour');
check(sh.edges.every(e => Math.abs(e.length - e.length3D) < 0.001), 'fiche : longueurs à plat = longueurs réelles sur le dôme (< 1 mm), sans vague');
check(sh.cutLength > sh.length && sh.cutWidth > sh.width && sh.margin === 0.02, 'fiche : le contour de coupe dépasse la ligne de couture (marge 20 mm)');
check(sh.cut.every(v => v.x > -1e-9 && v.y > -1e-9) && Math.min(...sh.cut.map(v => v.x)) < 1e-9 && Math.min(...sh.cut.map(v => v.y)) < 1e-9, 'fiche : origine en bas à gauche du contour de coupe');
// un nœud entouré de tous ses triangles : il y a des points intérieurs, tous tracés
const node = F[10].pointIds[0], ring = F.filter(f => f.pointIds.includes(node)).map(f => f.index).sort((x, y) => x - y);
const shRing = PF.sheet(dome, ring, deps, 0.03);
check(shRing && PN.connected(dome, ring) && shRing.triangles.length === ring.length && shRing.points.length > shRing.nOut - 1, 'fiche d\'un nœud entouré : tous les points sont repris (' + shRing.points.length + ' points dont ' + (shRing.points.length - shRing.nOut) + ' intérieur(s))');
const steps = deps.Export.triangulationSteps({ triangles: shRing.triangles, points: shRing.points });
check(steps.filter(s => s.kind === 'point').length + 2 >= shRing.points.length - 0 && steps[0].kind === 'base', 'fiche : le tracé par deux arcs atteint chaque point (' + steps.length + ' étapes)');
// ordre de traçage : on avance de gauche à droite (axe X) ; le point le plus à gauche est dans la base ou le 1er point
const xmin = Math.min(...shRing.points.map(q => q.x)), first3 = [steps[0].a, steps[0].b, steps[1].p];
check(first3.some(q => Math.abs(q.x - xmin) < 1e-9), 'traçage : on part du point le plus à gauche (axe X)');
const pxs = steps.filter(q => q.kind === 'point').map(q => q.p.x), inv = pxs.slice(1).filter((x, i) => x < pxs[i] - 1e-9).length;
check(new Set(steps.filter(q => q.kind === 'point').map(q => q.p.label)).size === pxs.length && inv <= Math.ceil(pxs.length / 2), 'traçage : chaque point une seule fois, ordre global croissant en X (' + inv + ' retour(s) sur ' + pxs.length + ')');
// test de laize / marges (laizeTest) : largeur fictive 300 mm + 2 × marge
const fake = m => 0.3 + 2 * m, R = PN.laizeTest(fake, { laizeMm: 400, selvageMm: 10, marginMm: 20 });
check(R.usableMm === 380 && Math.abs(R.widthMm - 340) < 1e-6 && R.fits && Math.abs(R.minLaizeMm - 360) < 1e-6, 'laizeTest : 400 mm − 2×10 = 380 utiles ; coupe 340 ; laize minimale 360');
check(R.maxMarginMm === 40, 'laizeTest : marge maximale = 40 mm (300 + 80 = 380) : ' + R.maxMarginMm);
const R2 = PN.laizeTest(fake, { laizeMm: 400, selvageMm: 10, marginMm: 50 });
check(!R2.fits && Math.abs(R2.overMm - 20) < 1e-6, 'laizeTest : marge 50 → dépasse de 20 mm');
const Rw = PN.laizeTest(fake, { laizeMm: 400, selvageMm: 10, marginMm: 50, widthMm: 330 });
check(Rw.fits && Math.abs(Rw.widthMm - 330) < 1e-6 && Math.abs(Rw.overMm + 50) < 1e-6 && Rw.table.length === PN.MARGIN_STEPS.length, 'laizeTest : largeur réelle du gabarit (marges A / B / ourlet) prise pour le verdict');
check(PN.laizeTest(fake, { laizeMm: 250, selvageMm: 0, marginMm: 0 }).maxMarginMm === null, 'laizeTest : laize trop étroite même sans marge → pas de marge possible');
check(PN.laizeTest(fake, { laizeMm: 5000, selvageMm: 0, marginMm: 0 }).maxMarginMm === 200, 'laizeTest : très grande laize → toutes les marges rentrent (200)');
check(R.table.length === PN.MARGIN_STEPS.length && R.table.every((r, i) => i === 0 || r.widthMm >= R.table[i - 1].widthMm), 'laizeTest : tableau des marges croissant');
const wAt = m => PF.sheet(dome, pair, deps, m).cutWidth, Rr = PN.laizeTest(wAt, { laizeMm: 1500, selvageMm: 10, marginMm: 20 });
check(Rr.fits && Rr.maxMarginMm > 20 && Math.abs(Rr.widthMm - wAt(0.02) * 1000) < 1e-6, 'laizeTest sur le vrai gabarit : rentre dans 1500, marge max ' + Rr.maxMarginMm + ' mm');
const Rn = PN.laizeTest(wAt, { laizeMm: Math.round(Rr.widthMm + 2), selvageMm: 0, marginMm: 20 });
check(Rn.fits && PN.laizeTest(wAt, { laizeMm: Math.round(Rr.widthMm - 5), selvageMm: 0, marginMm: 20 }).fits === false, 'laizeTest sur le vrai gabarit : bascule rentre / ne rentre pas à la laize minimale');
check(PN.laizeBox({ id: 1 }, { label: 'PVC <b>', laize: 1400, selvage: 0, margin: 20 }, Rr).includes('Rentre') && !PN.laizeBox({ id: 1 }, { label: '<script>', laize: 1, selvage: 0, margin: 0 }, null).includes('<script>'), 'bloc HTML : tableau présent, libellé échappé');
// hauteur : le sommet du dôme est en haut
const hm = shRing.points.reduce((t, q) => t + q.h, 0) / shRing.points.length, ym = shRing.points.reduce((t, q) => t + q.y, 0) / shRing.points.length;
check(shRing.points.reduce((t, q) => t + (q.h - hm) * (q.y - ym), 0) >= 0, 'fiche : le sommet du dôme est en haut de la fiche (hauteur réelle croissante avec Y)');
const meta = { title: 'Fiches', dome: '3V Kruschke 7/12', structure: 'nœud à nœud', seams: 'Couture simple A20/B20', laize: '1500 mm (utile 1480)', usable: 1.48, selvage: 0.01, date: '10/12/2026', materials: PN.MATERIALS };
const pt = PN.make(1, pair, 0.02); pt.qty = 3; pt.copies = pl;
const html = PF.document([pt], dome, deps, meta);
check(html.includes('Gabarit #1') && html.includes('Méthode corde') && html.includes('Où va chaque exemplaire') && html.includes('K1') && html.includes('<svg') && html.includes('Contrôle des angles'), 'document : page de traçage complète (coupon, corde + équerre, contrôles, exemplaires)');
check(html.includes('soit <b>') && html.includes('de rouleau'), 'toile : longueur de coupon pour tous les exemplaires');
const pp = PN.make(2, pair, 0.02); pp.material = 'pvc'; pp.copies = [pair];
const htmlP = PF.document([pp], dome, deps, meta);
check(htmlP.includes('PVC cristal') && htmlP.includes('à valider en atelier') && !htmlP.includes('de rouleau'), 'PVC cristal : fiche sans rouleau ni lisière, avec la réserve d\'atelier');
check(PF.document([], dome, deps, meta) === '' && PF.sheet(dome, [], deps, 0.02) === null, 'aucun panneau : pas de document ; groupe vide : pas de fiche');
const tiny = PN.make(3, one, 0); const sT = PF.sheet(dome, one, deps, 0);
check(sT && sT.cut.length === 3 && Math.abs(sT.cutLength * sT.cutWidth) > 0.01, 'un seul triangle, marge 0 : fiche triangulaire');
// ----- laize manquante (étape 4) : coupe sur arêtes de triangles, bande reprise par le voisin -----
{
  const adj = dome.faceAdjacency;
  const grow = (start, n) => { const S = [start], seen = new Set(S); for (let i = 0; i < S.length && S.length < n; i++) (adj[S[i]] || []).forEach(a => { if (S.length < n && !seen.has(a.neighbor)) { seen.add(a.neighbor); S.push(a.neighbor); } }); return S; };
  const measure = faces => { const sh = PF.sheet(dome, faces, deps, 0, null); if (!sh) return { width: Infinity, tops: new Map() }; const tops = new Map(); sh.triangles.forEach(t => tops.set(t.idx, Math.max(...t.pts.map(q => q.y)))); return { width: sh.cutWidth, tops }; };
  const group = grow(0, 30);
  const w0 = measure(group).width, U = w0 * 0.6;
  const r = PN.splitToFit(dome, group, measure, U);
  check(r.ok && r.widthAfter <= U + 1e-9, 'laize manquante : la partie gardée tient dans la laize utile (' + (r.ok ? (r.widthAfter).toFixed(3) : r.reason) + ' ≤ ' + U.toFixed(3) + ')');
  check(r.ok && r.band.length > 0 && r.keep.length + r.band.length === group.length && r.keep.every(f => group.includes(f)), 'laize manquante : bande = triangles retirés, rien perdu ni inventé');
  check(r.ok && PN.connected(dome, r.keep), 'laize manquante : la partie gardée reste d\'un seul morceau (coupe sur arêtes)');
  const rFit = PN.splitToFit(dome, group, measure, w0 + 1);
  check(rFit.ok && rFit.band.length === 0, 'gabarit qui tient : aucune bande retirée');
  const nb = grow(r.band[0], 12).filter(f => !group.includes(f) && !r.band.includes(f)).slice(0, 12);
  check(PN.neighbourFor(dome, r.band, [{ id: 7, faces: nb }, { id: 8, faces: [] }]) === 7, 'voisin : le gabarit qui touche la bande est choisi');
  check(PN.neighbourFor(dome, r.band, [{ id: 8, faces: [] }]) === null, 'aucun voisin touchant la bande : pas de voisin choisi');
}
// découpe personnalisée : les triangles d'un gabarit sortent des étages ; sans exclusion, rien ne change
{
  const makeEt = req('etages.js', 'src/textile');
  const plain = makeEt(dome), same = makeEt(dome, new Set());
  const count = et => et.plan(0.5, 0.01, {}).reduce((a, b) => a + b.pieces.length, 0);
  check(count(plain) === count(same), 'découpe sans gabarit : même nombre de morceaux qu\'avant');
  const gab = new Set(c1.map(c => c.faces[0]).concat([one[0]]));
  const cust = makeEt(dome, gab);
  const used = cust.plan(0.5, 0.01, {}).flatMap(b => b.pieces.flatMap(pc => pc.chain));
  check(used.length > 0 && used.every(i => !gab.has(i)), 'découpe personnalisée : aucun triangle de gabarit dans les étages');
  check(used.length === F.length - gab.size, 'découpe personnalisée : tous les autres triangles restent découpés (' + used.length + ')');
}
// fiches de traçage : la première page donne la matière à commander par référence de rouleau
{
  const pan = PN.make(1, [F[10].index], 0.02);
  const meta = { title: 't', selvage: 0.01, usable: 1.3, materials: PN.MATERIALS, refTotals: [{ name: 'PVC cristal 1820', material: 'PVC cristal', laize: 1.82, U: 1.8, metres: 3.21, names: ['G1·1', 'G2·1'] }] };
  const html = PF.document([pan], dome, deps, meta, req('etages.js', 'src/textile')(dome).nodeLabels());
  check(html.includes('Matière à commander') && html.includes('PVC cristal 1820') && html.includes('3,21'), 'fiches : page « Matière à commander » avec la référence et sa longueur');
  check(html.indexOf('Matière à commander') < html.indexOf('Gabarit #1'), 'fiches : la matière à commander vient en tout début');
}
console.log('\n' + (fails.length ? fails.length + ' échec(s) sur ' + n : 'TOUT PASSE (' + n + ' contrôles)'));
process.exit(fails.length ? 1 : 0);
