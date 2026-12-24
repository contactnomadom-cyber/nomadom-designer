// NOMAD-2026-010 — Bibliothèque de couture : fiches de coutures (coutures.js), patrons (patrons.js), HTML (bibliotheque-ui.js)
// Usage : node tests/node/bibliotheque.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const req = f => { try { return require(path.join(SRC, f)); } catch (e) { return require(path.resolve('src/textile', f)); } };
const C = req('coutures.js'), P = req('patrons.js'), Toile = req('toile.js');
let UI; try { UI = require(path.join(SRC, 'bibliotheque-ui.js')); } catch (e) { UI = require(path.resolve('src/ui/bibliotheque-ui.js')); }
const fails = []; let n = 0;
const check = (ok, msg) => { n++; console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) fails.push(msg); };

// 1. les valeurs par défaut sont celles de Cover+
['simple', 'rabattue', 'recouvrement'].forEach(k => check(C.PRESETS[k].A === Toile.SEAM_PRESETS[k].A && C.PRESETS[k].B === Toile.SEAM_PRESETS[k].B, 'marges par défaut « ' + k + ' » identiques à Cover+ (A ' + C.PRESETS[k].A + ', B ' + C.PRESETS[k].B + ')'));
check(Object.keys(C.TYPES).slice(0, 4).join() === Object.keys(Toile.SEAM_PRESETS).join() && C.TYPES.anglaise, 'les 4 types d\'assemblage de Cover+ ont chacun une fiche, plus la couture à l\'anglaise');

// 2. chaque fiche : complète, SVG propre, texte qui reprend les chiffres réglés
Object.keys(C.TYPES).forEach(t => {
  const s = C.sheet({ type: t, gap: 6 });
  check(s.analogy && s.goal && s.direction && s.steps.length >= 5 && s.advice.length >= 5 && s.svgs.length >= 1, 'fiche ' + t + ' : analogie, but, sens des toiles, ≥ 5 étapes, conseils, schémas');
  check(s.svgs.every(v => /^<svg [^>]*viewBox/.test(v) && v.endsWith('</svg>') && !/<script|\son\w+=/i.test(v)), 'fiche ' + t + ' : schémas SVG propres');
  check(s.status === '🟠', 'fiche ' + t + ' : statut 🟠 (non vérifiée en atelier)');
});

// 3. la fiche s'adapte aux options : marges, écartement, type
const r = C.sheet({ type: 'rabattue', A: 40, B: 20, gap: 6 }), r2 = C.sheet({ type: 'rabattue', A: 50, B: 25, gap: 8 });
check(r.zone === 20 && r.maxGap === 14, 'rabattue 40/20 : zone de piqûre 20 mm, écartement maxi 14 mm (marge de sécurité 3 mm)');
check(r2.zone === 25 && r.steps.join().includes('40 mm') && r2.steps.join().includes('50 mm') && !r2.steps.join().includes('40 mm'), 'les étapes reprennent les marges choisies');
check(r.steps.join().includes('6 mm') && r2.steps.join().includes('8 mm'), 'les étapes reprennent l\'écartement des aiguilles');
check(r.ok && r.warnings.length === 0, 'rabattue 40/20, aiguilles 6 mm : aucun avertissement');
const wide = C.sheet({ type: 'rabattue', A: 40, B: 20, gap: 20 });
check(!wide.ok && wide.warnings.some(w => /trop grand/.test(w)), 'écartement trop grand : avertissement et fiche non valide');
check(C.sheet({ type: 'rabattue', A: 30, B: 20, gap: 4 }).warnings.some(w => /inférieure à 2 × B/.test(w)), 'rabattue avec A < 2 × B : avertissement de bande réduite');
check(!C.sheet({ type: 'rabattue', A: 15, B: 20, gap: 4 }).ok, 'A plus petite que B : l\'eau ne s\'écoule plus de A vers B, fiche signalée');
check(C.sheet({ type: 'simple', gap: 0 }).steps.join().includes('une seule ligne'), 'aiguilles à 0 : une seule ligne de piqûre');
check(C.sheet({ type: 'recouvrement' }).zone === 40, 'recouvrement 40/0 : zone de 40 mm');
check(C.classify('perso', 40, 0) === 'recouvrement' && C.classify('perso', 20, 20) === 'simple' && C.classify('perso', 60, 20) === 'rabattue', 'personnalisé : rattaché au geste le plus proche');
check(C.sheet({ type: 'perso', A: 60, B: 20, gap: 6 }).warnings.some(w => /Personnalisé/.test(w)), 'personnalisé : la fiche dit à quel geste elle se rattache');
const an = C.sheet({ type: 'anglaise' }), an2 = C.sheet({ type: 'anglaise', A: 12, B: 12 }), an3 = C.sheet({ type: 'anglaise', gap: 12 });
check(an.kind === 'anglaise' && an.zone === 12 && an.maxGap === 6 && an.ok && an.svgs.length === 3 && an.steps.join().includes('ENVERS contre ENVERS'), 'anglaise 20/20, aiguilles 6 mm : bande de 12 mm, 3 croquis, 1re piqûre envers contre envers');
check(!an2.ok && an2.warnings.some(w => /au moins 18 mm/.test(w)), 'anglaise : marges trop courtes signalées avec le minimum');
check(an3.zone === 18 && an3.warnings.some(w => /au moins 24 mm/.test(w)), 'anglaise : la bande s\'élargit avec l\'écartement des aiguilles (12 mm → 18 mm, marges 24 mm)');
check(an.warnings.some(w => /étanch/.test(w)), 'anglaise : avertissement d\'étanchéité (priorité de l\'atelier)');
check(C.sheet({ type: 'nimportequoi' }).type === 'rabattue' && C.sheet({ type: 'rabattue', A: 'abc', B: -5 }).A === 40, 'type inconnu ou valeur absurde : retombe sur les valeurs par défaut');

// 4. patrons : calcul, grille, note de compatibilité
Object.keys(P.WORKSHOP).forEach(id => {
  const lay = P.layout(id), w = P.WORKSHOP[id];
  check(lay && lay.pieces.length >= 2 && lay.width >= 100 && lay.height >= 100, 'patron ' + id + ' : pièces placées sur un plan');
  check(lay.pieces.every(p => p.cut.length >= 4 && p.seam.length >= 4 && p.w >= p.netW && p.h >= p.netH && (p.sa === 0 || p.w > p.netW)), 'patron ' + id + ' : contour de coupe au moins égal à la ligne de couture, plus grand quand il y a une marge');
  const sv = P.svg(lay, { real: true });
  check(/width="\d+mm"/.test(sv) && sv.includes('id="mm1"') && sv.includes('id="mm10"') && sv.includes('id="mm100"') && !/<script|\son\w+=/i.test(sv), 'patron ' + id + ' : fond millimétré 1/10/100 mm, taille réelle en mm, SVG propre');
  check(P.steps(id, lay).length >= 4 && !P.steps(id, lay).join().includes('{'), 'patron ' + id + ' : pas à pas sans marqueur oublié');
  check(w.params.every(d => d.def >= d.min && d.def <= d.max), 'patron ' + id + ' : valeurs par défaut dans les bornes');
});
const big = P.layout('pochon', { W: 300, H: 300, T: 25 }), small = P.layout('pochon', { W: 200, H: 260, T: 25 });
check(big.pieces[0].netW === 300 && small.pieces[0].netW === 200 && big.pieces[0].w === 300 + 2 * 15, 'changer la largeur redessine le patron (marge de 15 mm de chaque côté)');
check(P.layout('pochon', { W: 99999 }).params.W === P.WORKSHOP.pochon.params[0].max && P.layout('pochon', { W: 'x' }).params.W === 200, 'valeur hors bornes ou absurde : ramenée dans les bornes');
const ban = P.layout('banane', { W: 260, H: 130, R: 45, G: 40 });
const gl = (260 - 90) + 2 * (130 - 45) + Math.PI * 45;
check(Math.abs(ban.pieces.filter(p => p.id === 'gousset')[0].netW - Math.round(gl)) <= 1, 'sac banane : longueur du gousset = fond + côtés + arcs (' + Math.round(gl) + ' mm)');
check(P.layout('trousse').pieces.every(p => p.x >= 0 && p.y >= 0 && p.x + p.w <= P.layout('trousse').width), 'les pièces restent dans le plan');
const pc = P.layout('cabas').pieces; let overlap = false;
for (let i = 0; i < pc.length; i++) for (let j = i + 1; j < pc.length; j++) if (pc[i].x < pc[j].x + pc[j].w && pc[j].x < pc[i].x + pc[i].w && pc[i].y < pc[j].y + pc[j].h && pc[j].y < pc[i].y + pc[i].h) overlap = true;
check(!overlap, 'cabas : aucune pièce ne chevauche une autre sur le plan');

check(P.compat({ body: 'souple', load: 'leger', curves: 'aucune', interfacing: false }).score === 5, 'compatibilité : toile souple, charge légère, sans courbe ni thermocollant = 5/5');
check(P.compat({ body: 'rigide', load: 'lourd', curves: 'serrees', interfacing: true }).score === 1, 'compatibilité : tout exigeant = 1/5 (jamais en dessous de 1)');
check(P.compat({ body: 'rigide', load: 'leger', curves: 'aucune', interfacing: true }).level === 'déconseillé' && P.compat({ body: 'moyen', load: 'moyen', curves: 'aucune' }).level === 'précautions' && P.compat({}).level === 'adapté', 'compatibilité : trois niveaux adapté / précautions / déconseillé');
check(P.compat({ body: 'rigide' }).reasons.length === 1 && P.compat({ body: 'rigide' }).tips.length === 1, 'compatibilité : chaque pénalité est expliquée et accompagnée d\'un conseil');

// 5. rayon du web : fiches, liens de recherche, aucun patron recopié
const cat = P.catalogue();
check(cat.filter(c => c.shelf === 'atelier').length >= 16 && cat.filter(c => c.shelf === 'web').length >= 10, 'catalogue : au moins 16 patrons de l\'atelier et 10 fiches du web');
check(cat.filter(c => c.shelf === 'web').every(c => /^https:\/\/www\.google\.com\/search\?q=/.test(c.url) && c.estimated === true && c.compat.score >= 1 && c.compat.score <= 5), 'fiches du web : lien de recherche https, note marquée estimée');
check(cat.filter(c => c.shelf === 'atelier').every(c => P.CATEGORIES[c.cat]), 'chaque patron de l\'atelier a une catégorie connue');
const f1 = P.fit('pochon', 1000, 1000), f0 = P.fit('pochon', 50, 50);
check(f1 && f1.bins === 1 && f0 === null, 'chute : grande chute = 1 chute, trop petite = null');
check(P.fit('pochon', 0, 100) === null && P.fit('inconnu', 500, 500) === null, 'chute : valeurs absurdes ou patron inconnu = null');
check(new Set(cat.map(c => c.id)).size === cat.length, 'identifiants du catalogue uniques');
check(P.WEB.every(e => e.source && e.name && e.q && e.level >= 1 && e.level <= 5), 'fiches du web : nom, source, requête, difficulté 1 à 5');

// 6. HTML des vues
const h1 = UI.seamHtml(C, r);
check(h1.includes('Couture rabattue') && h1.includes('<svg') && h1.includes('<ol') && h1.includes('🟠'), 'vue couture : titre, schémas, étapes, statut');
check(UI.seamHtml(C, wide).includes('bib-warn'), 'vue couture : avertissement affiché');
check(UI.workshopHtml(P, 'pochon', P.layout('pochon'), true).includes('bib-real') && UI.workshopHtml(P, 'pochon', P.layout('pochon'), false).includes('Taille réelle'), 'vue patron : mode taille réelle et case à cocher');
const wh = UI.webHtml(P, P.WEB[0]);
check(wh.includes('rel="noopener noreferrer"') && wh.includes('google.com/search') && wh.includes('pas recopié'), 'vue web : lien sécurisé et rappel que le patron n\'est pas recopié');
check(UI.esc('<img onerror=x>') === '&lt;img onerror=x&gt;', 'texte échappé');

console.log('\n' + (fails.length ? fails.length + ' échec(s) sur ' + n : 'TOUT PASSE (' + n + ' contrôles)'));
process.exit(fails.length ? 1 : 0);
