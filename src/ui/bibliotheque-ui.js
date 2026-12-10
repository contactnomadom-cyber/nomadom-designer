// ---------------------------------------------------------
// bibliotheque-ui.js — onglet « Bibliothèque » (NOMAD-2026-010) : fiches de coutures qui
// s'adaptent aux réglages de Cover+, et patrons pour s'exercer sur fond millimétré.
// Module autonome comme quadri-ui.js : il possède son onglet, sa vue et ses réglages.
// Il lit seulement les champs de Cover+ (type d'assemblage, marges) ; il n'écrit rien dedans.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mm = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

  // pour les tests Node : on exporte les fabriques de HTML, sans DOM
  function seamHtml(C, sheet) {
    let h = '<div class="bib-sheet"><h3>' + esc(sheet.label) + ' <span class="muted">' + sheet.status + ' fiche didactique, à valider sur chutes</span></h3>' +
      '<p class="bib-sum">' + esc(sheet.summary) + '</p>' +
      '<p><i>' + esc(sheet.analogy) + '</i></p><p><b>But :</b> ' + esc(sheet.goal) + '</p><p><b>' + esc(sheet.direction) + '</b></p>';
    sheet.warnings.forEach(w => { h += '<div class="bib-warn">⚠ ' + esc(w) + '</div>'; });
    h += '<div class="bib-draw">' + sheet.svgs.join('') + '</div><ol class="bib-steps">' + sheet.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>' +
      '<details><summary>Réglages conseillés pour ta toile acrylique fine et souple</summary><ul>' + sheet.advice.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></details></div>';
    return h;
  }
  function badge(c) { return '<span class="bib-badge bib-b' + c.score + '" title="Compatibilité estimée avec une toile acrylique fine et souple">' + c.score + '/5 · ' + esc(c.level) + '</span>'; }
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);

  function webHtml(P, e) {
    const c = P.compat(e.needs);
    return '<div class="bib-sheet"><h3>' + esc(e.name) + ' ' + badge(c) + '</h3>' +
      '<p class="muted">Patron publié par un autre auteur : source « ' + esc(e.source) + ' ». Il n\'est pas recopié ici ; le lien lance une recherche pour le retrouver chez son auteur.</p>' +
      '<dl><dt>Type</dt><dd>' + esc(e.type) + '</dd><dt>Difficulté</dt><dd>' + stars(e.level) + '</dd><dt>Dimensions</dt><dd>' + esc(e.size) + '</dd><dt>Chutes à prévoir</dt><dd>' + esc(e.scrap) + '</dd></dl>' +
      '<p><b>Pourquoi cette note ?</b> ' + (c.reasons.length ? esc(c.reasons.join(' ; ')) : 'rien ne gêne avec une toile fine et souple') + '.</p>' +
      (c.tips.length ? '<p><b>Précautions :</b> ' + esc(c.tips.join(' ; ')) + '.</p>' : '') +
      '<p class="muted">🟠 Note estimée d\'après le type de sac : relire le patron avant de couper.</p>' +
      '<p><a href="' + esc(P.searchUrl(e)) + '" target="_blank" rel="noopener noreferrer">🔎 Chercher ce patron sur le web</a></p></div>';
  }

  // en deux morceaux : l'en-tête (réglages, qu'on ne redessine pas pendant la frappe) et le plan
  function workshopHead(P, id, lay, real) {
    const w = P.WORKSHOP[id], c = P.compat(w.needs);
    return '<div class="bib-sheet"><h3>' + esc(w.name) + ' ' + badge(c) + '</h3><p><i>' + esc(w.analogy) + '</i></p><p><b>But :</b> ' + esc(w.goal) + '</p>' +
      '<div class="bib-noprint bib-params">' + w.params.map(d => '<label>' + esc(d.label) + ' <input type="number" data-bib-p="' + d.key + '" value="' + lay.params[d.key] + '" min="' + d.min + '" max="' + d.max + '" step="' + (d.step || 5) + '"></label>').join('') +
      '<label>Marge de couture (mm) <input type="number" data-bib-sa="1" value="' + lay.sa + '" min="5" max="50" step="1"></label>' +
      '<label class="bib-chk"><input type="checkbox" data-bib-real="1"' + (real ? ' checked' : '') + '> Taille réelle 1:1</label></div>';
  }
  function workshopBody(P, id, lay, real) {
    const w = P.WORKSHOP[id], c = P.compat(w.needs);
    let h = '<div class="bib-planbox' + (real ? ' bib-real' : '') + '">' + P.svg(lay, { real }) + '</div>' +
      '<p class="muted">Contour plein = ligne de coupe (marge de ' + mm(lay.sa) + ' mm comprise) · pointillé rouge = ligne de couture · flèche = sens du fil droit. Fond : 1 mm, 10 mm, 100 mm. Plan de ' + lay.width + ' × ' + lay.height + ' mm' + (real ? ' : imprimer à 100 %, sans « ajuster à la page ».' : ' (cocher « Taille réelle » pour la vraie dimension).') + '</p>' +
      '<div class="bib-noprint"><button type="button" data-bib-act="svg">⬇ Télécharger le plan (SVG)</button> <button type="button" data-bib-act="print">🖨 Imprimer à 100 %</button></div>' +
      '<h4>Pièces à couper</h4><table><tr><th>Pièce</th><th>Nombre</th><th>Coupe (mm)</th><th>Fini (mm)</th></tr>';
    const seen = {};
    lay.pieces.forEach(p => { if (seen[p.id]) return; seen[p.id] = 1; h += '<tr><td>' + esc(p.name) + '<br><span class="muted">' + esc(p.how) + '</span></td><td>' + p.qty + '</td><td>' + Math.round(p.w) + ' × ' + Math.round(p.h) + '</td><td>' + Math.round(p.netW) + ' × ' + Math.round(p.netH) + '</td></tr>'; });
    h += '</table>' + (lay.extras || []).map(t => '<p>' + esc(t) + '</p>').join('') +
      '<h4>Pas à pas</h4><ol class="bib-steps">' + P.steps(id, lay).map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
    if (c.reasons.length) h += '<p><b>Avec ta toile acrylique fine :</b> ' + esc(c.reasons.join(' ; ')) + '. ' + esc(c.tips.join(' ; ')) + '.</p>';
    return h;
  }
  function workshopHtml(P, id, lay, real) { return workshopHead(P, id, lay, real) + '<div id="bibPlan">' + workshopBody(P, id, lay, real) + '</div></div>'; }

  const api = { seamHtml, webHtml, workshopHtml, workshopHead, workshopBody, badge, esc };
  if (typeof document === 'undefined') { if (typeof module !== 'undefined' && module.exports) module.exports = api; return; }

  // ================= partie navigateur =================
  const C = global.Coutures, P = global.Patrons;
  const $ = id => document.getElementById(id);
  const root = $('viewBibli'), tab = $('tabBibli');
  if (!root || !tab || !C || !P) return;

  const KEY = 'nomadom.bibliotheque.v1';
  const st = { sub: 'coutures', type: 'rabattue', A: 40, B: 20, gap: 6, edge: 3, thread: 'résistant aux UV', machine: 'industrielle à double aiguille',
    open: 'pochon', shelf: 'atelier', cat: 'tous', scrapW: 0, scrapH: 0, onlyFit: false, pp: {}, sa: 15, real: false };
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) ['gap', 'edge', 'thread', 'machine', 'sa', 'scrapW', 'scrapH'].forEach(k => { if (j[k] != null) st[k] = j[k]; }); } catch (e) { /* sans stockage : réglages par défaut */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ gap: st.gap, edge: st.edge, thread: st.thread, machine: st.machine, sa: st.sa, scrapW: st.scrapW, scrapH: st.scrapH })); } catch (e) { /* ignoré */ } };

  function fromCover() {
    const t = $('paramSeamType'), a = $('paramSeamA'), b = $('paramSeamB');
    if (t && C.TYPES[t.value]) st.type = t.value;
    if (a && isFinite(parseFloat(a.value))) st.A = parseFloat(a.value);
    if (b && isFinite(parseFloat(b.value))) st.B = parseFloat(b.value);
  }
  const numInput = (key, label, v, step) => '<label>' + label + ' <input type="number" data-bib-s="' + key + '" value="' + v + '" min="0" step="' + (step || 1) + '"></label>';

  function listHtml() {
    const sw = st.scrapW * 10, sh = st.scrapH * 10, useScrap = sw > 0 && sh > 0;
    let items = P.catalogue().filter(c => (st.shelf === 'tous' || c.shelf === st.shelf) && (st.cat === 'tous' || c.cat === st.cat));
    items.forEach(c => { c.fit = (useScrap && c.shelf === 'atelier') ? P.fit(c.id, sw, sh, st.pp[c.id], st.sa) : undefined; });
    if (useScrap && st.onlyFit) items = items.filter(c => c.shelf !== 'atelier' || c.fit);
    items.sort((a, b) => (useScrap ? (!!b.fit - !!a.fit) : 0) || b.compat.score - a.compat.score || a.level - b.level);
    if (!items.length) return '<p class="muted">Aucun patron ne correspond à ces critères.</p>';
    return items.map(c => {
      const fitTxt = !useScrap || c.shelf !== 'atelier' ? '' : (c.fit ? '<br><span class="bib-fit ok">✔ ' + (c.fit.bins === 1 ? 'tient dans ta chute' : 'il faut ' + c.fit.bins + ' chutes de cette taille') + (c.fit.rotated ? ' (pièces tournées)' : '') + '</span>' : '<br><span class="bib-fit no">✘ une pièce est plus grande que ta chute</span>');
      return '<button type="button" class="bib-card' + (c.id === st.open ? ' sel' : '') + '" data-bib-open="' + esc(c.id) + '"><b>' + esc(c.name) + '</b><br>' + badge(c.compat) + ' <span class="muted">' + esc(c.shelf === 'atelier' ? (P.CATEGORIES[c.cat] || '') + ' · ' : 'lien externe · ') + stars(c.level) + '</span>' + fitTxt + '</button>';
    }).join('');
  }
  function render() {
    let h = '<div class="bib-head"><h2>Bibliothèque de couture</h2><p class="muted">Un classeur de recettes qui se règle tout seul : les fiches de coutures reprennent les marges de Cover+ et les réglages de ta machine ; les patrons servent à t\'exercer avec les chutes.</p>' +
      '<div class="bib-subtabs"><button type="button" data-bib-sub="coutures" class="' + (st.sub === 'coutures' ? 'active' : '') + '">Coutures</button><button type="button" data-bib-sub="patrons" class="' + (st.sub === 'patrons' ? 'active' : '') + '">Patrons</button></div></div>';
    if (st.sub === 'coutures') {
      h += '<div class="bib-controls"><label>Type de couture <select data-bib-s="type">' + Object.keys(C.TYPES).map(k => '<option value="' + k + '"' + (k === st.type ? ' selected' : '') + '>' + esc(C.TYPES[k].label) + '</option>').join('') + '</select></label>' +
        numInput('A', 'Marge A, recouvrant (mm)', st.A, 5) + numInput('B', 'Marge B, recouvert (mm)', st.B, 5) +
        numInput('gap', 'Écartement des aiguilles (mm, 0 = une seule)', st.gap, 0.5) + numInput('edge', 'Distance de sécurité au bord (mm)', st.edge, 0.5) +
        '<button type="button" data-bib-act="cover">↺ Reprendre les réglages de Cover+</button></div><div id="bibResult"></div>';
    } else {
      h += '<div class="bib-controls"><label>Rayon <select data-bib-shelf="1">' + [['atelier', 'Patrons de l\'atelier (dans le programme, réglables)'], ['web', 'Inspirations (liens externes)'], ['tous', 'Tout']].map(o => '<option value="' + o[0] + '"' + (o[0] === st.shelf ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' +
        '<label>Catégorie <select data-bib-cat="1"><option value="tous">Toutes</option>' + Object.keys(P.CATEGORIES).map(k => '<option value="' + k + '"' + (k === st.cat ? ' selected' : '') + '>' + esc(P.CATEGORIES[k]) + '</option>').join('') + '</select></label>' +
        '<label>Ma chute : largeur (cm) <input type="number" data-bib-scrap="W" value="' + (st.scrapW || '') + '" min="0" step="1" placeholder="ex. 60"></label>' +
        '<label>hauteur (cm) <input type="number" data-bib-scrap="H" value="' + (st.scrapH || '') + '" min="0" step="1" placeholder="ex. 50"></label>' +
        '<label class="bib-chk"><input type="checkbox" data-bib-fit="1"' + (st.onlyFit ? ' checked' : '') + '> Seulement ceux qui tiennent</label>' +
        '<span class="muted">Note de 1 à 5 pour ta toile acrylique fine et souple · 🟠 estimation, à confirmer sur chutes</span></div>' +
        '<div class="bib-list" id="bibList">' + listHtml() + '</div><div id="bibResult"></div>';
    }
    root.innerHTML = h; result();
  }
  function result() {
    const box = $('bibResult'); if (!box) return;
    if (st.sub === 'coutures') { box.innerHTML = seamHtml(C, C.sheet({ type: st.type, A: st.A, B: st.B, gap: st.gap, edge: st.edge, thread: st.thread, machine: st.machine })); return; }
    const w = P.WORKSHOP[st.open];
    if (w) {
      const lay = P.layout(st.open, st.pp[st.open], st.sa), plan = $('bibPlan');
      // pendant la frappe on ne redessine que le plan : les champs gardent le curseur
      if (plan && box.dataset.open === st.open) plan.innerHTML = workshopBody(P, st.open, lay, st.real);
      else { box.innerHTML = workshopHtml(P, st.open, lay, st.real); box.dataset.open = st.open; }
      return;
    }
    const e = P.WEB.filter(x => x.id === st.open)[0];
    box.dataset.open = ''; box.innerHTML = e ? webHtml(P, e) : '<p class="muted">Choisis un patron dans la liste.</p>';
  }

  function download(name, text, mime) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } catch (e) { /* ignoré */ }
  }

  root.addEventListener('click', ev => {
    const t = ev.target.closest('[data-bib-sub],[data-bib-open],[data-bib-act]'); if (!t) return;
    if (t.dataset.bibSub) { st.sub = t.dataset.bibSub; render(); }
    else if (t.dataset.bibOpen) { st.open = t.dataset.bibOpen; render(); }
    else if (t.dataset.bibAct === 'cover') { fromCover(); render(); }
    else if (t.dataset.bibAct === 'svg') { const lay = P.layout(st.open, st.pp[st.open], st.sa); download('patron-' + st.open + '.svg', P.svg(lay, { real: true }), 'image/svg+xml'); }
    else if (t.dataset.bibAct === 'print') {
      st.real = true; result(); document.body.classList.add('bib-printing');
      const done = () => { document.body.classList.remove('bib-printing'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); window.print();
    }
  });
  root.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.bibS) { const k = t.dataset.bibS; if (k === 'type') { st.type = t.value; const d = C.PRESETS[t.value]; if (d && t.value !== 'perso') { st.A = d.A; st.B = d.B; render(); return; } } else st[k] = parseFloat(t.value) || 0; save(); result(); }
    else if (t.dataset.bibP) { (st.pp[st.open] = st.pp[st.open] || {})[t.dataset.bibP] = parseFloat(t.value); result(); }
    else if (t.dataset.bibSa) { st.sa = parseFloat(t.value) || 15; save(); result(); }
    else if (t.dataset.bibScrap) { st['scrap' + t.dataset.bibScrap] = Math.max(0, parseFloat(t.value) || 0); save(); const l = $('bibList'); if (l) l.innerHTML = listHtml(); }
  });
  root.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.bibShelf) { st.shelf = t.value; render(); }
    else if (t.dataset.bibCat) { st.cat = t.value; render(); }
    else if (t.dataset.bibFit) { st.onlyFit = t.checked; const l = $('bibList'); if (l) l.innerHTML = listHtml(); }
    else if (t.dataset.bibReal) { st.real = t.checked; result(); }
    else if (t.dataset.bibP || t.dataset.bibSa) { result(); }
  });

  const OTHERS = ['viewBase', 'viewCover', 'viewInfo', 'viewDesign', 'viewQuadri'], OTHER_TABS = ['tabBase', 'tabCover', 'tabInfo', 'tabDesign', 'tabQuadri'];
  let first = true;
  function show() {
    OTHERS.forEach(id => { const el = $(id); if (el) el.style.display = 'none'; });
    OTHER_TABS.forEach(id => { const el = $(id); if (el) el.classList.remove('active'); });
    root.style.display = ''; tab.classList.add('active');
    if (first) { first = false; fromCover(); }
    render();
  }
  function hide() { root.style.display = 'none'; tab.classList.remove('active'); }
  tab.addEventListener('click', show);
  OTHER_TABS.forEach(id => { const el = $(id); if (el) el.addEventListener('click', hide); });
  const KEEP = ['type', 'A', 'B', 'gap', 'edge', 'thread', 'machine', 'sa', 'scrapW', 'scrapH', 'shelf', 'cat', 'onlyFit'];
  function snapshot() { const o = {}; KEEP.forEach(k => { o[k] = st[k]; }); return o; }
  function restore(o) {
    if (!o) return;
    KEEP.forEach(k => { if (o[k] !== undefined && typeof o[k] === typeof st[k] && (typeof o[k] !== 'number' || isFinite(o[k]))) st[k] = o[k]; });
    if (!C.TYPES[st.type]) st.type = 'rabattue';
    save(); if (root.style.display !== 'none') render();
  }
  global.Bibliotheque = { show, hide, state: st, snapshot, restore };
})(typeof window !== 'undefined' ? window : globalThis);
