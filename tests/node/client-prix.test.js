// Prix estimatif et lien de reprise de la vitrine (NOMAD-2026-010)
// Usage : node tests/node/client-prix.test.js <dist/nomadom-vitrine.html>
// On teste les modules extraits DU FICHIER LIVRÉ, avec la grille livrée puis une grille d'essai.
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const root = path.resolve(__dirname, '../..');
const HTML = path.resolve(process.argv[2] || path.join(root, 'dist/nomadom-vitrine.html'));
let nFail = 0;
const check = (c, m) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m); if (!c) nFail++; };
const near = (a, b) => a !== null && Math.abs(a - b) < 0.01;

const html = fs.readFileSync(HTML, 'utf8'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vitrine-prix-')), mods = {};
for (const m of html.matchAll(/<script id="([^"]+)-src">([\s\S]*?)<\/script>/g)) { const f = path.join(tmp, m[1] + '.js'); fs.writeFileSync(f, m[2]); mods[m[1]] = f; }
['dome-engine', 'status', 'tarifs', 'prix', 'client-app'].forEach(k => check(!!mods[k], 'module ' + k + ' présent dans la vitrine'));
const E = require(mods['dome-engine']), S = require(mods['status']), T = require(mods['tarifs']), P = require(mods['prix']);
Object.assign(globalThis, { DomeEngine: E, Status: S, Tarifs: T, Prix: P });
const C = require(mods['client-app']);

// ---------- 1. Grille livrée : prix publiés sur nomadom.be (24/12/2026), rien d'inventé ----------
const SITE = [[5, 13450], [6, 14550], [7, 16700], [8, 18600], [9, 22100]];   // page /domes-geodesiques/, dôme avec connecteurs
check(JSON.stringify(T.kit['3V']) === JSON.stringify(SITE) && JSON.stringify(T.kit['4V']) === JSON.stringify(SITE), 'kit : mêmes points que le simulateur de nomadom.be (Ø au sol 5 à 9 m)');
check(T.kitDiametre === 'sol' && T.arrondi === 50 && T.presentation === 'a-partir-de', 'kit au diamètre au sol, arrondi à 50 €, présenté « à partir de » (comme le site)');
check(T.fenetre === null && T.entrees.every(e => e.prix === null), 'fenêtre et entrées : à chiffrer (aucun prix sur le site)');
check(T.affichage === 'HTVA', 'prix affichés hors TVA (décision du 24/12/2026)');
check(T.entrees.map(e => e.id).join(',') === 'aplomb,sas,zip', 'entrées : porte d\'aplomb, sas, ouverture zippée');
check(T.couleurs.map(c => c.id).join(',') === 'ebene,vert,ecru,sable,gris' && T.couleurs.every(c => /^#[0-9a-f]{6}$/i.test(c.hex)), 'couleurs : ébène, vert (prix du site) puis écru, sable, gris');
check(T.couleurs.filter(c => c.supplement === 0).map(c => c.id).join(',') === 'ebene,vert' && T.couleurs.slice(2).every(c => c.supplement === null), 'ébène et vert sans supplément ; écru, sable, gris à chiffrer');
// même prix que le site pour un dôme de même diamètre au sol (le site arrondit à 50 €)
const sitePrice = Db => { for (let i = 0; i < SITE.length - 1; i++) if (Db <= SITE[i + 1][0]) return SITE[i][1] + (SITE[i + 1][1] - SITE[i][1]) * (Db - SITE[i][0]) / (SITE[i + 1][0] - SITE[i][0]); };
const quote = (f, D, x) => { const c = C.configFor(f, D, x || { color: 'ebene' }), s = C.publicSizes(C.buildDome(c)); return [P.estimate(c, T, { floorDiameter: s.floorDiameter }), s.floorDiameter]; };
[['4V', 6], ['4V', 7], ['4V', 7.3], ['4V', 8], ['3V', 5.5], ['3V', 6]].forEach(([f, D]) => { const [e, Db] = quote(f, D);
  check(e.total === Math.round(sitePrice(Db) / 50) * 50, f + ' Ø ' + D + ' m (au sol ' + Db.toFixed(2) + ' m) : à partir de ' + e.total + ' €, comme le site'); });
const [e5, Db5] = quote('3V', 5);
check(Db5 < 5 && e5.lines[0].amount === null, '3V Ø 5,00 m : ' + Db5.toFixed(2) + ' m au sol, sous les 5 m du site → kit à chiffrer (« sur devis »)');
const [eS] = quote('4V', 7, { color: 'vert' });
check(eS.lines.find(l => l.id === 'couleur').amount === 0 && eS.high === null && eS.low === eS.total, 'couleur vert : 0 € ; « à partir de » sans fourchette');
const e0 = P.estimate(C.configFor('3V', 5, { windows: [1, 2], entry: 'sas', color: 'gris' }), T, { floorDiameter: Db5 });
check(e0.total === 0 && e0.missing === 4 && e0.lines.every(l => l.amount === null), '3V Ø 5 m, sas, gris, 2 fenêtres : 4 postes « à chiffrer », total 0');

// ---------- 2. Grille d'essai : le total est la somme des postes ----------
const G = JSON.parse(JSON.stringify(T));
G.kit = { '3V': [[3, 6000], [4, 8000], [5, 10000], [6, 13000]], '4V': [[6, 15000], [7, null], [8, 21000]] };
G.kitDiametre = 'sphere'; G.presentation = 'fourchette'; G.arrondi = 0;   // grille d'essai : au diamètre de la sphère, en fourchette
G.fenetre = 250; G.entrees[0].prix = 1200; G.entrees[1].prix = 2400; G.couleurs = G.couleurs.slice(2); G.couleurs[2].supplement = 300; G.marge = 0.1;
check(near(P.kitPrice(G.kit['3V'], 5), 10000), 'kit 3V Ø 5,00 m = point de la grille (10 000)');
check(near(P.kitPrice(G.kit['3V'], 5.5), 11500), 'kit 3V Ø 5,50 m interpolé (11 500)');
check(near(P.kitPrice(G.kit['3V'], 3.3), 6600), 'kit 3V Ø 3,30 m interpolé (6 600)');
check(P.kitPrice(G.kit['4V'], 6.5) === null && P.kitPrice(G.kit['4V'], 7.5) === null, 'kit 4V entre deux points dont un vide : à chiffrer');
check(near(P.kitPrice(G.kit['4V'], 8), 21000) && P.kitPrice(G.kit['3V'], 6.5) === null, 'kit hors grille : à chiffrer');
const cases = [
  [C.configFor('3V', 5, { windows: [], entry: 'aplomb', color: 'ecru' }), 10000 + 1200, 1],                // couleur écru à chiffrer
  [C.configFor('3V', 4.5, { windows: [3, 7, 9], entry: 'sas', color: 'gris' }), 9000 + 750 + 2400 + 300, 0],
  [C.configFor('4V', 8, { windows: [0, 1], entry: 'zip', color: 'sable' }), 21000 + 500, 2]                  // zip et sable à chiffrer
];
cases.forEach(([cfg, total, missing], i) => { const e = P.estimate(cfg, G);
  check(near(e.total, total) && e.missing === missing, 'configuration ' + (i + 1) + ' : total ' + e.total + ' = ' + total + ', ' + e.missing + ' poste(s) à chiffrer');
  check(near(e.low, total * 0.9) && near(e.high, total * 1.1), 'configuration ' + (i + 1) + ' : fourchette ± 10 % (' + e.low + ' – ' + e.high + ')'); });
check(P.estimate(cases[0][0], G).lines.every(l => l.id !== 'fenetres'), 'sans fenêtre : pas de ligne « fenêtres »');
check(P.euros(12345.4) === '12\u202f345 €', 'montant affiché « 12 345 € »');

// ---------- 3. Lien de reprise : aller-retour ----------
const nFaces = id => C.buildDome(C.configFor(id, C.model(id).defaultD)).faces.length;
const opts = { faceCount: nFaces, entries: T.entrees.map(e => e.id), colors: T.couleurs.map(c => c.id) };
const cfg = C.configFor('3V', 4.6, { windows: [40, 3, 104, 0], entry: 'zip', color: 'sable' });
const back = C.decodeConfig('?' + C.encodeConfig(cfg), opts);
check(JSON.stringify(back) === JSON.stringify(cfg), 'lien de reprise : la configuration revient à l\'identique');
const bad = C.decodeConfig('?f=3V&d=12&w=0.zz.3.-1.a&e=porte&c=rose', opts);
check(bad.diameter === 6 && bad.entry === null && bad.color === null, 'lien abîmé : diamètre ramené à 6 m, entrée et couleur inconnues ignorées');
check(JSON.stringify(bad.windows) === JSON.stringify([0, 3, 10]), 'lien abîmé : fenêtres hors du dôme ignorées (' + bad.windows.join(',') + ')');
check(C.decodeConfig('?f=2V&d=5', opts) === null && C.decodeConfig('', opts) === null, 'lien sans fréquence du catalogue : ignoré');
// fenêtres ouvrantes (NOMAD-2026-019) : seulement parmi les fenêtres, gardées par le lien, ligne « sur devis »
const co = C.configFor('3V', 5, { windows: [3, 40, 7], openers: [40, 7, 99] });
check(JSON.stringify(co.openers) === '[7,40]', 'ouvrants : seulement des fenêtres (' + co.openers.join(',') + ')');
const bo = C.decodeConfig('?' + C.encodeConfig(co), opts);
check(JSON.stringify(bo.openers) === '[7,40]' && JSON.stringify(bo.windows) === '[3,7,40]', 'lien de reprise : ouvrants gardés');
check(JSON.stringify(C.configFor('3V', 5, { windows: [3] }).openers) === '[]', 'sans choix : châssis fixes');
const eo = P.estimate(co, T), lo = eo.lines.find(l => l.id === 'ouvrants');
check(lo && lo.qty === 2 && lo.amount === null && eo.missing >= 1, 'devis : supplément ouvrants × 2, sur devis');
check(/dont 2 ouvrantes/.test(decodeURIComponent(C.buildQuoteUrl(co, {}))), 'e-mail de devis : nombre d\'ouvrantes');

// ---------- 4. E-mail de devis ----------
const est = P.estimate(cases[1][0], G);
const mail = decodeURIComponent(C.buildQuoteUrl(cases[1][0], { estimate: est, entryLabel: 'Sas d\'entrée', colorLabel: 'Gris', resumeUrl: 'https://nomadom.be/vitrine?' + C.encodeConfig(cases[1][0]) }));
['produit=dome-geodesique', 'frequence=3V', 'methode=Kruschke', 'diametre=4.50', 'fenetres=3', 'entree=sas', 'couleur=gris',
  'Fenêtres PVC cristal : 3', 'Entrée : Sas d\'entrée', 'Couleur de toile : Gris', 'HTVA', 'Revoir ma configuration : https://nomadom.be/vitrine?f=3V&d=4.50&w=3.7.9&e=sas&c=gris']
  .forEach(p => check(mail.includes(p), 'e-mail : contient « ' + p + ' »'));
check(mail.includes('12\u202f450 €'), 'e-mail : total estimatif 12 450 €');

// ---------- NOMAD-2026-013 : montage, usage, fenêtres du bouton « + » ----------
check(T.montage.map(m => m.id).join(',') === 'kit,pose,cle' && T.montage[0].prix === 0 && T.montage.slice(1).every(m => m.prix === null), 'montage : kit compris, pose et clé en main à chiffrer');
const cb = C.configFor('3V', 6, { color: 'ebene', build: 'pose', purpose: 'hebergement', usage: 'suite' }), eb = P.estimate(cb, T, { floorDiameter: C.publicSizes(C.buildDome(cb)).floorDiameter });
check(eb.lines.some(l => l.id === 'montage' && l.amount === null) && eb.missing === 1, 'devis : ligne « Montage » à chiffrer, hors du total');
const ek = P.estimate(C.configFor('3V', 6, { color: 'ebene', build: 'kit' }), T, { floorDiameter: C.publicSizes(C.buildDome(cb)).floorDiameter });
check(ek.missing === 0 && ek.lines.find(l => l.id === 'montage').amount === 0, 'devis : kit monté soi-même, 0 € en plus');
const enc = C.encodeConfig(cb), dec = C.decodeConfig('?' + enc, { faceCount: () => C.buildDome(cb).faces.length, entries: ['aplomb'], colors: ['ebene'], builds: ['kit', 'pose', 'cle'] });
check(/p=hebergement/.test(enc) && /b=pose/.test(enc) && dec.purpose === 'hebergement' && dec.build === 'pose' && dec.usage === 'suite', 'lien de reprise : usage et montage retrouvés');
check(C.decodeConfig('?f=3V&d=6&b=inconnu', { faceCount: () => 999, builds: ['kit'] }).build === null, 'lien de reprise : montage inconnu ignoré');
check(C.PURPOSES.length === 6 && C.PURPOSES.filter(u => u.frequency).every(u => { const m = C.model(u.frequency); return u.diameter >= m.minD && u.diameter <= m.maxD; }), 'usages : tailles proposées dans le catalogue');
for (const m of C.CATALOGUE) { const d = C.buildDome(C.configFor(m.id, m.defaultD)), o = C.windowOrder(d), ys = d.points.map(p => p.y), y0 = Math.min(...ys), y1 = Math.max(...ys);
  check(o.length >= 6 && new Set(o).size === o.length && o.every(i => { const y = d.faces[i].pointIds.reduce((s, id) => s + d.pointById.get(id).y / 3, 0); return (y - y0) / (y1 - y0) >= 0.12; }),
    m.id + ' : fenêtres du bouton « + » (' + o.length + ' places, aucune au ras du sol)'); }

// ---------- NOMAD-2026-014 : modèles de l'atelier ----------
const K = require(mods['catalogue']); globalThis.Catalogue = K;
const nf = (p, D) => E.generateDome(Object.assign({ base: 'Icosahedron', subdivClass: 'I', radius: D / 2 }, p)).faces.length;
const P3 = { detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', alignTheBase: false }, P2 = { detail: 2, subdivMethod: 'Chords', symmetry: 'Pentad', partial: '1/2', alignTheBase: false };
C.setCatalogue({ kind: K.KIND, version: 1, models: [
  { id: 'm3', name: 'Suite', params: P3, diameter: 6, phi: 0.5, windows: [40], entry: 'aplomb', color: 'sable', items: [{ type: 'lit2', x: 0, z: 0, rot: 0, w: 1.4, d: 1.9, h: 0.5 }], faceCount: nf(P3, 6) },
  { id: 'm2', name: 'Atelier 2V', params: P2, diameter: 5.3, phi: 0, windows: [], entry: 'sas', items: [], faceCount: nf(P2, 5.3) }] });
const c3 = C.configFor('3V', 6, { model: 'm3', usage: 'modele', windows: [40], color: 'sable' }), s3 = C.publicSizes(C.buildDome(c3));
const e3 = P.estimate(c3, T, { floorDiameter: s3.floorDiameter });
check(!c3.offCatalogue && c3.usage === 'modele' && near(e3.lines[0].amount, P.estimate(C.configFor('3V', 6, {}), T, { floorDiameter: s3.floorDiameter }).lines[0].amount) && /Modèle « Suite »/.test(e3.lines[0].label), 'modèle au catalogue (3V Kruschke Ø 6 m) : prix du kit comme un dôme du catalogue');
const c2 = C.configFor('2V', 5.3, { model: 'm2' }), e2 = P.estimate(c2, T, { floorDiameter: C.publicSizes(C.buildDome(c2)).floorDiameter });
check(c2.offCatalogue && e2.lines[0].amount === null && e2.total === 0, 'modèle hors catalogue (2V Ø 5,30 m) : kit « à chiffrer »');
check(/Modèle : Atelier 2V \(hors catalogue : sur devis, à valider en atelier\)/.test(decodeURIComponent(C.buildQuoteUrl(c2))), 'e-mail : modèle hors catalogue signalé');
const q3 = C.decodeConfig('?' + C.encodeConfig(c3), { faceCount: () => 0, entries: ['aplomb'], colors: ['sable'] });
check(/m=m3/.test(C.encodeConfig(c3)) && q3.model === 'm3' && JSON.stringify(q3.windows) === '[40]' && q3.diameter === 6, 'lien de reprise : modèle retrouvé avec ses fenêtres');
check(C.decodeConfig('?f=2V&d=5.3&m=zz', { faceCount: () => 0 }) === null, 'lien de reprise : modèle inconnu et 2V refusés');
check(C.buildDome(c3).faces.length === nf(P3, 6) && C.configFor('3V', 99, { model: 'm3' }).diameter === 12, 'modèle : dôme reconstruit, diamètre borné');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(nFail ? '\n' + nFail + ' contrôle(s) en échec' : '\nPrix de la vitrine OK');
process.exit(nFail ? 1 : 0);
