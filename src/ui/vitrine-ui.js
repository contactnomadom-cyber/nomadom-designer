// ---------------------------------------------------------
// vitrine-ui.js — onglet « Vitrine » (NOMAD-2026-014) : choisir parmi les projets enregistrés (onglet Projet)
// ceux que la vitrine du site expose, les voir dans la vitrine, puis publier son fichier HTML.
// Image : garnir la vitrine de la boutique avec des pièces choisies sur les étagères de l'atelier ;
// seul ce qui se voit passe la porte (forme, ouvertures, entrée, couleur, meubles), rien de la fabrication (ADR-0004).
// Calculs : src/client/catalogue.js (pur, testé sous Node). Ici : seulement l'affichage et les boutons.
// ---------------------------------------------------------
(function (global) {
  'use strict';
  const $ = id => document.getElementById(id);
  const P = global.Projets, C = global.Catalogue, T = global.Tarifs;
  const root = $('viewVitrine'), tab = $('tabVitrine');
  if (!P || !C || !T || !root || !tab) return;
  // mots réservés à l'atelier : un nom ou une description qui en contient un n'est pas publié (même liste que le coffre-fort de la vitrine)
  const RESERVED = /patron|gabarit|d[ée]coupe|laize|couture|plan de coupe|montant|d[ée]bit/i;
  const KEY = 'nomadom.vitrine.v1', OUT = 'nomadom-vitrine.html';
  const GLB_BUDGET = 25 * 1024 * 1024;   // modèles 3D du décor dans le fichier publié (≈ 18 Mo de .glb) : au-delà, volume simple
  const VIEWS = ['viewBase', 'viewCover', 'viewInfo', 'viewDesign', 'viewQuadri', 'viewBibli', 'viewProjet'];
  const TABS = ['tabBase', 'tabCover', 'tabInfo', 'tabDesign', 'tabQuadri', 'tabBibli', 'tabProjet'];
  const ENTRY = { aplomb: 'porte d\'aplomb', sas: 'sas d\'entrée', zip: 'ouverture zippée' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = () => { try { return global.localStorage; } catch (e) { return null; } };
  let msg = '', msgKind = '';

  // réglages de l'onglet : { models: { idProjet: { on, name, description, color } } }
  function prefs() { try { const j = JSON.parse(store().getItem(KEY) || 'null'); if (j && typeof j.models === 'object') return j; } catch (e) { /* illisible : on repart de zéro */ } return { models: {} }; }
  function savePrefs(p) { try { store().setItem(KEY, JSON.stringify(p)); } catch (e) { msg = '⚠ Réglages de la vitrine non gardés (mémoire du navigateur refusée).'; msgKind = 'warn'; } }
  // « Dôme en cours » (tous les onglets tels qu'ils sont, sans enregistrer) puis les projets du carnet
  const CURRENT = 'encours';
  function projects() {
    const s = store(), list = s ? P.load(s).list : [];
    let cur = null; try { cur = global.ProjetUI && global.ProjetUI.capture ? { id: CURRENT, name: 'Dôme en cours (non enregistré)', date: '', snap: global.ProjetUI.capture() } : null; } catch (e) { cur = null; }
    return (cur ? [cur] : []).concat(list);
  }
  // modèles 3D de la bibliothèque de décor (stockage du navigateur « nomadom-decor ») : le carnet n'en garde que la référence « lib-… »
  let decor = new Map();
  const toB64 = u8 => { let t = ''; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return global.btoa(t); };
  function loadDecor() {
    return new Promise(res => {
      if (!global.indexedDB) return res();
      const rq = global.indexedDB.open('nomadom-decor', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('objets', { keyPath: 'id' });
      rq.onerror = () => res();
      rq.onsuccess = () => { const db = rq.result; try { const g = db.transaction('objets', 'readonly').objectStore('objets').getAll();
        g.onsuccess = () => { decor = new Map((g.result || []).filter(r => r && r.glb).map(r => ['lib-' + r.id, r.glb])); db.close(); res(); };
        g.onerror = () => { db.close(); res(); }; } catch (e) { db.close(); res(); } };
    });
  }
  function hydrate(e) {
    const ms = e.snap && e.snap.design && e.snap.design.models;
    if (!Array.isArray(ms) || !ms.some(m => m && !m.data && decor.has(m.id))) return e;
    const snap = Object.assign({}, e.snap, { design: Object.assign({}, e.snap.design, { models: ms.map(m => m && !m.data && decor.has(m.id) ? Object.assign({}, m, { data: toB64(decor.get(m.id)) }) : m) }) });
    return Object.assign({}, e, { snap });
  }

  // catalogue publié = projets cochés, dans l'ordre du carnet
  function build() {
    const pr = prefs(), libs = { DomeEngine: global.DomeEngine, Ouvertures: global.Ouvertures, reserved: RESERVED }, report = [], models = [], assets = {};
    let bytes = 0;
    projects().forEach(e => { const o = pr.models[e.id] || {}; if (!o.on) { report.push({ e, o }); return; }
      const r = C.fromProject(hydrate(e), o, libs); report.push({ e, o, r }); if (!r.ok) return;
      // modèles 3D partagés entre projets ; trop lourds pour le site : l'objet reste, en volume simple
      Object.keys(r.assets).forEach(id => { if (assets[id]) return; const v = r.assets[id];
        if (bytes + v.length <= GLB_BUDGET) { assets[id] = v; bytes += v.length; return; }
        r.model.items.filter(it => it.asset === id).forEach(it => { delete it.asset; r.notes.push('« ' + it.label + ' » : modèle 3D trop lourd pour la vitrine du site (' + Math.round(v.length * 0.75 / 1048576) + ' Mo), montré en volume simple'); }); });
      models.push(r.model); });
    return { catalogue: { kind: C.KIND, version: C.VERSION, models, assets }, report };
  }
  // fichier de la vitrine : sa page (insérée à l'assemblage) + les modules déjà présents dans l'atelier + le catalogue
  // rendu 3D de l'atelier pour chaque modèle (NOMAD-2026-015) : chaque projet est rejoué un instant dans l'atelier,
  // le Design en donne les triangles colorés, puis le dôme en cours est remis tel quel
  const toB64s = u8 => toB64(u8);
  async function gzip(u8) {
    const cs = new global.CompressionStream('gzip'), out = new global.Response(new global.Blob([u8]).stream().pipeThrough(cs));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function withScenes(b) {
    const D = global.CoverDesign, PU = global.ProjetUI, cat = b.catalogue;
    if (!D || !D.sceneForVitrine || !PU || !global.CompressionStream) return b;
    const done = b.report.filter(x => x.r && x.r.ok), packs = [];
    const here = done.some(x => x.e.id !== CURRENT) ? PU.capture() : null;
    try {
      for (const x of done) {
        if (x.e.id !== CURRENT) PU.restore(x.e.snap);
        // toile : attendre le plan de découpe (les coutures montrées au client en viennent), 30 s au plus
        const A = global.CoverApp;
        for (let t = 0; A && A.coverSeams && A.coverSeams() === null && t < 60; t++) await new Promise(r => setTimeout(r, 500));
        const sc = D.sceneForVitrine(); if (!sc) { x.r.notes.push('rendu 3D de l\'atelier indisponible : vue simplifiée'); continue; }
        const p = C.packScene(sc.draws), glb = sc.glb.map(it => Object.assign({}, it, { model: C.assetId(it.model) }));
        glb.filter(it => !cat.assets[it.model]).forEach(it => x.r.notes.push('« ' + it.name + ' » : modèle 3D absent, non montré dans le rendu de l\'atelier'));
        packs.push({ id: x.r.model.id, meta: { radius: sc.radius, height: sc.height, mezzH: sc.mezzH, groundY: sc.groundY, cover: sc.cover, yaw: x.r.model.phi, draws: p.draws, glb: glb.filter(it => cat.assets[it.model]) }, bytes: p.bytes });
      }
    } finally { if (here) PU.restore(here); }
    cat.scenes = {};
    // filtrées comme à la réception : seulement les nombres admis (aucun nom, aucune autre donnée)
    for (const p of packs) { const sc = C.cleanScene(Object.assign(p.meta, { data: toB64s(await gzip(p.bytes)) }), cat.assets); if (sc) cat.scenes[p.id] = sc; }
    return b;
  }
  function vitrineHtml(catalogue) {
    const shell = JSON.parse($('vitrine-shell').textContent);
    return C.assemble(shell, id => { const el = $(id); return el ? el.textContent : null; }, catalogue);
  }
  function geomStatus(m) {
    try { const d = global.DomeEngine.generateDome(Object.assign({ base: 'Icosahedron', subdivClass: 'I', radius: m.diameter / 2 }, m.params)), s = global.Status.geometry(d, m.params.subdivMethod);
      return global.Status.ICON[s.level] + ' ' + global.Status.WORD[s.level]; } catch (e) { return ''; }
  }

  function itemHtml(x) {
    const e = x.e, o = x.o, r = x.r, id = esc(e.id);
    let h = '<div class="vt-item' + (o.on ? ' on' : '') + '"><label class="vt-chk"><input type="checkbox" data-vt-on="' + id + '"' + (o.on ? ' checked' : '') + '> <b>' + esc(e.name) + '</b></label>' +
      '<span class="vt-date">' + esc(String(e.date || '').slice(0, 10)) + '</span>';
    if (o.on) {
      h += '<div class="vt-form"><label>Nom affiché <input data-vt-f="name" data-vt-id="' + id + '" value="' + esc(o.name != null ? o.name : e.name) + '" maxlength="60"></label>' +
        '<label>Description <input data-vt-f="description" data-vt-id="' + id + '" value="' + esc(o.description || '') + '" maxlength="160" placeholder="ex. chambre d\'hôtes avec salle d\'eau"></label>' +
        '<label>Couleur de toile <select data-vt-f="color" data-vt-id="' + id + '">' + T.couleurs.map(c => '<option value="' + esc(c.id) + '"' + ((o.color || T.couleurs[0].id) === c.id ? ' selected' : '') + '>' + esc(c.label) + '</option>').join('') + '</select></label></div>';
      if (r && r.ok) { const m = r.model;
        h += '<div class="vt-sum">' + esc(m.frequency + ' ' + m.params.subdivMethod + ' ' + m.params.partial + ' · Ø ' + String(m.diameter).replace('.', ',') + ' m') + ' · ' + esc(geomStatus(m)) +
          ' · entrée : ' + esc(m.entry ? ENTRY[m.entry] : 'au choix du visiteur') + ' · ' + m.windows.length + ' fenêtre(s) · ' + m.items.filter(i => i.zone !== 'ext').length + ' objet(s) intérieur(s) · ' + m.items.filter(i => i.zone === 'ext').length + ' extérieur(s)' +
          (m.items.some(i => i.asset) ? ' · ' + m.items.filter(i => i.asset).length + ' en 3D (.glb)' : '') + '</div>';
        if (r.notes.length) h += '<ul class="vt-notes">' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>'; }
      else if (r) h += '<div class="vt-notes err">⚠ Non publiable : ' + esc(r.errors.join(' ; ')) + '</div>';
    }
    return h + '</div>';
  }
  let rendering = false;   // un champ qui perd le focus pendant le redessin déclenche « change » : pas de redessin imbriqué
  function render() { if (rendering) return; rendering = true; try { draw(); } finally { rendering = false; } }
  function draw() {
    const b = build(), n = b.catalogue.models.length;
    root.innerHTML = '<div class="vt-wrap"><h2>Vitrine du site</h2>' +
      '<p class="vt-help">Coche le dôme en cours ou les projets enregistrés (onglet Projet) à montrer aux visiteurs. La vitrine reprend leur forme (Base), leurs ouvertures et leur porte, ' +
      'les meubles du Design et la couleur choisie ici ; le visiteur part de ce modèle et peut encore le changer. Rien de la fabrication n\'est publié. ' +
      'Un modèle hors du catalogue de vente s\'affiche « sur devis, à valider en atelier ».</p>' +
      '<div class="vt-msg ' + msgKind + '">' + esc(msg) + '</div>' +
      (b.report.length ? b.report.map(itemHtml).join('') : '<p class="vt-empty">Aucun projet enregistré : enregistre d\'abord un dôme (💾 Enregistrer).</p>') +
      '<div class="vt-bar"><button id="vtPreview"' + (n ? '' : ' disabled') + '>👁 Voir la vitrine (' + n + ' modèle' + (n > 1 ? 's' : '') + ')</button> ' +
      '<button id="vtPublish">⬇ Publier le fichier de la vitrine</button> <span class="vt-help">fichier « ' + OUT + ' » à déposer sur le site (docs/vitrine-site-web.md)</span></div>' +
      '<iframe id="vtFrame" title="Aperçu de la vitrine" hidden></iframe></div>';
  }
  root.addEventListener('change', ev => {
    const t = ev.target, p = prefs(), on = t.getAttribute('data-vt-on'), id = t.getAttribute('data-vt-id'), f = t.getAttribute('data-vt-f');
    if (on) { p.models[on] = Object.assign(p.models[on] || {}, { on: t.checked }); }
    else if (id && f) { p.models[id] = Object.assign(p.models[id] || { on: true }, { [f]: String(t.value).slice(0, 160) }); }
    else return;
    savePrefs(p); msg = ''; render();
  });
  root.addEventListener('click', ev => {
    const t = ev.target;
    if (t.id !== 'vtPreview' && t.id !== 'vtPublish') return;
    if (busy) return; busy = true; t.disabled = true; const label = t.textContent; t.textContent = '⏳ Rendu 3D de l\'atelier…';
    withScenes(build()).then(b => act(t.id, b)).catch(err => { msg = '⚠ ' + err.message; msgKind = 'err'; render(); })
      .finally(() => { busy = false; t.disabled = false; t.textContent = label; });
  });
  let busy = false;
  function act(id, b) {
    if (id === 'vtPreview') { const fr = $('vtFrame'); fr.hidden = false; fr.srcdoc = vitrineHtml(b.catalogue); fr.scrollIntoView({ block: 'start' }); }
    else {
      const html = vitrineHtml(b.catalogue);
      if (RESERVED.test(JSON.stringify(C.textOnly(b.catalogue)))) { msg = '⚠ Publication refusée : un texte du catalogue contient un mot réservé à l\'atelier.'; msgKind = 'err'; render(); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = OUT; document.body.appendChild(a); a.click(); a.remove();
      global.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      msg = '✔ Fichier « ' + OUT + ' » enregistré : ' + b.catalogue.models.length + ' modèle(s), ' + Math.round(html.length / 1024) + ' ko.'; msgKind = 'ok'; render();
    }
  }

  function show() {
    VIEWS.forEach(id => { const el = $(id); if (el) el.style.display = 'none'; });
    TABS.forEach(id => { const el = $(id); if (el) el.classList.remove('active'); });
    root.style.display = ''; tab.classList.add('active'); render();
    loadDecor().then(() => { if (root.style.display !== 'none') render(); });
  }
  function hide() { root.style.display = 'none'; tab.classList.remove('active'); const fr = $('vtFrame'); if (fr) { fr.srcdoc = ''; fr.hidden = true; } }
  tab.addEventListener('click', show);
  TABS.concat(['btnSaveQuick']).forEach(id => { const el = $(id); if (el) el.addEventListener('click', hide); });
  global.VitrineUI = { show, hide, build, vitrineHtml };
})(typeof window !== 'undefined' ? window : globalThis);
