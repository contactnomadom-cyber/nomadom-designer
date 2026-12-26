// ---------------------------------------------------------
// catalogue.js — Modèles de la vitrine tirés des projets enregistrés (NOMAD-2026-014).
// Image : la vitrine d'une boutique garnie depuis les étagères de l'atelier. L'atelier choisit
// ses projets ; ce module n'en garde que ce qu'un visiteur peut voir : la forme du dôme, ses
// ouvertures (indices de triangles), l'entrée, la couleur, les meubles. Aucune donnée de
// fabrication n'en sort (ADR-0004).
// Module pur, sans DOM : utilisé dans l'atelier (onglet Vitrine) ET dans la vitrine ; testé sous Node
// (tests/node/client-catalogue.test.js).
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const KIND = 'nomadom-catalogue', VERSION = 1, MAX_MODELS = 30, MAX_ITEMS = 80;
  const ENTRIES = ['aplomb', 'sas', 'zip'];
  const ITEM_TYPES = ['lit1', 'lit2', 'lit2xl', 'canape', 'tableR', 'table', 'chaise', 'poele', 'plan', 'evier', 'frigo', 'cuisson', 'douche', 'wc', 'lavabo',
    'escalier', 'echelle', 'rect', 'rond', 'objet', 'chevet', 'fauteuil', 'tablebasse', 'tapis', 'penderie', 'etagere', 'rangement', 'cloison'];
  const ITEM_LABELS = { lit1: 'Lit 1 place', lit2: 'Lit 2 places', lit2xl: 'Lit 160 × 200', canape: 'Canapé', tableR: 'Table ronde', table: 'Table', chaise: 'Chaise',
    poele: 'Poêle à bois', plan: 'Plan de travail', evier: 'Évier', frigo: 'Frigo', cuisson: 'Cuisson', douche: 'Douche', wc: 'WC sec', lavabo: 'Lavabo',
    escalier: 'Escalier', echelle: 'Échelle de meunier', rect: 'Meuble', rond: 'Meuble rond', objet: 'Objet de décor',
    chevet: 'Chevet', fauteuil: 'Fauteuil', tablebasse: 'Table basse', tapis: 'Tapis', penderie: 'Penderie', etagere: 'Étagère', rangement: 'Rangement', cloison: 'Cloison' };
  // modèles 3D (.glb) des objets de décor : base64 d'un fichier glTF binaire (commence par « glTF » = « Z2xURg »)
  const GLB64 = /^Z2xURg[A-Za-z0-9+/]*={0,2}$/;
  const assetId = v => String(v || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40);

  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, lo, hi, def) => { const x = Number(v); return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def; };
  const r4 = x => Math.round(x * 1e4) / 1e4;
  // texte publié : une ligne, sans balises ; refused = filtre des mots réservés à l'atelier (fourni par l'atelier, ADR-0004)
  let refused = null;
  function cleanText(s, max) {
    const t = String(s == null ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 80);
    return refused && refused.test(t) ? '' : t;
  }
  const emptyCatalogue = () => ({ kind: KIND, version: VERSION, models: [] });
  // catalogue sans les modèles 3D (contrôle des textes : le base64 d'un .glb n'est pas du texte)
  const textOnly = c => Object.assign({}, c, { assets: undefined, scenes: undefined });

  // Rendu 3D de l'atelier (NOMAD-2026-015) : triangles colorés du Design, sans aucune donnée de fabrication.
  // Un sommet = 13 octets : position (entiers de 2 mm), normale, couleur, matière (+ coupe). Compressé par le navigateur.
  const Q = 500, B64 = /^[A-Za-z0-9+/]*={0,2}$/, MAX_VERTS = 600000;
  function packScene(draws) {
    const N = draws.reduce((a, d) => a + d.data.length / 13, 0);
    const pos = new Int16Array(N * 3), nor = new Int8Array(N * 3), col = new Uint8Array(N * 3), mat = new Uint8Array(N);
    const cl = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
    let i = 0;
    draws.forEach(d => { for (let o = 0; o < d.data.length; o += 13, i++) { const v = d.data;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = cl(v[o + k] * Q, -32767, 32767); nor[i * 3 + k] = cl(v[o + 3 + k] * 127, -127, 127); col[i * 3 + k] = cl(v[o + 6 + k] * 255, 0, 255); }
      mat[i] = cl(v[o + 9], 0, 120) * 2 + (v[o + 10] > 0.5 ? 1 : 0); } });
    const bytes = new Uint8Array(N * 13);
    bytes.set(new Uint8Array(pos.buffer), 0); bytes.set(new Uint8Array(nor.buffer), N * 6); bytes.set(col, N * 9); bytes.set(mat, N * 12);
    return { draws: draws.map(d => ({ n: d.data.length / 13, alpha: +d.alpha || 1, shadow: d.shadow !== false })), bytes };
  }
  function unpackScene(meta, bytes) {
    const N = meta.draws.reduce((a, d) => a + d.n, 0);
    if (!bytes || bytes.length !== N * 13) return null;
    const buf = bytes.slice().buffer, pos = new Int16Array(buf, 0, N * 3), nor = new Int8Array(buf, N * 6, N * 3), col = new Uint8Array(buf, N * 9, N * 3), mat = new Uint8Array(buf, N * 12, N);
    let i = 0;
    const draws = meta.draws.map(d => { const f = new Float32Array(d.n * 13);
      for (let j = 0; j < d.n; j++, i++) { const o = j * 13;
        for (let k = 0; k < 3; k++) { f[o + k] = pos[i * 3 + k] / Q; f[o + 3 + k] = nor[i * 3 + k] / 127; f[o + 6 + k] = col[i * 3 + k] / 255; }
        f[o + 9] = mat[i] >> 1; f[o + 10] = mat[i] & 1; }
      return { data: f, alpha: d.alpha, shadow: d.shadow }; });
    return draws;
  }
  // description d'une scène reçue : nombres bornés, objets .glb dont le modèle existe
  function cleanScene(x, assets) {
    if (!isObj(x) || typeof x.data !== 'string' || !B64.test(x.data) || !Array.isArray(x.draws) || !x.draws.length || x.draws.length > 12) return null;
    const draws = x.draws.map(d => ({ n: Math.round(num(isObj(d) ? d.n : 0, 0, MAX_VERTS, 0)), alpha: num(isObj(d) ? d.alpha : 1, 0.05, 1, 1), shadow: !(isObj(d) && d.shadow === false) }));
    if (x.draws.reduce((a, d) => a + (isObj(d) && Number.isFinite(+d.n) ? +d.n : Infinity), 0) > MAX_VERTS) return null;
    const glb = (Array.isArray(x.glb) ? x.glb : []).filter(it => isObj(it) && assets[assetId(it.model)]).slice(0, MAX_ITEMS).map(it => ({ model: assetId(it.model),
      x: num(it.x, -40, 40, 0), z: num(it.z, -40, 40, 0), rot: num(it.rot, -3600, 3600, 0), w: num(it.w, 0.05, 20, 1), d: num(it.d, 0.05, 20, 1), h: num(it.h, 0.02, 12, 1), level: it.level > 0 ? 1 : 0, ground: it.ground ? 1 : 0 }));
    return { radius: num(x.radius, 0.5, 20, 2.5), height: num(x.height, 0.3, 20, 2.5), mezzH: num(x.mezzH, 0, 6, 0), groundY: num(x.groundY, -3, 0, 0), yaw: num(x.yaw, -10, 10, 0),
      cover: x.cover === 'liege' ? 'liege' : 'toile', draws, glb, data: x.data };
  }

  // rotation dans le plan (x, z), même sens que les éléments du Design (angle de atan2(z, x))
  const turn = (x, z, phi) => [x * Math.cos(phi) - z * Math.sin(phi), x * Math.sin(phi) + z * Math.cos(phi)];

  // Réglages Base d'une photo de projet → paramètres du moteur de dôme
  function baseParams(fields) {
    const f = fields || {};
    return { detail: parseInt(f.paramDetail, 10) || 3, subdivMethod: String(f.paramMethod || 'Chords'), symmetry: String(f.paramSymmetry || ''),
      partial: String(f.paramPartial || '1/2'), alignTheBase: f.paramAlign === true || f.paramAlign === 'true' };
  }
  function generate(E, params, diameter) {
    const o = Object.assign({ base: 'Icosahedron', subdivClass: 'I', radius: diameter / 2 }, params);
    try { return { dome: E.generateDome(o), params }; }
    catch (e) { if (e && e.code === 'ALIGN_FLIP') { const p = Object.assign({}, params, { alignTheBase: false }); return { dome: E.generateDome(Object.assign(o, p)), params: p, flipped: true }; } throw e; }
  }

  // Projet enregistré → modèle de vitrine.
  // entry = { id, name, snap } (carnet de l'onglet Projet) ; opts = { name, description, color } (réglés dans l'onglet Vitrine)
  // libs = { DomeEngine, Ouvertures } ; renvoie { ok, model, notes[] } ou { ok:false, errors[] }
  function fromProject(entry, opts, libs) {
    const o = opts || {}, notes = [], snap = entry && entry.snap;
    if (!snap || !isObj(snap.fields)) return { ok: false, errors: ['projet illisible'] };
    const E = libs.DomeEngine, O = libs.Ouvertures; refused = libs.reserved || null;
    const diameter = num(parseFloat(snap.fields.paramDiameter), 1, 30, 5);
    let g; try { g = generate(E, baseParams(snap.fields), diameter); } catch (e) { return { ok: false, errors: ['géométrie impossible : ' + (e && e.message || e)] }; }
    const dome = g.dome, P = dome.pointById;
    if (g.flipped) notes.push('« Aligner la base » refusé pour cette coupe : dôme montré sans alignement');

    // ouvertures tracées dans Base : contour de barres (paires d'étiquettes de nœuds)
    const ap = isObj(snap.app) ? snap.app : {}, op = isObj(ap.openings) ? ap.openings : {};
    const labels = O.nodeLabels(dome), byLab = new Map([...labels].map(([id, l]) => [l, id])), S = O.strutIndex(dome);
    const keys = (Array.isArray(op.labels) ? op.labels : []).map(p => byLab.has(p[0]) && byLab.has(p[1]) ? O.edgeKey(byLab.get(p[0]), byLab.get(p[1])) : null).filter(k => k && S.has(k));
    const windows = new Set(); let entryKind = null, dir = null;
    if (keys.length) {
      const res = O.analyse(dome, keys);
      if (!res.ok) notes.push('ouvertures de Base non reprises : ' + res.errors.join(' ; '));
      else res.openings.forEach(x => {
        if (x.closedByGround) {
          if (dir) { notes.push('une seule entrée montrée : l\'ouverture n° ' + x.n + ' reste fermée par la toile'); return; }
          const key = x.seuil.map(k => k.split('-').map(id => labels.get(+id)).sort().join('–')).sort().join(' ');
          const door = isObj(op.doors) && op.doors[key];
          entryKind = door ? (door.sas ? 'sas' : 'aplomb') : 'zip';
          if (!door) notes.push('ouverture n° ' + x.n + ' sans porte : montrée en ouverture zippée');
          let sx = 0, sz = 0; x.seuil.forEach(k => k.split('-').forEach(id => { const p = P.get(+id); sx += p.x; sz += p.z; }));
          dir = [sx, sz];
          if (x.faces.length > 1) notes.push('entrée de ' + x.faces.length + ' triangles : la vitrine la dessine avec son modèle d\'entrée');
        } else x.faces.forEach(i => windows.add(i));
      });
    }

    // Design : ouvertures sur le bord (porte, fenêtre, baie) et meubles
    const ds = isObj(snap.design) ? snap.design : null;
    const sel = new Set(); dome.lines.forEach(l => { if (l.selvage) l.pointIds.forEach(id => sel.add(id)); });
    const base = [...sel].map(id => P.get(id)).sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
    const edgeFace = i => { const A = base[i], B = base[(i + 1) % base.length]; return dome.faces.findIndex(f => f.pointIds.includes(A._id) && f.pointIds.includes(B._id)); };
    if (ds && Array.isArray(ds.openings) && base.length) ds.openings.forEach(d => {
      if (!isObj(d)) return; const i = ((Math.round(Number(d.edge) || 0) % base.length) + base.length) % base.length, fi = edgeFace(i);
      if (d.type === 'porte' || (d.type === 'baie' && !dir)) {
        if (dir) { notes.push('porte du Design non montrée : l\'entrée vient de Base'); return; }
        const A = base[i], B = base[(i + 1) % base.length]; dir = [(A.x + B.x) / 2, (A.z + B.z) / 2]; entryKind = 'aplomb';
      } else if (fi >= 0) windows.add(fi);
    });
    const phi = dir && Math.hypot(dir[0], dir[1]) > 1e-9 ? Math.PI / 2 - Math.atan2(dir[1], dir[0]) : 0;   // l'entrée regarde +z
    // meubles et objets de décor du Design : zone intérieur / extérieur (bibliothèque de décor), modèle 3D .glb repris tel quel
    const items = [], assets = {}, rb = base.length ? Math.max(...base.map(p => Math.hypot(p.x, p.z))) : diameter / 2;
    const glbs = ds && Array.isArray(ds.models) ? ds.models.filter(m => isObj(m) && typeof m.data === 'string') : [];
    if (ds && Array.isArray(ds.items)) ds.items.forEach(it => {
      if (!isObj(it)) return;
      const g = it.model ? glbs.find(m => m.id === it.model) : null, type = it.model ? 'objet' : it.type;
      if (!ITEM_TYPES.includes(type)) return;
      const label = cleanText(it.name, 40) || ITEM_LABELS[type];
      if ((it.level || 0) > 0) { notes.push('« ' + label + ' » (mezzanine) non montré'); return; }
      if (items.length >= MAX_ITEMS) return;
      const x0 = num(it.x, -40, 40, 0), z0 = num(it.z, -40, 40, 0), [x, z] = turn(x0, z0, phi);
      const zone = it.zone === 'ext' || it.zone === 'int' ? it.zone : Math.hypot(x0, z0) > rb ? 'ext' : 'int';
      const o = { type, label, zone, x: r4(x), z: r4(z), rot: r4(num(it.rot, -3600, 3600, 0) + phi * 180 / Math.PI),
        w: r4(num(it.w, 0.05, 20, 1)), d: r4(num(it.d, 0.05, 20, 1)), h: r4(num(it.h, 0.02, 12, 0.8)) };
      if (it.model) {
        if (g && GLB64.test(g.data)) { const a = assetId(g.id); assets[a] = g.data; o.asset = a; }
        else notes.push('« ' + label + ' » : modèle 3D absent du projet, montré en volume simple');
      }
      items.push(o);
    });
    const name = cleanText(o.name || entry.name, 60), description = cleanText(o.description, 160);
    if ((o.name || entry.name) && !name) notes.push('nom refusé (mot réservé à l\'atelier) : renommer le modèle');
    if (o.description && !description) notes.push('description refusée (mot réservé à l\'atelier)');
    const model = { id: String(entry.id).replace(/[^a-z0-9]/gi, '').slice(0, 24) || 'm', name: name || 'Modèle', description, color: o.color ? String(o.color).slice(0, 20) : null,
      frequency: g.params.detail + 'V', params: g.params, diameter: Math.round(diameter * 100) / 100, phi: r4(phi), windows: [...windows].sort((a, b) => a - b),
      entry: entryKind, items, faceCount: dome.faces.length };
    refused = null;
    return { ok: true, model, notes, assets };
  }

  // Contrôle d'un catalogue reçu (vitrine) : tout ce qui est douteux est écarté, rien n'est exécuté.
  function validate(c) {
    if (!isObj(c) || c.kind !== KIND || c.version !== VERSION || !Array.isArray(c.models)) return emptyCatalogue();
    const models = [], assets = {};
    if (isObj(c.assets)) Object.keys(c.assets).slice(0, 200).forEach(k => { const a = assetId(k), v = c.assets[k]; if (a && typeof v === 'string' && GLB64.test(v)) assets[a] = v; });
    c.models.slice(0, MAX_MODELS).forEach(m => {
      if (!isObj(m) || !isObj(m.params)) return;
      const p = { detail: Math.round(num(m.params.detail, 1, 8, 3)), subdivMethod: String(m.params.subdivMethod || 'Chords').slice(0, 20), symmetry: String(m.params.symmetry || '').slice(0, 20),
        partial: String(m.params.partial || '1/2').slice(0, 8), alignTheBase: m.params.alignTheBase === true };
      const fc = Math.round(num(m.faceCount, 1, 5000, 5000));
      models.push({ id: String(m.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 24) || 'm' + models.length, name: cleanText(m.name, 60) || 'Modèle', description: cleanText(m.description, 160),
        color: m.color ? String(m.color).replace(/[^a-z0-9-]/gi, '').slice(0, 20) : null, frequency: p.detail + 'V', params: p, diameter: num(m.diameter, 1, 30, 5), phi: num(m.phi, -7, 7, 0),
        windows: (Array.isArray(m.windows) ? m.windows : []).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < fc).slice(0, 400),
        entry: ENTRIES.includes(m.entry) ? m.entry : null, faceCount: fc,
        items: (Array.isArray(m.items) ? m.items : []).filter(it => isObj(it) && ITEM_TYPES.includes(it.type)).slice(0, MAX_ITEMS).map(it => Object.assign({ type: it.type,
          label: cleanText(it.label, 40) || ITEM_LABELS[it.type], zone: it.zone === 'ext' ? 'ext' : 'int', x: num(it.x, -40, 40, 0), z: num(it.z, -40, 40, 0), rot: num(it.rot, -3600, 3600, 0),
          w: num(it.w, 0.05, 20, 1), d: num(it.d, 0.05, 20, 1), h: num(it.h, 0.02, 12, 0.8) }, assets[assetId(it.asset)] ? { asset: assetId(it.asset) } : {})) });
    });
    const scenes = {};
    if (isObj(c.scenes)) models.forEach(m => { const sc = cleanScene(c.scenes[m.id], assets); if (sc) scenes[m.id] = sc; });
    return { kind: KIND, version: VERSION, models, assets, scenes };
  }

  // tourne un dôme fraîchement calculé (l'entrée du modèle face à la caméra) ; les indices de triangles ne changent pas
  function turnDome(dome, phi) {
    if (!phi) return dome;
    const done = new Set();
    const move = p => { if (!p || done.has(p)) return; done.add(p); const [x, z] = turn(p.x, p.z, phi); p.x = x; p.z = z; };
    dome.points.forEach(move); if (dome.pointById) dome.pointById.forEach(move);
    return dome;
  }

  // Fichier de la vitrine : page HTML de la vitrine + modules + catalogue (marqueurs {{MODULE:id}})
  function assemble(shell, getModule, catalogue) {
    return String(shell).replace(/\{\{MODULE:([a-z0-9-]+)\}\}/g, (_, id) => {
      if (id === 'catalogue-data') return JSON.stringify(catalogue || emptyCatalogue()).replace(/</g, '\\u003c');
      const code = getModule(id); if (typeof code !== 'string') throw new Error('module absent : ' + id);
      return code;
    });
  }

  const Catalogue = { KIND, VERSION, GLB64, textOnly, packScene, unpackScene, cleanScene, assetId, ITEM_TYPES, ITEM_LABELS, cleanText, emptyCatalogue, baseParams, fromProject, validate, turnDome, turn, assemble };
  if (typeof module !== 'undefined' && module.exports) module.exports = Catalogue;
  else global.Catalogue = Catalogue;
})(typeof window !== 'undefined' ? window : globalThis);
