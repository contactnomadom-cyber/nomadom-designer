
// ---------------------------------------------------------
// designui.js — interface de l'onglet « Design » (plan d'architecte 2D par
// niveau + rendu 3D). La géométrie et les contrôles sont dans design.js.
// ---------------------------------------------------------
(function () {
  'use strict';
  const Z = window.Design;
  // M1 : contrôle des données importées ou relues, texte sûr dans le HTML (design-import.js)
  const DI = window.DesignImport, esc = DI.escapeHtml;
  const STORE = 'coverplus-design-v1';
  let asideKey = null;   // clé où une sauvegarde illisible a été mise de côté (jamais effacée)
  // Kumiko (NOMAD-2026-003, aperçu) : réglages du prochain panneau, mode « poser des panneaux », panneau affiché
  const KL = window.KumikoLayout, KM = window.Kumiko;
  let kmSet = { pattern: 'asanoha', density: 2, center: 'centroid' }, kmPick = false, kmSel = null, kmCache = null;
  let st = load(), model = null, level = 0, sel = null, built = false;
  let rotY = 0.7, rotX = 0.55, zoom3 = 1, view = { zoom: 1, panX: 0, panY: 0 };
  let coverCut = 'all', toileMode = 'coupe', showZones = true, style3 = 'real', amb3 = 'jour', dirty3 = true, eng = null, saveWarn = false;
  let cam = { yaw: 0.7, pitch: 0.55, dist: 9, target: [0, 1.1, 0] };
  // course du soleil (idée n° 8, étape 2) : réglages d'affichage, non sauvegardés ; le lieu et le nord sont dans st.site
  const SUN = window.Sun;
  let sunUi = { mode: 'amb', date: new Date().getFullYear() + '-06-21', hour: 14, map: 'none' }, sunCache = null;
  // aération par effet cheminée (idée n° 8, étape 3) : objectif et ouvrables dans st.vent ; flèches = affichage seul
  const VENT = window.Vent;
  let ventArrows = false;
  const glbCache = new Map();   // id -> modèle .glb lu (Design3D.parseGLB)
  let planZone = 'all';         // filtre d'affichage du plan : 'all' | 'int' | 'ext'
  const mm = v => Math.round(v * 1000), cm = v => Math.round(v * 100);
  const fr = (v, d) => v.toFixed(d === undefined ? 2 : d).replace('.', ',');
  const $ = id => document.getElementById(id);

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(STORE); } catch (e) { return Z.defaultState(); }
    if (raw === null) return Z.defaultState();
    let s = null;
    try { s = JSON.parse(raw); } catch (e) {}
    const r = s && s.version === 1 ? DI.validateState(s, Z.defaultState(), Z.LIBRARY) : null;
    if (r && r.ok) return r.state;
    setAside(raw);   // illisible ou non conforme : gardée de côté au lieu d'être écrasée par la prochaine sauvegarde
    return Z.defaultState();
  }
  function setAside(raw) {
    try {
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf(STORE + '.') === 0 && localStorage.getItem(k) === raw) { asideKey = k; return; } }
      asideKey = STORE + '.mis-de-cote-' + new Date().toISOString().replace(/[:.]/g, '-');
      localStorage.setItem(asideKey, raw);
    } catch (e) { asideKey = null; }
  }
  // remplace l'aménagement en entier, ou rien : si l'affichage échoue, on revient à l'ancien
  function applyState(next) {
    const prev = st, prevSel = sel;
    try { st = next; sel = null; syncInputs(); dirty3 = true; drawAll(); }
    catch (err) {
      st = prev; sel = prevSel;
      try { syncInputs(); dirty3 = true; drawAll(); } catch (e) {}
      return refuse(['le fichier ne peut pas être affiché (' + err.message + ')']);
    }
    save();
    (st.models || []).forEach(loadModel);
  }
  function refuse(errors) { alertBox('Import refusé — ' + errors.join(' ; ') + '. L\'aménagement en cours n\'a pas changé.'); }
  // objets de la bibliothèque de décor (id « lib-… ») : leur modèle 3D reste dans la bibliothèque (stockage du navigateur,
  // bien plus grand) ; la mémoire courte (5 Mo) et le carnet de projets ne gardent que la référence (data vide)
  const slimModels = list => (list || []).map(m => /^lib-/.test(m.id) ? { id: m.id, name: m.name, data: '' } : m);
  function save() { try { localStorage.setItem(STORE, JSON.stringify(Object.assign({}, st, { models: slimModels(st.models) }))); saveWarn = false; } catch (e) { saveWarn = true; } }
  function changed() { save(); dirty3 = true; drawAll(); }

  // ---------------------------------------------------------
  // Construction de l'onglet
  // ---------------------------------------------------------
  function build() {
    const cats = [...new Set(Z.LIBRARY.map(l => l.cat))];
    const presetOpts = window.Agencements ? '<optgroup label="Éléments des agencements">' + Agencements.PRESETS.map(p => { const L = Z.libOf(p.type);
      return '<option value="preset:' + p.key + '">' + esc(p.name) + ' (' + cm(p.w || L.w) + '×' + cm(p.d || L.d) + ')</option>'; }).join('') + '</optgroup>' : '';
    const libOpts = cats.map(c => '<optgroup label="' + c + '">' + Z.LIBRARY.filter(l => l.cat === c).map(l => '<option value="' + l.type + '">' + l.label + ' (' + cm(l.w) + '×' + cm(l.d) + ')</option>').join('') + '</optgroup>').join('');
    $('viewDesign').innerHTML = `
      <div class="info-head"><h2>Design — aménagement intérieur</h2><span class="stat" id="dsDome"></span></div>
      <div class="split" data-split="design" id="dsSplit">
      <div class="split-view split-stack" id="dsSplitView">
        <section class="pane"><h2><span>PLAN — VUE DU DESSUS</span><span id="dsPlanInfo"></span></h2>
          <div class="body"><canvas id="dsPlan"></canvas><div class="hint">glisser un élément = le déplacer (pas de 5 cm) · poignée ↻ = le faire pivoter (pas de 15°, libre avec Maj) · lâcher hors du dôme ou Suppr = effacer · molette = zoom · double-clic = recadrer</div></div></section>
        <section class="pane"><h2><span>RENDU 3D</span><span><select id="ds3dStyle" style="font-family:var(--mono);font-size:11px;margin-right:6px"><option value="real">Réaliste</option><option value="maquette">Maquette d'architecte</option></select><select id="ds3dAmb" style="font-family:var(--mono);font-size:11px;margin-right:6px;display:none" title="Lumière et ciel du rendu réaliste. Tout est calculé : marche sans internet."><option value="jour">Plein jour</option><option value="matin">Matin</option><option value="couchant">Coucher de soleil</option><option value="couvert">Ciel couvert</option><option value="nuit">Nuit</option></select><select id="dsQual" style="font-family:var(--mono);font-size:11px;margin-right:6px;display:none" title="Haute : ombres douces, pleine résolution. Rapide : sans ombres, pour un ordinateur lent."><option value="1">Qualité haute</option><option value="0">Rapide</option></select><select id="ds3dCut" style="font-family:var(--mono);font-size:11px;margin-right:6px" title="Coupe la couverture pour voir l'intérieur du rez-de-chaussée"><option value="all">Couverture : tout le dôme</option><option value="rdc">Couverture : rez-de-chaussée seulement</option></select><input id="ds3dCutH" type="number" min="0.5" max="4" step="0.1" value="2.2" style="font-family:var(--mono);font-size:11px;width:64px;margin-right:6px" title="Hauteur de coupe de la couverture, en mètres au-dessus du sol" disabled> <select id="dsToile" style="font-family:var(--mono);font-size:11px"><option value="coupe">Toile en coupe (voir dedans)</option><option value="verre">Toile transparente</option><option value="fil">Structure seule</option></select><button id="dsPhoto" type="button" style="font-family:var(--mono);font-size:11px;margin-left:6px;display:none" title="Image réaliste calculée par lancer de rayons (ombres, reflets, lumière douce). Ne pas bouger la vue pendant le calcul.">📷 Rendu photo</button><button id="dsPhotoSave" type="button" style="font-family:var(--mono);font-size:11px;margin-left:4px;display:none" title="Enregistrer l'image du rendu photo">⬇ PNG</button></span></h2>
          <div class="body"><canvas id="ds3d"></canvas><div class="hint" id="ds3dHint">glisser = tourner · clic droit ou Maj + glisser = déplacer · molette = zoom · double-clic = recadrer</div></div></section>
      </div>
      <div class="split-handle" id="dsSplitHandle"></div>
      <div class="split-opts" id="dsSplitOpts">
      <div class="toolbar">
        <span class="group-title">Plan</span>
        <label>Niveau<select id="dsLevel"><option value="0">Rez-de-chaussée</option><option value="1">Mezzanine</option></select></label>
        <label>Zone<select id="dsZoneView"><option value="all">Intérieur et extérieur</option><option value="int">Intérieur seulement</option><option value="ext">Extérieur seulement</option></select></label>
        <label>Style<select id="dsStyle"><option value="nb">Architecte noir et blanc</option><option value="color">Couleur</option></select></label>
        <label class="chk"><input type="checkbox" id="dsZones" checked> Hauteurs sous plafond</label>
        <label>Ajouter un élément<span style="display:flex;gap:4px"><select id="dsAddType">${libOpts}${presetOpts}</select><button class="primary" id="dsAdd">+ Ajouter</button></span></label>
        <label>Agencement prêt à l'emploi<span style="display:flex;gap:4px"><select id="dsLayout"></select><select id="dsLayoutScope" title="Ce que la pose efface et remplace"><option value="int">en remplaçant l'intérieur</option><option value="ext">en remplaçant l'extérieur</option><option value="all">en remplaçant tout (int. + ext.)</option></select><button id="dsLayoutGo">Poser</button><button id="dsLayoutDel" title="Supprimer cet agencement sauvegardé" disabled>🗑</button></span></label>
        <button id="dsLayoutSave" title="Garder l'aménagement actuel dans la liste des agencements">💾 Sauvegarder l'agencement</button>
        <label>Ouvertures<span class="muted" style="font-size:11px;max-width:200px">Tracées dans l'onglet Base (porte, fenêtre, coupole) : elles apparaissent ici dans la toile et la structure.</span></label>
      </div>
      <div class="toolbar foldable folded" id="dsDecorBar"><span class="group-title">Bibliothèque de décor</span><span class="fold-sum">archive .zip · .glb / .gltf</span>
        <label class="img-btn" style="flex-direction:row;padding:5px 10px;border:1px solid var(--line);background:#fff;font-family:var(--mono);font-size:12px;cursor:pointer">Importer une archive .zip…<input type="file" id="dsDecorFile" accept=".zip,application/zip" style="font-size:11px"></label>
        <span id="dsDecorMsg" class="muted" style="font-size:11px;width:100%"></span>
        <div id="dsDecorPreview" style="width:100%"></div>
        <div id="dsDecorLib" style="width:100%"></div>
      </div>
      <div class="toolbar foldable folded" id="dsSunBar">
        <span class="group-title" title="Ouvrir ou fermer">Site et soleil</span><span class="fold-sum" id="dsSunSum"></span>
        <label>Lieu du projet<select id="dsSiteCity">${SUN ? SUN.CITIES.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') : ''}</select></label>
        <label title="Angle du nord sur le plan, dans le sens des aiguilles d'une montre (0 = nord en haut)">Nord sur le plan (°)<input type="number" id="dsSiteNorth" step="5" min="-360" max="360"></label>
        <label>Soleil dans la 3D<select id="dsSunMode"><option value="amb">Selon l'ambiance</option><option value="real">Réel (date et heure)</option></select></label>
        <label id="dsSunWhen">Date et heure (heure belge)<span style="display:flex;gap:6px;align-items:center"><input type="date" id="dsSunDate"><input type="range" id="dsSunHour" min="4" max="22" step="0.25" style="width:120px"><b id="dsSunHourTxt" style="font-family:var(--mono);font-size:11px"></b></span></label>
        <label title="Direction du paysage à cadrer (vallée, forêt, lac…)">Vue principale<span style="display:flex;gap:6px;align-items:center"><select id="dsViewDir"><option value="">Aucune</option>${['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'].map((c, i) => '<option value="' + i * 22.5 + '">' + c + '</option>').join('')}</select><input type="number" id="dsViewWidth" min="20" max="180" step="10" style="width:56px" title="Largeur du paysage, en degrés"> °</span></label>
        <label>Carte des faces<select id="dsSunMap"><option value="none">Aucune</option><option value="bilan">Bilan fenêtres (hiver − été)</option><option value="vue">Vue principale</option><option value="hiver">Soleil d'hiver (21 déc.)</option><option value="ete">Soleil d'été (21 juin)</option></select></label>
        <label>Lecture<span class="muted" id="dsSunInfo" style="font-size:11px;max-width:320px"></span></label>
      </div>
      <div class="toolbar foldable folded" id="dsVentBar">
        <span class="group-title" title="Ouvrir ou fermer">Aération</span><span class="fold-sum" id="dsVentSum"></span>
        <label title="Combien de fois l'air du dôme doit être changé en une heure (5 = confort d'été courant)">Objectif (renouvellements / h)<input type="number" id="dsVentTarget" step="0.5" min="0.5" max="60"></label>
        <label>Ouvertures ouvrables<span id="dsVentList" style="display:flex;flex-wrap:wrap;gap:4px 10px;max-width:360px;font-size:11px"></span></label>
        <label class="chk"><input type="checkbox" id="dsVentArrows"> Flèches d'air en 3D</label>
        <label>Résultat<span id="dsVentInfo" style="font-size:11px;max-width:420px;line-height:1.45"></span></label>
      </div>
      <div class="toolbar">
        <span class="group-title">Mezzanine</span>
        <label class="chk"><input type="checkbox" id="dsMezzOn"> Mezzanine</label>
        <label>Hauteur du plancher (m)<input type="number" id="dsMezzH" step="0.05" min="0.5"></label>
        <label>Épaisseur (m)<input type="number" id="dsMezzT" step="0.01" min="0"></label>
        <label>Forme<select id="dsMezzShape"><option value="demi">Demi-cercle (coupe droite)</option><option value="secteur">Secteur (part de gâteau)</option><option value="droit">Côtés droits (rectangle)</option></select></label>
        <label id="dsLDepth">Profondeur depuis la paroi (m)<input type="number" id="dsMezzD" step="0.05" min="0.3"></label>
        <label id="dsLWidth">Largeur (m)<input type="number" id="dsMezzW" step="0.05" min="0.5"></label>
        <label id="dsLAngle">Ouverture (°)<input type="number" id="dsMezzA" step="5" min="20" max="350"></label>
        <label>Orientation (°)<input type="number" id="dsMezzO" step="5"></label>
      </div>
      <div class="toolbar" id="dsMezzFrameBar">
        <span class="group-title">Ossature mezzanine</span>
        <label>Solives<select id="dsMfJoist"></select></label>
        <label>Entraxe<select id="dsMfSpacing"><option value="0.3">30 cm</option><option value="0.4">40 cm</option><option value="0.5">50 cm</option><option value="0.6">60 cm</option></select></label>
        <label>Poutres de rive<select id="dsMfBeam"></select></label>
        <label>Poteaux<select id="dsMfPost"></select></label>
        <label title="Côté paroi, la mezzanine peut avoir sa propre poutre sur poteaux (le dôme ne porte rien) ou reposer sur une lambourde vissée aux montants">Appui côté paroi<select id="dsMfWall"><option value="poteaux">Poutre + poteaux (indépendante)</option><option value="paroi">Lambourde sur les montants</option></select></label>
        <label>Cadres<select id="dsMfJoint"><option value="about">En about</option><option value="onglet">En onglet</option></select></label>
        <button id="dsMfThick" style="display:none" title="Régler l'épaisseur de la mezzanine sur plancher + ossature">Appliquer l'épaisseur conseillée</button>
        <div id="dsMezzFrame" style="flex-basis:100%;max-width:640px"></div>
      </div>
      <div class="toolbar" id="dsKumikoBar">
        <span class="group-title">Kumiko</span>
        <label>Motif<select id="dsKmPattern">${KL.validPatterns(KM).map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('')}</select></label>
        <label>Densité<select id="dsKmDensity">${[1, 2, 3, 4, 5, 6].map(d => '<option value="' + d + '"' + (d === 2 ? ' selected' : '') + '>' + d + ' (' + d * d + ' triangles)</option>').join('')}</select></label>
        <label>Centre du motif<select id="dsKmCenter"><option value="centroid">Barycentre</option><option value="incenter">Centre du cercle inscrit</option></select></label>
        <label>Panneaux<span style="display:flex;gap:4px"><button id="dsKmPick">Poser des panneaux</button><button id="dsKmClear">Tout retirer</button></span></label>
        <label>Aperçu<span class="muted" style="font-size:11px;max-width:260px">🟠 cotes d'axe à axe (lattes sans épaisseur), aucune liste de débit. Cliquer un triangle dans le rendu 3D pour poser ou retirer un panneau.</span></label>
      </div>
      <div class="selection-readout ds-props" id="dsProps"></div>
      <div class="selection-readout" id="dsList"></div>
      <div class="selection-readout" id="dsKumiko"></div>
      <div class="btnrow ds-actions">
        <button id="dsPrint">Imprimer les plans (PDF) — un plan par niveau, à l'échelle</button>
        <button id="dsExport">Exporter l'aménagement (.json)</button>
        <label class="img-btn">Importer (.json)<input type="file" id="dsImport" accept="application/json,.json"></label>
        <button id="dsClear">Tout effacer</button>
        <span class="muted" style="align-self:center;font-family:var(--mono);font-size:11px">L'aménagement est gardé automatiquement dans ce navigateur.</span>
      </div>
      </div>
      </div>`;
    if (window.SplitLayout) window.SplitLayout.mountAll(); // NOMAD-2026-008 Lot 1 : cadres réglables
    syncInputs();
    $('dsLevel').addEventListener('change', e => { level = +e.target.value; sel = null; drawAll(); });
    $('dsZoneView').addEventListener('change', e => { planZone = e.target.value; sel = null; drawAll(); });
    $('dsKmPattern').addEventListener('change', e => { kmSet.pattern = e.target.value; });
    $('dsKmDensity').addEventListener('change', e => { kmSet.density = +e.target.value; });
    $('dsKmCenter').addEventListener('change', e => { kmSet.center = e.target.value; });
    $('dsKmPick').addEventListener('click', () => { kmPick = !kmPick; syncKumikoBar(); });
    $('dsKmClear').addEventListener('click', () => { const b = $('dsKmClear'); if (!kmPanels().length) return;
      if (b.dataset.armed) { st.kumiko = { panels: [] }; kmSel = null; delete b.dataset.armed; b.textContent = 'Tout retirer'; changed(); }
      else { b.dataset.armed = 1; b.textContent = 'Confirmer ?'; setTimeout(() => { if ($('dsKmClear')) { delete b.dataset.armed; b.textContent = 'Tout retirer'; } }, 3000); } });
    $('dsKumiko').addEventListener('click', e => { const t = e.target.closest('[data-km]'); if (!t) return;
      const face = t.dataset.km;
      if (t.dataset.act === 'del') { st.kumiko.panels = kmPanels().filter(p => p.face !== face); if (kmSel === face) kmSel = null; return changed(); }
      kmSel = face; renderKumiko(); });
    $('dsStyle').addEventListener('change', e => { st.style = e.target.value; changed(); });
    $('dsZones').addEventListener('change', e => { showZones = e.target.checked; drawAll(); });
    $('dsToile').addEventListener('change', e => { toileMode = e.target.value; dirty3 = true; draw3D(); });
    // couverture choisie dans Base (toile avec ses coutures, ou liège sur support) : NOMAD-2026-017
    window.addEventListener('nomadom:cover', () => { dirty3 = true; if (visible()) draw3D(); });
    $('ds3dCut').addEventListener('change', e => { coverCut = e.target.value; $('ds3dCutH').disabled = coverCut !== 'rdc'; dirty3 = true; draw3D(); });
    $('ds3dCutH').addEventListener('change', () => { dirty3 = true; draw3D(); });
    $('ds3dStyle').addEventListener('change', e => { style3 = e.target.value; showAmb(); dirty3 = true; draw3D(); });
    $('ds3dAmb').addEventListener('change', e => { amb3 = e.target.value; dirty3 = true; draw3D(); });
    $('dsQual').addEventListener('change', e => { if (eng && eng.setQuality) { eng.setQuality(e.target.value === '1'); draw3D(); } });
    // agencement prêt à l'emploi : remplace les meubles du rez-de-chaussée (objets de décor et mezzanine gardés), tourné vers l'entrée
    fillLayouts();
    $('dsLayout').addEventListener('change', () => { $('dsLayoutDel').disabled = $('dsLayout').value.indexOf('u:') !== 0; });
    // sauvegarder l'aménagement actuel : il rejoint la liste, après les agencements prêts à l'emploi
    $('dsLayoutSave').addEventListener('click', () => {
      if (!window.Agencements || !st.items.length) return alertBox('Rien à sauvegarder : l\'aménagement est vide.');
      const name = prompt('Nom de l\'agencement', 'Mon agencement'); if (name === null) return;
      const c = Agencements.capture(name.trim() || 'Mon agencement', Z, model, st, entryAngle()), list = Agencements.loadSaved(localStorage);
      list.push(c.layout);
      if (!Agencements.saveSaved(localStorage, list)) return alertBox('Sauvegarde impossible : mémoire du navigateur pleine.');
      fillLayouts('u:' + c.layout.id);
      $('dsProps').insertAdjacentHTML('afterbegin', '<div class="muted">✔ « ' + esc(c.layout.name) + ' » sauvegardé (' + c.layout.items.length + ' éléments).' + (c.notes.length ? ' ' + esc(c.notes.join(' ; ')) + '.' : '') + '</div>');
    });
    $('dsLayoutDel').addEventListener('click', () => {
      const v = $('dsLayout').value; if (v.indexOf('u:') !== 0) return;
      const list = Agencements.loadSaved(localStorage), x = list.find(l => l.id === v.slice(2));
      if (!x || !confirm('Supprimer l\'agencement « ' + x.name + ' » de la liste ?')) return;
      Agencements.saveSaved(localStorage, list.filter(l => l !== x)); fillLayouts();
    });
    $('dsLayoutGo').addEventListener('click', () => {
      if (!window.Agencements) return;
      const v = $('dsLayout').value, scope = $('dsLayoutScope').value;
      // ce que la pose efface : l'intérieur (meubles, objets, mezzanine), l'extérieur, ou tout ; le reste est gardé
      const isExt = it => it.zone === 'ext' || (it.zone !== 'int' && outsideDome(it));
      const gone = st.items.filter(it => scope === 'all' || (scope === 'ext') === isExt(it)), keep = st.items.filter(it => !gone.includes(it));
      const what = { int: 'l\'intérieur', ext: 'l\'extérieur', all: 'tout l\'aménagement (intérieur et extérieur)' }[scope];
      let k = 0; const seq = () => 'i' + Date.now().toString(36) + (k++);
      if (v.indexOf('u:') === 0) {   // agencement sauvegardé
        const x = Agencements.loadSaved(localStorage).find(l => l.id === v.slice(2)); if (!x) return fillLayouts();
        if (gone.length && !confirm('Effacer ' + what + ' (' + gone.length + ' élément(s)) et poser « ' + x.name + ' » ?')) return;
        const r = Agencements.restore(x, Z, model, st, entryAngle(), seq, { scope, keep });
        st.models = (st.models || []).concat(r.models.filter(m => !(st.models || []).some(o => o.id === m.id)));
        st.items = r.items; sel = null; level = 0; $('dsLevel').value = 0; (st.models || []).forEach(loadModel); changed();
        $('dsProps').insertAdjacentHTML('afterbegin', '<div class="' + (r.notes.length ? 'ds-warn' : 'muted') + '">' + esc(r.placed + ' élément(s) posé(s), tous modifiables.' + (r.notes.length ? ' ' + r.notes.join(' ; ') + '.' : '')) + '</div>');
        return;
      }
      if (gone.length && !confirm('Effacer ' + what + ' (' + gone.length + ' élément(s)) et poser cet agencement ?')) return;
      const r = Agencements.place(v, Z, model, st, entryAngle(), seq, { keep, scope });
      st.items = r.items; sel = null; level = 0; $('dsLevel').value = 0; changed();
      $('dsProps').insertAdjacentHTML('afterbegin', '<div class="' + (r.notes.length ? 'ds-warn' : 'muted') + '">' + esc(r.placed + ' meuble(s) posé(s), tous modifiables.' + (r.notes.length ? ' ' + r.notes.join(' ; ') + '.' : '')) + '</div>');
    });
    $('dsAdd').addEventListener('click', () => {
      if ($('dsAddType').value.indexOf('decor:') === 0) return decAddItem($('dsAddType').value.slice(6));
      const pv = $('dsAddType').value, pr = pv.indexOf('preset:') === 0 && window.Agencements ? Agencements.PRESETS.find(p => p.key === pv.slice(7)) : null;
      const it = Z.newItem(pr ? pr.type : pv, 0, 0, level);
      if (pr) { it.name = pr.name; ['w', 'd', 'h'].forEach(k => { if (pr[k]) it[k] = pr[k]; }); }
      if (it.type === 'escalier' || it.type === 'echelle') { it.level = 0; it.h = st.mezz.h; }
      st.items.push(it); sel = { kind: 'item', id: it.id }; if (it.level !== level) { level = it.level; $('dsLevel').value = level; }
      if (planZone === 'ext') { planZone = 'int'; $('dsZoneView').value = 'int'; } changed();
    });
    if ($('dsAddO')) $('dsAddO').addEventListener('click', () => {
      const O = Z.OPENINGS.find(o => o.type === $('dsAddOpen').value);
      const op = { id: 'o' + Date.now().toString(36), type: O.type, edge: 0, offset: 0, w: O.w, h: O.h, sill: O.sill };
      st.openings.push(op); sel = { kind: 'open', id: op.id }; level = 0; $('dsLevel').value = 0; changed();
    });
    const mz = (id, key, num) => $(id).addEventListener('change', e => { st.mezz[key] = num ? parseFloat(e.target.value) || 0 : e.target.value; syncInputs(); changed(); });
    $('dsMezzOn').addEventListener('change', e => { st.mezz.on = e.target.checked; syncInputs(); changed(); });
    // ossature de la mezzanine : sections, entraxe, assemblage (st.mezz.frame)
    if (window.MezzFrame && window.Floor) {
      const FS = window.Floor.SECTIONS, opt = keys => keys.map(k => '<option value="' + k + '">' + esc(FS[k].name) + '</option>').join('');
      const wood = Object.keys(FS).filter(k => !FS[k].post && k.indexOf('prov-') !== 0);
      $('dsMfJoist').innerHTML = opt(wood); $('dsMfBeam').innerHTML = opt(wood); $('dsMfPost').innerHTML = opt(Object.keys(FS).filter(k => FS[k].post));
      const mf = (id, key, num) => $(id).addEventListener('change', e => { st.mezz.frame = Object.assign({}, window.MezzFrame.DEFAULTS, st.mezz.frame, { [key]: num ? parseFloat(e.target.value) : e.target.value }); changed(); });
      mf('dsMfJoist', 'joistSection'); mf('dsMfSpacing', 'spacing', true); mf('dsMfBeam', 'beamSection'); mf('dsMfPost', 'postSection'); mf('dsMfJoint', 'joint'); mf('dsMfWall', 'wallSupport');
      $('dsMfThick').addEventListener('click', () => { const r = mezzFrame(); if (r && r.thickNeed) { st.mezz.thick = Math.ceil(r.thickNeed * 100) / 100; syncInputs(); changed(); } });
    } else $('dsMezzFrameBar').style.display = 'none';
    if (SUN) {
      $('dsSiteCity').addEventListener('change', e => { st.site.city = e.target.value; sunCache = null; save(); drawAll(); });
      $('dsSiteNorth').addEventListener('change', e => { const v = parseFloat(String(e.target.value).replace(',', '.')); st.site.north = isFinite(v) ? Math.max(-360, Math.min(360, v)) : 0; sunCache = null; save(); drawAll(); });
      $('dsSunMode').addEventListener('change', e => { sunUi.mode = e.target.value; syncSun(); });
      $('dsSunDate').addEventListener('change', e => { if (e.target.value) sunUi.date = e.target.value; syncSun(); });
      $('dsSunHour').addEventListener('input', e => { sunUi.hour = parseFloat(e.target.value); syncSun(); });
      $('dsSunMap').addEventListener('change', e => { sunUi.map = e.target.value; syncSun(); });
      const setView = () => { const d = $('dsViewDir').value, w = parseFloat(String($('dsViewWidth').value).replace(',', '.'));
        st.site.view = d === '' ? null : { az: parseFloat(d), width: isFinite(w) ? Math.max(20, Math.min(180, w)) : 90 }; save(); drawAll(); };
      $('dsViewDir').addEventListener('change', setView); $('dsViewWidth').addEventListener('change', setView);
    } else $('dsSunBar').style.display = 'none';
    // barres repliables (fermées par défaut pour garder Mezzanine et Kumiko en vue) ; l'état reste dans ce navigateur
    ['dsDecorBar', 'dsSunBar', 'dsVentBar'].forEach(id => {
      const bar = $(id); if (!bar) return;
      try { if (localStorage.getItem('nomadom.fold.' + id) === 'open') bar.classList.remove('folded'); } catch (e) {}
      bar.querySelector('.group-title').addEventListener('click', () => {
        bar.classList.toggle('folded');
        try { localStorage.setItem('nomadom.fold.' + id, bar.classList.contains('folded') ? 'closed' : 'open'); } catch (e) {}
      });
    });
    if (VENT) {
      $('dsVentTarget').addEventListener('change', e => { const v = parseFloat(String(e.target.value).replace(',', '.')); st.vent.target = isFinite(v) ? Math.max(0.5, Math.min(60, v)) : 5; save(); syncVent(); });
      $('dsVentList').addEventListener('change', e => {
        const k = e.target.dataset.vent, kp = e.target.dataset.ventPart;
        if (k) st.vent.open[k] = e.target.checked;
        else if (kp) { if (!st.vent.part) st.vent.part = {}; const v = parseFloat(String(e.target.value).replace(',', '.')); st.vent.part[kp] = isFinite(v) ? Math.max(5, Math.min(100, Math.round(v))) : 100; }
        else return;
        save(); syncVent();
      });
      $('dsVentArrows').addEventListener('change', e => { ventArrows = e.target.checked; syncVent(); });
    } else $('dsVentBar').style.display = 'none';
    mz('dsMezzH', 'h', true); mz('dsMezzT', 'thick', true); mz('dsMezzShape', 'shape'); mz('dsMezzD', 'depth', true); mz('dsMezzW', 'width', true); mz('dsMezzA', 'angle', true); mz('dsMezzO', 'orient', true);
    $('dsPrint').addEventListener('click', printPlans);
    $('dsExport').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(Object.assign({ dome: window.CoverApp.label() }, st), null, 1)], { type: 'application/json' }));
      a.download = 'amenagement-dome.json'; document.body.appendChild(a); a.click(); a.remove();
    });
    $('dsImport').addEventListener('change', e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (f.size > DI.LIMITS.jsonBytes) return refuse(['fichier trop lourd (plus de ' + Math.round(DI.LIMITS.jsonBytes / 1048576) + ' Mo)']);
      const r = new FileReader();
      r.onerror = () => refuse(['fichier illisible']);
      r.onload = ev => {
        const res = DI.parseImport(ev.target.result, Z.defaultState(), Z.LIBRARY);
        if (!res.ok) return refuse(res.errors);
        applyState(res.state);
      };
      r.readAsText(f);
    });
    $('dsClear').addEventListener('click', () => { if ($('dsClear').dataset.armed) { st = Z.defaultState(); sel = null; syncInputs(); changed(); delete $('dsClear').dataset.armed; $('dsClear').textContent = 'Tout effacer'; } else { $('dsClear').dataset.armed = 1; $('dsClear').textContent = 'Confirmer : tout effacer ?'; setTimeout(() => { if ($('dsClear')) { delete $('dsClear').dataset.armed; $('dsClear').textContent = 'Tout effacer'; } }, 3000); } });
    planEvents();
    try { eng = window.Design3DThree && Design3DThree.create($('ds3d')); } catch (err) { eng = null; console.warn(err); }
    if (!eng) try { eng = window.Design3D && Design3D.create($('ds3d')); } catch (err) { eng = null; console.warn(err); }
    if (eng && eng.isThree) $('dsQual').style.display = '';
    if (eng && eng.isThree && eng.canPhoto) {
      $('dsPhoto').style.display = '';
      const render0 = eng.render; eng.render = (c, k) => { render0(c, k); photoUi(false); };
      $('dsPhoto').addEventListener('click', photoClick);
      $('dsPhotoSave').addEventListener('click', () => { const a = document.createElement('a'); a.href = eng.snapshot(); a.download = 'rendu-dome-' + (style3 === 'maquette' ? 'maquette' : amb3) + '.png'; document.body.appendChild(a); a.click(); a.remove(); });
    }
    showAmb();
    if (eng) events3DGL(); else { events3DCanvas(); $('ds3dHint').textContent = 'WebGL2 indisponible sur cet appareil : rendu simplifié · glisser = tourner · molette = zoom'; }
    (st.models || []).forEach(loadModel);
    $('dsProps').addEventListener('input', onProp); $('dsProps').addEventListener('change', e => { if (e.target.dataset.act === 'glb') { const f = e.target.files[0]; e.target.value = ''; if (f && sel && sel.kind === 'item') importGLB(f, st.items.find(i => i.id === sel.id)); return; } onProp(e); }); $('dsProps').addEventListener('click', onPropClick);
    $('dsList').addEventListener('click', e => { const tr = e.target.closest('[data-sel]'); if (!tr) return; const [k, id] = tr.dataset.sel.split(':'); sel = { kind: k, id }; if (k === 'item') { level = st.items.find(i => i.id === id).level; $('dsLevel').value = level; } else { level = 0; $('dsLevel').value = 0; } drawAll(); });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', () => { if (visible()) drawAll(); });
    window.addEventListener('nomadom:layout', e => { if (e.detail === 'design' && visible()) drawAll(); });
    built = true;
  }
  function alertBox(t) { $('dsProps').innerHTML = '<span class="ds-warn">' + esc(t) + '</span>'; }
  // dôme de Base + face intérieure des montants (Base) : la mezzanine s'arrête contre elle, avec un jeu
  function dmodel() { const A = window.CoverApp, m = Z.domeModel(A.dome()); m.wallInset = A.wallInset ? A.wallInset() : 0; return m; }
  function visible() { return $('viewDesign') && $('viewDesign').style.display !== 'none'; }
  function syncInputs() {
    const m = st.mezz;
    $('dsStyle').value = st.style; $('dsMezzOn').checked = m.on;
    if (VENT) { $('dsVentTarget').value = st.vent.target; $('dsVentArrows').checked = ventArrows; }
    if (SUN) { $('dsSiteCity').value = SUN.cityOf(st.site.city).id; $('dsSiteNorth').value = st.site.north; $('dsSunMode').value = sunUi.mode; $('dsSunDate').value = sunUi.date; $('dsSunHour').value = sunUi.hour; $('dsSunMap').value = sunUi.map;
      const vw = st.site.view; $('dsViewDir').value = vw ? String(Math.round(vw.az / 22.5) * 22.5) : ''; $('dsViewWidth').value = vw ? vw.width : 90; $('dsViewWidth').disabled = !vw; }
    $('dsMezzH').value = m.h; $('dsMezzT').value = m.thick; $('dsMezzShape').value = m.shape; $('dsMezzD').value = m.depth; $('dsMezzW').value = m.width; $('dsMezzA').value = m.angle; $('dsMezzO').value = m.orient;
    ['dsMezzH', 'dsMezzT', 'dsMezzShape', 'dsMezzD', 'dsMezzW', 'dsMezzA', 'dsMezzO'].forEach(id => $(id).disabled = !m.on);
    $('dsLDepth').style.display = m.shape === 'secteur' ? 'none' : '';
    $('dsLWidth').style.display = m.shape === 'droit' ? '' : 'none';
    $('dsLAngle').style.display = m.shape === 'secteur' ? '' : 'none';
    $('dsLevel').querySelector('option[value="1"]').disabled = !m.on;
    if (!m.on && level === 1) { level = 0; $('dsLevel').value = 0; }
  }

  // ---------------------------------------------------------
  // Dessin du plan — un seul code pour l'écran (canvas) et l'impression (SVG)
  // pen : poly(pts, style) / line / circle / ellipse / text / arc
  // ---------------------------------------------------------
  // vue de dessus d'un modèle .glb (plan 2D) : rendu orthogonal vu du ciel, fond transparent, calculé une fois par modèle
  const topViews = new Map(); let topR = null;
  function topView(m) {
    if (!m || !m.data) return null;
    if (topViews.has(m.id)) return topViews.get(m.id) || null;
    const K = window.THREEKIT; topViews.set(m.id, null);
    if (!K || !K.GLTFLoader) return null;
    try {
      new K.GLTFLoader().parse(b64ToBuf(m.data), '', gltf => {
        try {
          const T = K.THREE, obj = gltf.scene, box = new T.Box3().setFromObject(obj), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3());
          const sx = Math.max(s.x, 0.01), sz = Math.max(s.z, 0.01), mx = Math.max(sx, sz), W = Math.max(8, Math.round(256 * sx / mx)), H = Math.max(8, Math.round(256 * sz / mx));
          if (!topR) topR = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
          topR.setSize(W, H, false); topR.setClearColor(0x000000, 0);
          const scene = new T.Scene(); scene.add(obj); scene.add(new T.AmbientLight(0xffffff, 1.3));
          const dl = new T.DirectionalLight(0xffffff, 1.6); dl.position.set(0.4, 3, 0.8); scene.add(dl);
          const cam = new T.OrthographicCamera(-sx / 2, sx / 2, sz / 2, -sz / 2, 0.01, s.y + 10);
          cam.up.set(0, 0, -1); cam.position.set(c.x, box.max.y + 1, c.z); cam.lookAt(c.x, c.y, c.z);
          topR.render(scene, cam);
          const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(topR.domElement, 0, 0, W, H);
          obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
          topViews.set(m.id, { cv, url: cv.toDataURL('image/png') }); if (built) drawPlanScreen();
        } catch (e) { /* vue de dessus indisponible : le contour reste */ }
      }, () => {});
    } catch (e) { /* idem */ }
    return null;
  }
  function canvasPen(ctx, k) {
    const apply = s => { ctx.lineWidth = (s.w || 1) * k; ctx.strokeStyle = s.stroke || '#000'; ctx.setLineDash((s.dash || []).map(v => v * k)); };
    return {
      poly(pts, s) { if (!pts.length) return; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); if (!s.open) ctx.closePath();
        if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); } if (s.stroke !== 'none') { apply(s); ctx.stroke(); } ctx.setLineDash([]); },
      line(a, b, s) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); apply(s); ctx.stroke(); ctx.setLineDash([]); },
      ellipse(c, rx, ry, rot, s) { ctx.beginPath(); ctx.ellipse(c.x, c.y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); } if (s.stroke !== 'none') { apply(s); ctx.stroke(); } ctx.setLineDash([]); },
      arc(c, r, a0, a1, s) { ctx.beginPath(); ctx.arc(c.x, c.y, r, a0, a1, a1 < a0); apply(s); ctx.stroke(); ctx.setLineDash([]); },
      image(v, p0, px, py) { const w = v.cv.width, h = v.cv.height; ctx.save();
        ctx.transform((px.x - p0.x) / w, (px.y - p0.y) / w, (py.x - p0.x) / h, (py.y - p0.y) / h, p0.x, p0.y); ctx.drawImage(v.cv, 0, 0); ctx.restore(); },
      text(t, p, s) { ctx.save(); ctx.translate(p.x, p.y); if (s.rot) ctx.rotate(s.rot); ctx.font = (s.bold ? 'bold ' : '') + (s.size || 9) * k + 'px "IBM Plex Mono",monospace'; ctx.textAlign = s.align || 'center'; ctx.textBaseline = 'middle';
        if (s.halo !== false) { ctx.lineWidth = 3 * k; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.strokeText(t, 0, 0); } ctx.fillStyle = s.color || '#000'; ctx.fillText(t, 0, 0); ctx.restore(); }
    };
  }
  function svgPen(out, k) {
    const f = v => v.toFixed(2), st_ = s => `stroke="${s.stroke || '#000'}" stroke-width="${f((s.w || 1) * k)}"${s.dash ? ` stroke-dasharray="${s.dash.map(v => f(v * k)).join(' ')}"` : ''}`;
    const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    return {
      poly(pts, s) { if (!pts.length) return; out.push(`<${s.open ? 'polyline' : 'polygon'} points="${pts.map(p => f(p.x) + ',' + f(p.y)).join(' ')}" fill="${s.fill || 'none'}" ${s.stroke === 'none' ? 'stroke="none"' : st_(s)}/>`); },
      line(a, b, s) { out.push(`<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" ${st_(s)}/>`); },
      ellipse(c, rx, ry, rot, s) { out.push(`<ellipse cx="${f(c.x)}" cy="${f(c.y)}" rx="${f(Math.abs(rx))}" ry="${f(Math.abs(ry))}" transform="rotate(${f(rot * 180 / Math.PI)} ${f(c.x)} ${f(c.y)})" fill="${s.fill || 'none'}" ${s.stroke === 'none' ? 'stroke="none"' : st_(s)}/>`); },
      arc(c, r, a0, a1, s) { const p0 = { x: c.x + r * Math.cos(a0), y: c.y + r * Math.sin(a0) }, p1 = { x: c.x + r * Math.cos(a1), y: c.y + r * Math.sin(a1) };
        out.push(`<path d="M${f(p0.x)},${f(p0.y)} A${f(r)},${f(r)} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${a1 > a0 ? 1 : 0} ${f(p1.x)},${f(p1.y)}" fill="none" ${st_(s)}/>`); },
      image(v, p0, px, py) { const w = v.cv.width, h = v.cv.height;
        out.push(`<image href="${v.url}" width="${w}" height="${h}" transform="matrix(${[(px.x - p0.x) / w, (px.y - p0.y) / w, (py.x - p0.x) / h, (py.y - p0.y) / h, p0.x, p0.y].map(v => v.toFixed(5)).join(' ')})"/>`); },
      text(t, p, s) { out.push(`<text x="${f(p.x)}" y="${f(p.y)}" font-size="${f((s.size || 9) * k)}" ${s.bold ? 'font-weight="700" ' : ''}text-anchor="${s.align === 'left' ? 'start' : s.align === 'right' ? 'end' : 'middle'}" dominant-baseline="middle" fill="${s.color || '#000'}"${s.rot ? ` transform="rotate(${f(s.rot * 180 / Math.PI)} ${f(p.x)} ${f(p.y)})"` : ''} paint-order="stroke" stroke="#fff" stroke-width="${f(2.5 * k)}">${esc(t)}</text>`); }
    };
  }

  // segment de paroi i (bord bas) et position d'une ouverture
  // liste des agencements : prêts à l'emploi, puis ceux sauvegardés dans ce navigateur
  function fillLayouts(pick) {
    const el = $('dsLayout'); if (!el || !window.Agencements) return;
    const mine = Agencements.loadSaved(localStorage);
    el.innerHTML = '<optgroup label="Prêts à l\'emploi">' + Agencements.LAYOUTS.map(l => '<option value="' + l.id + '">' + esc(l.label) + '</option>').join('') + '</optgroup>' +
      (mine.length ? '<optgroup label="Mes agencements">' + mine.map(l => '<option value="u:' + esc(l.id) + '">' + esc(l.name) + '</option>').join('') + '</optgroup>' : '');
    if (pick) el.value = pick;
    $('dsLayoutDel').disabled = el.value.indexOf('u:') !== 0;
  }
  // direction de l'entrée : porte ou baie du Design, sinon ouverture au sol tracée dans Base, sinon +z
  function entryAngle() {
    const d = st.openings.find(o => o.type === 'porte' || o.type === 'baie');
    if (d) { const g = openingGeom(d); return Math.atan2((g.p0.z + g.p1.z) / 2, (g.p0.x + g.p1.x) / 2); }
    const CA = window.CoverApp, o = CA && CA.openings ? CA.openings().find(x => x.closedByGround) : null;
    return o ? Math.atan2(o.center.z, o.center.x) : Math.PI / 2;
  }
  function openingGeom(op) {
    const B = model.base, n = B.length, i = ((op.edge % n) + n) % n, A = B[i], C = B[(i + 1) % n];
    const L = Math.hypot(C.x - A.x, C.z - A.z), ux = (C.x - A.x) / L, uz = (C.z - A.z) / L;
    const mid = L / 2 + (op.offset || 0), w = Math.min(op.w, L);
    const c = Math.max(w / 2, Math.min(L - w / 2, mid));
    // normale intérieure (vers l'axe)
    let nx = -uz, nz = ux; if (nx * (A.x + C.x) / 2 + nz * (A.z + C.z) / 2 > 0) { nx = -nx; nz = -nz; }
    return { A, C, L, ux, uz, nx, nz, p0: { x: A.x + ux * (c - w / 2), z: A.z + uz * (c - w / 2) }, p1: { x: A.x + ux * (c + w / 2), z: A.z + uz * (c + w / 2) }, w, edge: i };
  }

  // la paroi penche vers l'intérieur : hauteur de toile juste derrière l'ouverture
  function openingCheck(op) {
    const g = openingGeom(op), c = { x: (g.p0.x + g.p1.x) / 2 + g.nx * 0.05, z: (g.p0.z + g.p1.z) / 2 + g.nz * 0.05 };
    const ceil = Z.ceilingAt(model, c.x, c.z) || 0, top = (op.sill || 0) + op.h, out = [];
    if (op.w > g.L + 1e-9) out.push('plus large que le côté (' + mm(g.L) + ' mm) : structure à modifier');
    // distance horizontale où la toile atteint le haut de l'ouverture
    let d = 0; while (d < 3 && (Z.ceilingAt(model, c.x + g.nx * d, c.z + g.nz * d) || 0) < top) d += 0.02;
    if (ceil < top) out.push('la toile n\'est qu\'à ' + cm(ceil) + ' cm au bord : cadre en saillie (sas) d\'environ ' + cm(d) + ' cm');
    return out;
  }
  function drawPlan(pen, T, k, lvl, opts) {
    opts = opts || {};
    const nb = st.style !== 'color';
    const base = Z.section(model, 0), mp = Z.mezzPolygon(model, st.mezz);
    const floorY = lvl === 1 ? st.mezz.h : 0;
    const wall = lvl === 1 ? Z.section(model, st.mezz.h) : base;
    const P = pts => pts.map(T);
    // sol
    pen.poly(P(lvl === 1 && mp ? mp : base), { fill: nb ? '#fff' : (lvl === 1 ? '#e9eef6' : '#f4efe4'), stroke: 'none' });
    // zones de hauteur sous plafond
    if (opts.zones !== false && showZones) {
      const z1 = Z.section(model, floorY + 1.0), z18 = Z.section(model, floorY + 1.8);
      const lab = (poly, txt, col) => { if (!poly) return; const p = poly.reduce((a, q) => (q.z > a.z ? q : a), poly[0]); pen.text(txt, T({ x: p.x, z: p.z - 0.12 }), { size: 7.5, color: col }); };
      if (z18) pen.poly(P(z18), { stroke: nb ? '#555' : '#2c8a3c', w: 0.8, dash: [6, 3] });
      if (z1) pen.poly(P(z1), { stroke: nb ? '#888' : '#c08a1e', w: 0.8, dash: [2, 3] });
      lab(z18, 'debout ≥ 1,80 m', nb ? '#444' : '#2c8a3c'); lab(z1, 'assis ≥ 1,00 m', nb ? '#666' : '#a87310');
    }
    // structure vue du dessus (montants)
    if (opts.structure !== false) model.lines.forEach(l => {
      if (lvl === 1 && Math.max(l[0].y, l[1].y) < floorY) return;
      pen.line(T(l[0]), T(l[1]), { stroke: nb ? '#c8c8c8' : '#c9d3dc', w: 0.5 });
    });
    // mezzanine
    if (mp && lvl === 0) { pen.poly(P(mp), { stroke: nb ? '#000' : '#2b5a8a', w: 1, dash: [10, 3, 2, 3] });
      const c = mp.reduce((a, q) => ({ x: a.x + q.x / mp.length, z: a.z + q.z / mp.length }), { x: 0, z: 0 });
      pen.text('mezzanine au-dessus (sous-face ' + fr(st.mezz.h - st.mezz.thick) + ' m)', T(c), { size: 7.5, color: nb ? '#333' : '#2b5a8a' }); }
    if (lvl === 1) { pen.poly(P(base), { stroke: nb ? '#999' : '#b9c0c6', w: 0.6, dash: [3, 3] });
      if (mp) pen.poly(P(mp), { stroke: '#000', w: 2.2 }); }
    // paroi : bande pleine (poché) de l'épaisseur montant + toile, vers l'extérieur
    const tW = 0.07, poche = nb ? '#1d1d1d' : '#7d6a50';
    const outer = wall.map(p => { const r = Math.hypot(p.x, p.z) || 1; return { x: p.x * (r + tW) / r, z: p.z * (r + tW) / r }; });
    if (lvl === 0) wall.forEach((p, i) => { const j = (i + 1) % wall.length; pen.poly([T(p), T(wall[j]), T(outer[j]), T(outer[i])], { fill: poche, stroke: poche, w: 0.3 }); });
    else pen.poly(P(wall), { stroke: '#000', w: 1.4 });
    // ouvertures
    if (lvl === 0) st.openings.forEach(op => {
      const g = openingGeom(op), a = T(g.p0), b = T(g.p1), on = sel && sel.kind === 'open' && sel.id === op.id;
      const ow = 0.075, o0 = T({ x: g.p0.x - g.nx * ow, z: g.p0.z - g.nz * ow }), o1 = T({ x: g.p1.x - g.nx * ow, z: g.p1.z - g.nz * ow });
      pen.poly([a, b, o1, o0], { fill: '#fff', stroke: 'none' });          // ouverture dans la paroi
      pen.line(a, o0, { stroke: '#000', w: 1 }); pen.line(b, o1, { stroke: '#000', w: 1 }); // tableaux
      const col = on ? '#d8912b' : '#000';
      if (op.type === 'porte') {
        const hinge = g.p0, leaf = { x: hinge.x + g.nx * g.w, z: hinge.z + g.nz * g.w };
        pen.line(T(hinge), T(leaf), { stroke: col, w: 1.4 });
        const c = T(hinge), r = Math.hypot(T(leaf).x - c.x, T(leaf).y - c.y);
        const a0 = Math.atan2(T(leaf).y - c.y, T(leaf).x - c.x), a1 = Math.atan2(b.y - c.y, b.x - c.x);
        let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        pen.arc(c, r, a0, a0 + d, { stroke: col, w: 0.7, dash: [3, 2] });
      } else {
        const off = 0.03, sh = (p, s) => T({ x: p.x + g.nx * s, z: p.z + g.nz * s });
        [-off, 0, off].forEach(s => pen.line(sh(g.p0, s), sh(g.p1, s), { stroke: col, w: op.type === 'baie' ? 1 : 0.7 }));
      }
      pen.text((op.type === 'porte' ? 'P' : op.type === 'baie' ? 'B' : 'F') + ' ' + cm(op.w), T({ x: (g.p0.x + g.p1.x) / 2 - g.nx * 0.25, z: (g.p0.z + g.p1.z) / 2 - g.nz * 0.25 }), { size: 7.5, color: col });
    });
    // portes d'aplomb, sas et pilotis réglés dans l'onglet Base (NOMAD-2026-005 à 007), vus du dessus
    const CA = window.CoverApp;
    if (lvl === 0 && CA && CA.doorScenes) {
      const fsc = CA.floorScene && CA.floorScene();
      if (fsc && opts.structure !== false) fsc.boxes.filter(b => b.kind === 'bloc29').forEach(b => { const c = T({ x: b.x, z: b.z }), r = 0.15 * (T({ x: b.x + 1, z: b.z }).x - c.x);
        pen.poly([{ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y - r }, { x: c.x + r, y: c.y + r }, { x: c.x - r, y: c.y + r }], { stroke: nb ? '#888' : '#8a8a84', w: 0.6, dash: [2, 2] }); });
      CA.doorScenes().forEach((dsc, i) => {
        (dsc.panels || []).filter(pn => pn.kind === 'plancher-sas').forEach(pn => pen.poly(P(pn.pts), { fill: nb ? '#fff' : '#f4efe4', stroke: '#000', w: 1 }));
        (dsc.pieces || []).filter(p => p.kind === 'panne' || p.kind === 'lisse-basse').forEach(p => pen.line(T(p.a), T(p.b), { stroke: nb ? '#555' : '#7d6a50', w: p.kind === 'panne' ? 0.5 : 1.2, dash: p.kind === 'panne' ? [4, 3] : null }));
        const jambs = (dsc.pieces || []).filter(p => p.kind === 'huisserie' && Math.abs(p.a.y) < 1e-6 && p.b.y > 1);
        for (let j = 0; j + 1 < jambs.length; j += 2) { const a = T(jambs[j].a), b = T(jambs[j + 1].a);
          pen.line(a, b, { stroke: '#b23a2f', w: 2.2 }); pen.text('P' + (i + 1) + (j ? '·2' : ''), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 8 * k }, { size: 8, bold: true, color: '#b23a2f' }); }
      });
    }
    // éléments
    st.items.filter(it => ((it.level || 0) === lvl || (lvl === 1 && (it.type === 'escalier' || it.type === 'echelle'))) && zoneShown(it)).forEach(it => {
      const L = Z.libOf(it.type), issues = Z.checkItem(model, st, it), on = sel && sel.kind === 'item' && sel.id === it.id;
      const ghost = lvl === 1 && (it.level || 0) === 0; // trémie de l'escalier vue depuis la mezzanine
      const a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const loc = (x, y) => T({ x: it.x + c * x - s * y, z: it.z + s * x + c * y });
      const stroke = issues.length && !ghost ? '#b23a2f' : (on ? '#d8912b' : '#000');
      const fill = ghost ? 'none' : nb ? '#fff' : 'rgba(' + L.color.join(',') + ',0.55)';
      const sty = { stroke, w: on ? 1.8 : 1, fill, dash: ghost ? [4, 3] : null };
      // objet importé (.glb) : sa vue de dessus, aux cotes de l'objet ; jamais le symbole du type de base
      const gm = it.model ? (st.models || []).find(m => m.id === it.model) : null, tv = gm ? topView(gm) : null;
      if (tv && pen.image && !ghost) pen.image(tv, loc(-it.w / 2, -it.d / 2), loc(it.w / 2, -it.d / 2), loc(-it.w / 2, it.d / 2));
      (it.model ? [{ t: 'rect', x: -it.w / 2, y: -it.d / 2, w: it.w, h: it.d }] : Z.symbolOps(it)).forEach((o, i) => {
        if (it.model && i === 0) { pen.poly([loc(o.x, o.y), loc(o.x + o.w, o.y), loc(o.x + o.w, o.y + o.h), loc(o.x, o.y + o.h)], Object.assign({}, sty, { fill: tv ? null : sty.fill, dash: tv ? [3, 2] : sty.dash })); return; }
        const s1 = i === 0 ? sty : { stroke, w: o.thin ? 0.45 : 0.8, fill: o.nofill || ghost ? null : (o.fill ? (nb ? '#fff' : 'rgba(255,255,255,0.55)') : null), dash: ghost ? [4, 3] : (o.dash || null) };
        if (o.t === 'rect') pen.poly([loc(o.x, o.y), loc(o.x + o.w, o.y), loc(o.x + o.w, o.y + o.h), loc(o.x, o.y + o.h)], i === 0 ? sty : Object.assign({}, s1, { fill: s1.fill }));
        else if (o.t === 'line') pen.line(loc(o.x1, o.y1), loc(o.x2, o.y2), s1);
        else if (o.t === 'poly') pen.poly(o.pts.map(q => loc(q[0], q[1])), Object.assign({}, s1, { open: o.open }));
        else if (o.t === 'circle' || o.t === 'ellipse') {
          const ctr = loc(o.cx, o.cy), px = loc(o.cx + (o.rx || o.r), o.cy), py = loc(o.cx, o.cy + (o.ry || o.r));
          pen.ellipse(ctr, Math.hypot(px.x - ctr.x, px.y - ctr.y), Math.hypot(py.x - ctr.x, py.y - ctr.y), Math.atan2(px.y - ctr.y, px.x - ctr.x), i === 0 ? sty : s1);
        }
      });
      if (!ghost) {
        const ctr = T({ x: it.x, z: it.z }), sz = Math.min(it.w, it.d);
        pen.text(it.name, { x: ctr.x, y: ctr.y - (sz > 0.6 ? 5 * k : 0) }, { size: 8, bold: true, color: stroke === '#000' ? '#000' : stroke });
        if (sz > 0.6 && opts.dims !== false) pen.text(cm(it.w) + '×' + cm(it.d), { x: ctr.x, y: ctr.y + 6 * k }, { size: 7, color: '#444' });
        if (issues.length) pen.text('⚠', T({ x: it.x + it.w / 2.5 * c, z: it.z + it.w / 2.5 * s }), { size: 10, color: '#b23a2f' });
      } else pen.text('trémie ' + it.name.toLowerCase(), T({ x: it.x, z: it.z }), { size: 7, color: '#555' });
    });
    // cote du diamètre au sol + flèche du nord + échelle
    const R = Math.max(...wall.map(p => Math.hypot(p.x, p.z)));
    if (opts.cotes !== false) {
      const y0 = -R - 0.35, a = T({ x: -R, z: y0 }), b = T({ x: R, z: y0 });
      pen.line(a, b, { stroke: '#000', w: 0.6 });
      [a, b].forEach(p => pen.line({ x: p.x, y: p.y - 3 * k }, { x: p.x, y: p.y + 3 * k }, { stroke: '#000', w: 0.6 }));
      pen.text('Ø ' + fr(2 * R) + ' m ' + (lvl === 1 ? 'à ' + fr(st.mezz.h) + ' m' : 'au sol'), { x: (a.x + b.x) / 2, y: a.y - 6 * k }, { size: 8 });
    }
  }

  // ---------------------------------------------------------
  // Plan à l'écran
  // ---------------------------------------------------------
  let planT = null;
  function planTransform(cv) {
    const ext = window.CoverApp && window.CoverApp.doorScenes ? Math.max(0, ...window.CoverApp.doorScenes().flatMap(x => x.pieces.map(p => Math.hypot(p.b.x, p.b.z)))) : 0;
    const W = cv.width, H = cv.height, R = Math.max(model.radius, ext) + (st.site && st.site.view ? 0.95 : 0.6);   // place pour le secteur de vue
    const s = Math.min(W, H) / (2 * R) * view.zoom;
    const cx = W / 2 + view.panX, cy = H / 2 + view.panY;
    return { s, f: p => ({ x: cx + p.x * s, y: cy + p.z * s }), inv: q => ({ x: (q.x - cx) / s, z: (q.y - cy) / s }) };
  }
  function drawPlanScreen() {
    const cv = $('dsPlan'), r = cv.getBoundingClientRect(), dpr = devicePixelRatio;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = st.style === 'color' ? '#f7f8f8' : '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    planT = planTransform(cv);
    // quadrillage 50 cm
    const g = st.style === 'color' ? 'rgba(43,90,138,0.08)' : 'rgba(0,0,0,0.06)', R = model.radius + 0.6;
    ctx.strokeStyle = g; ctx.lineWidth = 1;
    for (let v = -Math.ceil(R / 0.5) * 0.5; v <= R; v += 0.5) {
      const a = planT.f({ x: v, z: -R }), b = planT.f({ x: v, z: R }), c = planT.f({ x: -R, z: v }), d = planT.f({ x: R, z: v });
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    drawPlan(canvasPen(ctx, dpr), planT.f, dpr, level);
    // vue principale : secteur hors du dôme, dans la direction du paysage
    const vw = st.site && st.site.view;
    if (SUN && vw) {
      const r0 = model.radius + 0.1, r1 = model.radius + 0.45, pts = [];
      for (let k = 0; k <= 16; k++) { const v = SUN.compass(vw.az - vw.width / 2 + vw.width * k / 16, st.site.north); pts.push(planT.f({ x: v.x * r1, z: v.z * r1 })); }
      for (let k = 16; k >= 0; k--) { const v = SUN.compass(vw.az - vw.width / 2 + vw.width * k / 16, st.site.north); pts.push(planT.f({ x: v.x * r0, z: v.z * r0 })); }
      ctx.beginPath(); pts.forEach((q, k) => k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
      ctx.fillStyle = 'rgba(38,140,158,0.18)'; ctx.fill(); ctx.strokeStyle = 'rgba(38,140,158,0.8)'; ctx.lineWidth = 1.2 * dpr; ctx.stroke();
      const m = SUN.compass(vw.az, st.site.north), lp = planT.f({ x: m.x * (r1 + 0.22), z: m.z * (r1 + 0.22) });
      ctx.fillStyle = 'rgb(28,110,124)'; ctx.font = 'bold ' + 10 * dpr + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Vue ' + SUN.cardinal(vw.az), lp.x, lp.y);
    }
    // nord + échelle
    const pen = canvasPen(ctx, dpr);
    const nx = cv.width - 30 * dpr, ny = 34 * dpr;
    const na = (st.site ? st.site.north : 0) * Math.PI / 180, rot = (x, y) => ({ x: nx + x * Math.cos(na) - y * Math.sin(na), y: ny + x * Math.sin(na) + y * Math.cos(na) });
    pen.poly([rot(0, -16 * dpr), rot(7 * dpr, 6 * dpr), rot(0, 1 * dpr), rot(-7 * dpr, 6 * dpr)], { fill: '#000', stroke: 'none' });
    pen.text('N', rot(0, -24 * dpr), { size: 9, bold: true });
    const sx = 16 * dpr, sy = cv.height - 44 * dpr, L1 = planT.s;
    for (let i = 0; i < 2; i++) pen.poly([{ x: sx + i * L1, y: sy }, { x: sx + (i + 1) * L1, y: sy }, { x: sx + (i + 1) * L1, y: sy + 5 * dpr }, { x: sx + i * L1, y: sy + 5 * dpr }], { fill: i ? '#fff' : '#000', stroke: '#000', w: 0.8 });
    pen.text('0', { x: sx, y: sy + 13 * dpr }, { size: 7.5 }); pen.text('1', { x: sx + L1, y: sy + 13 * dpr }, { size: 7.5 }); pen.text('2 m', { x: sx + 2 * L1, y: sy + 13 * dpr }, { size: 7.5 });
    drawRotHandle(ctx, dpr);
    drawDropOut(ctx, dpr);
    $('dsPlanInfo').textContent = level === 1 ? 'MEZZANINE — plancher à ' + fr(st.mezz.h) + ' m' : 'REZ-DE-CHAUSSÉE';
  }

  // poignée de rotation : devant l'élément (côté +profondeur), à 30 cm du bord
  let rotating = null;
  function handleOf(it) {
    const a = (it.rot || 0) * Math.PI / 180, L = it.d / 2 + 0.3;
    return { x: it.x - Math.sin(a) * L, z: it.z + Math.cos(a) * L, ex: it.x - Math.sin(a) * it.d / 2, ez: it.z + Math.cos(a) * it.d / 2 };
  }
  function selectedItemOnLevel() {
    if (!sel || sel.kind !== 'item') return null;
    const it = st.items.find(i => i.id === sel.id);
    return it && (it.level || 0) === level && zoneShown(it) ? it : null;
  }
  function drawRotHandle(ctx, dpr) {
    const it = selectedItemOnLevel(); if (!it) return;
    const h = handleOf(it), H = planT.f(h), E = planT.f({ x: h.ex, z: h.ez });
    ctx.save();
    ctx.strokeStyle = '#d8912b'; ctx.lineWidth = 1.5 * dpr; ctx.setLineDash([4 * dpr, 3 * dpr]);
    ctx.beginPath(); ctx.moveTo(E.x, E.y); ctx.lineTo(H.x, H.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(H.x, H.y, 9 * dpr, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#d8912b'; ctx.lineWidth = 2 * dpr; ctx.stroke();
    ctx.fillStyle = '#d8912b'; ctx.font = 'bold ' + (12 * dpr) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('↻', H.x, H.y + 0.5 * dpr);
    if (rotating) {
      const C = planT.f({ x: it.x, z: it.z });
      ctx.font = 'bold ' + (11 * dpr) + 'px monospace'; ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#fff';
      const t = Math.round(it.rot || 0) + '°'; ctx.strokeText(t, C.x, C.y - 22 * dpr); ctx.fillStyle = '#b5701a'; ctx.fillText(t, C.x, C.y - 22 * dpr);
    }
    ctx.restore();
  }
  function hitHandle(p) {
    const it = selectedItemOnLevel(); if (!it) return null;
    const h = handleOf(it), tol = 14 * devicePixelRatio / planT.s;
    return Math.hypot(p.x - h.x, p.z - h.z) < tol ? it : null;
  }
  function hitItem(p) {
    const list = st.items.filter(it => (it.level || 0) === level && zoneShown(it)).slice().reverse();
    return list.find(it => Z.pointIn(p, Z.itemPolygon(it)));
  }
  function hitOpening(p) {
    if (level !== 0) return null;
    return st.openings.find(op => { const g = openingGeom(op), m = { x: (g.p0.x + g.p1.x) / 2, z: (g.p0.z + g.p1.z) / 2 }; return Math.hypot(p.x - m.x, p.z - m.z) < Math.max(0.3, g.w / 2 + 0.1); });
  }
  function planEvents() {
    const cv = $('dsPlan');
    let drag = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return planT.inv({ x: (e.clientX - r.left) * devicePixelRatio, y: (e.clientY - r.top) * devicePixelRatio }); };
    cv.style.touchAction = 'none';
    cv.addEventListener('pointermove', e => { if (drag) return; const p = pos(e); cv.style.cursor = hitHandle(p) ? 'alias' : (hitItem(p) || hitOpening(p) ? 'move' : 'default'); });
    cv.addEventListener('pointerdown', e => {
      const p = pos(e), rh = hitHandle(p);
      if (rh) { drag = { kind: 'rot', it: rh }; rotating = true; try { cv.setPointerCapture(e.pointerId); } catch (err) {} drawPlanScreen(); return; }
      const it = hitItem(p), op = !it && hitOpening(p);
      if (it) { sel = { kind: 'item', id: it.id }; drag = { kind: 'item', it, dx: it.x - p.x, dz: it.z - p.z, orig: { x: it.x, z: it.z } }; }
      else if (op) { sel = { kind: 'open', id: op.id }; drag = { kind: 'open', op }; }
      else { sel = null; drag = { kind: 'pan', x: e.clientX, y: e.clientY }; }
      drawAll();
    });
    window.addEventListener('pointermove', e => {
      if (!drag || !visible()) return;
      if (drag.kind === 'pan') { view.panX += (e.clientX - drag.x) * devicePixelRatio; view.panY += (e.clientY - drag.y) * devicePixelRatio; drag.x = e.clientX; drag.y = e.clientY; drawPlanScreen(); return; }
      const p = pos(e);
      if (drag.kind === 'rot') {
        // angle de la poignée autour du centre ; pas de 15°, libre avec Maj
        let a = Math.atan2(-(p.x - drag.it.x), p.z - drag.it.z) * 180 / Math.PI;
        if (!e.shiftKey) a = Math.round(a / 15) * 15;
        drag.it.rot = Math.round(((a % 360) + 360) % 360 * 10) / 10; drag.moved = true; drawPlanScreen(); return;
      }
      if (drag.kind === 'item') { drag.it.x = Math.round((p.x + drag.dx) / 0.05) * 0.05; drag.it.z = Math.round((p.z + drag.dz) / 0.05) * 0.05; drag.moved = true; dropOut = misplaced(drag.it) ? drag.it.id : null; drawPlanScreen(); }
      else if (drag.kind === 'open') {
        // l'ouverture glisse le long de la paroi : côté le plus proche + décalage
        const B = model.base, n = B.length; let best = null;
        for (let i = 0; i < n; i++) { const A = B[i], C = B[(i + 1) % n], L = Math.hypot(C.x - A.x, C.z - A.z), ux = (C.x - A.x) / L, uz = (C.z - A.z) / L;
          const t = Math.max(0, Math.min(L, (p.x - A.x) * ux + (p.z - A.z) * uz)), q = { x: A.x + ux * t, z: A.z + uz * t }, d = Math.hypot(p.x - q.x, p.z - q.z);
          if (!best || d < best.d) best = { d, i, off: Math.round((t - L / 2) / 0.05) * 0.05 }; }
        drag.op.edge = best.i; drag.op.offset = best.off; drag.moved = true; drawPlanScreen();
      }
    });
    window.addEventListener('pointerup', () => { const was = drag; drag = null; rotating = null; dropOut = null;
      if (was && was.kind === 'item' && was.moved && misplaced(was.it)) { deleteWithUndo(was.it, was.orig, zoneWhy(was.it)); return; }
      if (was && was.moved) changed(); else if (was && was.kind === 'rot') drawPlanScreen(); });
    cv.addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaY < 0 ? 1.12 : 1 / 1.12; view.zoom = Math.max(0.5, Math.min(8, view.zoom * k)); view.panX *= k; view.panY *= k; drawPlanScreen(); }, { passive: false });
    cv.addEventListener('dblclick', () => { view = { zoom: 1, panX: 0, panY: 0 }; drawPlanScreen(); });
  }
  function onKey(e) {
    if (!visible() || !sel || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { removeSel(); e.preventDefault(); }
    else if ((e.key === 'r' || e.key === 'R') && sel.kind === 'item') { const it = st.items.find(i => i.id === sel.id); it.rot = ((it.rot || 0) + (e.shiftKey ? -15 : 15) + 360) % 360; changed(); }
  }
  // objet lâché hors du dôme (centre au-delà de la paroi) : supprimé, avec « Annuler »
  let dropOut = null, undoTimer = null;
  function outsideDome(it) {
    const sec = Z.section(model, (it.level || 0) ? st.mezz.h : 0);
    return !sec || !Z.pointIn({ x: it.x, z: it.z }, sec);
  }
  function drawDropOut(ctx, dpr) {
    if (!dropOut) return;
    const it = st.items.find(i => i.id === dropOut); if (!it) return;
    const poly = Z.itemPolygon(it).map(planT.f);
    ctx.save(); ctx.beginPath(); poly.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)); ctx.closePath();
    ctx.fillStyle = 'rgba(178,58,47,0.25)'; ctx.fill(); ctx.strokeStyle = '#b23a2f'; ctx.lineWidth = 2 * dpr; ctx.stroke();
    const xs = poly.map(v => v.x), ys = poly.map(v => v.y), a = { x: Math.min(...xs), y: Math.min(...ys) }, b = { x: Math.max(...xs), y: Math.max(...ys) };
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(b.x, a.y); ctx.lineTo(a.x, b.y); ctx.stroke();
    const C0 = planT.f({ x: it.x, z: it.z }), C = { x: Math.max(95 * dpr, Math.min(ctx.canvas.width - 95 * dpr, C0.x)), y: C0.y };
    ctx.font = 'bold ' + (11 * dpr) + 'px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#fff';
    ctx.strokeText('relâcher pour supprimer', C.x, b.y + 14 * dpr); ctx.fillStyle = '#b23a2f'; ctx.fillText('relâcher pour supprimer', C.x, b.y + 14 * dpr);
    ctx.restore();
  }
  // zone d'un objet : « ext » doit rester hors du dôme, « int » doit rester dedans ; sans zone : règle d'origine
  // filtre « Zone » du plan : un objet sans zone compte comme intérieur
  function zoneShown(it) { return planZone === 'all' || (planZone === 'ext') === (it.zone === 'ext'); }
  function misplaced(it) { const out = outsideDome(it); return it.zone === 'ext' ? !out : out; }
  function zoneWhy(it) { return it.zone === 'ext' ? 'objet extérieur posé à l\'intérieur' : it.zone === 'int' ? 'objet intérieur posé à l\'extérieur' : ''; }
  function deleteWithUndo(it, orig, why) {
    const idx = st.items.indexOf(it);
    st.items = st.items.filter(i => i !== it); if (sel && sel.id === it.id) sel = null;
    changed();
    let box = $('dsUndo');
    if (!box) { box = document.createElement('div'); box.id = 'dsUndo'; box.className = 'overlay-sel'; box.style.left = 'auto'; box.style.right = '8px';
      $('dsPlan').parentNode.appendChild(box); }
    box.innerHTML = '🗑 ' + esc(it.name) + ' supprimé' + (why ? ' (' + esc(why) + ')' : '') + ' <button style="font-family:var(--mono);font-size:11px;padding:3px 8px;margin-left:6px;cursor:pointer">Annuler</button>';
    box.style.display = '';
    box.querySelector('button').onclick = () => {
      Object.assign(it, orig); st.items.splice(Math.min(idx, st.items.length), 0, it); sel = { kind: 'item', id: it.id };
      box.style.display = 'none'; clearTimeout(undoTimer); changed();
    };
    clearTimeout(undoTimer); undoTimer = setTimeout(() => { box.style.display = 'none'; }, 7000);
  }
  function removeSel() {
    if (!sel) return;
    if (sel.kind === 'item') st.items = st.items.filter(i => i.id !== sel.id); else st.openings = st.openings.filter(o => o.id !== sel.id);
    sel = null; changed();
  }

  // ---------------------------------------------------------
  // Propriétés, liste, chiffres
  // ---------------------------------------------------------
  function renderProps() {
    const el = $('dsProps');
    if (!sel) { el.innerHTML = '<span class="muted">Cliquez un élément ou une ouverture sur le plan pour le régler. Ajoutez des éléments avec « + Ajouter ».</span>'; return; }
    const num = (k, v, lab, step) => `<label>${lab}<input type="number" data-k="${k}" value="${+(+v).toFixed(3)}" step="${step || 0.05}"></label>`;
    if (sel.kind === 'item') {
      const it = st.items.find(i => i.id === sel.id); if (!it) { sel = null; return renderProps(); }
      const L = Z.libOf(it.type), issues = Z.checkItem(model, st, it), access = it.type === 'escalier' || it.type === 'echelle';
      el.innerHTML = `<div class="sheet-head"><b>${it.model && it.name ? esc(it.name) : L.label}</b>${issues.length ? '<span class="ds-warn">⚠ ' + issues.join(' · ') + '</span>' : '<span class="muted">✓ tient à sa place</span>'}</div>
        <label>Nom<input type="text" data-k="name" value="${esc(it.name)}"></label>
        ${num('w', it.w, 'Largeur (m)')}${num('d', it.d, 'Profondeur (m)')}${num('h', it.h, access ? 'Hauteur à monter (m)' : 'Hauteur (m)')}
        ${num('rot', it.rot || 0, 'Rotation (°)', 15)}${num('x', it.x, 'Position X (m)')}${num('z', it.z, 'Position Z (m)')}
        ${access ? '' : `<label>Niveau<select data-k="level"><option value="0"${it.level ? '' : ' selected'}>Rez</option><option value="1"${it.level ? ' selected' : ''}${st.mezz.on ? '' : ' disabled'}>Mezzanine</option></select></label>`}
        <label>Modèle 3D<select data-k="model"><option value="">Modélisé (par défaut)</option>${(st.models || []).map(m => '<option value="' + esc(m.id) + '"' + (it.model === m.id ? ' selected' : '') + '>' + esc(m.name) + (m.error ? ' (illisible)' : '') + '</option>').join('')}</select></label>
        <label class="img-btn" style="flex-direction:row;padding:5px 10px;margin-top:12px">Importer un .glb…<input type="file" data-act="glb" accept=".glb,model/gltf-binary"></label>
        ${it.model ? '<div class="muted">Le modèle importé est mis aux dimensions ci-dessus (largeur × hauteur × profondeur). Il est gardé dans l\'aménagement et dans le fichier .json exporté.</div>' : ''}
        <div><button data-act="rot90">↻ Tourner 90°</button><button data-act="dup">Dupliquer</button><button data-act="del" class="danger">Supprimer</button></div>`;
    } else {
      const op = st.openings.find(o => o.id === sel.id); if (!op) { sel = null; return renderProps(); }
      const g = openingGeom(op);
      el.innerHTML = `<div class="sheet-head"><b>${Z.OPENINGS.find(o => o.type === op.type).label}</b><span class="muted">côté ${g.edge + 1} / ${model.base.length} du bord bas (longueur ${mm(g.L)} mm) — glisser sur le plan pour la déplacer</span></div>
        ${num('edge', g.edge + 1, 'Côté n°', 1)}${num('offset', op.offset || 0, 'Décalage (m)')}${num('w', op.w, 'Largeur (m)')}${num('h', op.h, 'Hauteur (m)')}${num('sill', op.sill || 0, 'Allège (m)')}
        <div><button data-act="del" class="danger">Supprimer</button></div>
        ${openingCheck(op).map(t => '<div style="color:#a8650f">ⓘ ' + t + '</div>').join('')}`;
    }
  }
  function onProp(e) {
    const k = e.target.dataset.k; if (!k || !sel) return;
    if (e.type === 'input' && e.target.type !== 'text') return;
    const obj = sel.kind === 'item' ? st.items.find(i => i.id === sel.id) : st.openings.find(o => o.id === sel.id);
    let v = e.target.value;
    if (k === 'model') { obj.model = v || undefined; return changed(); }
    if (k !== 'name') v = parseFloat(v) || 0;
    if (k === 'edge') v = Math.round(v) - 1;
    if (k === 'level') { v = +e.target.value; level = v; $('dsLevel').value = v; }
    obj[k] = v;
    if (k === 'name') { save(); drawPlanScreen(); renderList(); return; }
    changed();
  }
  function onPropClick(e) {
    const a = e.target.dataset.act; if (!a || a === 'glb') return;
    if (a === 'del') return removeSel();
    const it = st.items.find(i => i.id === sel.id);
    if (a === 'rot90') it.rot = ((it.rot || 0) + 90) % 360;
    if (a === 'dup') { const c = Object.assign({}, it, { id: 'i' + Date.now().toString(36), x: it.x + 0.3, z: it.z + 0.3 }); st.items.push(c); sel = { kind: 'item', id: c.id }; }
    changed();
  }
  function renderList() {
    const s = Z.stats(model, st);
    let h = '<div class="sheet-head"><b>Surfaces et volume</b><span class="muted">calculés sur les facettes réelles du dôme (' + esc(window.CoverApp.label()) + ', surface des nœuds)</span></div>';
    h += '<div class="sheet-kpis"><span>Ø au sol <b>' + fr(s.diameter) + ' m</b></span><span>Hauteur <b>' + fr(s.height) + ' m</b></span><span>Sol <b>' + fr(s.ground, 1) + ' m²</b></span>' +
      '<span>Debout (≥ 1,80 m) <b>' + fr(s.stand, 1) + ' m²</b></span><span>Assis (≥ 1,00 m) <b>' + fr(s.sit, 1) + ' m²</b></span><span>Volume <b>' + fr(s.volume, 1) + ' m³</b></span>' +
      (st.mezz.on ? '<span>Mezzanine <b>' + fr(s.mezz, 1) + ' m²</b> (debout ' + fr(s.mezzStand, 1) + ', assis ' + fr(s.mezzSit, 1) + ')</span><span>Surface totale <b>' + fr(s.ground + s.mezz, 1) + ' m²</b></span>' : '') + '</div>';
    if (asideKey) h += '<div class="ds-warn">⚠ L\'aménagement enregistré dans ce navigateur était illisible : il n\'a pas été effacé, il est gardé de côté (« ' + esc(asideKey) + ' »).</div>';
    if (saveWarn) h += '<div class="ds-warn">⚠ Les modèles importés sont trop lourds pour la sauvegarde automatique du navigateur : utilisez « Exporter l\'aménagement (.json) » pour les garder.</div>';
    if (st.mezz.on && !Z.mezzPolygon(model, st.mezz)) h += '<div class="ds-warn">⚠ La mezzanine est trop haute : le plancher dépasse le sommet du dôme.</div>';
    else if (st.mezz.on && s.mezzSit < 0.5) h += '<div class="ds-warn">⚠ Sur la mezzanine, il reste moins d\'1 m sous la toile presque partout : baisser le plancher (le dôme fait ' + fr(s.height) + ' m de haut).</div>';
    const rows = st.items.filter(zoneShown).map(it => { const iss = Z.checkItem(model, st, it); return `<tr data-sel="item:${esc(it.id)}"${sel && sel.id === it.id ? ' class="on"' : ''}><td><b>${esc(it.name)}</b></td><td>${it.level ? 'Mezzanine' : 'Rez'}</td><td>${cm(it.w)} × ${cm(it.d)} × ${cm(it.h)} cm</td><td>${esc(it.rot || 0)}°</td><td>${iss.length ? '<span class="ds-warn">⚠ ' + iss.join(' · ') + '</span>' : '✓'}</td></tr>`; }).join('') +
      st.openings.map(op => { const g = openingGeom(op); return `<tr data-sel="open:${op.id}"${sel && sel.id === op.id ? ' class="on"' : ''}><td><b>${Z.OPENINGS.find(o => o.type === op.type).label}</b></td><td>Rez, côté ${g.edge + 1}</td><td>${cm(op.w)} × ${cm(op.h)} cm, allège ${cm(op.sill || 0)}</td><td></td><td>${(c => c.length ? '<span style="color:#a8650f">ⓘ ' + c.join(' · ') + '</span>' : '✓')(openingCheck(op))}</td></tr>`; }).join('');
    h += rows ? '<table class="clickable"><tr><th>Élément</th><th>Niveau</th><th>Dimensions</th><th>Rotation</th><th>Place</th></tr>' + rows + '</table>' : '<div class="muted">Aucun élément pour l\'instant.</div>';
    $('dsList').innerHTML = h;
  }

  // ---------------------------------------------------------
  // Rendu 3D (projection orthographique + peintre, sans dépendance)
  // ---------------------------------------------------------
  function events3DCanvas() {
    const cv = $('ds3d'); let d = null;
    cv.addEventListener('mousedown', e => { d = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('mousemove', e => { if (!d) return; rotY += (e.clientX - d.x) * 0.008; rotX = Math.max(-0.2, Math.min(1.55, rotX + (e.clientY - d.y) * 0.008)); d = { x: e.clientX, y: e.clientY }; draw3D(); });
    window.addEventListener('mouseup', () => { d = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); zoom3 = Math.max(0.4, Math.min(5, zoom3 * (e.deltaY < 0 ? 1.08 : 0.93))); draw3D(); }, { passive: false });
  }
  function draw3DCanvas() {
    const cv = $('ds3d'), r = cv.getBoundingClientRect(), dpr = devicePixelRatio;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    ctx.fillStyle = '#fbfcfc'; ctx.fillRect(0, 0, W, H);
    const cY = Math.cos(rotY), sY = Math.sin(rotY), cX = Math.cos(rotX), sX = Math.sin(rotX);
    const sc = Math.min(W, H) / (model.radius * 2.7) * zoom3, ox = W / 2, oy = H / 2 + model.height * sc * 0.25;
    const pr = p => { const x1 = p.x * cY + p.z * sY, z1 = p.z * cY - p.x * sY, y = p.y - model.height * 0.35; const y2 = y * cX - z1 * sX, z2 = z1 * cX + y * sX; return { x: ox + x1 * sc, y: oy - y2 * sc, d: z2 }; };
    const view = { x: -sY * cX, y: sX, z: cY * cX }; // vers la caméra
    const polys = [];
    const add = (pts3, fill, stroke, lw) => { const q = pts3.map(pr); polys.push({ q, d: q.reduce((a, v) => a + v.d, 0) / q.length, fill, stroke, lw }); };
    const light = n => 0.55 + 0.45 * Math.max(0, n.x * 0.35 + n.y * 0.8 + n.z * 0.45);
    const nrm = (a, b, c) => { const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z }; const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x }, L = Math.hypot(n.x, n.y, n.z) || 1; return { x: n.x / L, y: n.y / L, z: n.z / L }; };
    const shade = (rgb, k, a) => 'rgba(' + rgb.map(v => Math.round(Math.min(255, v * k))).join(',') + ',' + (a === undefined ? 1 : a) + ')';
    // sol
    const base = Z.section(model, 0);
    add(base.map(p => ({ x: p.x, y: 0, z: p.z })), '#e8e1d3', '#8a8f94', 1);
    // toile
    if (toileMode !== 'fil') model.tris.forEach(t => {
      let n = nrm(t[0], t[1], t[2]); const c = { x: (t[0].x + t[1].x + t[2].x) / 3, z: (t[0].z + t[1].z + t[2].z) / 3 };
      if (n.x * c.x + n.z * c.z + n.y * 0.3 < 0) n = { x: -n.x, y: -n.y, z: -n.z };
      const facing = n.x * view.x + n.y * view.y + n.z * view.z > 0;
      if (toileMode === 'coupe' && facing) return; // on enlève la toile côté caméra : on voit dedans
      add(t, shade([214, 205, 186], light(n), toileMode === 'verre' ? 0.28 : 0.92), 'rgba(80,70,55,0.5)', 0.8);
    });
    // structure
    model.lines.forEach(l => add([l[0], l[1]], null, toileMode === 'fil' ? '#6b5a44' : 'rgba(90,75,55,0.55)', toileMode === 'fil' ? 2 : 1));
    // mezzanine
    const mp = Z.mezzPolygon(model, st.mezz);
    if (mp) {
      const top = mp.map(p => ({ x: p.x, y: st.mezz.h, z: p.z })), bot = mp.map(p => ({ x: p.x, y: st.mezz.h - st.mezz.thick, z: p.z }));
      add(bot, '#b9a27e', '#6b5a44', 1);
      mp.forEach((p, i) => { const q = mp[(i + 1) % mp.length]; add([{ x: p.x, y: st.mezz.h, z: p.z }, { x: q.x, y: st.mezz.h, z: q.z }, { x: q.x, y: st.mezz.h - st.mezz.thick, z: q.z }, { x: p.x, y: st.mezz.h - st.mezz.thick, z: p.z }], '#a88f69', '#6b5a44', 0.8); });
      add(top, '#d9c49f', '#6b5a44', 1);
    }
    // ouvertures (cadre vertical sur le côté du bord bas)
    st.openings.forEach(op => { const g = openingGeom(op), s0 = op.sill || 0, s1 = s0 + op.h, e = 0.02;
      add([{ x: g.p0.x - g.nx * e, y: s0, z: g.p0.z - g.nz * e }, { x: g.p1.x - g.nx * e, y: s0, z: g.p1.z - g.nz * e }, { x: g.p1.x - g.nx * e, y: s1, z: g.p1.z - g.nz * e }, { x: g.p0.x - g.nx * e, y: s1, z: g.p0.z - g.nz * e }],
        op.type === 'porte' ? '#7a5a3a' : 'rgba(120,170,210,0.75)', '#3a2a1a', 1.2); });
    // éléments : prismes
    st.items.forEach(it => {
      const L = Z.libOf(it.type), y0 = (it.level || 0) ? st.mezz.h : 0, y1 = y0 + ((it.type === 'escalier' || it.type === 'echelle') ? Math.min(it.h, st.mezz.h) : it.h);
      const poly = Z.itemPolygon(it), col = Z.checkItem(model, st, it).length ? [200, 90, 80] : L.color;
      if (it.type === 'escalier') { // marches
        const n = Math.max(4, Math.round(it.d / 0.25)), a = (it.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
        for (let k = 0; k < n; k++) { const yA = y0 + (y1 - y0) * (k + 1) / n, d0 = -it.d / 2 + it.d * (n - 1 - k) / n, d1 = d0 + it.d / n;
          const P = (x, y) => ({ x: it.x + c * x - s * y, z: it.z + s * x + c * y });
          const q = [P(-it.w / 2, d0), P(it.w / 2, d0), P(it.w / 2, d1), P(-it.w / 2, d1)];
          add(q.map(p => ({ x: p.x, y: yA, z: p.z })), shade(col, 1.05), '#3a2a1a', 0.7);
          add([{ x: q[0].x, y: yA, z: q[0].z }, { x: q[1].x, y: yA, z: q[1].z }, { x: q[1].x, y: yA - (y1 - y0) / n, z: q[1].z }, { x: q[0].x, y: yA - (y1 - y0) / n, z: q[0].z }], shade(col, 0.8), '#3a2a1a', 0.5); }
        return;
      }
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; const n = nrm({ x: p.x, y: y0, z: p.z }, { x: q.x, y: y0, z: q.z }, { x: p.x, y: y1, z: p.z });
        add([{ x: p.x, y: y0, z: p.z }, { x: q.x, y: y0, z: q.z }, { x: q.x, y: y1, z: q.z }, { x: p.x, y: y1, z: p.z }], shade(col, 0.75 + 0.25 * Math.abs(n.x * 0.6 + n.z * 0.8)), 'rgba(30,30,30,0.6)', 0.6); });
      add(poly.map(p => ({ x: p.x, y: y1, z: p.z })), shade(col, 1.1), 'rgba(30,30,30,0.7)', 0.8);
    });
    polys.sort((a, b) => a.d - b.d);
    polys.forEach(p => {
      ctx.beginPath(); p.q.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)); if (p.q.length > 2) ctx.closePath();
      if (p.fill) { ctx.fillStyle = p.fill; ctx.fill(); }
      if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = (p.lw || 1) * dpr; ctx.stroke(); }
    });
  }

  // ---------------------------------------------------------
  // Rendu 3D WebGL (design3d.js) : vraie profondeur, ombres, matériaux
  // ---------------------------------------------------------
  // le choix d'ambiance n'a de sens qu'avec le rendu Three.js en style réaliste
  function showAmb() { const e = $('ds3dAmb'); if (e) e.style.display = eng && eng.isThree && style3 === 'real' ? '' : 'none'; }
  // ---------- rendu photo (lancer de rayons) ----------
  let hint3D = null, photoOn = false;
  function photoUi(on, msg) {
    const h = $('ds3dHint'); if (hint3D === null) hint3D = h.textContent;
    if (!on && !photoOn && !msg && $('dsPhotoSave').style.display === 'none') return;
    photoOn = !!on;
    $('dsPhoto').textContent = on ? '■ Arrêter' : '📷 Rendu photo';
    if (!on) $('dsPhotoSave').style.display = 'none';
    h.textContent = msg || hint3D;
  }
  function photoClick() {
    if (photoOn) { draw3D(); return; } // arrête et revient à la vue 3D
    if (dirty3) draw3D();
    const note = toileMode === 'coupe' ? ' · la coupe n\'est pas rendue (toile entière)' : '';
    photoUi(true, 'Préparation du rendu photo…');
    const ok = eng.photoStart(cam, toileMode === 'coupe', { samples: window.COVER_PHOTO_SAMPLES || 256,
      onProgress: (n, t) => { $('ds3dHint').textContent = 'Rendu photo : ' + Math.round(100 * n / t) + ' %' + note + ' · bouger la vue annule'; },
      onDone: () => { photoOn = false; $('dsPhoto').textContent = '📷 Rendu photo'; $('dsPhotoSave').style.display = ''; $('ds3dHint').textContent = 'Rendu photo terminé · ⬇ PNG pour l\'enregistrer · bouger la vue revient au 3D'; },
      onError: err => { console.warn(err); photoUi(false, 'Rendu photo impossible sur cet appareil (WebGL2 insuffisant).'); } });
    if (!ok) return;
  }
  // ---------------------------------------------------------
  // Site et soleil : course du soleil, soleil réel, carte d'ensoleillement des faces (🟡 calculé)
  // ---------------------------------------------------------
  function sunExposure() {
    const key = [st.site.city, st.site.north, model.radius, model.height, model.skinTris.length].join('|');
    if (!sunCache || sunCache.key !== key) sunCache = { key, faces: SUN.faceExposure(model.skinTris, model.height, st.site, +sunUi.date.slice(0, 4) || 2026) };
    return sunCache.faces;
  }
  function sunNow() {
    const [y, mo, d] = sunUi.date.split('-').map(Number), c = SUN.cityOf(st.site.city);
    const p = SUN.position(SUN.belgianToUtc(y, mo, d, sunUi.hour), c.lat, c.lon);
    return Object.assign(p, { dir: SUN.direction(p.azimuth, p.elevation, st.site.north) });
  }
  function sunScene() {
    if (!SUN || !model) return null;
    const y = +sunUi.date.slice(0, 4) || 2026, real = sunUi.mode === 'real';
    const out = { arcs: real || sunUi.map !== 'none' ? [{ kind: 'hiver', pts: SUN.dayPath(st.site, y, 12, 21, 15) }, { kind: 'ete', pts: SUN.dayPath(st.site, y, 6, 21, 15) }] : [], radius: model.radius * 1.7, center: [0, 0, 0] };
    if (real) { const s = sunNow(); out.now = { dir: s.dir, elevation: s.elevation }; }
    if (sunUi.map !== 'none') {
      const ex = sunExposure(), maxW = Math.max(1e-9, ...ex.map(f => f.hiver)), maxS = Math.max(1e-9, ...ex.map(f => f.ete));
      const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), grey = [0.86, 0.86, 0.84];
      out.faces = model.skinTris.map((t, i) => {
        const f = ex[i]; let col;
        if (sunUi.map === 'vue') col = mix(grey, [0.15, 0.55, 0.62], SUN.viewScore(f.normal, st.site.north, st.site.view));
        else if (sunUi.map === 'hiver') col = mix([0.95, 0.96, 0.98], [0.12, 0.35, 0.8], f.hiver / maxW);
        else if (sunUi.map === 'ete') col = mix([0.98, 0.96, 0.92], [0.85, 0.18, 0.12], f.ete / maxS);
        else col = f.balance >= 0 ? mix(grey, [0.2, 0.66, 0.3], Math.min(1, f.balance / 0.6)) : mix(grey, [0.86, 0.22, 0.15], Math.min(1, -f.balance / 0.6));
        return { pts: t, normal: f.normal, color: col };
      });
    }
    return out;
  }
  // texte de lecture : position du soleil, meilleur côté pour les fenêtres
  function sunInfo() {
    if (!SUN || !model || !$('dsSunInfo')) return;
    const parts = [], deg = r => Math.round(r * 180 / Math.PI);
    if (sunUi.mode === 'real') {
      const s = sunNow();
      parts.push(s.elevation > 0 ? 'Soleil à ' + deg(s.elevation) + '° de haut, ' + SUN.cardinal(deg(s.azimuth)) + ' (' + deg(s.azimuth) + '°)' : 'Soleil couché à cette heure');
    }
    if (sunUi.map !== 'none') {
      const ex = sunExposure(), side = {};
      ex.forEach((f, i) => { if (f.verdict !== 'conseille') return; const t = model.skinTris[i], k = SUN.cardinal(SUN.azimuthOf({ x: t[0].x + t[1].x + t[2].x, z: t[0].z + t[1].z + t[2].z }, st.site.north)); side[k] = (side[k] || 0) + 1; });
      const best = Object.keys(side).sort((a, b) => side[b] - side[a]).slice(0, 3);
      if (sunUi.map === 'vue' || (sunUi.map === 'bilan' && st.site.view)) {
        if (!st.site.view) parts.push('Choisissez la direction de la vue principale');
        else {
          const both = ex.filter(f => f.verdict === 'conseille' && SUN.viewScore(f.normal, st.site.north, st.site.view) > 0).length,
            seen = ex.filter(f => SUN.viewScore(f.normal, st.site.north, st.site.view) > 0).length, hot = ex.filter(f => f.verdict === 'proteger' && SUN.viewScore(f.normal, st.site.north, st.site.view) > 0).length;
          parts.push('Vue ' + SUN.cardinal(st.site.view.az) + ' : ' + seen + ' faces la regardent, dont ' + both + ' aussi conseillées pour le soleil' + (hot ? ' et ' + hot + ' à protéger de la surchauffe (store ou avancée)' : ''));
        }
      }
      if (sunUi.map !== 'vue') parts.push((sunUi.map === 'bilan' ? '🟢 fenêtres conseillées · 🔴 à protéger (surchauffe) · ' : sunUi.map === 'hiver' ? 'Bleu foncé = soleil d\'hiver bienvenu · ' : 'Rouge = soleil d\'été (risque de surchauffe) · ') +
        (best.length ? 'meilleurs côtés : ' + best.join(', ') : 'aucune face nettement favorable'));
    }
    parts.push('🟡 calculé : ciel clair, sans ombre du terrain ni des arbres');
    $('dsSunInfo').textContent = parts.join(' · ');
    if ($('dsSunSum')) $('dsSunSum').textContent = SUN.cityOf(st.site.city).name + ' · nord ' + st.site.north + '°' + (st.site.view ? ' · vue ' + SUN.cardinal(st.site.view.az) : '') + (sunUi.map !== 'none' ? ' · carte affichée' : '');
  }
  function syncSun() {
    if (!SUN) return;
    $('dsSunWhen').style.display = sunUi.mode === 'real' ? '' : 'none';
    const h = Math.floor(sunUi.hour), mi = Math.round((sunUi.hour - h) * 60);
    $('dsSunHourTxt').textContent = h + ' h ' + String(mi).padStart(2, '0');
    sunInfo();
    if (eng && eng.isThree && eng.setSun && visible()) { eng.setSun(sunScene()); eng.render(cam, toileMode === 'coupe'); }
  }
  // ---------------------------------------------------------
  // Aération : ouvertures tracées (Base) + ouvertures du Design, effet cheminée (🟡 calculé)
  // ---------------------------------------------------------
  function ventOpenings() {
    const CA = window.CoverApp, out = [];
    (CA && CA.openings ? CA.openings() : []).forEach(o => {
      const kind = VENT.classify({ heightMin: o.yMin, closedByGround: o.closedByGround }, model.height);
      out.push({ key: o.key, kind, label: VENT.LABEL[kind] + ' ' + o.n, area: o.area, yMin: o.yMin, yMax: o.yMax, center: o.center, normal: o.normal });
    });
    st.openings.forEach((op, i) => {
      const g = openingGeom(op), sill = op.sill || 0;
      out.push({ key: 'd' + op.id, kind: op.type, label: VENT.LABEL[op.type] + ' (Design ' + (i + 1) + ')', area: op.w * op.h, yMin: sill, yMax: sill + op.h,
        center: { x: (g.p0.x + g.p1.x) / 2, y: sill + op.h / 2, z: (g.p0.z + g.p1.z) / 2 }, normal: { x: -g.nx, y: 0, z: -g.nz } });
    });
    // part ouvrante : seule la surface réellement dégagée laisse passer l'air (coupole à charnière, fenêtre à soufflet…)
    out.forEach(o => { const v = st.vent.open[o.key], p = st.vent.part && st.vent.part[o.key];
      o.open = typeof v === 'boolean' ? v : VENT.defaultOpen(o.kind); o.part = typeof p === 'number' ? p : 100; o.areaFull = o.area; o.area = o.areaFull * o.part / 100; });
    return out;
  }
  function ventResult() {
    const ops = ventOpenings(), vol = Z.stats(model, st).volume, open = ops.filter(o => o.open);
    return { ops, vol, open, cases: VENT.CASES.map(c => Object.assign({ c }, VENT.airflow(open, vol, c.dT))), size: VENT.sizing(open, vol, st.vent.target) };
  }
  function ventScene(R) {
    if (!ventArrows) return [];
    const arrows = [];
    R.open.forEach(o => {
      const n = o.normal, c = o.center;
      if (o.kind === 'coupole') arrows.push({ from: { x: c.x, y: c.y - 0.6, z: c.z }, to: { x: c.x, y: c.y + 0.9, z: c.z }, color: 0xe0702a });
      else { const h = Math.hypot(n.x, n.z) || 1; arrows.push({ from: { x: c.x + n.x / h * 1.0, y: c.y, z: c.z + n.z / h * 1.0 }, to: { x: c.x - n.x / h * 0.6, y: c.y + 0.25, z: c.z - n.z / h * 0.6 }, color: 0x2f8fd6 }); }
    });
    if (R.cases[0].mode === 'cheminee') arrows.push({ from: { x: 0, y: model.height * 0.25, z: 0 }, to: { x: 0, y: model.height * 0.8, z: 0 }, color: 0xe0a02a });
    return arrows;
  }
  function syncVent() {
    if (!VENT || !model || !$('dsVentInfo')) return;
    const R = ventResult(), f1 = v => fr(v, 1), f2 = v => fr(v, 2);
    $('dsVentList').innerHTML = R.ops.length ? R.ops.map(o => '<span style="display:inline-flex;align-items:center;gap:4px"><label class="chk" style="font-weight:400"><input type="checkbox" data-vent="' + esc(o.key) + '"' + (o.open ? ' checked' : '') + '> ' + esc(o.label) + ' · ' + f2(o.areaFull) + ' m²</label>'
      + (o.open ? '<input type="number" data-vent-part="' + esc(o.key) + '" value="' + o.part + '" min="5" max="100" step="5" style="width:52px" title="Part réellement ouvrante : 100 % = toute la surface dégagée ; une coupole à charnière ouverte à moitié ≈ 50 %"> % ouvrant' : '') + '</span>').join('')
      : '<span class="muted">Aucune ouverture : tracez la porte et la coupole dans l\'onglet Base.</span>';
    const L = [], e = R.cases[0];
    if (e.mode === 'aucune') L.push('Aucune ouverture ouvrable : pas d\'aération naturelle.');
    else {
      L.push('Ouvert en bas ' + f2(e.low) + ' m² · ouvert en haut ' + f2(e.high) + ' m²' + (e.mode === 'cheminee' ? ' · tirage sur ' + f1(e.height) + ' m' : ' (sans coupole : aération faible)') + ' · volume ' + f1(R.vol) + ' m³');
      L.push(R.cases.map(r => (r.ach >= st.vent.target ? '🟢 ' : '🟠 ') + fr(r.ach, r.ach < 10 ? 1 : 0) + ' renouvellements/h (' + r.c.label + ', écart ' + r.c.dT + ' °C)').join(' · '));
      const b = VENT.balance(e); if (b) L.push((b.level === 'warn' ? '⚠ ' : b.level === 'ok' ? '✓ ' : 'ⓘ ') + b.text);
      const z = R.size;
      if (!z.ok) L.push('Dimensionner : ' + z.reason + '.');
      else if (e.ach >= st.vent.target) L.push('Objectif ' + fr(st.vent.target, 1) + '/h atteint en été' + (z.needLow ? ' (entrées basses utiles : ' + f2(z.needLow) + ' m² au moins)' : '') + '.');
      else if (z.highTooSmall) L.push('Objectif ' + fr(st.vent.target, 1) + '/h : coupole trop petite, il faut au moins ' + f2(z.minHigh) + ' m² réellement ouverts au sommet (et autant en bas).');
      else L.push('Objectif ' + fr(st.vent.target, 1) + '/h : il faut ' + f2(z.needLow) + ' m² d\'entrées basses ouvrables (vous en avez ' + f2(e.low) + ').');
      if (R.open.some(o => o.kind === 'coupole')) L.push('☂ Coupole ouverte : à fermer par pluie, ou prévoir un chapeau (étanchéité avant tout).');
    }
    L.push('🟡 calculé : effet cheminée seul, sans vent (cas défavorable), surface ouverte selon la part ouvrante indiquée');
    $('dsVentInfo').innerHTML = L.map(esc).join('<br>');
    if ($('dsVentSum')) $('dsVentSum').textContent = e.mode === 'aucune' ? 'aucune ouverture ouvrable' : fr(e.ach, e.ach < 10 ? 1 : 0) + ' renouvellements/h en été (objectif ' + fr(st.vent.target, 1) + ')';
    if (eng && eng.isThree && eng.setVent && visible()) { eng.setVent(ventScene(R)); eng.render(cam, toileMode === 'coupe'); }
  }
  // ---------------------------------------------------------
  // Ossature de la mezzanine (mezz-frame.js) : solives, poutres de rive, poteaux, solidité, débits
  // ---------------------------------------------------------
  function mezzFrame() {
    if (!window.MezzFrame || !window.Floor || !model || !st.mezz.on) return null;
    const mp = Z.mezzPolygon(model, st.mezz), wall = Z.mezzWall(model, st.mezz);
    return mp && wall ? window.MezzFrame.layout(mp, wall, st.mezz, st.mezz.frame, window.Floor, Z.section(model, 0)) : null;
  }
  function syncMezzFrame() {
    if (!window.MezzFrame || !$('dsMezzFrameBar')) return;
    $('dsMezzFrameBar').style.display = st.mezz.on ? '' : 'none';
    if (!st.mezz.on) return;
    const o = Object.assign({}, window.MezzFrame.DEFAULTS, st.mezz.frame);
    $('dsMfJoist').value = o.joistSection; $('dsMfSpacing').value = String(o.spacing); $('dsMfBeam').value = o.beamSection; $('dsMfPost').value = o.postSection; $('dsMfJoint').value = o.joint; $('dsMfWall').value = o.wallSupport;
    const r = mezzFrame();
    $('dsMfThick').style.display = r && r.ok !== undefined && r.thickNeed && (st.mezz.thick || 0) + 1e-9 < r.thickNeed ? '' : 'none';
    $('dsMezzFrame').innerHTML = r ? window.MezzUI.html(r, window.Floor) : '<span class="muted">Mezzanine hors de la paroi à cette hauteur.</span>';
  }
  // éléments du rendu 3D tirés des onglets Base et Design (ouvertures, Kumiko, portes, plancher, ossature de la mezzanine)
  function sceneParts() {
    const openings = st.openings.map(op => Object.assign(openingGeom(op), { type: op.type, h: op.h, sill: op.sill || 0 }));
    const kumiko = kmSegments();
    // portes d'aplomb et plancher sur pilotis réglés dans l'onglet Base (NOMAD-2026-005 / 006)
    const CA = window.CoverApp, doors = CA && CA.doorScenes ? CA.doorScenes() : [], floor = CA && CA.floorScene ? CA.floorScene() : null;
    const mf = mezzFrame(), mezzFrameScene = mf && mf.joists ? Object.assign({ deckThickness: window.MezzFrame.DECK }, mf) : null;   // ossature de la mezzanine
    // couverture (Base) : toile + coutures du plan de découpe Cover+, ou liège sur support
    const A = window.CoverApp, cover = A && A.cover ? A.cover() : 'toile', seams = A && A.coverSeams ? A.coverSeams() : [];
    return { openings, kumiko, doors, floor, mezzFrameScene, cover, support: A && A.coverSupport ? A.coverSupport() : null, seams: seams || [], seamsPending: !seams };
  }
  function draw3D() {
    if (!eng) return draw3DCanvas();
    if (dirty3) {
      const { openings, kumiko, doors, floor, mezzFrameScene, cover, support, seams, seamsPending } = sceneParts();
      if (seamsPending) setTimeout(() => { dirty3 = true; if (visible()) draw3D(); }, 900);   // plan de découpe en cours de calcul
      if (eng.isThree) eng.update(Z, model, st, { style: style3, ambiance: amb3, cover, support, seams, coverTop: coverCut === 'rdc' ? (+$('ds3dCutH').value || st.mezz.h) : 0, toile: toileMode, openings, kumiko, doors, floor, mezzFrame: mezzFrameScene }, () => eng.render(cam, toileMode === 'coupe'));
      else eng.setScene(Design3D.buildScene(Z, model, st, { style: style3, toile: toileMode, cover, support, seams, models: glbCache, openings, kumiko, doors, floor, mezzFrame: mezzFrameScene }));
      cam.target[1] = Math.min(cam.target[1], model.height); dirty3 = false;
    }
    eng.render(cam, toileMode === 'coupe');
  }
  function events3DGL() {
    const cv = $('ds3d'); let d = null;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousedown', e => { d = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pan: e.button === 2 || e.shiftKey }; });
    cv.addEventListener('mouseup', e => { if (kmPick && d && !d.pan && e.button === 0 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) kmToggleAt(e); });
    window.addEventListener('mousemove', e => {
      if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
      if (d.pan) { const k = cam.dist * 0.0016, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.target[0] -= c * dx * k; cam.target[2] += s * dx * k; cam.target[1] = Math.max(0, Math.min(model.height, cam.target[1] + dy * k)); }
      else { cam.yaw -= dx * 0.008; cam.pitch = Math.max(0.03, Math.min(1.5, cam.pitch + dy * 0.008)); }
      eng.render(cam, toileMode === 'coupe');
    });
    window.addEventListener('mouseup', () => { d = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(1.5, Math.min(40, cam.dist * (e.deltaY < 0 ? 0.92 : 1.08))); eng.render(cam, toileMode === 'coupe'); }, { passive: false });
    cv.addEventListener('dblclick', () => { cam = { yaw: 0.7, pitch: 0.55, dist: model.radius * 3.6, target: [0, model.height * 0.38, 0] }; eng.render(cam, toileMode === 'coupe'); });
    cam.dist = model ? model.radius * 3.6 : 9;
  }
  // modèles .glb importés : gardés en base64 dans l'aménagement
  function b64ToBuf(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function bufToB64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  // contenu .glb déjà connu (id -> base64) : un aménagement restauré en « référence seule » le retrouve aussitôt
  const glbData = new Map();
  function loadModel(m) {
    if (m.data) glbData.set(m.id, m.data); else if (glbData.has(m.id)) { m.data = glbData.get(m.id); dirty3 = true; }
    if (glbCache.has(m.id) && m.data) return Promise.resolve(glbCache.get(m.id));
    if (!m.data && /^lib-/.test(m.id))   // référence à la bibliothèque de décor : on y reprend le modèle
      return decTx('readonly', os => os.get(m.id.slice(4))).then(r => {
        if (!r || !r.glb) throw new Error('objet absent de la bibliothèque de décor de ce navigateur : réimporter la bibliothèque');
        m.data = bufToB64(r.glb); dirty3 = true; return loadModel(m); }).catch(err => { m.error = err.message; renderProps(); });
    return Design3D.parseGLB(b64ToBuf(m.data)).then(g => { glbCache.set(m.id, g); dirty3 = true; if (visible()) { draw3D(); drawPlanScreen(); } return g; })
      .catch(err => { m.error = err.message; renderProps(); });
  }
  function importGLB(file, it) {
    const fail = m => { const p = $('dsProps'); if (p) p.insertAdjacentHTML('beforeend', '<div class="ds-warn">Import impossible : ' + esc(m) + '</div>'); };
    const tooBig = DI.checkGlb(file.size, null); if (tooBig) return fail(tooBig);
    const r = new FileReader();
    r.onerror = () => fail('fichier illisible');
    r.onload = ev => {
      const buf = ev.target.result, bad = DI.checkGlb(buf.byteLength, buf.slice(0, 12)); if (bad) return fail(bad);
      Design3D.parseGLB(buf).then(g => {
        if (!g || !g.size || !g.size.every(v => isFinite(v))) throw new Error('dimensions du modèle illisibles');
        if (st.items.indexOf(it) < 0) return;   // élément supprimé pendant la lecture
        const id = 'm' + Date.now().toString(36);
        st.models = st.models || [];
        st.models.push({ id, name: file.name.replace(/\.glb$/i, ''), data: bufToB64(ev.target.result) });
        glbCache.set(id, g);
        it.model = id;
        // dimensions réelles du modèle (glTF en mètres), arrondies au cm
        const rc = v => Math.max(0.05, Math.round(v * 100) / 100);
        it.w = rc(g.size[0]); it.h = rc(g.size[1]); it.d = rc(g.size[2]);
        changed();
      }).catch(err => fail(err instanceof RangeError || err instanceof SyntaxError || err instanceof TypeError ? 'fichier .glb abîmé ou tronqué' : (err && err.message) || 'fichier illisible'));
    };
    r.readAsArrayBuffer(file);
  }

  // ---------------------------------------------------------
  // Impression : un plan par niveau, à l'échelle (1:50, ou 1:100 si grand)
  // ---------------------------------------------------------
  function printPlans() {
    const R = model.radius + 0.6, scale = 2 * R * 1000 / 50 <= 180 ? 50 : 100;
    const k = 1000 / scale; // mm papier par m
    const levels = [0].concat(Z.mezzPolygon(model, st.mezz) ? [1] : []);
    const s = Z.stats(model, st), date = new Date().toLocaleDateString('fr-BE');
    const pages = levels.map(lvl => {
      const out = [], size = 2 * R * k, T = p => ({ x: size / 2 + p.x * k, y: size / 2 + p.z * k });
      drawPlan(svgPen(out, 0.28), T, 0.28, lvl, {});
      // échelle + nord
      const sb = [`<g transform="translate(4 ${size - 8})"><rect x="0" y="0" width="${k}" height="1.6" fill="#000"/><rect x="${k}" y="0" width="${k}" height="1.6" fill="#fff" stroke="#000" stroke-width="0.2"/><text x="0" y="5" font-size="2.6" text-anchor="middle">0</text><text x="${k}" y="5" font-size="2.6" text-anchor="middle">1</text><text x="${2 * k}" y="5" font-size="2.6" text-anchor="middle">2 m</text></g>`,
        `<g transform="translate(${size - 8} 10) rotate(${st.site ? st.site.north : 0})"><path d="M0,-6 L2.5,2 L0,0.4 L-2.5,2 z" fill="#000"/><text x="0" y="-8.5" font-size="3" font-weight="700" text-anchor="middle">N</text></g>`];
      const legend = st.items.filter(it => (it.level || 0) === lvl).map(it => `<tr><td>${esc(it.name)}</td><td>${cm(it.w)} × ${cm(it.d)} × ${cm(it.h)} cm</td><td>${Z.checkItem(model, st, it).join(', ') || '✓'}</td></tr>`).join('') +
        (lvl === 0 ? st.openings.map(op => { const g = openingGeom(op); return `<tr><td>${Z.OPENINGS.find(o => o.type === op.type).label}</td><td>${cm(op.w)} × ${cm(op.h)} cm, allège ${cm(op.sill || 0)} cm, côté ${g.edge + 1}</td><td>${openingCheck(op).join(' · ') || '✓'}</td></tr>`; }).join('') : '');
      return `<section class="page"><header><div><h1>${lvl ? 'Mezzanine' : 'Rez-de-chaussée'}</h1><div class="sub">Dôme ${esc(window.CoverApp.label())} · plan d'aménagement · échelle 1:${scale}</div></div>
        <div class="kpi">${lvl ? 'Plancher à ' + fr(st.mezz.h) + ' m · ' + fr(s.mezz, 1) + ' m² (debout ' + fr(s.mezzStand, 1) + ' m²)' : 'Sol ' + fr(s.ground, 1) + ' m² · debout ' + fr(s.stand, 1) + ' m² · assis ' + fr(s.sit, 1) + ' m²'}<br>Ø au sol ${fr(s.diameter)} m · hauteur ${fr(s.height)} m · volume ${fr(s.volume, 1)} m³</div></header>
        <svg xmlns="http://www.w3.org/2000/svg" width="${size}mm" height="${size}mm" viewBox="0 0 ${size} ${size}" style="font-family:'IBM Plex Mono',monospace">${out.join('')}${sb.join('')}</svg>
        <div class="legend-l">Traits fins pointillés : hauteur sous plafond (debout ≥ 1,80 m, assis ≥ 1,00 m) · traits gris : montants vus du dessus · ⚠ = élément qui touche la paroi ou trop haut à sa place.</div>
        ${legend ? '<table><tr><th>Élément</th><th>Dimensions</th><th>Contrôle</th></tr>' + legend + '</table>' : ''}
        <footer>Nomad'Om Designer Beta · Design · ${date} · imprimer à 100 % (sans « ajuster à la page ») pour garder l'échelle</footer></section>`;
    });
    const css = `@page{size:A4 portrait;margin:10mm} body{font-family:"IBM Plex Sans",Arial,sans-serif;font-size:9pt;margin:0} .page{page-break-after:always} .page:last-child{page-break-after:auto}
      header{display:flex;justify-content:space-between;border-bottom:2px solid #000;margin-bottom:4mm;padding-bottom:2mm} h1{margin:0;font-size:16pt} .sub{color:#444} .kpi{text-align:right;font-size:8.5pt}
      svg{display:block;margin:0 auto} table{border-collapse:collapse;width:100%;margin-top:3mm} td,th{text-align:left;border-bottom:0.3pt solid #ccc;padding:1mm 2mm;font-weight:normal} th{color:#555}
      .legend-l{font-size:7.5pt;color:#444;margin-top:2mm} footer{margin-top:4mm;font-size:7.5pt;color:#777;border-top:0.3pt solid #bbb}
      @media screen{body{background:#e8e8e8}.page{background:#fff;width:190mm;margin:8mm auto;padding:8mm;box-shadow:0 1px 4px rgba(0,0,0,.2)}}`;
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Plans d'aménagement</title><style>${css}</style></head><body>${pages.join('')}</body></html>`;
    const w = window.open('', '_blank');
    if (w) { w.document.open(); w.document.write(html); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); a.download = 'plans-amenagement.html'; document.body.appendChild(a); a.click(); a.remove(); }
  }

  // ---------------------------------------------------------
  // Kumiko (NOMAD-2026-003) — aperçu : panneaux posés triangle par triangle
  // ---------------------------------------------------------
  function kmPanels() { return (st.kumiko && st.kumiko.panels) || []; }
  // panneaux posés sur le dôme courant (calcul : kumiko-layout.js), gardés tant que le dôme et les panneaux ne changent pas
  function kmLayout() {
    const dome = window.CoverApp.dome(), sig = JSON.stringify(kmPanels());
    if (kmCache && kmCache.dome === dome && kmCache.sig === sig) return kmCache.res;
    const yBase = Math.min(...dome.points.map(p => p.y));
    const res = KL.layout(KM, dome, window.CoverApp.labels(), kmPanels(), yBase, -yBase, 0.03);
    kmCache = { dome, sig, res };
    return res;
  }
  function kmSegments() { return kmLayout().filter(r => r.ok).flatMap(r => r.place.segments3D); }
  function syncKumikoBar() {
    const b = $('dsKmPick'); if (!b) return;
    b.classList.toggle('primary', kmPick); b.textContent = kmPick ? 'Terminer' : 'Poser des panneaux';
    const h = $('ds3dHint'); if (h && eng) h.textContent = kmPick ? 'Kumiko : clic sur un triangle = poser ou retirer un panneau (' + esc(KM.PATTERNS[kmSet.pattern].name) + ', densité ' + kmSet.density + ') · glisser = tourner'
      : 'glisser = tourner · clic droit ou Maj + glisser = déplacer · molette = zoom · double-clic = recadrer';
  }
  // clic dans la vue 3D en mode « poser » : on pose le panneau, ou on le retire s'il y en a déjà un
  function kmToggleAt(ev) {
    const cv = $('ds3d'), r = cv.getBoundingClientRect();
    const nx = (ev.clientX - r.left) / r.width * 2 - 1, ny = 1 - (ev.clientY - r.top) / r.height * 2;
    const i = KL.pickFace(model.tris, cam, nx, ny, r.width / r.height, 40, toileMode === 'coupe');
    if (i < 0) return;
    const dome = window.CoverApp.dome(), face = KL.faceKey((dome.allFaces || dome.faces)[i].pointIds, window.CoverApp.labels());
    const list = kmPanels();
    if (list.some(p => p.face === face)) { st.kumiko = { panels: list.filter(p => p.face !== face) }; if (kmSel === face) kmSel = null; }
    else { st.kumiko = { panels: list.concat([Object.assign({ face }, kmSet)]) }; kmSel = face; }
    changed();
  }
  function kmPlanSvg(place) {
    const t = place.tri2D, xs = t.map(p => p.x), ys = t.map(p => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
    // repère du panneau : normale vers l'extérieur ; on le retourne (miroir gauche-droite) pour le montrer vu de l'intérieur du dôme
    const pad = 70, sc = 320 / Math.max(W, H), P = q => [(pad + (W - (q.x - x0)) * sc).toFixed(1), (pad + (H - (q.y - y0)) * sc).toFixed(1)];
    const line = (s, w, c) => { const a = P(s.p1), b = P(s.p2); return '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"/>'; };
    const pn = place.panel, g = { x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3 };
    const lab = s => { const m = { x: (s.p1.x + s.p2.x) / 2, y: (s.p1.y + s.p2.y) / 2 }, d = Math.hypot(m.x - g.x, m.y - g.y) || 1, q = P({ x: m.x + (m.x - g.x) / d * 28 / sc, y: m.y + (m.y - g.y) / d * 28 / sc });
      return '<text x="' + q[0] + '" y="' + q[1] + '" font-size="12" text-anchor="middle" dominant-baseline="middle" fill="#76522f">' + esc((Math.round(s.axisLength * 10) / 10).toFixed(1).replace('.', ',')) + '</text>'; };
    const size = (2 * pad + Math.max(W, H) * sc).toFixed(0);
    return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" style="max-width:100%;font-family:var(--mono)">' +
      pn.jigumi.map(s => line(s, 2, '#c49868')).join('') + pn.tsukeko.map(s => line(s, 1.4, '#a37a4c')).join('') + pn.waku.map(s => line(s, 4, '#76522f')).join('') + pn.waku.map(lab).join('') + '</svg>';
  }
  function renderKumiko() {
    const el = $('dsKumiko'); if (!el) return;
    const res = kmLayout();
    if (!res.length) { el.innerHTML = '<div class="sheet-head"><b>Kumiko</b><span class="muted">aucun panneau — « Poser des panneaux », puis cliquer les triangles dans le rendu 3D</span></div>'; return; }
    const okN = res.filter(r => r.ok).length, f1 = v => v === null ? '—' : String(v).replace('.', ',');
    let h = '<div class="sheet-head"><b>Kumiko — ' + okN + ' panneau' + (okN > 1 ? 'x' : '') + '</b><span class="st-badge st-orange">🟠 aperçu : cotes d\'axe à axe, sans épaisseur des lattes — pas de liste de débit</span></div>';
    h += '<table class="clickable"><tr><th>Triangle</th><th>Motif</th><th>Densité</th><th>Cadre (mm, axe)</th><th>Lattes</th><th>Tsukeko</th><th>Longueur tsukeko (mm, axe)</th><th>Biseaux</th><th></th></tr>';
    res.forEach(r => {
      const pn = r.panel, nm = KM.PATTERNS[pn.pattern] ? KM.PATTERNS[pn.pattern].name.split(' — ')[0] : pn.pattern;
      if (!r.ok) { h += '<tr data-km="' + esc(r.key) + '"><td>' + esc(r.key) + '</td><td>' + esc(nm) + '</td><td>' + esc(pn.density) + '</td><td colspan="5" class="bad">' + esc(r.error) + '</td><td><button data-km="' + esc(r.key) + '" data-act="del">Retirer</button></td></tr>'; return; }
      const sm = r.place.summary;
      h += '<tr data-km="' + esc(r.key) + '"' + (kmSel === r.key ? ' class="on"' : '') + '><td><b>' + esc(r.key) + '</b></td><td>' + esc(nm) + '</td><td>' + esc(pn.density) + '</td><td>' + sm.waku.map(f1).join(' / ') +
        '</td><td>' + sm.jigumi + '</td><td>' + sm.tsukeko + '</td><td>' + (sm.tsukeko ? f1(sm.tsukekoMin) + ' à ' + f1(sm.tsukekoMax) : '—') + '</td><td>' + (sm.tsukeko ? f1(sm.bevelMin) + '° à ' + f1(sm.bevelMax) + '°' : '—') +
        '</td><td><button data-km="' + esc(r.key) + '" data-act="del">Retirer</button></td></tr>';
    });
    h += '</table>';
    const cur = res.find(r => r.ok && r.key === kmSel) || res.find(r => r.ok);
    if (cur) h += '<div class="sheet-head" style="margin-top:8px"><b>Plan du panneau ' + esc(cur.key) + '</b><span class="muted">vu de l\'intérieur · cadre (waku), grille (jigumi), pièces du motif (tsukeko) · cotes du cadre en mm, d\'axe à axe</span></div>' + kmPlanSvg(cur.place);
    el.innerHTML = h;
  }

  // ---------- bibliothèque de décor (navigateur) : archive .zip, aperçu, gestion, ajout au plan ----------
  const DL = window.DecorLib;
  const DEC_DB = 'nomadom-decor', DEC_STORE = 'objets';
  let decRecs = [], decThumbs = new Map(), decPreview = null, decThumbR = null;
  function decDb() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('stockage du navigateur indisponible'));
      const rq = indexedDB.open(DEC_DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(DEC_STORE, { keyPath: 'id' });
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error || new Error('ouverture du stockage impossible'));
    });
  }
  function decTx(mode, fn) {
    return decDb().then(db => new Promise((res, rej) => {
      const tx = db.transaction(DEC_STORE, mode), os = tx.objectStore(DEC_STORE);
      let out = null; const rq = fn(os); if (rq) rq.onsuccess = () => { out = rq.result; };
      tx.oncomplete = () => { db.close(); res(out); };
      tx.onerror = () => { db.close(); rej(tx.error || new Error('écriture impossible')); };
    }));
  }
  const decAll = () => decTx('readonly', os => os.getAll());
  const decPut = rec => decTx('readwrite', os => { os.put(rec); return null; });
  const decDel = id => decTx('readwrite', os => { os.delete(id); return null; });
  const decSetMsg = (t, bad) => { const e = $('dsDecorMsg'); if (e) { e.textContent = t || ''; e.style.color = bad ? '#b23a2f' : ''; } };
  const u8Buf = u8 => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  function decSize(u8) { return Design3D.parseGLB(u8Buf(u8)).then(g => g.size.map(v => Math.max(0.05, Math.round(v * 100) / 100))); }
  // vignette : rendu 3D d'un .glb dans une petite image (renderer partagé)
  function decThumb(u8) {
    return new Promise(res => {
      const K = window.THREEKIT; if (!K || !K.GLTFLoader) return res('');
      const T = K.THREE;
      new K.GLTFLoader().parse(u8Buf(u8), '', gltf => {
        try {
          const obj = gltf.scene, box = new T.Box3().setFromObject(obj), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3());
          const r = Math.max(s.x, s.y, s.z, 0.05);
          if (!decThumbR) { decThumbR = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); decThumbR.setSize(160, 120, false); }
          const scene = new T.Scene(); scene.add(obj);
          scene.add(new T.AmbientLight(0xffffff, 1.1));
          const dl = new T.DirectionalLight(0xffffff, 1.4); dl.position.set(1, 2, 1.5); scene.add(dl);
          const cam = new T.PerspectiveCamera(35, 160 / 120, r * 0.01, r * 100);
          cam.position.set(c.x + r * 1.7, c.y + r * 0.8, c.z + r * 1.7); cam.lookAt(c);
          decThumbR.render(scene, cam);
          const url = decThumbR.domElement.toDataURL('image/png');
          obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
          res(url);
        } catch (e) { res(''); }
      }, () => res(''));
    });
  }
  const decDims = sz => sz.map(v => fr(v)).join(' × ') + ' m';
  const decCardStyle = 'display:inline-flex;flex-direction:column;width:170px;margin:4px;padding:6px;border:1px solid var(--line);background:#fff;vertical-align:top';
  async function decOpenArchive(file) {
    decSetMsg('Lecture de « ' + file.name + ' »…');
    const u8 = new Uint8Array(await file.arrayBuffer());
    const entries = await DL.readZip(u8), scan = DL.scanEntries(entries);
    const zoneOf = decZonesFromManifest(entries);
    const p = { name: file.name, models: [], later: scan.later, ignored: scan.ignored };
    for (const m of scan.models) {
      const it = { name: m.name, glb: m.glb, error: m.error, size: null, thumb: '', pick: !!m.glb && !m.error, zone: zoneOf[m.path] || 'int' };
      if (m.glb && !m.error) {
        try { it.size = await decSize(m.glb); it.thumb = await decThumb(m.glb); }
        catch (e) { it.error = 'modèle illisible'; it.pick = false; }
      }
      p.models.push(it);
    }
    decPreview = p; decRenderPreview(); decSetMsg('');
  }
  // zones écrites dans le manifest d'une bibliothèque exportée : { chemin du fichier : 'int' | 'ext' }
  function decZonesFromManifest(entries) {
    const out = {}, man = entries.find(e => e.name === 'manifest.json');
    if (!man) return out;
    try { (JSON.parse(new TextDecoder().decode(man.bytes)).objets || []).forEach(o => { if (o && (o.zone === 'int' || o.zone === 'ext')) out[o.file] = o.zone; }); } catch (e) {}
    return out;
  }
  const decZoneLabel = z => z === 'ext' ? 'Extérieur' : 'Intérieur';
  function decRenderPreview() {
    const el = $('dsDecorPreview'); if (!el) return;
    if (!decPreview) { el.innerHTML = ''; return; }
    const p = decPreview;
    let h = '<div class="sheet-head"><b>Aperçu : ' + esc(p.name) + '</b><span class="muted">' + p.models.length + ' modèle(s) trouvé(s)</span></div>';
    h += '<div style="margin-top:6px">';
    p.models.forEach((m, i) => {
      const ok = !!m.glb && !m.error;
      h += '<label style="' + decCardStyle + '"><span><input type="checkbox" data-dec-pick="' + i + '"' + (m.pick ? ' checked' : '') + (ok ? '' : ' disabled') + '> ' + esc(m.name) + '</span>' +
        '<select data-dec-zone="' + i + '" style="font-size:11px;margin:2px 0"><option value="int"' + (m.zone !== 'ext' ? ' selected' : '') + '>Intérieur</option><option value="ext"' + (m.zone === 'ext' ? ' selected' : '') + '>Extérieur</option></select>' +
        (m.thumb ? '<img src="' + m.thumb + '" width="160" height="120" alt="">' : '<span style="height:120px;display:flex;align-items:center;justify-content:center" class="muted">aperçu indisponible</span>') +
        (m.size ? '<span class="muted">' + decDims(m.size) + '</span>' : '') +
        (m.error ? '<span class="ds-warn">' + esc(m.error) + '</span>' : '') + '</label>';
    });
    h += '</div>';
    if (p.later.length) h += '<div class="muted" style="margin-top:4px">Pas encore lus (formats .obj et .fbx à venir) : ' + p.later.map(l => esc(DL.stemName(l.path) + '.' + l.ext)).join(', ') + '</div>';
    if (p.ignored) h += '<div class="muted">' + p.ignored + ' fichier(s) non modèle ignoré(s) (textures, licence, notes…).</div>';
    h += '<div class="btnrow"><button data-dec-act="check-all">Tout cocher</button><button data-dec-act="check-none">Tout décocher</button><button data-dec-act="zone-int">Tout en intérieur</button><button data-dec-act="zone-ext">Tout en extérieur</button><button class="primary" data-dec-act="add-picked">Ajouter les cochés à la bibliothèque</button><button data-dec-act="close-preview">Fermer l\'aperçu</button></div>';
    el.innerHTML = h;
  }
  async function decAddPicked() {
    const picks = decPreview ? decPreview.models.filter(m => m.pick && m.glb && !m.error) : [];
    if (!picks.length) return decSetMsg('Coche au moins un modèle valide.', true);
    for (const m of picks) {
      const id = 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      await decPut({ id, name: m.name, zone: m.zone === 'ext' ? 'ext' : 'int', glb: new Uint8Array(m.glb), size: m.size || [1, 1, 1], created: Date.now() });
    }
    decPreview = null; decRenderPreview();
    await decRefresh();
    decSetMsg(picks.length + ' objet(s) ajouté(s) à la bibliothèque.');
  }
  let decSel = new Set();   // ids des objets cochés dans la bibliothèque
  const decRecZone = r => r.zone === 'ext' ? 'ext' : 'int';
  function decRenderLib() {
    const el = $('dsDecorLib'); if (!el) return;
    const known = new Set(decRecs.map(r => r.id)); decSel.forEach(id => { if (!known.has(id)) decSel.delete(id); });
    let h = '<div class="sheet-head"><b>Bibliothèque (' + decRecs.length + ')</b>' +
      (decRecs.length ? '<button data-dec-act="export">Exporter la bibliothèque en .zip</button>' : '') + '</div>';
    if (!decRecs.length) h += '<div class="muted" style="margin-top:4px">Vide. Importe une archive .zip ci-dessus pour la remplir.</div>';
    else {
      h += '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">';
      [['int', 'Intérieur', 'Extérieur', 'ext'], ['ext', 'Extérieur', 'Intérieur', 'int']].forEach(([zone, label, otherLabel, other]) => {
        const list = decRecs.filter(r => decRecZone(r) === zone), nSel = list.filter(r => decSel.has(r.id)).length;
        h += '<div style="flex:1 1 380px;min-width:0"><div class="sheet-head"><b>' + label + ' (' + list.length + ')</b><span class="muted">' + nSel + ' coché(s)</span></div>' +
          '<div class="btnrow" style="margin-top:4px">' +
          '<button data-dec-act="sel-all" data-dec-list="' + zone + '"' + (list.length ? '' : ' disabled') + '>Tout sélectionner</button>' +
          '<button data-dec-act="sel-none" data-dec-list="' + zone + '"' + (nSel ? '' : ' disabled') + '>Tout désélectionner</button>' +
          '<button data-dec-act="move" data-dec-from="' + zone + '" data-dec-to="' + other + '"' + (nSel ? '' : ' disabled') + '>Déplacer vers ' + otherLabel + '</button></div>';
        if (!list.length) h += '<div class="muted" style="margin-top:6px">Aucun objet.</div>';
        list.forEach(r => {
          const th = decThumbs.get(r.id) || '';
          h += '<div style="' + decCardStyle + '"><label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" data-dec-sel="' + esc(r.id) + '"' + (decSel.has(r.id) ? ' checked' : '') + '> <b>' + esc(r.name) + '</b></label>' +
            (th ? '<img src="' + th + '" width="160" height="120" alt="">' : '<span style="height:120px" class="muted">…</span>') +
            '<span class="muted">' + decDims(r.size) + '</span>' +
            '<button class="danger" data-dec-act="del" data-dec-id="' + esc(r.id) + '">Supprimer</button></div>';
        });
        h += '</div>';
      });
      h += '</div>';
    }
    el.innerHTML = h;
  }
  function decRefreshAddOptions() {
    const sel = $('dsAddType'); if (!sel) return;
    sel.querySelectorAll('optgroup[data-dec]').forEach(g => g.remove());
    if (!decRecs.length) return;
    [['int', 'Décor intérieur'], ['ext', 'Décor extérieur']].forEach(([zone, label]) => {
      const list = decRecs.filter(r => decRecZone(r) === zone); if (!list.length) return;
      const g = document.createElement('optgroup'); g.label = label; g.setAttribute('data-dec', '1');
      list.forEach(r => { const o = document.createElement('option'); o.value = 'decor:' + r.id; o.textContent = r.name + ' (' + r.size.map(v => fr(v)).join('×') + ' m)'; g.appendChild(o); });
      sel.appendChild(g);
    });
  }
  async function decRefresh() {
    decRecs = ((await decAll()) || []).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    decRenderLib(); decRefreshAddOptions();
    for (const r of decRecs) if (!decThumbs.has(r.id)) { decThumbs.set(r.id, await decThumb(r.glb)); decRenderLib(); }
  }
  async function decExport() {
    if (!decRecs.length) return decSetMsg('Bibliothèque vide : rien à exporter.', true);
    const zip = DL.exportLibrary(decRecs.map(r => ({ id: r.id, name: r.name, zone: decRecZone(r), glb: r.glb })));
    const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
    const a = document.createElement('a'); a.href = url; a.download = 'bibliotheque-decor.zip';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    decSetMsg(decRecs.length + ' objet(s) exporté(s).');
  }
  // ajoute un objet de la bibliothèque au plan : le modèle est copié dans l'aménagement (donc dans le .json exporté)
  function decAddItem(id) {
    const r = decRecs.find(x => x.id === id); if (!r) return;
    const mid = 'lib-' + r.id;
    st.models = st.models || [];
    if (!st.models.some(m => m.id === mid)) st.models.push({ id: mid, name: r.name, data: bufToB64(r.glb) });
    loadModel(st.models.find(m => m.id === mid));
    const zone = decRecZone(r), it = Z.newItem(Z.LIBRARY[0].type, zone === 'ext' ? (model ? model.radius : 3) + 1 : 0, 0, level);
    const rc = v => Math.max(0.05, Math.round(v * 100) / 100);
    it.name = r.name; it.model = mid; it.zone = zone; it.w = rc(r.size[0]); it.h = rc(r.size[1]); it.d = rc(r.size[2]);
    st.items.push(it); sel = { kind: 'item', id: it.id };
    if (planZone !== 'all' && planZone !== zone) { planZone = zone; $('dsZoneView').value = zone; }
    changed();
  }
  function decWire() {
    const bar = $('dsDecorBar'); if (!bar) return;
    $('dsDecorFile').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { await decOpenArchive(f); } catch (err) { decSetMsg(err.message || 'archive illisible', true); }
    });
    bar.addEventListener('change', e => {
      const i = e.target.getAttribute('data-dec-pick');
      if (i !== null && decPreview) decPreview.models[+i].pick = e.target.checked;
      const z = e.target.getAttribute('data-dec-zone');
      if (z !== null && decPreview) decPreview.models[+z].zone = e.target.value === 'ext' ? 'ext' : 'int';
      const sid = e.target.getAttribute('data-dec-sel');
      if (sid !== null) { if (e.target.checked) decSel.add(sid); else decSel.delete(sid); decRenderLib(); }
    });
    bar.addEventListener('click', async e => {
      const b = e.target.closest('[data-dec-act]'); if (!b) return;
      const act = b.getAttribute('data-dec-act');
      try {
        if (act === 'sel-all' || act === 'sel-none') {
          const list = b.getAttribute('data-dec-list');
          decRecs.filter(r => decRecZone(r) === list).forEach(r => { if (act === 'sel-all') decSel.add(r.id); else decSel.delete(r.id); });
          decRenderLib();
        }
        else if (act === 'move') {
          const from = b.getAttribute('data-dec-from'), to = b.getAttribute('data-dec-to');
          const moving = decRecs.filter(r => decRecZone(r) === from && decSel.has(r.id));
          for (const r of moving) await decPut(Object.assign({}, r, { zone: to }));
          moving.forEach(r => decSel.delete(r.id));
          await decRefresh();
          decSetMsg(moving.length + ' objet(s) déplacé(s) vers ' + (to === 'ext' ? 'l\'extérieur' : 'l\'intérieur') + '.');
        }
        else if (act === 'zone-int' || act === 'zone-ext') {
          if (decPreview) { decPreview.models.forEach(m => { m.zone = act === 'zone-ext' ? 'ext' : 'int'; }); decRenderPreview(); }
        }
        else if (act === 'check-all' || act === 'check-none') {
          if (decPreview) { decPreview.models.forEach(m => { m.pick = act === 'check-all' && !!m.glb && !m.error; }); decRenderPreview(); }
        }
        else if (act === 'add-picked') await decAddPicked();
        else if (act === 'close-preview') { decPreview = null; decRenderPreview(); }
        else if (act === 'export') await decExport();
        else if (act === 'del') {
          const id = b.getAttribute('data-dec-id');
          if (confirm('Supprimer cet objet de la bibliothèque ? Les aménagements qui l\'utilisent gardent leur copie.')) { await decDel(id); decThumbs.delete(id); await decRefresh(); decSetMsg('Objet supprimé.'); }
        }
      } catch (err) { decSetMsg(err.message || 'opération impossible', true); }
    });
  }
  function decorInit() {
    decWire();
    decRefresh().catch(err => decSetMsg('Bibliothèque indisponible : ' + (err.message || err), true));
  }

  function drawAll() {
    if (!visible() || !model) return;
    $('dsDome').innerHTML = 'Dôme <b>' + esc(window.CoverApp.label()) + '</b> <span class="muted">(se règle dans l\'onglet Base, ouvertures comprises)</span>';
    drawPlanScreen(); draw3D(); renderProps(); renderList(); renderKumiko(); syncKumikoBar(); syncSun(); syncVent(); syncMezzFrame();
  }
  window.CoverDesign = {
    show() { const first = !built; model = dmodel(); if (first) { build(); decorInit(); } dirty3 = true; if (first && eng) { cam.dist = model.radius * 3.6; cam.target = [0, model.height * 0.38, 0]; } syncInputs(); drawAll(); },
    domeChanged() { if (window.CoverApp) model = dmodel(); dirty3 = true; if (built) drawAll(); },
    // onglet Projet : copie de l'aménagement (sans les modèles 3D importés, trop lourds) et reprise contrôlée
    snapshot() { const c = JSON.parse(JSON.stringify(st)), all = Array.isArray(c.models) ? c.models : [], used = new Set((c.items || []).map(i => i.model).filter(Boolean)), keep = all.filter(m => used.has(m.id)); c.models = slimModels(keep); return { design: c, modelsSkipped: keep.length < all.length }; },
    restore(raw) {
      const next = JSON.parse(JSON.stringify(raw || {})); if (!Array.isArray(next.models) && Array.isArray(st.models) && st.models.length) next.models = JSON.parse(JSON.stringify(st.models));
      const r = DI.validateState(next, Z.defaultState(), Z.LIBRARY);
      if (!r.ok) return { ok: false, errors: r.errors || ['aménagement non conforme'] };
      if (built) applyState(r.state); else { st = r.state; save(); }
      return { ok: true };
    },
    compact() { save(); },
    // rendu 3D réaliste du dôme en cours, réduit à ses triangles (NOMAD-2026-015, vitrine) : aucune donnée de fabrication,
    // seulement des surfaces colorées ; les objets à modèle .glb sont rendus à part (id, place, cotes)
    sceneForVitrine() {
      if (!window.CoverApp || !window.Design3D) return null;
      const prev = model, m = model = dmodel();   // le dôme du projet rejoué, le temps du calcul
      let desc, glb;
      try {
        var { openings, kumiko, doors, floor, mezzFrameScene, cover, support, seams } = sceneParts();
        const glbIds = new Set((st.models || []).map(x => x.id)); glb = st.items.filter(it => it.model && glbIds.has(it.model));
        const st2 = Object.assign({}, st, { items: st.items.filter(it => !glb.includes(it)) });
        desc = Design3D.buildScene(Z, m, st2, { style: 'real', toile: 'coupe', cover, support, seams, models: new Map(), openings, kumiko, doors, floor, mezzFrame: mezzFrameScene });
      } finally { model = prev; dirty3 = true; }
      return { draws: desc.draws, cover: cover === 'liege' ? 'liege' : 'toile', radius: m.radius, height: m.height, mezzH: st.mezz && st.mezz.on ? st.mezz.h : 0,
        groundY: desc.groundY || 0,
        glb: glb.map(it => ({ model: it.model, name: it.name, x: it.x, z: it.z, rot: it.rot || 0, w: it.w, d: it.d, h: it.h, level: it.level || 0, ground: Z.isOutside(m, it) ? 1 : 0 })), models: st.models || [] };
    },   // réécrit la mémoire courte sans les modèles de la bibliothèque (NOMAD-2026-014)
    _topView: id => !!topViews.get(id), _cam: () => cam, _redraw: () => { dirty3 = true; draw3D(); },
    state: () => st, _model: () => model, _sunScene: () => sunScene(), _vent: () => ventResult(), _mezzFrame: () => mezzFrame()
  };
})();
