// ---------------------------------------------------------
// projets-ui.js — onglet « Projet » (NOMAD-2026-012) : enregistrer sous un nom la configuration de TOUS les
// onglets, retrouver l'historique, restaurer l'un d'eux. Module autonome (comme bibliotheque-ui.js) ; les calculs
// de carnet sont dans src/core/projets.js. Image : un carnet de photos de l'atelier — chaque page garde un nom.
// ---------------------------------------------------------
(function (global) {
  'use strict';
  const P = global.Projets, $ = id => document.getElementById(id);
  const root = $('viewProjet'), tab = $('tabProjet'), quick = $('btnSaveQuick');
  if (!P || !root || !tab) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = () => { try { return global.localStorage; } catch (e) { return null; } };
  const ALL = ['viewBase', 'viewCover', 'viewInfo', 'viewDesign', 'viewQuadri', 'viewBibli'], TABS = ['tabBase', 'tabCover', 'tabInfo', 'tabDesign', 'tabQuadri', 'tabBibli'];
  let msg = '', msgKind = '', editing = null, confirmDel = null, keepCopy = true, lastTab = 'tabCover';

  const dateFr = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  function defaultName() {
    const f = global.CoverApp && global.CoverApp.captureApp ? global.CoverApp.captureApp().fields : {};
    return 'Dôme ' + (f.paramDetail || '') + 'V ' + (f.paramMethod || '') + ' Ø ' + String(f.paramDiameter || '').replace('.', ',') + ' m — ' + new Date().toLocaleDateString('fr-BE');
  }
  // Photo de tous les réglages (Base + Cover+, Quadrisphère, Design, Bibliothèque).
  function capture() {
    const a = global.CoverApp.captureApp(), fields = Object.assign({}, a.fields);
    P.QUADRI_FIELDS.forEach(id => { const el = $(id); if (el) fields[id] = el.type === 'checkbox' ? el.checked : String(el.value); });
    const d = global.CoverDesign && global.CoverDesign.snapshot ? global.CoverDesign.snapshot() : { design: null, modelsSkipped: false };
    const active = TABS.concat(['tabProjet']).find(id => $(id) && $(id).classList.contains('active'));
    return { kind: P.KIND, version: P.VERSION, fields, app: a.app, tuilage: a.tuilage, design: d.design, modelsSkipped: d.modelsSkipped,
      bibli: global.Bibliotheque && global.Bibliotheque.snapshot ? global.Bibliotheque.snapshot() : null, activeTab: active && active !== 'tabProjet' ? active : lastTab };
  }
  function restore(snap) {
    const skipped = global.CoverApp.restoreApp(snap), notes = [];
    if (global.CoverQuadri && global.CoverQuadri.restore) { try { global.CoverQuadri.restore(snap.fields); } catch (e) { notes.push('Quadrisphère'); } }
    if (snap.design && global.CoverDesign && global.CoverDesign.restore) { const r = global.CoverDesign.restore(snap.design); if (!r.ok) notes.push('Design (' + r.errors.join(' ; ') + ')'); }
    if (snap.bibli && global.Bibliotheque && global.Bibliotheque.restore) global.Bibliotheque.restore(snap.bibli);
    return skipped.concat(notes);
  }

  function itemHtml(e) {
    const lines = P.summary(e.snap).map(l => '<div>' + esc(l) + '</div>').join('');
    const nameHtml = editing === e.id
      ? '<input data-pj-rename-in="' + e.id + '" value="' + esc(e.name) + '" maxlength="80" style="min-width:260px"> <button data-pj-rename-ok="' + e.id + '">OK</button> <button data-pj-rename-no="1">Annuler</button>'
      : '<b>' + esc(e.name) + '</b> <button data-pj-rename="' + e.id + '" title="Renommer">✏️</button>';
    return '<div class="pj-item" data-pj-id="' + e.id + '"><div class="pj-top">' + nameHtml + ' <span class="pj-date">' + esc(dateFr(e.date)) + '</span></div>' +
      '<div class="pj-sum">' + lines + '</div><div class="pj-btns"><button data-pj-restore="' + e.id + '">↩ Restaurer</button> <button data-pj-export="' + e.id + '">⬇ Exporter (.json)</button> ' +
      '<button data-pj-del="' + e.id + '"' + (confirmDel === e.id ? ' class="pj-danger"' : '') + '>' + (confirmDel === e.id ? 'Confirmer la suppression ?' : '🗑 Supprimer') + '</button></div></div>';
  }
  function render() {
    const s = store(), cur = s ? P.load(s) : { list: [], error: 'mémoire du navigateur inaccessible' };
    root.innerHTML = '<div class="pj-wrap"><h2>Projet — configurations enregistrées</h2>' +
      '<p class="pj-help">Une configuration = une « photo » nommée de tous les réglages : Base, Cover+ (couture, laize, ouvertures, portes, plancher, panneaux), Quadrisphère, Design et Bibliothèque. Tu peux en garder autant que tu veux et revenir à l\'une d\'elles.</p>' +
      '<div class="pj-save"><label>Nom <input id="pjName" maxlength="80" placeholder="ex. Dôme client Dupont v2" style="min-width:300px"></label> <button id="pjSave">💾 Enregistrer la configuration</button></div>' +
      '<label class="pj-chk"><input id="pjKeep" type="checkbox"' + (keepCopy ? ' checked' : '') + '> garder automatiquement une copie de l\'état actuel avant de restaurer</label>' +
      '<div id="pjMsg" class="pj-msg ' + msgKind + '">' + esc(msg) + '</div>' +
      (cur.error ? '<div class="pj-msg err">⚠ ' + esc(cur.error) + '</div>' : '') +
      '<div class="pj-list">' + (cur.list.length ? cur.list.map(itemHtml).join('') : '<p class="pj-empty">Aucune configuration enregistrée pour l\'instant.</p>') + '</div>' +
      '<div class="pj-file"><b>Copie de sécurité</b> : la mémoire du navigateur peut être vidée (changement d\'ordinateur, nettoyage). Exporte un projet en fichier, ou importe-en un : <input id="pjImport" type="file" accept=".json,application/json"></div></div>';
    const n = $('pjName'); if (n && !n.value) n.value = pendingName || '';
  }
  let pendingName = '';
  const say = (m, k) => { msg = m; msgKind = k || ''; };
  // anciens projets : les modèles 3D des objets de la bibliothèque de décor (id « lib-… ») sont retirés du carnet,
  // ils restent dans la bibliothèque (NOMAD-2026-014 : « mémoire du navigateur pleine »)
  function compact(s) {
    if (global.CoverDesign && global.CoverDesign.compact) global.CoverDesign.compact();
    const cur = P.load(s); if (cur.error) return; let changed = false;
    cur.list.forEach(e => { const ms = e.snap && e.snap.design && e.snap.design.models;
      if (Array.isArray(ms)) ms.forEach(m => { if (m && /^lib-/.test(m.id) && m.data) { m.data = ''; changed = true; } }); });
    if (changed) P.save(s, cur.list);
  }
  function doSave(name, auto) {
    const s = store(); if (!s) { say('Mémoire du navigateur inaccessible : utilise « Exporter ».', 'err'); return false; }
    compact(s);
    const r = P.add(s, name, capture());
    if (!r.ok) { say('⚠ Rien enregistré : ' + r.error + ' (supprime d\'anciens projets, ou exporte celui-ci en fichier)', 'err'); return false; }
    if (!auto) say('✔ « ' + r.entry.name + ' » enregistré' + (r.dropped > 0 ? ' (les ' + r.dropped + ' plus anciens ont été retirés : limite ' + P.MAX + ')' : '') + '.', 'ok');
    return true;
  }
  function download(name, text) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = (name || 'projet').replace(/[^\w\-À-ÿ]+/g, '_') + '.nomadom.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  root.addEventListener('click', ev => {
    const t = ev.target.closest('button'); if (!t) return;
    const s = store(), find = id => (s ? P.load(s).list : []).find(e => e.id === id);
    if (t.id === 'pjSave') {
      const n = $('pjName').value; if (doSave(n || defaultName())) { pendingName = ''; }
      render();
    } else if (t.dataset.pjRestore) {
      const e = find(t.dataset.pjRestore); if (!e) return;
      keepCopy = $('pjKeep').checked;
      if (keepCopy && !doSave('Avant restauration — ' + dateFr(new Date().toISOString()), true)) { say('⚠ Restauration annulée : la copie de l\'état actuel n\'a pas pu être gardée.', 'err'); render(); return; }
      let notes; try { notes = restore(e.snap); } catch (err) { say('⚠ Restauration interrompue : ' + err.message + '. Utilise « Avant restauration » pour revenir.', 'err'); render(); return; }
      say('✔ « ' + e.name + ' » restauré.' + (notes.length ? ' Non repris : ' + notes.join(', ') + '.' : '') + (e.snap.modelsSkipped ? ' Les modèles 3D importés ne sont pas dans la photo : à réimporter si besoin.' : ''), notes.length ? 'warn' : 'ok'); render();
    } else if (t.dataset.pjDel) {
      if (confirmDel !== t.dataset.pjDel) { confirmDel = t.dataset.pjDel; render(); return; }
      const r = P.remove(s, confirmDel); confirmDel = null; say(r.ok ? 'Configuration supprimée.' : '⚠ ' + r.error, r.ok ? 'ok' : 'err'); render();
    } else if (t.dataset.pjRename) { editing = t.dataset.pjRename; render(); const i = root.querySelector('[data-pj-rename-in]'); if (i) i.focus(); }
    else if (t.dataset.pjRenameNo) { editing = null; render(); }
    else if (t.dataset.pjRenameOk) {
      const r = P.rename(s, t.dataset.pjRenameOk, root.querySelector('[data-pj-rename-in]').value); editing = r.ok ? null : editing; if (!r.ok) say('⚠ ' + r.error, 'err'); render();
    } else if (t.dataset.pjExport) { const e = find(t.dataset.pjExport); if (e) download(e.name, P.exportFile(e)); }
  });
  root.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'pjName') { $('pjSave').click(); } else if (ev.key === 'Enter' && ev.target.dataset.pjRenameIn) { root.querySelector('[data-pj-rename-ok]').click(); } });
  root.addEventListener('input', ev => { if (ev.target.id === 'pjName') pendingName = ev.target.value; });
  root.addEventListener('change', ev => {
    if (ev.target.id === 'pjKeep') { keepCopy = ev.target.checked; return; }
    if (ev.target.id !== 'pjImport') return;
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    if (f.size > P.LIMITS.fileBytes) { say('⚠ Import refusé : fichier trop gros (' + Math.round(f.size / 1048576) + ' Mo, limite 20 Mo).', 'err'); render(); return; }
    const rd = new FileReader();
    rd.onload = () => {
      const r = P.importFile(String(rd.result)), s = store();
      if (!r.ok) say('⚠ Import refusé — ' + r.errors.join(' ; ') + '. Rien n\'a changé.', 'err');
      else { const a = s ? P.add(s, r.name, r.snap) : { ok: false, error: 'mémoire inaccessible' }; say(a.ok ? '✔ « ' + a.entry.name + ' » importé : clique « Restaurer » pour le reprendre.' : '⚠ Import impossible : ' + a.error, a.ok ? 'ok' : 'err'); }
      render();
    };
    rd.onerror = () => { say('⚠ Fichier illisible.', 'err'); render(); };
    rd.readAsText(f);
  });

  function show() {
    const cur = TABS.find(id => $(id) && $(id).classList.contains('active')); if (cur) lastTab = cur;
    ALL.forEach(id => { const el = $(id); if (el) el.style.display = 'none'; });
    TABS.forEach(id => { const el = $(id); if (el) el.classList.remove('active'); });
    root.style.display = ''; tab.classList.add('active'); confirmDel = null; editing = null;
    if (!pendingName) pendingName = defaultName();
    render();
  }
  function hide() { root.style.display = 'none'; tab.classList.remove('active'); }
  tab.addEventListener('click', show);
  if (quick) quick.addEventListener('click', () => { show(); const n = $('pjName'); if (n) { n.focus(); n.select(); } });
  TABS.forEach(id => { const el = $(id); if (el) el.addEventListener('click', hide); });
  global.ProjetUI = { show, hide, capture, restore };
})(typeof window !== 'undefined' ? window : globalThis);
