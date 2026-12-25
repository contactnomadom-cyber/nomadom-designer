// Modèles de la vitrine tirés des projets de l'atelier (NOMAD-2026-014) : src/client/catalogue.js
// Usage : node tests/node/client-catalogue.test.js [dist/nomadom-designer.html] [dist/nomadom-vitrine.html]
'use strict';
const path = require('path'), fs = require('fs');
const root = path.resolve(__dirname, '../..');
const AT = path.resolve(process.argv[2] || path.join(root, 'dist/nomadom-designer.html')), VIT = path.resolve(process.argv[3] || path.join(root, 'dist/nomadom-vitrine.html'));
let nFail = 0;
const check = (c, m) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m); if (!c) nFail++; };
const E = require(path.join(root, 'src/core/dome-engine.js')), O = require(path.join(root, 'src/geometry/ouvertures.js')), C = require(path.join(root, 'src/client/catalogue.js'));
const RESERVED = /patron|gabarit|d[ée]coupe|laize|couture|plan de coupe|montant|d[ée]bit/i;
const libs = { DomeEngine: E, Ouvertures: O, reserved: RESERVED };

// projet d'essai : dôme de référence 3V Kruschke 7/12 Ø 5 m ; porte d'aplomb sur le triangle du bas le plus à l'est (x+),
// ouverture fermée en hauteur côté z+ (fenêtre), meubles du Design (un sur la mezzanine)
const fields = { paramDetail: '3', paramMethod: 'Kruschke', paramSymmetry: 'Pentad', paramPartial: '7/12', paramAlign: false, paramDiameter: '5' };
const d = E.generateDome(Object.assign({ base: 'Icosahedron', subdivClass: 'I', radius: 2.5 }, C.baseParams(fields)));
const L = O.nodeLabels(d), byL = new Map([...L].map(([i, l]) => [l, i]));
const sel = new Set(d.lines.filter(l => l.selvage).map(l => l.pointIds.slice().sort((a, b) => a - b).join('-')));
let best = null;
d.faces.forEach((f, i) => { const e = [[0, 1], [1, 2], [2, 0]].map(([a, b]) => [f.pointIds[a], f.pointIds[b]]);
  const g = e.filter(([a, b]) => sel.has([a, b].sort((x, y) => x - y).join('-')));
  if (g.length === 1) { const x = f.pointIds.reduce((s, id) => s + d.pointById.get(id).x, 0); if (!best || x > best.x) best = { i, x, e: e.filter(p => p !== g[0]) }; } });
const pairs = best.e.map(([a, b]) => [L.get(a), L.get(b)].sort());
const ys = d.points.map(p => p.y), y0 = Math.min(...ys), H = Math.max(...ys) - y0;
const win = d.faces.findIndex(f => { const c = f.pointIds.map(id => d.pointById.get(id)); return c.reduce((s, p) => s + p.y / 3, 0) - y0 > H * 0.3 && c.reduce((s, p) => s + p.y / 3, 0) - y0 < H * 0.6 && c.reduce((s, p) => s + p.z / 3, 0) > 1; });
d.faces[win].pointIds.forEach((a, k, arr) => pairs.push([L.get(a), L.get(arr[(k + 1) % 3])].sort()));
const res = O.analyse(d, pairs.map(([a, b]) => O.edgeKey(byL.get(a), byL.get(b))));
const door = res.openings.find(o => o.closedByGround);
const key = door.seuil.map(k => k.split('-').map(id => L.get(+id)).sort().join('–')).sort().join(' ');
const snap = d2 => ({ fields, app: { openings: { labels: pairs, doors: d2 === undefined ? { [key]: { width: 0.9, height: 2, offset: 0, setback: 0 } } : d2 } },
  design: { items: [{ type: 'lit2xl', name: 'Grand lit', x: 0, z: -1, rot: 0, w: 1.6, d: 2, h: 0.5, level: 0 }, { type: 'douche', name: 'Douche', x: 1, z: 0, rot: 0, w: 0.9, d: 0.9, h: 2, level: 1 },
    { type: 'inconnu', x: 0, z: 0 }], openings: [] } });

const r = C.fromProject({ id: 'p-1', name: 'Suite', snap: snap() }, { description: 'Pour deux', color: 'sable' }, libs), m = r.model;
check(r.ok && m.frequency === '3V' && m.params.subdivMethod === 'Kruschke' && m.params.partial === '7/12' && m.diameter === 5 && m.faceCount === d.faces.length, 'forme reprise de Base : 3V Kruschke 7/12 Ø 5 m');
check(m.entry === 'aplomb' && JSON.stringify(m.windows) === JSON.stringify([win]), 'porte d\'aplomb tracée → entrée ; ouverture en hauteur → fenêtre (triangle ' + win + ')');
check(m.id === 'p1' && m.name === 'Suite' && m.description === 'Pour deux' && m.color === 'sable', 'nom, description, couleur');
const dt = C.turnDome(E.generateDome(Object.assign({ base: 'Icosahedron', subdivClass: 'I', radius: 2.5 }, m.params)), m.phi);
const c = dt.faces[best.i].pointIds.map(id => dt.pointById.get(id)), cx = c.reduce((s, p) => s + p.x / 3, 0), cz = c.reduce((s, p) => s + p.z / 3, 0);
check(Math.abs(cx) < 0.05 && cz > 2, 'dôme tourné : la porte regarde le visiteur (z+) — centre ' + cx.toFixed(3) + ', ' + cz.toFixed(3));
const cen = (dd, f) => f.pointIds.map(id => dd.pointById.get(id)).reduce((t, q) => [t[0] + q.x / 3, t[1] + q.y / 3, t[2] + q.z / 3], [0, 0, 0]);
check(dt.faces.length === d.faces.length && dt.faces.every((f, i) => { const u = cen(dt, f), w = cen(d, d.faces[i]), [bx, bz] = C.turn(u[0], u[2], -m.phi);
  return Math.hypot(bx - w[0], u[1] - w[1], bz - w[2]) < 1e-9; }), 'rotation : mêmes triangles, mêmes numéros (centres ramenés)');
const ys2 = dt.points.map(p => p.y); check(Math.abs(Math.max(...ys2) - Math.min(...ys2) - H) < 1e-9, 'rotation : hauteur inchangée (' + H.toFixed(3) + ' m)');
const lit = m.items[0], [ex, ez] = C.turn(0, -1, m.phi);
check(m.items.length === 1 && lit.label === 'Grand lit' && Math.abs(lit.x - ex) < 1e-3 && Math.abs(lit.z - ez) < 1e-3 && Math.abs(lit.rot - m.phi * 180 / Math.PI) < 1e-2,
  'meubles : tournés avec le dôme ; mezzanine et type inconnu écartés');
check(r.notes.some(n => /mezzanine/.test(n)), 'note : meuble de mezzanine non montré');
const rz = C.fromProject({ id: 'p2', name: 'Sans porte', snap: snap({}) }, {}, libs);
check(rz.model.entry === 'zip' && rz.notes.some(n => /sans porte/.test(n)), 'ouverture au sol sans porte : ouverture zippée');
const rs = C.fromProject({ id: 'p3', name: 'Sas', snap: snap({ [key]: { width: 0.9, height: 2, offset: 0, setback: 0, sas: { length: 1.2 } } }) }, {}, libs);
check(rs.model.entry === 'sas', 'porte avec sas : sas d\'entrée');
const rr = C.fromProject({ id: 'p4', name: 'Suite avec patron', snap: snap() }, { description: 'liste de débit' }, libs);
check(rr.model.name === 'Modèle' && rr.model.description === '' && rr.notes.some(n => /nom refusé/.test(n)) && rr.notes.some(n => /description refusée/.test(n)), 'nom ou description avec un mot réservé à l\'atelier : refusés');
check(!C.fromProject({ id: 'x', snap: {} }, {}, libs).ok, 'projet illisible : refusé');
const r2 = C.fromProject({ id: 'p5', name: '2V', snap: { fields: { paramDetail: '2', paramMethod: 'Chords', paramSymmetry: 'Pentad', paramPartial: '1/2', paramDiameter: '5.3' } } }, {}, libs);
check(r2.ok && r2.model.frequency === '2V' && r2.model.entry === null && r2.model.windows.length === 0 && r2.model.phi === 0, 'dôme sans ouverture (2V Ø 5,30 m) : modèle sans entrée imposée');
// Design : fenêtre et porte posées sur le bord
const B = (() => { const s = new Set(); d.lines.forEach(l => { if (l.selvage) l.pointIds.forEach(id => s.add(id)); }); return [...s].map(id => d.pointById.get(id)).sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)); })();
const rd = C.fromProject({ id: 'p6', name: 'Design', snap: { fields, design: { items: [], openings: [{ type: 'porte', edge: 0 }, { type: 'fenetre', edge: 3 }] } } }, {}, libs);
const wf = d.faces.findIndex(f => f.pointIds.includes(B[3]._id) && f.pointIds.includes(B[4]._id));
check(rd.model.entry === 'aplomb' && JSON.stringify(rd.model.windows) === JSON.stringify([wf]), 'Design : porte → entrée, fenêtre → triangle du bord (' + wf + ')');

// validation d'un catalogue reçu
const v = C.validate({ kind: C.KIND, version: 1, models: [Object.assign({}, m, { secret: 'x', windows: [win, -1, 9999, 'a'], entry: 'porte', items: [Object.assign({ cut: 1 }, lit), { type: 'x' }] })] });
check(v.models.length === 1 && !('secret' in v.models[0]) && JSON.stringify(v.models[0].windows) === JSON.stringify([win]) && v.models[0].entry === null && v.models[0].items.length === 1 && !('cut' in v.models[0].items[0]),
  'catalogue reçu : clés inconnues, fenêtres hors plage, entrée inconnue, meubles inconnus écartés');
check(C.validate({ kind: 'autre', models: [m] }).models.length === 0 && C.validate(null).models.length === 0, 'catalogue d\'un autre type : vide');
check(C.validate({ kind: C.KIND, version: 1, models: [Object.assign({}, m, { name: '<img src=x onerror=alert(1)>' })] }).models[0].name.indexOf('<') < 0, 'catalogue reçu : balises retirées des textes');
check(fs.readFileSync(path.join(root, 'src/client/catalogue-vide.json'), 'utf8') === JSON.stringify(C.emptyCatalogue()), 'catalogue vide de la vitrine livrée');

// assemblage : l'atelier refait exactement la vitrine livrée (catalogue vide), puis avec un catalogue
if (fs.existsSync(AT) && fs.existsSync(VIT)) {
  const at = fs.readFileSync(AT, 'utf8'), vit = fs.readFileSync(VIT, 'utf8');
  const tag = id => { const x = at.match(new RegExp('<script[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</script>')); return x ? x[1] : null; };
  const shell = JSON.parse(tag('vitrine-shell'));
  check(C.assemble(shell, tag, null) === vit, 'atelier → vitrine (catalogue vide) : fichier identique octet pour octet à dist/nomadom-vitrine.html');
  const full = C.assemble(shell, tag, { kind: C.KIND, version: 1, models: [Object.assign({}, m, { name: 'A </script> B' })] });
  check(full.includes('"name":"A \\u003c/script> B"') && (full.match(/<\/script>/g) || []).length === (vit.match(/<\/script>/g) || []).length, 'catalogue inséré sans casser la page (« < » échappé)');
} else check(false, 'fichiers assemblés absents : node scripts/build.mjs puis --manifest build/manifest.client.json');

console.log(nFail ? '\n' + nFail + ' contrôle(s) en échec' : '\nCatalogue de la vitrine OK');
process.exit(nFail ? 1 : 0);
