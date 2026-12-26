// Ossature de la mezzanine (mezz-frame.js) — idée n° 8, aménagement, étape 2
// Usage : node tests/node/mezz-frame.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const E = require(path.join(SRC, 'dome-engine.js')), Z = require(path.join(SRC, 'design.js')), F = require(path.join(SRC, 'floor.js'));
global.Lumber = require(path.join(SRC, 'lumber.js'));
const M = require(path.join(SRC, 'mezz-frame.js'));
const fails = []; let n = 0;
const check = (ok, msg) => { n++; console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) fails.push(msg); };
const near = (a, b, t) => Math.abs(a - b) <= t;

const dome = E.generateDome({ base: 'Icosahedron', subdivClass: 'I', detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', radius: 2.5 });
check(dome.points.length === 61 && dome.lines.length === 165, 'dôme de référence inchangé (61 nœuds, 165 montants)');
const model = Z.domeModel(dome);
const run = (shape, frame, extra) => { const mezz = Object.assign({}, Z.defaultState().mezz, { on: true, shape }, extra || {});
  return M.layout(Z.mezzPolygon(model, mezz), Z.section(model, mezz.h), mezz, frame, F, Z.section(model, 0)); };
const W = { wallSupport: 'paroi' };

// 1. calcul d'une pièce et d'un poteau (vérifiés à la main)
const c = F.checkPiece({ w: 0.038, d: 0.184, grade: 'C16' }, 2.0, 0.25, 1.0);
const g = 0.25 + 370 * 9.81e-3 * 0.038 * 0.184, qd = 1.35 * g + 1.5;
check(near(c.bending, qd * 2000 * 2000 / 8 / (38 * 184 * 184 / 6) / (0.8 * 16 / 1.3), 1e-9), 'flexion CLS 38 × 184 C16 sur 2 m : ' + Math.round(c.bending * 100) + ' % (calcul à la main)');
const p = F.checkPost({ w: 0.1, d: 0.1, grade: 'C24' }, 2.0, 10);
const lam = 2000 / (100 / Math.sqrt(12)), lr = lam / Math.PI * Math.sqrt(21 / 7400), k = 0.5 * (1 + 0.2 * (lr - 0.3) + lr * lr), kc = 1 / (k + Math.sqrt(k * k - lr * lr));
check(near(p.kc, kc, 1e-12) && near(p.compression, 10000 / 10000 / (kc * 0.8 * 21 / 1.3), 1e-9), 'poteau 100 × 100 C24, 2 m, 10 kN : flambement kc = ' + kc.toFixed(3));

// 2. demi-cercle (par défaut)
const d = run('demi', W);
check(d.ok && d.joists.length >= 5 && d.joists.every(j => j.ends.indexOf('paroi') >= 0 && j.ends.indexOf('poutre') >= 0), 'demi-cercle : ' + d.joists.length + ' solives, chacune de la poutre de rive à la paroi');
check(d.beams.length === 1 && d.joists.every(j => near(j.span, j.a && j.b ? Math.hypot(j.b.x - j.a.x, j.b.z - j.a.z) : 0, 1e-9)), 'une poutre de rive droite');
check(d.check.joist.ok && d.check.beams.every(b => b.ok), 'solives CLS 38 × 184 et poutre KVH 80 × 200 : tout passe');
check(d.warnings.some(w => w.indexOf('Épaisseur réglée 150 mm') === 0) && near(d.thickNeed, 0.022 + 0.2, 1e-9), 'épaisseur 150 mm trop faible : 222 mm conseillés');
check(d.warnings.some(w => w.indexOf('paroi') >= 0 && w.indexOf('🟠') >= 0), 'appui sur la paroi signalé 🟠');
check(!run('demi', W, { thick: 0.23 }).warnings.some(w => w.indexOf('Épaisseur') === 0), 'épaisseur 0,23 m : plus d\'alerte');

// 3. côtés droits : solives de rive + 2 poteaux aux angles
const r = run('droit', W);
check(r.joists.filter(j => j.rim).length === 2 && r.posts.length === 2 && r.ok, 'côtés droits : 2 solives de rive, 2 poteaux aux angles libres');
check(r.check.post.ok && r.check.post.compression < 0.2, 'poteaux KVH 100 × 100 : ' + Math.round(r.check.post.compression * 100) + ' %');

// 4. secteur : bord intérieur en arc remplacé par des cordes
const s = run('secteur', W);
check(s.ok && s.beams.length >= 1 && s.beams.length <= 4 && s.posts.length >= 1, 'secteur : ' + s.beams.length + ' poutres (cordes), ' + s.posts.length + ' poteau(x)');

// 5. sections trop faibles → conseil ; poteaux intermédiaires ajoutés quand la poutre est faible
const w = run('demi', { joistSection: 'cls-38x89', wallSupport: 'paroi' });
check(!w.ok && !w.check.joist.ok && w.check.joist.suggest === 'cls-38x140', 'solives CLS 38 × 89 trop faibles → au moins CLS 38 × 140');
const b = run('droit', { beamSection: 'cls-38x89', wallSupport: 'paroi' });
check(b.beams[0].inner > 0 && b.posts.length > 2 && b.check.beams[0].ok, 'poutre CLS 38 × 89 : ' + b.beams[0].inner + ' poteau(x) intermédiaire(s) ajouté(s)');
const e6 = run('demi', { spacing: 0.6, wallSupport: 'paroi' }), e3 = run('demi', { spacing: 0.3, wallSupport: 'paroi' });
check(e3.joists.length > e6.joists.length && e3.check.joist.max < e6.check.joist.max, 'entraxe 30 cm : plus de solives, moins chargées qu\'à 60 cm');

// 6. pièces à couper
check(d.pieces.joists.length === d.joists.length && d.pieces.joists.every(pc => pc.len < pc.axis && pc.len > 0.2), 'solives : raccourcies (sabot côté poutre, jeu côté paroi)');
check(r.pieces.beams.length === r.beams.length && r.pieces.posts.length === 2 && near(r.pieces.posts[0].len, r.postHeight, 1e-12), 'poutres et poteaux listés');
check(run('demi', { joistSection: 'zzz-1x1', joint: 'colle', wallSupport: 'mur' }).options.joistSection === 'cls-38x184' && run('demi', { wallSupport: 'mur' }).options.wallSupport === 'poteaux', 'choix inconnu (ancien projet) : valeurs par défaut');

// 7. mezzanine indépendante (par défaut) : poutre côté paroi sur poteaux, la paroi ne porte rien
const ind = run('demi', {}, { thick: 0.23 });
check(ind.options.wallSupport === 'poteaux' && ind.ok, 'par défaut : mezzanine indépendante, tout passe');
check(ind.beams.some(bm => bm.kind === 'appui') && ind.beams.filter(bm => bm.kind === 'rive').length === 1, 'poutres côté paroi ajoutées, une poutre de rive');
check(ind.posts.length > d.posts.length && !ind.warnings.some(x => x.indexOf('montants du dôme') >= 0) && ind.warnings.some(x => x.indexOf('la paroi ne porte rien') >= 0), 'poteaux côté paroi ; aucune charge sur les montants ; contreventement rappelé');
const inner = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], q = poly[j]; if ((a.z > pt.z) !== (q.z > pt.z) && pt.x < (q.x - a.x) * (pt.z - a.z) / (q.z - a.z) + a.x) c = !c; } return c; };
check(ind.posts.every(pt => inner(pt.at, Z.section(model, 0))), 'tous les poteaux tiennent dans le dôme au sol');
check(ind.pieces.beams.some(pc => pc.what === 'poutre côté paroi') && ind.pieces.joists.every(pc => pc.len < pc.axis), 'débits : poutres côté paroi, solives raccourcies aux deux bouts (sabots)');

// rendu 3D (NOMAD-2026-018) : rien de la mezzanine (plancher, garde-corps, ossature) ne sort de la couverture
{
  require(path.join(SRC, 'design3d.js')); const D3 = globalThis.Design3D, model = Z.domeModel(dome);
  for (const shape of ['demi', 'secteur', 'droit']) for (const h of [1.8, 2.2, 2.5]) {
    const st = Z.defaultState(), opts = { style: 'real', toile: 'coupe', models: new Map() };
    const n0 = D3.buildScene(Z, model, st, opts).draws[0].data.length;
    st.mezz = Object.assign({}, st.mezz, { on: true, shape, h });
    const mp = Z.mezzPolygon(model, st.mezz); if (!mp) continue;
    st.mezz.frame = Object.assign({}, M.DEFAULTS);
    const d = D3.buildScene(Z, model, st, Object.assign({}, opts, { mezzFrame: Object.assign({ deckThickness: M.DECK }, M.layout(mp, Z.section(model, st.mezz.h), st.mezz, st.mezz.frame, F, Z.section(model, 0))) })).draws[0].data;
    let worst = -1, cnt = 0;
    for (let o = n0; o < d.length; o += 13) { const x = d[o], y = d[o + 1], z = d[o + 2]; if (y < 0.05) continue; cnt++;
      const c = Z.ceilingAt(model, x, z); worst = Math.max(worst, c === null ? 9 : y - c); }
    // tolérance 45 mm à la verticale : épaisseur montant + toile (26 mm d'équerre à la face), plus grande sur la pente de la paroi
    check(cnt > 0 && worst < 0.045, 'mezzanine ' + shape + ' à ' + h + ' m : rien ne dépasse la couverture (pire ' + Math.round(worst * 1000) + ' mm au-dessus)');
  }
  // dehors, l'objet repose sur le sol ; sous un plancher sur pilotis le sol est plus bas
  const st = Z.defaultState(), ext = { type: 'rond', zone: 'ext', x: 3.6, z: 0, w: 0.8, d: 0.8, h: 0.6 }, inn = { type: 'rond', x: 0.5, z: 0, w: 0.8, d: 0.8, h: 0.6 };
  check(Z.baseY(model, st, ext, -0.62) === -0.62 && Z.baseY(model, st, inn, -0.62) === 0 && Z.baseY(model, st, Object.assign({}, ext, { zone: undefined }), -0.62) === -0.62 &&
    Z.baseY(model, Object.assign({}, st, { mezz: Object.assign({}, st.mezz, { h: 2.2 }) }), Object.assign({}, inn, { level: 1 }), -0.62) === 2.2, 'hauteur de pose : sol extérieur, plancher du dôme ou mezzanine');
}

// plancher de mezzanine ajusté (NOMAD-2026-018) : arrêté contre la face intérieure des montants + jeu, sur toute son épaisseur
{
  const model = Z.domeModel(dome), mz = Object.assign({}, Z.defaultState().mezz, { on: true, h: 2.2 });
  const raw = Z.mezzPolygon(model, mz);
  check(raw && Math.abs(M.area(raw) - M.area(Z.mezzPolygon(Object.assign({}, model, { wallInset: 0 }), mz))) < 1e-12, 'sans épaisseur de montant : contour inchangé');
  const inner = Object.assign({}, model, { wallInset: 0.0575 }), mp = Z.mezzPolygon(inner, mz);
  // distance de chaque coin du panneau (haut et bas) à chaque face, d'équerre
  const c0 = { x: 0, y: model.height * 0.3, z: 0 }; let worst = 9;
  mp.forEach(q => [mz.h, mz.h - Z.MEZZ_DECK].forEach(y => model.tris.forEach(t => {
    const [A, B, C] = t, u = [B.x - A.x, B.y - A.y, B.z - A.z], v = [C.x - A.x, C.y - A.y, C.z - A.z];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(...n); n = n.map(x => x / L);
    if (n[0] * (A.x - c0.x) + n[1] * (A.y - c0.y) + n[2] * (A.z - c0.z) < 0) n = n.map(x => -x);
    worst = Math.min(worst, n[0] * (A.x - q.x) + n[1] * (A.y - y) + n[2] * (A.z - q.z)); })));
  check(mp && M.area(mp) < M.area(raw) && worst > 0.0575 - 1e-6 && worst < 0.0575 + 0.02, 'montant 95 mm centré + 1 cm : plancher à ' + Math.round(worst * 1000) + ' mm des faces (≥ 57,5 mm), haut et bas du panneau');
  // plan de découpe : les panneaux couvrent exactement le plancher, chacun tient dans un panneau 2,44 × 1,22
  for (const shape of ['demi', 'secteur', 'droit']) {
    const z = Object.assign({}, mz, { shape }), poly = Z.mezzPolygon(inner, z); if (!poly) continue;
    const dk = M.deckPanels(poly, z);
    check(Math.abs(dk.area - M.area(poly)) < 1e-6 && dk.panels.every(p => p.pts.every(q => q.x >= -1 && q.x <= 2441 && q.y >= -1 && q.y <= 1221)) &&
      new Set(dk.panels.map(p => p.ref)).size === dk.sheets && dk.panels.every(p => p.full || p.cuts.length > 0),
      'plancher ' + shape + ' : ' + dk.sheets + ' panneaux (' + dk.panels.filter(p => p.full).length + ' entiers), surface couverte exactement, chaque morceau dans son panneau');
  }
  const lr = M.layout(mp, Z.mezzWall(inner, mz), mz, {}, F, Z.section(model, 0)), l0 = M.layout(raw, Z.section(model, mz.h), mz, {}, F, Z.section(model, 0));
  check(lr.ok && lr.beams.filter(b => b.kind === 'rive').length === l0.beams.filter(b => b.kind === 'rive').length && lr.joists.every(j => j.ends.indexOf('paroi') >= 0) && lr.deck && lr.deck.sheets > 0, 'ossature sur le plancher ajusté : mêmes poutres de rive, solives toujours appuyées côté paroi, plan de découpe fourni');
}

console.log('\n' + (fails.length ? fails.length + ' échec(s) sur ' + n : 'TOUT PASSE (' + n + ')'));
process.exit(fails.length ? 1 : 0);
