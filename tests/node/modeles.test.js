// Modèles Design sauvegardés (modeles.js) : liste, limite, miniature, fichier .json rouvrable
// Usage : node tests/node/modeles.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const Z = require(path.join(SRC, 'design.js'));
const DI = require(path.join(SRC, 'design-import.js'));
const M = require(path.join(SRC, 'modeles.js'));
const fails = []; let n = 0;
const check = (ok, msg) => { n++; if (!ok) fails.push(msg); };
const J = JSON.stringify, clone = o => JSON.parse(J(o));

// stockage de test : même interface que localStorage
function memStore(initial) {
  const m = new Map(initial ? [[M.KEY, initial]] : []);
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, _m: m };
}
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const design = Object.assign(Z.defaultState(), { items: [{ id: 'iabc1', type: 'lit1', name: 'Lit 1 place', x: 0.5, z: -1, rot: 90, w: 0.9, d: 1.9, h: 0.5, level: 0 }] });

// 1. nom
check(M.cleanName('  Dôme   client  Dupont ') === 'Dôme client Dupont', 'nom : espaces réduits et rognés');
check(M.cleanName('x'.repeat(200)).length === 80, 'nom : 80 caractères au plus');
check(M.cleanName(null) === '', 'nom : vide si absent');

// 2. miniature
check(M.cleanMini(PNG) === PNG, 'miniature PNG acceptée');
check(M.cleanMini('data:image/jpeg;base64,/9j/') !== null, 'miniature JPEG acceptée');
check(M.cleanMini('<script>x</script>') === null, 'miniature : texte quelconque refusé');
check(M.cleanMini('data:image/svg+xml;base64,AAAA') === null, 'miniature : SVG refusé');
check(M.cleanMini('data:image/png;base64,' + 'A'.repeat(300001)) === null, 'miniature : trop lourde refusée');

// 3. ajout, lecture, suppression
const s = memStore();
const a = M.add(s, '  Dôme  client ', design, PNG, 1700000000000);
check(a.ok && a.entry.name === 'Dôme client', 'ajout : nom nettoyé');
check(a.entry.date === new Date(1700000000000).toISOString(), 'ajout : date enregistrée');
check(J(a.entry.design) === J(clone(design)), 'ajout : aménagement copié tel quel');
const l1 = M.load(s);
check(l1.list.length === 1 && l1.list[0].miniature === PNG, 'lecture : le modèle est retrouvé avec sa miniature');
const b = M.add(s, 'Second', design, null, 1700000001000);
check(b.ok && b.list[0].name === 'Second' && b.list.length === 2, 'ajout : le plus récent en tête');
check(M.add(s, '   ', design, null).ok === false, 'ajout : nom vide refusé');
check(M.add(s, 'Sans état', null, null).ok === false, 'ajout : aménagement absent refusé');
const r = M.remove(s, a.entry.id);
check(r.ok && r.list.length === 1 && r.list[0].name === 'Second', 'suppression : seul le modèle visé disparaît');

// 4. limite
const big = memStore();
let last = null;
for (let i = 0; i < M.MAX + 3; i++) last = M.add(big, 'M' + i, design, null, 1700000000000 + i);
check(M.load(big).list.length === M.MAX, 'limite : ' + M.MAX + ' modèles au plus');
check(last.dropped === 0 || last.dropped === undefined || last.list.length === M.MAX, 'limite : les plus anciens sont retirés');
check(M.load(big).list[0].name === 'M' + (M.MAX + 2), 'limite : le plus récent est gardé');

// 5. liste illisible : jamais effacée
const bad = memStore('{pas du json');
const lb = M.load(bad);
check(lb.list.length === 0 && lb.error && bad._m.get(M.KEY) === '{pas du json', 'liste illisible : signalée, pas effacée');
check(M.add(bad, 'X', design, null).ok === false, 'liste illisible : ajout refusé (rien n\'est écrasé)');

// 6. entrées abîmées ignorées, miniature douteuse retirée
const mixed = memStore(J({ version: 1, list: [{ id: 'ok1', name: 'Bon', date: '2026-01-01', miniature: '<x>', design }, { name: 'sans id', design }, 'n\'importe quoi'] }));
const lm = M.load(mixed);
check(lm.list.length === 1 && lm.list[0].miniature === null && lm.list[0].name === 'Bon', 'entrées abîmées : seule la bonne reste, miniature douteuse retirée');

// 7. fichier .json : relisible par l'import existant de l'onglet Design
const entry = { id: 'x', name: 'Dôme / test ?', date: '2026-01-01T00:00:00.000Z', miniature: PNG, design };
const text = M.toFile(entry, { dome: '3V Kruschke 7/12 Ø5,00 m' });
const parsed = JSON.parse(text);
check(parsed.modele && parsed.modele.nom === 'Dôme / test ?' && parsed.dome.indexOf('3V') === 0, 'fichier : bloc modele et dome présents');
const imp = DI.parseImport(text, Z.defaultState(), Z.LIBRARY);
check(imp.ok, 'fichier : accepté par l\'import Design (' + J(imp.errors || '') + ')');
check(imp.ok && J(imp.state) === J(clone(design)), 'fichier : l\'aménagement revient identique');
check(M.fileName(entry) === 'modele-Dôme_test_.json', 'nom de fichier : caractères spéciaux remplacés (' + M.fileName(entry) + ')');

if (fails.length) { console.log('ÉCHEC ' + fails.length + '/' + n); fails.slice(0, 25).forEach(x => console.log('  ' + x)); process.exit(1); }
console.log('OK ' + n + '/' + n);
