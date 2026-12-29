// Coffre-fort de la vitrine (ADR-0004, fiche NOMAD-2026-009)
// Vérifie que la vitrine publique ne contient AUCUN code atelier, que sa géométrie
// est celle de la référence, et que le lien de devis porte la configuration.
// Usage : node tests/node/t_client_vault.test.js <dist/nomadom-vitrine.html> [--manifest build/manifest.client.json]
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const root = path.resolve(__dirname, '../..');
const HTML = path.resolve(process.argv[2] || path.join(root, 'dist/nomadom-vitrine.html'));
const mi = process.argv.indexOf('--manifest');
const MAN = path.resolve(root, mi > 0 ? process.argv[mi + 1] : 'build/manifest.client.json');
let nFail = 0;
const check = (c, m) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m); if (!c) nFail++; };

// ---------- 1. Manifeste : liste blanche ----------
// Ajouter un module ici doit être justifié en revue (ADR-0004).
const ALLOWED = { 'dome-engine-src': 'src/core/dome-engine.js', 'status-src': 'src/core/status.js', 'tarifs-src': 'src/client/tarifs.js',
  'prix-src': 'src/client/prix.js', 'scene3d-src': 'src/client/scene3d.js', 'client-app-src': 'src/client/client-app.js',
  // NOMAD-2026-014 : modèles choisis dans l'onglet Vitrine de l'atelier — module pur (forme, ouvertures, entrée, couleur, meubles)
  // et son catalogue (vide à l'assemblage ; rempli seulement par l'onglet Vitrine, contrôlé en section 2 bis)
  'catalogue-src': 'src/client/catalogue.js', 'catalogue-data': 'src/client/catalogue-vide.json',
  // NOMAD-2026-019 (demande de Nathan, vue éclatée dans la vitrine) : liste des couches (noms, épaisseurs 🟠) et leur affichage
  // seul (Three.js) ; ni calcul d'atelier ni terme de fabrication, contrôlés ci-dessous comme client-app.js
  'cover-layers-src': 'src/client/cover-layers.js', 'exploded3d-src': 'src/client/exploded3d.js' };
// bibliothèques publiques admises (NOMAD-2026-011) : Three.js seul, licence MIT, aucun code Nomad'Om
const LIBS = { 'threekit-src': 'vendor/three/threekit-r169.js' };
// NOMAD-2026-015 (décision de Nathan, 26/12/2026 : « moteur atelier ») : la vitrine montre le rendu de l'onglet Design avec son
// moteur d'affichage — ce seul fichier de src/rendering/, qui dessine des triangles déjà calculés (aucun calcul de fabrication) ;
// le constructeur de scène (design3d.js) et tous les modules de fabrication restent interdits
const RENDER = { 'design3d-three-src': 'src/rendering/design3d-three.js' };
Object.assign(ALLOWED, RENDER);
const FORBIDDEN = [/^src\/app\//, /^src\/textile\//, /^src\/fabrication\//, /^src\/products\//, /^src\/ui\//, /^src\/rendering\//, /^src\/geometry\//, /^vendor\//];
const man = JSON.parse(fs.readFileSync(MAN, 'utf8'));
check(man.template === 'src/client/index.html', 'gabarit de la vitrine : ' + man.template);
check(man.output === 'dist/nomadom-vitrine.html', 'sortie de la vitrine : ' + man.output);
Object.entries(man.modules).forEach(([id, file]) => {
  if (LIBS[id]) { check(LIBS[id] === file, 'bibliothèque ' + id + ' (' + file + ') admise'); return; }
  const bad = RENDER[id] === file ? null : FORBIDDEN.find(r => r.test(file));
  check(!bad, 'module ' + id + ' (' + file + ') hors des dossiers interdits');
  check(ALLOWED[id] === file, 'module ' + id + ' (' + file + ') dans la liste blanche');
});

// ---------- 2. Fichier produit : aucun code atelier ----------
const html = fs.readFileSync(HTML, 'utf8');
const ids = [...html.matchAll(/<script(?: id="([^"]+)")?>/g)].map(m => m[1] || '(sans id)');
check(ids.every(id => ALLOWED[id] || LIBS[id]), 'scripts du fichier : ' + ids.join(', '));
check(Object.keys(LIBS).every(id => /SPDX-License-Identifier: MIT/.test(fs.readFileSync(path.join(root, LIBS[id]), 'utf8'))), 'Three.js : licence MIT dans le fichier');
// tout module de l'atelier hors liste blanche : un extrait de son code ne doit pas apparaître
const atelier = JSON.parse(fs.readFileSync(path.join(root, 'build/manifest.json'), 'utf8'));
const allowedFiles = new Set(Object.values(ALLOWED).concat(Object.values(LIBS)));
const allowedText = Object.values(ALLOWED).map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + fs.readFileSync(path.join(root, man.template), 'utf8');
const leaks = [];
Object.values(atelier.modules).concat(atelier.template).filter(f => !allowedFiles.has(f)).forEach(f => {
  const src = fs.readFileSync(path.join(root, f), 'utf8'), lines = src.split('\n').map(l => l.trim()).filter(l => l.length > 40 && !allowedText.includes(l));
  // trois lignes longues propres au module, prises au début, au milieu et à la fin
  const probes = [lines[0], lines[Math.floor(lines.length / 2)], lines[lines.length - 1]].filter(Boolean);
  if (probes.some(p => html.includes(p))) leaks.push(f);
});
check(!leaks.length, 'aucun extrait de code atelier dans la vitrine' + (leaks.length ? ' — trouvés : ' + leaks.join(', ') : ''));
// « toile » est admis depuis NOMAD-2026-010 (couleur de toile proposée au visiteur) ; les termes d'atelier restent interdits,
// dans la page ET dans les textes affichés par client-app.js
const FAB_WORDS = /patron|gabarit|découpe|laize|couture|plan de coupe|montant|débit/i;
check(!FAB_WORDS.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), 'aucun terme de fabrication dans la page visible');
// le moteur d'affichage de l'atelier : aucun terme de fabrication, pas même en commentaire
Object.values(RENDER).forEach(f => check(!FAB_WORDS.test(fs.readFileSync(path.join(root, f), 'utf8')), 'aucun terme de fabrication dans ' + path.basename(f) + ' (moteur d\'affichage)'));
['src/client/client-app.js', 'src/client/scene3d.js', 'src/client/catalogue.js', 'src/client/cover-layers.js', 'src/client/exploded3d.js'].forEach(f => check(!FAB_WORDS.test(fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n')),
  'aucun terme de fabrication dans les textes de ' + path.basename(f)));

// ---------- 2 bis. Catalogue des modèles (NOMAD-2026-014) : seulement ce qu'un visiteur voit ----------
const cm = html.match(/<script type="application\/json" id="catalogue-data">([\s\S]*?)<\/script>/);
let cat = null; try { cat = cm && JSON.parse(cm[1]); } catch (e) { cat = null; }
check(cat && cat.kind === 'nomadom-catalogue' && cat.version === 1 && Array.isArray(cat.models), 'catalogue des modèles lisible (' + (cat ? cat.models.length : '?') + ' modèle(s))');
if (cat) {
  const KEYS = ['id', 'name', 'description', 'color', 'frequency', 'params', 'diameter', 'phi', 'windows', 'entry', 'items', 'faceCount'];
  const PKEYS = ['detail', 'subdivMethod', 'symmetry', 'partial', 'alignTheBase'], IKEYS = ['type', 'label', 'zone', 'x', 'z', 'rot', 'w', 'd', 'h', 'asset'];
  check(Object.keys(cat).every(k => ['kind', 'version', 'models', 'assets', 'scenes'].includes(k)) && cat.models.every(m => Object.keys(m).every(k => KEYS.includes(k)) && Object.keys(m.params || {}).every(k => PKEYS.includes(k)) &&
    (m.items || []).every(it => Object.keys(it).every(k => IKEYS.includes(k)))), 'catalogue : aucune autre donnée que forme, ouvertures, entrée, couleur, meubles');
  // modèles 3D du décor (NOMAD-2026-014) : fichiers .glb seulement (base64 commençant par « glTF »), contrôlés à part des textes
  check(Object.values(cat.assets || {}).every(v => typeof v === 'string' && /^Z2xURg[A-Za-z0-9+/]*={0,2}$/.test(v)), 'catalogue : modèles 3D du décor au format .glb seulement (' + Object.keys(cat.assets || {}).length + ')');
  check(!FAB_WORDS.test(JSON.stringify(Object.assign({}, cat, { assets: undefined, scenes: undefined }))), 'catalogue : aucun terme de fabrication');
  // rendus de l'atelier (NOMAD-2026-015) : des triangles colorés et des objets de décor posés, rien d'autre
  const SKEYS = ['radius', 'height', 'mezzH', 'yaw', 'cover', 'groundY', 'draws', 'glb', 'data'], GKEYS = ['model', 'x', 'z', 'rot', 'w', 'd', 'h', 'level', 'ground'];
  check(Object.entries(cat.scenes || {}).every(([id, sc]) => cat.models.some(m => m.id === id) && Object.keys(sc).every(k => SKEYS.includes(k)) && /^[A-Za-z0-9+/]*={0,2}$/.test(sc.data) &&
    sc.draws.every(d => Object.keys(d).every(k => ['n', 'alpha', 'shadow'].includes(k))) && sc.glb.every(g => Object.keys(g).every(k => GKEYS.includes(k)))),
    'catalogue : rendus de l\'atelier réduits à des triangles colorés (' + Object.keys(cat.scenes || {}).length + ')');
}

// ---------- 3. Géométrie : 3V Kruschke Ø 5,00 m identique à la référence ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vitrine-'));
const mods = {};
for (const m of html.matchAll(/<script id="([^"]+)-src">([\s\S]*?)<\/script>/g)) {
  const f = path.join(tmp, m[1] + '.js'); fs.writeFileSync(f, m[2]); mods[m[1]] = f;
}
const E = require(mods['dome-engine']), S = require(mods['status']);
globalThis.DomeEngine = E; globalThis.Status = S;
const C = require(mods['client-app']);
const REF = [['A', 30, 824.27], ['B', 35, 955.73], ['C', 80, 1053.72], ['D', 20, 1102.64]];   // mm, comme tests/node/engine.test.js
const cfg5 = C.configFor('3V', 5);
const d5 = C.buildDome(cfg5);
check(d5.edgeClasses.length === 4, '3V Ø 5,00 m : 4 longueurs A/B/C/D');
REF.forEach(([n, count, mm], i) => { const g = d5.edgeClasses[i];
  check(g && g.name === n && g.count === count && Math.abs(g.length * 1000 - mm) < 0.01,
    '3V Ø 5,00 m : ' + n + ' ' + (g ? g.count + ' × ' + (g.length * 1000).toFixed(2) + ' mm' : '—') + ' = référence ' + count + ' × ' + mm + ' mm'); });
const src = require(path.join(root, 'src/core/dome-engine.js')).generateDome({ detail: 3, subdivMethod: 'Kruschke', partial: '7/12', symmetry: 'Pentad', radius: 2.5 });
check(JSON.stringify(src.edgeClasses.map(g => [g.count, g.length])) === JSON.stringify(d5.edgeClasses.map(g => [g.count, g.length])), 'moteur de la vitrine identique au moteur des sources');

// ---------- 4. Catalogue : dômes vérifiés seulement, plages de Nathan ----------
check(C.CATALOGUE.map(c => c.id).join(',') === '3V,4V', 'catalogue 3V et 4V (pas de 2V)');
check(C.model('3V').minD === 3 && C.model('3V').maxD === 6, '3V de 3,00 à 6,00 m');
check(C.model('4V').minD === 6 && C.model('4V').maxD === 8, '4V de 6,00 à 8,00 m');
C.CATALOGUE.forEach(m => [m.minD, m.defaultD, m.maxD].forEach(D => {
  const c = C.configFor(m.id, D), st = S.geometry(C.buildDome(c), c.method);
  check(st.level === 'green', m.id + ' Ø ' + D.toFixed(2) + ' m : statut 🟢 (' + st.level + ')');
}));
check(C.clampDiameter('3V', 9) === 6 && C.clampDiameter('3V', 1) === 3 && C.clampDiameter('4V', 5) === 6, 'diamètre ramené dans la plage');
check(C.clampDiameter('3V', 4.56) === 4.6 && C.clampDiameter('3V', 'x') === 5, 'diamètre au pas de 10 cm, valeur par défaut si illisible');
let threw = false; try { C.configFor('2V', 5); } catch (e) { threw = true; }
check(threw, '2V refusé');
const sz = C.publicSizes(d5);
check(sz.height > 2.9 && sz.height < 3.0 && sz.floorDiameter > 4.7 && sz.floorDiameter < 5, '3V Ø 5,00 m : hauteur ' + sz.height.toFixed(3) + ' m, Ø au sol ' + sz.floorDiameter.toFixed(3) + ' m');

// ---------- 5. Lien « Demander un devis » ----------
const url = C.buildQuoteUrl(cfg5), dec = decodeURIComponent(url);
check(url.startsWith('mailto:contact.nomadom@gmail.com?'), 'devis : adresse contact.nomadom@gmail.com');
['produit=dome-geodesique', 'frequence=3V', 'methode=Kruschke', 'coupe=7/12', 'diametre=5.00'].forEach(p => check(dec.includes(p), 'devis : URL contient ' + p));
const url4 = decodeURIComponent(C.buildQuoteUrl(C.configFor('4V', 7.25)));
check(url4.includes('frequence=4V') && url4.includes('methode=Chords') && url4.includes('diametre=7.30'), 'devis 4V : frequence=4V, methode=Chords, diametre=7.30');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(nFail ? '\n' + nFail + ' contrôle(s) en échec' : '\nCoffre-fort OK');
process.exit(nFail ? 1 : 0);
