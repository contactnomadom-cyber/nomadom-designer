// Agencements prêts à l'emploi (agencements.js) — retour de Nathan du 26/12/2026
// Usage : node tests/node/agencements.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const E = require(path.join(SRC, 'dome-engine.js')), Z = require(path.join(SRC, 'design.js')), A = require(path.join(SRC, 'agencements.js'));
const fails = []; let n = 0;
const check = (ok, msg) => { n++; console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) fails.push(msg); };

const domes = [
  ['3V Ø 5 m', E.generateDome({ base: 'Icosahedron', subdivClass: 'I', detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', radius: 2.5 })],
  ['2V Ø 5,30 m', E.generateDome({ base: 'Icosahedron', subdivClass: 'I', detail: 2, subdivMethod: 'Chords', symmetry: 'Pentad', partial: '1/2', radius: 2.65 })],
  ['3V Ø 7 m', E.generateDome({ base: 'Icosahedron', subdivClass: 'I', detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', radius: 3.5 })]
];
check(domes[0][1].points.length === 61 && domes[0][1].lines.length === 165, 'dôme de référence 3V inchangé (61 nœuds, 165 montants)');
check(A.LAYOUTS.map(l => l.id).join(',') === 'suite,studio,sejour,yoga', 'quatre agencements : suite, studio, séjour, yoga');

let k = 0; const seq = () => 'a' + (k++);
check(['chevet', 'cloison', 'penderie', 'tablebasse', 'fauteuil', 'etagere', 'rangement', 'tapis'].every(t => Z.LIBRARY.some(l => l.type === t) && Z.symbolOps(Z.newItem(t)).length > 1) && A.PRESETS.some(p => p.name === 'Guéridon') &&
  A.PRESETS.every(p => Z.LIBRARY.some(l => l.type === p.type) && /^[a-z]+$/.test(p.key)) && new Set(A.PRESETS.map(p => p.key)).size === A.PRESETS.length,
  'éléments des agencements : vrais meubles de la bibliothèque (symbole de plan), guéridon proposé à part : ' + A.PRESETS.map(p => p.name).join(', '));
domes.forEach(([name, dome]) => {
  const model = Z.domeModel(dome), st = Z.defaultState();
  A.LAYOUTS.forEach(L => {
    [Math.PI / 2, 0.7].forEach(entry => {
      const r = A.place(L.id, Z, model, st, entry, seq);
      const bad = r.items.filter(it => Z.checkItem(model, st, it).length);
      let over = 0; r.items.forEach((a, i) => r.items.slice(i + 1).forEach(b => { if (A.overlap(Z.itemPolygon(a), Z.itemPolygon(b))) over++; }));
      const types = new Set(r.items.map(it => it.type));
      check(r.placed >= 3 && !bad.length && !over && r.items.every(it => Z.LIBRARY.some(l => l.type === it.type) && it.level === 0),
        name + ' · ' + L.label + ' (entrée ' + entry.toFixed(2) + ') : ' + r.placed + ' meubles, aucun contre la toile ni trop haut, aucun chevauchement' +
        (bad.length ? ' — ' + bad.map(b => b.name + ' : ' + Z.checkItem(model, st, b).join(', ')).join(' ; ') : '') + (over ? ' — ' + over + ' chevauchement(s)' : '') + (r.notes.length ? ' · ' + r.notes.join(' ; ') : ''));
      // zone de sécurité du poêle libre de tout meuble
      const pz = r.items.filter(it => Z.libOf(it.type).clearance).map(it => { const c = Z.libOf(it.type).clearance; return Z.itemPolygon(Object.assign({}, it, { w: it.w + 2 * c, d: it.d + 2 * c })); });
      check(r.items.every(it => Z.libOf(it.type).clearance || pz.every(P => !A.overlap(P, Z.itemPolygon(it)))), name + ' · ' + L.label + ' : zone de sécurité du poêle libre');
      // chaque meuble d'un groupe reste près de sa place prévue (chevets à côté du lit)
      if (L.id === 'suite') { const bedIt = r.items.find(it => /^lit/.test(it.type)), ch = r.items.filter(it => it.name === 'Chevet');
        check(ch.every(c => Math.hypot(c.x - bedIt.x, c.z - bedIt.z) < bedIt.w / 2 + 0.9), name + ' · suite : chevets à côté du lit'); }
      // le coin devant l'entrée reste libre (passage d'un mètre)
      const ex = Math.cos(entry), ez = Math.sin(entry), R = Math.max(...Z.section(model, 0).map(p => Math.hypot(p.x, p.z)));
      const door = { x: ex * (R - 0.5), z: ez * (R - 0.5) };
      check(r.items.every(it => Z.itemPolygon(it).every(p => Math.hypot(p.x - door.x, p.z - door.z) > 0.5)), name + ' · ' + L.label + ' : passage libre devant l\'entrée');
      const bed = ['lit2xl', 'lit2', 'lit1'].some(t => types.has(t)), told = t => types.has(t) || r.notes.some(x => x.indexOf(Z.libOf(t).label) >= 0);
      if (L.id === 'suite') check(bed && types.has('wc') && told('douche'), name + ' · suite : lit, WC, douche (ou note si la toile est trop basse)');
      if (L.id === 'studio') check(bed && ['frigo', 'evier', 'cuisson', 'table'].every(t => types.has(t)), name + ' · studio : cuisine, lit, table');
      if (name === '3V Ø 7 m' && L.id === 'suite') check(types.has('lit2xl') && types.has('douche'), name + ' · suite : grand lit et douche');
    });
  });
});
// on garde les objets de décor et la mezzanine ; les meubles posés à la main sont remplacés
{
  const model = Z.domeModel(domes[2][1]), st = Z.defaultState();
  st.items = [{ id: 'o', type: 'lit1', name: 'Olivier', model: 'lib-ol', zone: 'ext', x: 5, z: 0, rot: 0, w: 1, d: 1, h: 2, level: 0 }, Object.assign(Z.newItem('canape', 0, 0, 0), { id: 'c' })];
  const r = A.place('sejour', Z, model, st, Math.PI / 2, seq);
  check(r.items.some(it => it.id === 'o') && !r.items.some(it => it.id === 'c'), 'objet de décor gardé, ancien meuble remplacé');
}
// agencements sauvegardés : même dôme → mêmes places ; autre dôme → places relatives, contrôles respectés
{
  const m5 = Z.domeModel(domes[0][1]), m7 = Z.domeModel(domes[2][1]), st = Z.defaultState();
  st.items = A.place('studio', Z, m5, st, 0.4, seq).items.concat([{ id: 'o', type: 'lit1', name: 'Olivier', model: 'lib-ol', zone: 'ext', x: 3.4, z: 0.9, rot: 30, w: 1, d: 1, h: 2, level: 0 },
    { id: 'g', type: 'rect', name: 'Vase', model: 'm-import', x: 0, z: 0, rot: 0, w: 0.3, d: 0.3, h: 0.5, level: 0 }]);
  st.models = [{ id: 'lib-ol', name: 'Olivier', data: 'AAAA' }, { id: 'm-import', name: 'Vase', data: 'AAAA' }];
  const c = A.capture('Mon studio', Z, m5, st, 0.4);
  check(c.layout.name === 'Mon studio' && c.layout.items.length === st.items.length && !JSON.stringify(c.layout).includes('AAAA') && c.layout.refs['lib-ol'] === 'Olivier' && !c.layout.items.find(i => i.name === 'Vase').model && c.notes.length === 1,
    'sauvegarde : éléments par rapport à l\'entrée, objet de décor par référence, aucun modèle 3D copié, modèle importé à part signalé');
  const same = A.restore(JSON.parse(JSON.stringify(c.layout)), Z, m5, Z.defaultState(), 0.4, seq);
  const d = Math.max(...same.items.map((it, i) => Math.hypot(it.x - st.items[i].x, it.z - st.items[i].z)));
  check(same.placed === st.items.length && d < 0.01 && same.items.every((it, i) => Math.abs(((it.rot - (st.items[i].rot || 0)) % 360 + 540) % 360 - 180) < 0.1) && same.models.length === 1,
    'même dôme, même entrée : tout revient à sa place (écart ' + Math.round(d * 1000) + ' mm, ' + same.placed + '/' + st.items.length + ', ' + same.models.length + ' réf., rot ' + same.items.map((it, i) => Math.round(it.rot - (st.items[i].rot || 0))).join(' ') + ')');
  const turned = A.restore(c.layout, Z, m5, Z.defaultState(), 0.4 + Math.PI / 2, seq), it0 = turned.items[0], o0 = st.items[0];
  check(Math.abs(Math.hypot(it0.x, it0.z) - Math.hypot(o0.x, o0.z)) < 0.01, 'autre entrée : l\'agencement tourne avec la porte');
  const big = A.restore(c.layout, Z, m7, Z.defaultState(), 1.2, seq), stB = Z.defaultState();
  check(big.placed >= st.items.length - 1 && big.items.filter(it => it.zone !== 'ext').every(it => !Z.checkItem(m7, stB, it).length), 'dôme Ø 7 m : agencement reposé, contrôles du Design respectés (' + big.placed + ' éléments)');
  // pose en remplaçant l'intérieur, l'extérieur, ou tout
  const cur = [{ id: 'x1', type: 'rond', name: 'Arbre', zone: 'ext', x: 4.2, z: -1, rot: 0, w: 0.8, d: 0.8, h: 3, level: 0 }, Object.assign(Z.newItem('canape', 0, 0.3, 0), { id: 'x2' })];
  const sI = A.restore(c.layout, Z, m5, Z.defaultState(), 0.4, seq, { scope: 'int', keep: cur.filter(i => i.zone === 'ext') });
  check(sI.items.some(i => i.id === 'x1') && !sI.items.some(i => i.id === 'x2') && !sI.items.some(i => i.zone === 'ext' && i.id !== 'x1') && sI.placed >= 10, 'remplacer l\'intérieur : extérieur actuel gardé, intérieur du dessin posé');
  const sE = A.restore(c.layout, Z, m5, Z.defaultState(), 0.4, seq, { scope: 'ext', keep: cur.filter(i => i.zone !== 'ext') });
  check(sE.items.some(i => i.id === 'x2') && !sE.items.some(i => i.id === 'x1') && sE.placed === 1 && sE.items.some(i => i.model === 'lib-ol'), 'remplacer l\'extérieur : intérieur actuel gardé, objet extérieur du dessin posé');
  const sA = A.restore(c.layout, Z, m5, Z.defaultState(), 0.4, seq, { scope: 'all', keep: [] });
  check(sA.placed === st.items.length && !sA.items.some(i => i.id === 'x1' || i.id === 'x2'), 'remplacer tout : seulement le dessin sauvegardé');
  const pI = A.place('sejour', Z, m5, Z.defaultState(), 0.4, seq, { scope: 'int', keep: [cur[0]] });
  check(pI.items[0].id === 'x1' && pI.placed >= 4, 'agencement prêt à l\'emploi, intérieur remplacé : extérieur gardé');
  check(A.place('sejour', Z, m5, Z.defaultState(), 0.4, seq, { scope: 'ext', keep: [cur[1]] }).items.length === 1, 'agencement prêt à l\'emploi, extérieur remplacé : l\'intérieur ne bouge pas');
  const mem = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  check(A.loadSaved(mem).length === 0 && A.saveSaved(mem, [c.layout]) && A.loadSaved(mem)[0].name === 'Mon studio', 'carnet des agencements : lu et écrit');
  mem.v = '{pas du json'; check(A.loadSaved(mem).length === 0, 'carnet illisible : liste vide, sans erreur');
}
console.log('\n' + (fails.length ? fails.length + ' contrôle(s) en échec' : 'Agencements OK (' + n + ' contrôles)'));
process.exit(fails.length ? 1 : 0);
