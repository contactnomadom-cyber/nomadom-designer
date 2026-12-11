// Sens du tuilage par étage : inversion A↔B des coutures montantes et des fermetures d'UN étage (NOMAD-2026-0XX)
// Usage : node tests/node/tuilage-sens.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const E = require(path.join(SRC, 'dome-engine.js'));
const makeEtages = require(path.join(SRC, 'etages.js'));
const Toile = require(path.join(SRC, 'toile.js'));
const U = require(path.join(SRC, 'tuilage.js'));
const fails = []; let n = 0;
const check = (ok, msg) => { n++; console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) fails.push(msg); };
const REFS = [
  ['3V Kruschke 7/12 Ø 5 m', { detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', radius: 2.5 }],
  ['2V Chords 1/2 Ø 5,30 m', { detail: 2, subdivMethod: 'Chords', symmetry: 'Pentad', partial: '1/2', radius: 2.65 }]
];
const SEAM = { A: 0.03, B: 0.015, hem: 0.04 };
const sideMap = (res) => { const m = new Map(); res.plan.flatMap(b => b.pieces).forEach(pc => res.sheets.get(pc.name).edges.forEach((e, i) => m.set(pc.name + '|' + i, e.kind + ':' + e.side + ':' + Math.round(e.allowance * 1000)))); return m; };
const levelOf = (res, name) => res.plan.find(b => b.pieces.some(pc => pc.name === name)).level;

for (const [name, p] of REFS) for (const strategy of ['pieces', 'gabarits']) {
  const dome = E.generateDome(p), id = name + ' · ' + strategy;
  const run = flip => { const t = makeEtages(dome); if (flip) t.setTuilageFlip(flip); return { t, res: Toile.planFabric(t, 1.48, SEAM, 0.005, { strategy, base: 'ring' }) }; };
  const base = run(), none = run([]), levels = base.t.levels();
  check(levels.length >= 3 && levels[0] === 0, id + ' : étages listés (' + levels.join(',') + ')');
  const mb = sideMap(base.res);
  check([...sideMap(none.res)].every(([k, v]) => mb.get(k) === v), id + ' : réglage non touché = sortie identique');
  const target = levels.find(l => l >= 2 && base.res.plan.find(b => b.level === l).pieces.length > 1) || levels[2];
  const fl = run([target]), mf = sideMap(fl.res);
  let changed = 0, wrongKind = 0, wrongLevel = 0, notSwapped = 0, sheetFlag = true;
  mb.forEach((v, k) => {
    const nm = k.split('|')[0], w = mf.get(k);
    if (v === w) return;
    changed++; const [kind, side] = v.split(':'), [kind2, side2] = w.split(':');
    if (kind !== 'montante' && kind !== 'fermeture') wrongKind++;
    if (levelOf(base.res, nm) !== target) wrongLevel++;
    if (kind !== kind2 || side === side2 || side === 'H') notSwapped++;
  });
  fl.res.plan.flatMap(b => b.pieces).forEach(pc => { if (fl.res.sheets.get(pc.name).tuilageFlipped !== (levelOf(fl.res, pc.name) === target)) sheetFlag = false; });
  check(changed > 0, id + ' : étage ' + target + ' inversé → des côtés changent (' + changed + ')');
  check(wrongKind === 0, id + ' : seules les coutures montantes et les fermetures changent (jamais la couture d\'étage ni l\'ourlet)');
  check(wrongLevel === 0, id + ' : les autres étages sont inchangés');
  check(notSwapped === 0, id + ' : chaque côté changé passe bien de A à B (ou de B à A)');
  check(sheetFlag, id + ' : les fiches de l\'étage inversé sont marquées (tuilageFlipped)');
  // chaque arête cousue reste un A face à un B
  const sides = new Map();
  fl.res.plan.flatMap(b => b.pieces).forEach(pc => fl.res.sheets.get(pc.name).edges.forEach(e => { if (e.side === 'H') return; const k = e.nodeIds.slice().sort().join('|'); (sides.get(k) || sides.set(k, []).get(k)).push(e.side); }));
  let bad = 0; sides.forEach(v => { if (v.slice().sort().join('') !== 'AB') bad++; });
  check(bad === 0, id + ' : après inversion, chaque couture reste un A face à un B (' + sides.size + ' coutures)');
  // chevauchement à plat et tenue dans la laize contrôlés après inversion
  const shAll = fl.res.plan.flatMap(b => b.pieces).map(pc => fl.res.sheets.get(pc.name));
  check(shAll.every(sh => sh.check.flat), id + ' : après inversion, tous les morceaux restent plats (sans chevauchement ni vague)');
  check(shAll.every((sh, i) => sh.chain.length < 2 || sh.cutWidth <= 1.48 + 1e-9), id + ' : après inversion, tout morceau de plusieurs triangles tient dans la laize utile');
  // couture d'étage : contrôle d'écoulement toujours satisfait
  const issues = [...fl.res.plan.flatMap(b => b.pieces)].flatMap(pc => U.checkSheet(fl.res.sheets.get(pc.name)));
  check(issues.length === 0, id + ' : écoulement des eaux (couture d\'étage) toujours bon après inversion');
  // inverser tous les étages = chaque montante/fermeture inversée, les coutures d'étage jamais
  const all = run(levels), ma = sideMap(all.res); let etageMoved = 0; mb.forEach((v, k) => { if (v.startsWith('etage') && ma.get(k) !== v) etageMoved++; });
  check(etageMoved === 0, id + ' : tous les étages inversés → couture d\'étage inchangée');
}
console.log(fails.length ? '\n' + fails.length + ' ÉCHEC(S) sur ' + n : '\nTOUT PASSE (' + n + ' contrôles)');
process.exit(fails.length ? 1 : 0);
