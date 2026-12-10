// NOMAD-2026-012 — Projet : carnet de configurations nommées (projets.js)
// Usage : node tests/node/projets.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const req = (f, d) => { try { return require(path.join(SRC, f)); } catch (e) { return require(path.resolve(d, f)); } };
const P = req('projets.js', 'src/core');
const fails = []; let n = 0;
const check = (ok, msg) => { n++; console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) fails.push(msg); };
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; };
const snap = (o) => Object.assign({ kind: P.KIND, version: P.VERSION, fields: { paramDetail: '3', paramMethod: 'Kruschke', paramPartial: '7/12', paramDiameter: '5', paramSeamType: 'rabattue', paramSeamA: '40', paramSeamB: '20', paramBottomOn: true },
  app: { openings: { labels: [['N1', 'N2']], doors: { 'N3–N4': { width: 0.9, height: 2, offset: 0, setback: 0 } } }, floor: null, panels: [{ id: 1, faces: [3], material: 'pvc', qty: 2 }] }, design: { items: [] } }, o || {});

check(P.validateSnapshot(snap()).ok, 'une photo complète est acceptée');
check(!P.validateSnapshot(null).ok && !P.validateSnapshot('x').ok && !P.validateSnapshot([]).ok, 'null, texte, liste : refusés');
check(!P.validateSnapshot(snap({ kind: 'autre' })).ok, 'autre type de fichier : refusé');
check(!P.validateSnapshot(snap({ version: 99 })).ok, 'version inconnue : refusée');
check(!P.validateSnapshot(snap({ fields: { a: 12 } })).ok, 'réglage numérique brut : refusé (les champs sont du texte ou case à cocher)');
check(!P.validateSnapshot(snap({ fields: { a: 'x'.repeat(500) } })).ok, 'réglage trop long : refusé');
check(!P.validateSnapshot(snap({ app: { openings: { labels: [['N1']] } } })).ok, 'ouverture mal formée : refusée');
check(!P.validateSnapshot(snap({ app: { openings: { labels: [], doors: { k: { width: 'x' } } } } })).ok, 'porte illisible : refusée');
check(!P.validateSnapshot(snap({ app: { floor: 5 } })).ok, 'plancher non objet : refusé');
check(!P.validateSnapshot(snap({ design: 'x' })).ok, 'design non objet : refusé');

const s = mem();
check(P.load(s).list.length === 0 && !P.load(s).error, 'carnet vide au départ, sans erreur');
const r1 = P.add(s, '  Dôme   client  ', snap(), 1000), r2 = P.add(s, 'Dôme client', snap(), 2000);
check(r1.ok && r2.ok && r1.entry.name === 'Dôme client', 'nom nettoyé (espaces)');
check(P.load(s).list.length === 2 && P.load(s).list[0].id === r2.entry.id, 'même nom = deux lignes (rien n\'est écrasé), le plus récent en tête');
check(r1.entry.id !== r2.entry.id, 'identifiants distincts');
check(P.add(s, '', snap(), 3000).entry.name === 'Sans nom', 'nom vide : « Sans nom »');
check(P.add(s, 'x'.repeat(200), snap(), 3500).entry.name.length === P.LIMITS.name, 'nom coupé à 80 caractères');
check(!P.add(s, 'mauvais', { kind: 'z' }).ok, 'photo invalide : rien enregistré');
const id = r1.entry.id;
check(P.rename(s, id, 'Autre nom').ok && P.load(s).list.find(e => e.id === id).name === 'Autre nom', 'renommer');
check(!P.rename(s, id, '   ').ok, 'renommer en vide : refusé');
check(P.remove(s, id).ok && !P.load(s).list.some(e => e.id === id), 'supprimer');
for (let i = 0; i < P.MAX + 5; i++) P.add(s, 'p' + i, snap(), 10000 + i);
check(P.load(s).list.length === P.MAX, 'limite de ' + P.MAX + ' configurations (les plus anciennes partent)');

const bad = mem(); bad.setItem(P.KEY, '{pas du json');
check(P.load(bad).error && !P.add(bad, 'x', snap()).ok && bad._m[P.KEY] === '{pas du json', 'carnet illisible : erreur claire, jamais écrasé');
const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
check(!P.add(full, 'x', snap()).ok && /pleine/.test(P.add(full, 'x', snap()).error), 'mémoire pleine : message clair');

const e = P.load(s).list[0], txt = P.exportFile(e), back = P.importFile(txt);
check(back.ok && back.snap.fields.paramDiameter === '5' && back.name === e.name, 'export puis import : mêmes réglages');
check(JSON.stringify(back.snap.app) === JSON.stringify(e.snap.app), 'export puis import : mêmes ouvertures, portes et panneaux');
check(!P.importFile('pas du json').ok && !P.importFile('{"kind":"x"}').ok && !P.importFile(JSON.stringify({ kind: P.KIND, version: 1 })).ok, 'fichiers faux : refusés en entier');
check(!P.importFile('x'.repeat(P.LIMITS.fileBytes + 1)).ok, 'fichier trop gros : refusé');
check(P.summary(snap()).length >= 3 && P.summary(snap()).some(l => /Panneaux : 1 \(2/.test(l)), 'résumé : dôme, couture, ouvertures, panneaux');
check(P.BASE_FIELDS.indexOf('paramDetail') < P.BASE_FIELDS.indexOf('paramMethod') && P.BASE_FIELDS.indexOf('paramSeamType') < P.BASE_FIELDS.indexOf('paramSeamA'), 'ordre des réglages : géométrie puis type de couture avant A/B');

console.log(fails.length ? '\n' + fails.length + ' ÉCHEC(S) sur ' + n : '\nOK ' + n + '/' + n);
process.exit(fails.length ? 1 : 0);
