// Contrôle complet : assemble le HTML, puis lance TOUTE la batterie sur cet artefact.
// Usage : node scripts/test-all.mjs [--quick] [--no-browser] [--parallel=1..3] [--only engine,arcs,textile,t_names,…]
//   --quick      : moteur + Arcs + toile 2V/3V + 3 tests navigateur (≈ 3 min)
//   (par défaut) : tout (≈ 10 min)
// Code de sortie 0 seulement si tout passe. Écrit build/check/report.md et, si tout passe,
// build/check/PASS (empreinte du HTML contrôlé), que scripts/release.mjs exige avant publication.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quick = process.argv.includes('--quick'), noBrowser = process.argv.includes('--no-browser');
const oi = process.argv.indexOf('--only'), only = oi > 0 ? process.argv[oi + 1].split(',').map(x => x.trim().replace(/\.py$/, '')) : null;
const man = JSON.parse(fs.readFileSync(path.join(root, 'build/manifest.json'), 'utf8'));
const CHECK = path.join(root, 'build/check'); fs.rmSync(CHECK, { recursive: true, force: true }); fs.mkdirSync(CHECK, { recursive: true });

// 1. assemblage
execFileSync('node', [path.join(root, 'scripts/build.mjs')], { stdio: 'inherit' });
// 1 bis. vitrine publique (ADR-0004) : assemblée à part, contrôlée par le coffre-fort
execFileSync('node', [path.join(root, 'scripts/build.mjs'), '--manifest', 'build/manifest.client.json'], { stdio: 'inherit' });
const vitrine = path.join(root, JSON.parse(fs.readFileSync(path.join(root, 'build/manifest.client.json'), 'utf8')).output);
const html = path.join(root, man.output), sha = crypto.createHash('sha256').update(fs.readFileSync(html)).digest('hex');

// 2. modules extraits DE L'ARTEFACT (on teste ce qui sera livré, pas les sources)
const MODS = path.join(CHECK, 'modules'); fs.mkdirSync(MODS);
const txt = fs.readFileSync(html, 'utf8'), re = /<script(?: id="([^"]+)")?>([\s\S]*?)<\/script>/g; let m;
while ((m = re.exec(txt))) fs.writeFileSync(path.join(MODS, (m[1] ? m[1].replace(/-src$/, '') : 'app') + '.js'), m[2]);

// 3. suites
const N = f => path.join(root, 'tests/node', f), W = f => path.join(root, 'tests/browser', f);
const suites = [
  { key: 'engine', name: 'Moteur (2 références, 867 combinaisons)', cmd: ['node', [N('engine.test.js'), MODS]] },
  { key: 'arcs', name: 'Arcs contre Antiprism', cmd: ['node', [N('arcs.test.js'), MODS]] },
  { key: 'textile', name: 'Toile ' + (quick ? '2V–3V' : '1V–3V'), cmd: ['node', [N('textile.test.js'), MODS, '--v=' + (quick ? '2,3' : '1,2,3')]] },
  { key: 'tuilage', name: 'Tuilage : sens de l\'eau, DESSUS / DESSOUS', cmd: ['node', [N('tuilage.test.js'), MODS]] },
  { key: 'peel', name: 'Pelure d\'orange (fentes suivant les gabarits)', cmd: ['node', [N('peel.test.js'), MODS]] },
  { key: 'state', name: 'Objet dôme (clé et toile)', cmd: ['node', [N('dome-state.test.js'), MODS]] },
  { key: 'projets', name: 'Projet : carnet de configurations nommées (NOMAD-2026-012)', cmd: ['node', [N('projets.test.js'), MODS]] },
  { key: 'panneaux', name: 'Panneaux Cover+ : copies, matière, surface (NOMAD-2026-011)', cmd: ['node', [N('panneaux.test.js'), MODS]] },
  { key: 'unfold', name: 'Développement 2D (triangles de base, dépliage)', cmd: ['node', [N('unfold.test.js'), MODS]] },
  { key: 'status', name: 'Statuts 🟢🟡🟠🔴', cmd: ['node', [N('status.test.js'), MODS]] },
  { key: 'plan', name: 'Règles du plan de coupe (laize, rangée du bas, comparatif, CSV)', cmd: ['node', [N('plan-rules.test.js'), MODS]] },
  { key: 'design', name: 'Aménagement Design : contrôle des imports (M1)', cmd: ['node', [N('design-import.test.js'), MODS]] },
  { key: 'agencements', name: 'Aménagement Design : agencements prêts à l\'emploi', cmd: ['node', [N('agencements.test.js'), MODS]] },
  { key: 'decor', name: 'Bibliothèque de décor : archives .zip, .gltf -> .glb, sauvegarde', cmd: ['node', [N('decor-lib.test.js'), MODS]] },
  { key: 'kumiko', name: 'Panneaux Kumiko (moteur)', cmd: ['node', [N('kumiko.test.js'), MODS]] },
  { key: 'kumiko_layout', name: 'Kumiko posé sur le dôme (NOMAD-2026-003)', cmd: ['node', [N('kumiko-layout.test.js'), MODS]] },
  { key: 'door', name: 'Porte d\'aplomb (NOMAD-2026-005)', cmd: ['node', [N('door.test.js'), MODS]] },
  { key: 'joinery', name: 'Bibliothèque d\'assemblages (NOMAD-2026-005)', cmd: ['node', [N('joinery.test.js'), MODS]] },
  { key: 'bibliotheque', name: 'Bibliothèque de couture : fiches de coutures et patrons (NOMAD-2026-010)', cmd: ['node', [N('bibliotheque.test.js'), MODS]] },
  { key: 'floor', name: 'Plancher et soubassement (NOMAD-2026-006)', cmd: ['node', [N('floor.test.js'), MODS]] },
  { key: 'sas_toile', name: 'Toile et charges du sas (NOMAD-2026-007)', cmd: ['node', [N('sas-toile.test.js'), MODS]] },
  { key: 'porte_pilotis', name: 'Poteaux de porte sur pilotis', cmd: ['node', [N('porte-pilotis.test.js'), MODS]] },
  { key: 'sun', name: 'Course du soleil et ensoleillement des faces', cmd: ['node', [N('sun.test.js'), MODS]] },
  { key: 'vent', name: 'Aération par effet cheminée', cmd: ['node', [N('vent.test.js'), MODS]] },
  { key: 'lumber', name: 'Liste de débits du bois et des panneaux', cmd: ['node', [N('lumber.test.js'), MODS]] },
  { key: 'mezz_frame', name: 'Ossature de la mezzanine', cmd: ['node', [N('mezz-frame.test.js'), MODS]] },
  { key: 'cover_layers', name: 'Couches de la couverture (vue éclatée)', cmd: ['node', [N('cover-layers.test.js'), MODS]] },
  { key: 't_client_vault', name: 'Vitrine : coffre-fort (aucun code atelier, référence 3V, lien devis)', cmd: ['node', [N('t_client_vault.test.js'), vitrine]] },
  { key: 'client_prix', name: 'Vitrine : prix estimatif et lien de reprise (NOMAD-2026-010)', cmd: ['node', [N('client-prix.test.js'), vitrine]] },
  { key: 'client_catalogue', name: 'Vitrine : modèles tirés des projets de l\'atelier (NOMAD-2026-014)', cmd: ['node', [N('client-catalogue.test.js'), html, vitrine]] }
];
const browser = quick ? ['t_beta.py', 't_status.py', 't_names.py']
  : ['t_beta.py', 't_status.py', 't_names.py', 't_cleanup.py', 't_laize.py', 't_bottom.py', 't_kruschke_align.py', 't_stale_optim.py', 't_smoke_quadri.py', 't_bibliotheque.py', 't_panneaux.py', 't_gabarits_laize.py', 't_gabarits_marges.py', 't_laize_manquante.py', 't_gabarits_rouleau.py', 't_refs_projet.py', 't_projets.py', 't_axes_block.py', 't_openings.py', 't_diameter.py', 't_design_import.py', 't_kumiko.py', 't_door.py', 't_floor.py', 't_ui_levels.py', 't_ambiance.py', 't_photo.py', 't_soleil.py', 't_aeration.py', 't_debits.py', 't_mezz_frame.py', 't_quadri_rendu.py', 't_tuilage.py'];
// vitrine publique : test navigateur sur dist/nomadom-vitrine.html (NOMAD-2026-010)
if (!noBrowser && !quick) suites.push({ key: 't_plein_ecran', name: 'Navigateur · t_plein_ecran.py (plein écran, sol extérieur)', browser: true, cmd: ['python3', [W('t_plein_ecran.py'), html]] });
if (!noBrowser && !quick) suites.push({ key: 't_couverture', name: 'Navigateur · t_couverture.py (toile ou liège, coutures)', browser: true, cmd: ['python3', [W('t_couverture.py'), html]] });
if (!noBrowser && !quick) suites.push({ key: 't_vitrine_tab', name: 'Navigateur · t_vitrine_tab.py (onglet Vitrine)', browser: true, cmd: ['python3', [W('t_vitrine_tab.py'), html]] });
if (!noBrowser && !quick) suites.push({ key: 't_client', name: 'Navigateur · t_client.py (vitrine)', browser: true, cmd: ['python3', [W('t_client.py'), vitrine]] });
if (!noBrowser) browser.forEach(b => suites.push({ key: b.replace(/\.py$/, ''), name: 'Navigateur · ' + b, browser: true,
  cmd: ['python3', b === 't_beta.py' ? [W(b), html, path.join(CHECK, 'beta')] : [W(b), html]] }));

// --only : ne garder que les suites demandées (contrôle ciblé, ne vaut jamais feu vert)
if (only) { const unknown = only.filter(k => !suites.some(s => s.key === k));
  if (unknown.length) { console.error('Suite inconnue : ' + unknown.join(', ') + ' · connues : ' + suites.map(s => s.key).join(', ')); process.exit(2); }
  suites.splice(0, suites.length, ...suites.filter(s => only.includes(s.key))); }
const run = s => new Promise(res => {
  const t0 = Date.now(), p = spawn(s.cmd[0], s.cmd[1], { cwd: root }); let out = '';
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  const kill = setTimeout(() => { p.kill('SIGKILL'); out += '\nDÉLAI DÉPASSÉ'; }, 15 * 60 * 1000);
  p.on('close', code => { clearTimeout(kill);
    // t_beta.py n'a pas de code de sortie : il échoue si une ligne ne commence pas par OK
    let ok = code === 0;
    if (s.cmd[1][0].endsWith('t_beta.py')) ok = code === 0 && out.trim().split('\n').filter(Boolean).every(l => l.startsWith('OK'));
    res(Object.assign(s, { ok, secs: Math.round((Date.now() - t0) / 1000), out }));
    console.log((ok ? 'OK     ' : 'ÉCHEC  ') + s.name + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  });
});
// Node en série ; navigateur 3 à la fois (au-delà, Chromium ne charge plus la page à temps)
for (const s of suites.filter(s => !s.browser)) await run(s);
const queue = suites.filter(s => s.browser);
// --parallel=N (ou TEST_PARALLEL=N) : 1 sur une petite machine (2 processeurs), sinon des clics dépassent 30 s
const pi = process.argv.find(a => a.startsWith('--parallel=')), par = Math.max(1, Math.min(3, +(pi ? pi.split('=')[1] : process.env.TEST_PARALLEL || 3) || 3));
await Promise.all(Array.from({ length: par }, async () => { while (queue.length) await run(queue.shift()); }));

// 4. rapport
const bad = suites.filter(s => !s.ok);
let rep = '# Contrôle ' + (quick ? 'rapide' : 'complet') + ' — ' + new Date().toISOString() + '\n\nHTML contrôlé : `' + path.relative(root, html) + '` · sha256 `' + sha + '`\n\n| Suite | Résultat | Durée |\n|---|---|---|\n' +
  suites.map(s => '| ' + s.name + ' | ' + (s.ok ? 'OK' : '**ÉCHEC**') + ' | ' + s.secs + ' s |').join('\n') + '\n';
bad.forEach(s => { rep += '\n## ' + s.name + '\n\n```\n' + s.out.trim().split('\n').slice(-40).join('\n') + '\n```\n'; });
fs.writeFileSync(path.join(CHECK, 'report.md'), rep);
if (!bad.length && !quick && !noBrowser && !only) fs.writeFileSync(path.join(CHECK, 'PASS'), sha + '\n');
console.log('\n' + (bad.length ? bad.length + ' suite(s) en échec — voir build/check/report.md' : 'TOUT PASSE (' + suites.length + ' suites)') +
  (quick || noBrowser || only ? ' · contrôle partiel : ne vaut pas feu vert de publication' : ''));
process.exit(bad.length ? 1 : 0);
