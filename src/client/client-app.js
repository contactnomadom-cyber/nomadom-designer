// ---------------------------------------------------------
// client-app.js — Vitrine publique (ADR-0004, fiches NOMAD-2026-009 et 010)
// Parcours en 5 étapes : Taille, Ouvertures, Entrée, Finition, Devis.
// Le visiteur compose son dôme en 3D, voit un prix estimatif (grille tarifs.js)
// et envoie sa demande de devis par e-mail, avec un lien qui rouvre sa configuration.
// Aucune donnée de fabrication : ni longueurs de montants, ni patrons, ni angles.
// Dépend de DomeEngine (géométrie), Status (statuts), Tarifs et Prix (prix).
// Logique pure testée sous Node (tests/node/t_client_vault.test.js, client-prix.test.js).
// ---------------------------------------------------------
(function (global) {
  'use strict';

  // adresse de la demande de devis (un seul endroit à changer pour passer à une page du site)
  const QUOTE_EMAIL = 'contact.nomadom@gmail.com';
  const PRODUCT = 'dome-geodesique';
  const PRODUCT_LABEL = 'Dôme géodésique Nomad\'Om';
  const STEPS = ['Usage', 'Taille', 'Ouvertures', 'Entrée', 'Finition', 'Montage', 'Devis'];
  const S = { usage: 0, taille: 1, ouvertures: 2, entree: 3, finition: 4, montage: 5, devis: 6 };
  // usage du dôme (NOMAD-2026-013) : propose une taille et un aménagement, que le visiteur peut changer ensuite
  const PURPOSES = [
    { id: 'hebergement', label: 'Hébergement', detail: 'Glamping, chambre d\'hôtes', usage: 'suite', frequency: '3V', diameter: 6.0 },
    { id: 'habitat', label: 'Habitation', detail: 'Pour y vivre toute l\'année', usage: 'sejour', frequency: '4V', diameter: 7.0 },
    { id: 'bureau', label: 'Bureau ou atelier', detail: 'Pour travailler, créer', usage: 'bureau', frequency: '3V', diameter: 4.5 },
    { id: 'bienetre', label: 'Bien-être', detail: 'Yoga, massages, méditation', usage: 'yoga', frequency: '3V', diameter: 5.5 },
    { id: 'salle', label: 'Salle', detail: 'Ateliers, réunions, fêtes', usage: 'vide', frequency: '4V', diameter: 8.0 },
    { id: 'nsp', label: 'Je ne sais pas encore', detail: 'Je veux tout regarder', usage: 'sejour', frequency: null, diameter: null }
  ];
  // aménagement : pour se projeter, non compris dans le prix (NOMAD-2026-011)
  const USAGES = [
    { id: 'suite', label: 'Suite', detail: 'Lit, salle d\'eau, kitchenette' },
    { id: 'sejour', label: 'Séjour', detail: 'Canapé, table, poêle à bois' },
    { id: 'chambre', label: 'Chambre', detail: 'Lit double, chevets' },
    { id: 'bureau', label: 'Bureau', detail: 'Table de travail, bibliothèque' },
    { id: 'yoga', label: 'Bien-être', detail: 'Tapis, coussins, plantes' },
    { id: 'vide', label: 'Vide', detail: 'Plancher seul' }
  ];
  const OUTDOOR = [
    { id: 'terrasse', label: 'Terrasse en bois' }, { id: 'transats', label: 'Transats' }, { id: 'salon', label: 'Salon de jardin' },
    { id: 'brasero', label: 'Brasero' }, { id: 'jardinieres', label: 'Jardinières' }
  ];
  // petits dessins (SVG) des entrées et des usages
  const svg = b => '<svg viewBox="0 0 64 44" aria-hidden="true">' + b + '</svg>';
  const DOME = '<path d="M6 40 A26 26 0 0 1 58 40" fill="#f1e6d3" stroke="#2b2219" stroke-width="1.6"/>';
  const ENTRY_ICONS = {
    aplomb: svg(DOME + '<rect x="24" y="17" width="16" height="23" fill="#e9dcc6" stroke="#2b2219" stroke-width="1.6"/><rect x="28" y="21" width="8" height="19" fill="#c08a55"/>'),
    sas: svg(DOME + '<path d="M22 40 V24 A10 10 0 0 1 42 24 V40" fill="#e9dcc6" stroke="#2b2219" stroke-width="1.6"/><rect x="28" y="25" width="8" height="15" fill="#c08a55"/>'),
    zip: svg(DOME + '<path d="M20 40 L32 17 L44 40 Z" fill="#d9c7a6" stroke="#2b2219" stroke-width="1.6"/><path d="M32 18 V40" stroke="#2b2219" stroke-width="1.2" stroke-dasharray="2 1.5"/>')
  };
  const ico = d => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const PURPOSE_ICONS = {
    hebergement: ico('<path d="M3 18h18M5 18V9l7-5 7 5v9M9 18v-5h6v5"/>'), habitat: ico('<path d="M4 11l8-6 8 6v8H4zM10 19v-5h4v5"/>'),
    bureau: ico('<rect x="3" y="5" width="18" height="11" rx="1"/><path d="M8 20h8M12 16v4"/>'), bienetre: ico('<circle cx="12" cy="5" r="2"/><path d="M12 8v6M6 11l6 3 6-3M8 20l4-6 4 6"/>'),
    salle: ico('<circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><path d="M3 19c1-3 3-5 5-5s4 2 5 5M11 19c1-3 3-5 5-5s4 2 5 5"/>'), nsp: ico('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17h.01"/>')
  };
  const PVC_WARNING = 'Fenêtres en PVC cristal : option à valider en atelier. La pose d\'une fenêtre dans la toile n\'est pas encore mise au point en atelier ; le prix est indicatif.';

  // catalogue réglé par Nathan le 10/11/2026 : 3V de 3 à 6 m, 4V de 6 à 8 m, pas de 2V.
  // Seulement des coupes 🟢 dans status.js (4V Kruschke est 🟡 : non proposé).
  const CATALOGUE = [
    { id: '3V', label: '3V — Kruschke 7/12', params: { detail: 3, subdivMethod: 'Kruschke', partial: '7/12', symmetry: 'Pentad' },
      minD: 3.0, maxD: 6.0, defaultD: 5.0 },
    { id: '4V', label: '4V — Chords 1/2', params: { detail: 4, subdivMethod: 'Chords', partial: '1/2', symmetry: 'Pentad' },
      minD: 6.0, maxD: 8.0, defaultD: 7.0 }
  ];
  const STEP = 0.1;   // pas du diamètre (m)

  // modèles de l'atelier (onglet Vitrine, NOMAD-2026-014) : catalogue validé par catalogue.js
  let MODELS = [];
  let ASSETS = {}, SCENES = {};
  function setCatalogue(c) { const v = global.Catalogue ? global.Catalogue.validate(c) : { models: [], assets: {} }; MODELS = v.models; ASSETS = v.assets || {}; SCENES = v.scenes || {}; return MODELS; }

  // Rendu de l'atelier (NOMAD-2026-015) : le modèle est montré tel que l'onglet Design le dessine (Kumiko, mezzanine,
  // plancher, portes, ouvertures, meubles), avec le même moteur 3D ; seule la couleur de la toile peut changer
  function makeAtelier(canvas) {
    const E = global.Design3DThree, C = global.Catalogue;
    if (!E || !C || !canvas || !global.DecompressionStream) return null;
    let eng = null; try { eng = E.create(canvas); } catch (e) { eng = null; }
    if (!eng) return null;
    const cache = new Map();
    let cur = null, sc = null, draws = null, tint = null, night = false, mode = 'ext', cam = null, shown = 0, token = 0;
    const b64 = t => { const b = global.atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
    function decode(id) {
      if (!cache.has(id)) cache.set(id, new global.Response(new global.Blob([b64(SCENES[id].data)]).stream().pipeThrough(new global.DecompressionStream('gzip')))
        .arrayBuffer().then(buf => C.unpackScene(SCENES[id], new Uint8Array(buf))));
      return cache.get(id);
    }
    // le panneau couvre la droite de l'écran (ordinateur) : le dôme est centré dans la partie visible
    const frame = () => { if (!cam || !draws) return;
      const h = canvas.getBoundingClientRect().height || 1, inset = global.innerWidth > 820 ? 442 : 0, off = inset / 2 * 2 * cam.dist * Math.tan(20 * Math.PI / 180) / h;
      eng.render(Object.assign({}, cam, { target: [cam.target[0] + Math.cos(cam.yaw) * off, cam.target[1], cam.target[2] - Math.sin(cam.yaw) * off] }), mode !== 'ext'); };
    const glbData = id => ASSETS[id];
    function put() { if (!draws) return; eng.show({ draws, cover: sc.cover, glb: sc.glb, radius: sc.radius, height: sc.height, mezzH: sc.mezzH, groundY: sc.groundY }, glbData, { ambiance: night ? 'nuit' : 'jour', tint }, frame); shown++; frame(); }
    function aim() {
      const R = sc.radius, H = sc.height, yaw = cam ? cam.yaw : sc.yaw;
      cam = mode === 'int' ? { yaw, pitch: 0.55, dist: R * 3, target: [0, H * 0.3, 0] }
        : mode === 'coupe' ? { yaw, pitch: 0.22, dist: R * 3.1, target: [0, H * 0.4, 0] }
        : { yaw, pitch: 0.3, dist: R * 3.4, target: [0, H * 0.4, 0] };
    }
    // glisser = tourner, molette ou pincement = zoom
    let drag = null; const pts = new Map();
    canvas.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); drag = null; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !cam) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d1 = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        if (drag && drag.pinch) cam.dist = Math.max(1.5, Math.min(40, cam.dist * drag.pinch / d1)); drag = { pinch: d1 }; frame(); return; }
      cam.yaw -= (e.clientX - prev[0]) * 0.008; cam.pitch = Math.max(0.03, Math.min(1.5, cam.pitch + (e.clientY - prev[1]) * 0.008)); frame(); });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2 && drag && drag.pinch) drag = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { if (!cam) return; e.preventDefault(); cam.dist = Math.max(1.5, Math.min(40, cam.dist * (e.deltaY < 0 ? 0.92 : 1.08))); frame(); }, { passive: false });
    global.addEventListener('resize', frame);
    return {
      has: id => !!(id && SCENES[id]),
      show(id, hex) {
        const t = hex ? [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) : null, tintKey = String(t);
        if (id === cur && tintKey === String(tint)) { frame(); return; }
        tint = t;
        if (id === cur && draws) { put(); return; }
        cur = id; sc = SCENES[id]; draws = null; cam = null; const my = ++token;
        decode(id).then(d => { if (my !== token || !d) return; draws = d; aim(); put(); });
      },
      hide() { cur = null; draws = null; token++; },
      setMode(m) { mode = m; if (sc) { aim(); frame(); } },
      setNight(on) { night = !!on; put(); },
      zoomBy(k) { if (cam) { cam.dist = Math.max(1.5, Math.min(40, cam.dist * k)); frame(); } },
      info: () => ({ model: cur, ready: !!draws, verts: draws ? draws.reduce((a, d) => a + d.data.length / 13, 0) : 0, shown, mode, night, tint, yaw: cam ? cam.yaw : null, glb: sc ? sc.glb.length : 0 })
    };
  }
  const findModel = id => MODELS.find(m => m.id === id) || null;
  // un modèle est « au catalogue » si sa forme et sa taille sont celles d'un dôme vendu (sinon : sur devis, à valider en atelier)
  function catalogueOf(m, D) {
    return CATALOGUE.find(c => c.id === m.frequency && c.params.subdivMethod === m.params.subdivMethod && c.params.partial === m.params.partial &&
      c.params.symmetry === m.params.symmetry && !!c.params.alignTheBase === !!m.params.alignTheBase && D >= c.minD - 1e-9 && D <= c.maxD + 1e-9) || null;
  }

  function model(id) {
    const m = CATALOGUE.find(c => c.id === id);
    if (!m) throw new Error('Fréquence hors catalogue : ' + id);
    return m;
  }

  // ramène un diamètre dans la plage du modèle, au pas de 10 cm
  function clampDiameter(id, D) {
    const m = model(id), v = Number(D);
    if (D === null || D === undefined || D === '' || !isFinite(v)) return m.defaultD;
    const r = Math.round(Math.min(m.maxD, Math.max(m.minD, v)) / STEP) * STEP;
    return Math.round(r * 100) / 100;
  }

  // configuration complète d'un dôme de la vitrine ; extra = { windows, entry, color, usage, outdoor, purpose, build }
  // ordre de pose des fenêtres du bouton « + » : à mi-hauteur, regroupées d'un côté de l'entrée, jamais autour de la porte
  function windowOrder(dome) {
    const ys = dome.points.map(p => p.y), y0 = Math.min(...ys), y1 = Math.max(...ys), P = dome.pointById;
    const sel = dome.lines.filter(l => l.selvage), selSet = new Set(sel.map(l => l.pointIds.slice().sort().join('-')));
    let entry = -1, best = -9;
    dome.faces.forEach((f, i) => { for (let k = 0; k < 3; k++) { const a = f.pointIds[k], b = f.pointIds[(k + 1) % 3];
      if (selSet.has([a, b].sort().join('-'))) { const z = (P.get(a).z + P.get(b).z) / 2, r = Math.hypot((P.get(a).x + P.get(b).x) / 2, z); if (z / r > best) { best = z / r; entry = i; } } } });
    const near = new Set(dome.faces[entry].pointIds);
    const list = [];
    dome.faces.forEach((f, i) => { if (f.pointIds.some(id => near.has(id))) return;
      const c = f.pointIds.map(id => P.get(id)).reduce((s, p) => [s[0] + p.x / 3, s[1] + p.y / 3, s[2] + p.z / 3], [0, 0, 0]);
      const h = (c[1] - y0) / (y1 - y0); if (h < 0.12 || h > 0.62) return;
      const az = Math.atan2(c[0], c[2]), d = Math.abs(Math.atan2(Math.sin(az - 0.8), Math.cos(az - 0.8)));
      list.push([d + h * 0.6, i]); });
    return list.sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }

  // fenêtres ouvrantes : parmi les fenêtres seulement (les autres sont des châssis fixes)
  // finition intérieure (NOMAD-2026-019) : identifiant connu de CoverLayers, sinon aucune
  const FINISH_IDS = () => (global.CoverLayers ? global.CoverLayers.FINISHES.map(f => f.id) : []);
  function finishOf(x) { return FINISH_IDS().includes(x.finish) && x.finish !== 'aucune' ? x.finish : null; }
  function openersOf(x, ok) { const w = new Set(x.windows || []); return [...new Set(x.openers || [])].filter(i => w.has(i) && ok(i)).sort((a, b) => a - b); }
  function configFor(id, D, extra) {
    const x = extra || {}, mm = x.model ? findModel(x.model) : null;
    if (mm) {
      const v = Number(D), Dm = D === null || D === undefined || D === '' || !isFinite(v) ? mm.diameter : Math.round(Math.min(12, Math.max(2, v)) * 100) / 100;
      const nF = mm.faceCount;
      return { product: PRODUCT, frequency: mm.frequency, method: mm.params.subdivMethod, partial: mm.params.partial, symmetry: mm.params.symmetry, diameter: Dm,
        windows: (x.windows || []).filter(i => i < nF).slice().sort((a, b) => a - b), openers: openersOf(x, i => i < nF), finish: finishOf(x), entry: x.entry || null, color: x.color || null,
        usage: x.usage === 'modele' && mm.items.some(it => it.zone !== 'ext') ? 'modele' : USAGES.some(u => u.id === x.usage) ? x.usage : null,
        outdoor: OUTDOOR.map(o => o.id).filter(id => (x.outdoor || []).includes(id)),
        purpose: PURPOSES.some(u => u.id === x.purpose) ? x.purpose : null, build: x.build || null,
        model: mm.id, modelName: mm.name, params: mm.params, phi: mm.phi, offCatalogue: !catalogueOf(mm, Dm), layoutScale: Dm / mm.diameter };
    }
    const m = model(id);
    return { product: PRODUCT, frequency: m.id, method: m.params.subdivMethod, partial: m.params.partial,
      symmetry: m.params.symmetry, diameter: clampDiameter(id, D),
      windows: (x.windows || []).slice().sort((a, b) => a - b), openers: openersOf(x, () => true), finish: finishOf(x), entry: x.entry || null, color: x.color || null,
      usage: USAGES.some(u => u.id === x.usage) ? x.usage : null, outdoor: OUTDOOR.map(o => o.id).filter(id => (x.outdoor || []).includes(id)),
      purpose: PURPOSES.some(u => u.id === x.purpose) ? x.purpose : null, build: x.build || null };
  }

  function buildDome(cfg) {
    if (cfg.params) return global.Catalogue.turnDome(DomeEngine.generateDome(Object.assign({ base: 'Icosahedron', subdivClass: 'I', radius: cfg.diameter / 2 }, cfg.params)), cfg.phi);
    const m = model(cfg.frequency);
    return DomeEngine.generateDome(Object.assign({ radius: cfg.diameter / 2 }, m.params));
  }

  // cotes publiques (m, m²) : hauteur, diamètre au sol, surface au sol
  function publicSizes(dome) {
    const ys = dome.points.map(p => p.y), yMin = Math.min(...ys), yMax = Math.max(...ys);
    const base = dome.lines.filter(l => l.selvage).flatMap(l => l.pointIds.map(i => dome.pointById.get(i)));
    const rBase = base.length ? Math.max(...base.map(p => Math.hypot(p.x, p.z))) : 0;
    return { height: yMax - yMin, floorDiameter: 2 * rBase, floorArea: Math.PI * rBase * rBase, yMin };
  }

  function fmt(x, n) { return x.toFixed(n === undefined ? 2 : n).replace('.', ','); }

  // ---------------- lien de reprise : la configuration dans l'adresse ----------------
  // f = fréquence, d = diamètre, w = fenêtres (indices de faces en base 36, séparés par « . »), o = celles qui s'ouvrent, e = entrée, c = couleur,
  // u = aménagement intérieur, x = aménagement extérieur (identifiants séparés par « . »)
  function encodeConfig(cfg) {
    const p = ['f=' + cfg.frequency, 'd=' + cfg.diameter.toFixed(2)];
    if (cfg.windows && cfg.windows.length) p.push('w=' + cfg.windows.map(i => i.toString(36)).join('.'));
    if (cfg.openers && cfg.openers.length) p.push('o=' + cfg.openers.map(i => i.toString(36)).join('.'));
    if (cfg.finish) p.push('i=' + cfg.finish);
    if (cfg.entry) p.push('e=' + encodeURIComponent(cfg.entry));
    if (cfg.color) p.push('c=' + encodeURIComponent(cfg.color));
    if (cfg.usage) p.push('u=' + cfg.usage);
    if (cfg.outdoor && cfg.outdoor.length) p.push('x=' + cfg.outdoor.join('.'));
    if (cfg.purpose) p.push('p=' + cfg.purpose);
    if (cfg.build) p.push('b=' + encodeURIComponent(cfg.build));
    if (cfg.model) p.push('m=' + cfg.model);
    return p.join('&');
  }

  // lecture d'une adresse : tout ce qui est inconnu ou hors plage est ignoré.
  // faceCount(freq) donne le nombre de faces du dôme ; entries / colors = identifiants admis.
  function decodeConfig(search, opts) {
    const o = opts || {}, q = {};
    String(search || '').replace(/^\?/, '').split('&').filter(Boolean).forEach(kv => {
      const i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1);
      try { q[k] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { /* valeur illisible ignorée */ }
    });
    const mm = q.m ? findModel(q.m) : null;
    if (!mm && (!q.f || !CATALOGUE.some(c => c.id === q.f))) return null;
    const nFaces = mm ? mm.faceCount : o.faceCount ? o.faceCount(q.f) : Infinity;
    const windows = [...new Set((q.w || '').split('.').filter(s => /^[0-9a-z]+$/.test(s)).map(s => parseInt(s, 36)))]
      .filter(i => isFinite(i) && i >= 0 && i < nFaces);
    const openers = (q.o || '').split('.').filter(s => /^[0-9a-z]+$/.test(s)).map(s => parseInt(s, 36));
    const entry = o.entries && o.entries.includes(q.e) ? q.e : null;
    const color = o.colors && o.colors.includes(q.c) ? q.c : null;
    const build = o.builds && o.builds.includes(q.b) ? q.b : null;
    return configFor(q.f, q.d, { windows, openers, finish: q.i, entry, color, usage: q.u, outdoor: (q.x || '').split('.'), purpose: q.p, build, model: mm && mm.id });
  }

  // ---------------- lien « Demander un devis » ----------------
  // opts = { estimate, entryLabel, colorLabel, buildLabel, resumeUrl } (facultatif)
  function buildQuoteUrl(cfg, opts) {
    const o = opts || {};
    const params = 'produit=' + cfg.product + '&frequence=' + cfg.frequency + '&methode=' + cfg.method +
      '&coupe=' + cfg.partial + '&diametre=' + cfg.diameter.toFixed(2) + '&fenetres=' + (cfg.windows || []).length + ((cfg.openers || []).length ? '&ouvrantes=' + cfg.openers.length : '') +
      (cfg.entry ? '&entree=' + cfg.entry : '') + (cfg.color ? '&couleur=' + cfg.color : '') + (cfg.build ? '&montage=' + cfg.build : '');
    const subject = 'Demande de devis — ' + PRODUCT_LABEL + ' ' + cfg.frequency + ' Ø ' + fmt(cfg.diameter) + ' m';
    let body = 'Bonjour,\n\nJe souhaite recevoir un devis pour ce dôme :\n' +
      '- Produit : ' + PRODUCT_LABEL + (cfg.modelName ? '\n- Modèle : ' + cfg.modelName + (cfg.offCatalogue ? ' (hors catalogue : sur devis, à valider en atelier)' : '') : '') + '\n- Fréquence : ' + cfg.frequency + '\n- Méthode : ' + cfg.method + ' ' + cfg.partial +
      '\n- Diamètre : ' + fmt(cfg.diameter) + ' m' +
      '\n- Fenêtres PVC cristal : ' + (cfg.windows || []).length + ((cfg.openers || []).length ? ' (dont ' + cfg.openers.length + ' ouvrante' + (cfg.openers.length > 1 ? 's' : '') + ', les autres en châssis fixe)' : '') +
      (o.entryLabel ? '\n- Entrée : ' + o.entryLabel : '') + (cfg.finish && global.CoverLayers ? '\n- Finition intérieure : ' + global.CoverLayers.finishOf(cfg.finish).label : '') + (o.colorLabel ? '\n- Couleur de toile : ' + o.colorLabel : '') +
      (cfg.purpose ? '\n- Usage : ' + PURPOSES.find(u => u.id === cfg.purpose).label : '') + (o.buildLabel ? '\n- Montage : ' + o.buildLabel : '') +
      (cfg.usage ? '\n- Aménagement intérieur envisagé : ' + (cfg.usage === 'modele' ? 'celui du modèle' : USAGES.find(u => u.id === cfg.usage).label) : '') +
      (cfg.outdoor && cfg.outdoor.length ? '\n- Extérieur envisagé : ' + cfg.outdoor.map(id => OUTDOOR.find(o => o.id === id).label.toLowerCase()).join(', ') : '');
    if (o.estimate) {
      const e = o.estimate, eu = global.Prix ? global.Prix.euros : (x => Math.round(x) + ' €');
      body += '\n\nPrix estimatif affiché (' + e.affichage + ') : ' + (e.total > 0 ? (e.presentation === 'a-partir-de' ? 'à partir de ' + eu(e.total) : eu(e.total) + ' (de ' + eu(e.low) + ' à ' + eu(e.high) + ')') : 'à chiffrer') +
        (e.missing ? ' — ' + e.missing + ' poste(s) à chiffrer' : '');
    }
    body += '\n\nConfiguration : ' + params + (o.resumeUrl ? '\nRevoir ma configuration : ' + o.resumeUrl : '') + '\n\nMerci.\n';
    return 'mailto:' + QUOTE_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  // ---------------- rendu 3D (canvas 2D, sans Three.js) ----------------
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  function makeView(canvas) {
    const view = { yaw: 0.6, pitch: 0.32, zoom: 1, dome: null, sizes: null, windows: new Set(), color: '#ece4d0', onPick: null, drawn: [] };
    const ctx = canvas.getContext('2d');

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = global.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
      draw();
    }

    function draw() {
      if (!view.dome) return;
      const W = canvas.width, H = canvas.height, d = view.dome, s = view.sizes;
      ctx.clearRect(0, 0, W, H);
      const R = d.params.radius, cy = s.yMin + s.height / 2;
      const cyaw = Math.cos(view.yaw), syaw = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
      // espace caméra : rotation autour de l'axe vertical, puis inclinaison (pitch > 0 = vu d'au-dessus)
      const cam = (x, y, z) => { const x1 = x * cyaw - z * syaw, z1 = x * syaw + z * cyaw, y0 = y - cy;
        return [x1, y0 * cp + z1 * sp, z1 * cp - y0 * sp]; };
      const dist = 4.2 * R, f = Math.min(W, H) * 1.45 * view.zoom;
      const proj = c => { const k = f / (dist + c[2]); return [W / 2 + c[0] * k, H / 2 - c[1] * k]; };

      // sol : cercle au pied du dôme
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI, rr = R * 1.35;
        const q = proj(cam(rr * Math.cos(a), s.yMin, rr * Math.sin(a))); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.fillStyle = 'rgba(120,140,110,0.18)'; ctx.fill();

      // personnage de 1,75 m pour l'échelle, toujours à droite du dôme vu par le visiteur
      const drawPerson = () => {
        const px = R * 1.3 * cyaw, pz = -R * 1.3 * syaw;
        const feet = proj(cam(px, s.yMin, pz)), head = proj(cam(px, s.yMin + 1.75, pz));
        const hpx = feet[1] - head[1];
        ctx.strokeStyle = '#3d4a55'; ctx.lineWidth = Math.max(1.5, hpx * 0.06); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(head[0], head[1] + hpx * 0.07, hpx * 0.07, 0, 2 * Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(head[0], head[1] + hpx * 0.14); ctx.lineTo(feet[0], feet[1] - hpx * 0.45);
        ctx.lineTo(feet[0] - hpx * 0.1, feet[1]); ctx.moveTo(feet[0], feet[1] - hpx * 0.45); ctx.lineTo(feet[0] + hpx * 0.1, feet[1]);
        ctx.moveTo(head[0] - hpx * 0.14, head[1] + hpx * 0.42); ctx.lineTo(head[0], head[1] + hpx * 0.24); ctx.lineTo(head[0] + hpx * 0.14, head[1] + hpx * 0.42);
        ctx.stroke();
      };

      // faces ombrées, de la plus lointaine à la plus proche
      const P = new Map(); d.points.forEach(p => P.set(p._id, cam(p.x, p.y, p.z)));
      const light = [-0.35, 0.6, -0.72], cc = cam(0, 0, 0), base = hexRgb(view.color);
      const faces = d.faces.map((fc, idx) => {
        const c = fc.pointIds.map(i => P.get(i));
        const u = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], v = [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const m = [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3, (c[0][2] + c[1][2] + c[2][2]) / 3];
        const out = [m[0] - cc[0], m[1] - cc[1], m[2] - cc[2]];
        const ln = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / ln);
        if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map(x => -x);   // normale vers l'extérieur
        const toEye = [-m[0], -m[1], -dist - m[2]], front = n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] > 0;
        const lam = Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);   // lumière en haut à gauche, côté visiteur
        return { idx, q: c.map(proj), depth: m[2], lam, front };
      }).sort((a, b) => b.depth - a.depth);
      ctx.lineJoin = 'round'; const lw = Math.max(1, Math.min(W, H) / 520);
      faces.forEach(fc => {
        const q = fc.q, k = fc.front ? 0.55 + 0.45 * fc.lam : 0.42, win = view.windows.has(fc.idx);
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.lineTo(q[2][0], q[2][1]); ctx.closePath();
        ctx.fillStyle = win ? (fc.front ? 'rgba(160,200,225,0.42)' : 'rgba(120,150,170,0.30)')
          : 'rgb(' + base.map(x => Math.round(x * k)).join(',') + ')';
        ctx.fill(); ctx.lineWidth = win ? lw * 2.2 : lw;
        ctx.strokeStyle = win ? '#4f5b66' : fc.front ? '#7a5a36' : '#5b4630'; ctx.stroke();
      });
      view.drawn = faces;
      drawPerson();
    }

    // face sous le pointeur (la plus proche du visiteur), ou -1
    function pick(clientX, clientY) {
      const r = canvas.getBoundingClientRect(), sx = canvas.width / (r.width || 1), sy = canvas.height / (r.height || 1);
      const x = (clientX - r.left) * sx, y = (clientY - r.top) * sy;
      const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      for (let i = view.drawn.length - 1; i >= 0; i--) {
        const q = view.drawn[i].q, p = [x, y], s1 = side(q[0], q[1], p), s2 = side(q[1], q[2], p), s3 = side(q[2], q[0], p);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return view.drawn[i].idx;
      }
      return -1;
    }

    // rotation à la souris ou au doigt, zoom à la molette ; un clic sans glisser = choix d'un triangle
    let drag = null, start = null;
    canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; start = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return;
      view.yaw += (e.clientX - drag[0]) * 0.01; view.pitch = Math.max(-0.2, Math.min(1.3, view.pitch + (e.clientY - drag[1]) * 0.01));
      drag = [e.clientX, e.clientY]; draw(); });
    canvas.addEventListener('pointerup', e => {
      const click = start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5;
      drag = null; start = null;
      if (click && view.onPick) { const i = pick(e.clientX, e.clientY); if (i >= 0) view.onPick(i); }
    });
    canvas.addEventListener('pointercancel', () => { drag = null; start = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom = Math.max(0.6, Math.min(2.2, view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); draw(); }, { passive: false });
    if (global.addEventListener) global.addEventListener('resize', resize);

    view.set = (dome, sizes) => { view.dome = dome; view.sizes = sizes; draw(); };
    view.resize = resize; view.draw = draw; view.pick = pick;
    return view;
  }

  // ---------------- interface ----------------
  function init(doc) {
    const $ = id => doc.getElementById(id);
    const T = global.Tarifs, PX = global.Prix;
    const freq = $('freq'), dRange = $('diamRange'), dNum = $('diamNum');
    const want2d = /(?:^|[?&])vue=2d(?:&|$)/.test(String(global.location && global.location.search || ''));
    let view = null;
    if (!want2d && global.ClientScene && global.ClientScene.available()) { try { view = global.ClientScene.create($('view'), { labels: $('labels'),
      inset: () => (global.innerWidth <= 820 ? 0 : doc.body.classList.contains('intro') ? -$('intro').getBoundingClientRect().width * 0.8 : $('panel').getBoundingClientRect().width + 16) }); } catch (e) { view = null; } }
    if (view) { const ce = $('catalogue-data'); try { setCatalogue(ce ? JSON.parse(ce.textContent) : null); } catch (e) { setCatalogue(null); } view.setAssets(ASSETS); }
    const atelier = Object.keys(SCENES).length ? makeAtelier($('viewAtelier')) : null;
    const locked = () => !!(atelier && st.model && atelier.has(st.model));
    if (!view) {   // secours 2D ; une toile déjà prise par WebGL est remplacée par une neuve
      const old = $('view'), fresh = old.cloneNode(false); old.parentNode.replaceChild(fresh, old);
      view = makeView(fresh); doc.body.classList.add('flat'); }
    const catEl = $('catalogue-data');
    if (catEl) { try { setCatalogue(JSON.parse(catEl.textContent)); } catch (e) { setCatalogue(null); } }
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const faceCount = id => buildDome(configFor(id, model(id).defaultD)).faces.length;
    const pageUrl = () => String(global.location && global.location.href || '').split('#')[0].split('?')[0];

    freq.innerHTML = CATALOGUE.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join('');
    $('entryList').innerHTML = T.entrees.map((e, i) => '<label class="pic"><input type="radio" name="entry" value="' + esc(e.id) + '"' + (i ? '' : ' checked') +
      '>' + (ENTRY_ICONS[e.id] || '') + '<b>' + esc(e.label) + '</b><small>' + esc(e.detail || '') + '</small><em data-price="entry-' + esc(e.id) + '"></em></label>').join('');
    $('purposeList').innerHTML = PURPOSES.map(u => '<label class="opt tile"><input type="radio" name="purpose" value="' + u.id + '">' + (PURPOSE_ICONS[u.id] || '') +
      '<span><b>' + esc(u.label) + '</b><small>' + esc(u.detail) + '</small></span></label>').join('');
    $('buildList').innerHTML = (T.montage || []).map((m, i) => '<label class="opt"><input type="radio" name="build" value="' + esc(m.id) + '"' + (i ? '' : ' checked') +
      '><span><b>' + esc(m.label) + '</b><small>' + esc(m.detail || '') + '</small></span><em data-price="build-' + esc(m.id) + '"></em></label>').join('');
    const modelSub = m => m.frequency + ' · Ø ' + fmt(m.diameter) + ' m' + (m.description ? ' — ' + m.description : '');
    if (MODELS.length) {
      $('introModels').innerHTML = '<span>Nos modèles</span>' + MODELS.map(m => '<button type="button" class="mcard" data-model="' + m.id + '"><b>' + esc(m.name) + '</b><small>' + esc(modelSub(m)) + '</small></button>').join('');
      $('modelList').innerHTML = MODELS.map(m => '<label class="opt tile"><input type="radio" name="model" value="' + m.id + '"><span><b>' + esc(m.name) + '</b><small>' + esc(modelSub(m)) + '</small></span></label>').join('');
      $('introModels').hidden = false; $('modelBox').hidden = false;
    }
    const sizeChips = [];
    CATALOGUE.forEach(m => { for (let d = Math.ceil(m.minD); d <= m.maxD; d++) if (!sizeChips.some(c => c.d === d)) sizeChips.push({ f: m.id, d }); });
    $('sizeChips').innerHTML = sizeChips.map(c => '<button type="button" data-f="' + c.f + '" data-d="' + c.d + '">' + c.d + '<small>m</small></button>').join('');
    $('lineup').innerHTML = sizeChips.map(c => '<button type="button" data-f="' + c.f + '" data-d="' + c.d + '" aria-label="Dôme de ' + c.d + ' m">' +
      '<svg viewBox="0 0 60 34" style="width:' + (26 + c.d * 7) + 'px"><path d="M4 32 A26 26 0 0 1 56 32 Z" fill="#efe3cf" stroke="#2b2219" stroke-width="1.4"/>' +
      '<path d="M17 32 L24 15 L36 15 L43 32 M24 15 L30 5 L36 15 M10 26 L17 32 M50 26 L43 32" fill="none" stroke="#2b2219" stroke-width=".8"/><rect x="25" y="22" width="5" height="10" fill="#b08355"/></svg>' +
      '<small>' + c.d + ' m</small></button>').join('');
    $('colorList').innerHTML = T.couleurs.map((c, i) => '<label class="swatch" title="' + esc(c.label) + '"><input type="radio" name="color" value="' + esc(c.id) + '"' + (i ? '' : ' checked') +
      '><i style="background:' + esc(c.hex) + '"></i><span>' + esc(c.label) + '</span></label>').join('');
    $('winWarn').textContent = PVC_WARNING; $('quoteWarn').textContent = PVC_WARNING;
    $('usageList').innerHTML = USAGES.map((u, i) => '<label class="opt"><input type="radio" name="usage" value="' + u.id + '"' + (i ? '' : ' checked') +
      '><span><b>' + esc(u.label) + '</b><small>' + esc(u.detail) + '</small></span></label>').join('') +
      '<label class="opt" id="usageModel" hidden><input type="radio" name="usage" value="modele"><span><b>Celui du modèle</b><small>Meubles placés à l\'atelier</small></span></label>';
    $('outdoorList').innerHTML = OUTDOOR.map(o => '<label class="chk"><input type="checkbox" name="outdoor" value="' + o.id + '"><span>' + esc(o.label) + '</span></label>').join('');
    $('steps').innerHTML = STEPS.map((s, i) => '<li><button type="button" data-go="' + i + '" title="' + s + '"><b>' + (i + 1) + '</b><span>' + s + '</span></button></li>').join('');

    const st = { step: 0, freq: CATALOGUE[0].id, D: CATALOGUE[0].defaultD, windows: new Set(), openers: new Set(), winType: 'fixe', finish: 'aucune', entry: T.entrees[0] && T.entrees[0].id, color: T.couleurs[0] && T.couleurs[0].id,
      usage: 'sejour', outdoor: new Set(['terrasse', 'transats']), purpose: null, build: T.montage && T.montage[0] ? T.montage[0].id : null, model: null };
    const fromUrl = decodeConfig(global.location && global.location.search, { faceCount, entries: T.entrees.map(e => e.id), colors: T.couleurs.map(c => c.id), builds: (T.montage || []).map(m => m.id) });
    if (fromUrl) { st.freq = fromUrl.frequency; st.D = fromUrl.diameter; st.windows = new Set(fromUrl.windows); st.openers = new Set(fromUrl.openers || []); if (fromUrl.finish) st.finish = fromUrl.finish;
      if (fromUrl.entry) st.entry = fromUrl.entry; if (fromUrl.color) st.color = fromUrl.color;
      if (fromUrl.usage) st.usage = fromUrl.usage; st.outdoor = new Set(fromUrl.outdoor); st.purpose = fromUrl.purpose; if (fromUrl.build) st.build = fromUrl.build; st.model = fromUrl.model || null; }
    let domeKey = null;
    let current = null, dome = null;

    function setRange(id) {
      const m = CATALOGUE.find(c => c.id === id) || { minD: 2, maxD: 12 };
      [dRange, dNum].forEach(el => { el.min = m.minD; el.max = m.maxD; el.step = STEP; });
      $('diamHint').textContent = 'de ' + fmt(m.minD) + ' à ' + fmt(m.maxD) + ' m';
    }

    const price = v => v === null ? '<span class="tbd">à chiffrer</span>' : v === 0 ? 'compris' : PX.euros(v);

    function render() {
      const cfg = configFor(st.freq, st.D, { windows: [...st.windows], openers: [...st.openers], finish: st.finish, entry: st.entry, color: st.color, usage: st.usage, outdoor: [...st.outdoor], purpose: st.purpose, build: st.build, model: st.model });
      st.D = cfg.diameter; dRange.value = cfg.diameter; dNum.value = cfg.diameter.toFixed(2); freq.value = cfg.frequency;
      const dk = JSON.stringify([cfg.params || model(cfg.frequency).params, cfg.diameter, cfg.phi || 0]);
      if (!dome || dk !== domeKey) { dome = buildDome(cfg); domeKey = dk; }
      const mm = cfg.model ? findModel(cfg.model) : null;
      doc.querySelectorAll('input[name=model]').forEach(el => { el.checked = el.value === cfg.model; });
      $('usageModel').hidden = !(mm && mm.items.some(it => it.zone !== 'ext'));
      $('modelNote').hidden = $('modelWarn').hidden = !cfg.offCatalogue;
      $('modelTag').textContent = mm ? 'Modèle « ' + mm.name + ' »' : ''; $('modelTag').hidden = !mm;
      const sizes = publicSizes(dome), stt = Status.geometry(dome, cfg.method), est = PX.estimate(cfg, T, { floorDiameter: sizes.floorDiameter });
      current = cfg;
      $('bigD').innerHTML = '<i>Ø</i> ' + fmt(cfg.diameter);
      $('height').textContent = fmt(sizes.height) + ' m';
      $('floorD').textContent = fmt(sizes.floorDiameter) + ' m';
      $('floorA').textContent = fmt(sizes.floorArea, 1) + ' m²';
      $('status').textContent = Status.ICON[stt.level] + ' ' + Status.WORD[stt.level];
      $('summary').textContent = PRODUCT_LABEL + ' ' + cfg.frequency + ' · Ø ' + fmt(cfg.diameter) + ' m';
      const no = cfg.openers.length, nf = cfg.windows.length - no;
      $('winCount').textContent = cfg.windows.length ? cfg.windows.length + ' fenêtre' + (cfg.windows.length > 1 ? 's' : '') + ' sur ' + dome.faces.length + ' triangles' +
        ' · ' + nf + ' fixe' + (nf > 1 ? 's' : '') + ', ' + no + ' ouvrante' + (no > 1 ? 's' : '') : 'Aucune fenêtre';
      doc.querySelectorAll('input[name="winType"]').forEach(el => { el.checked = el.value === st.winType; });
      doc.querySelectorAll('input[name="finish"]').forEach(el => { el.checked = el.value === st.finish; });
      if ($('winOpenWarn')) $('winOpenWarn').hidden = !no;
      $('winWarn').hidden = !cfg.windows.length;
      T.entrees.forEach(e => { const el = doc.querySelector('[data-price="entry-' + e.id + '"]'); if (el) el.innerHTML = price(e.prix === undefined ? null : e.prix); });
      doc.querySelectorAll('input[name=entry]').forEach(el => { el.checked = el.value === st.entry; });
      doc.querySelectorAll('input[name=color]').forEach(el => { el.checked = el.value === st.color; });
      doc.querySelectorAll('input[name=usage]').forEach(el => { el.checked = el.value === st.usage; });
      doc.querySelectorAll('input[name=purpose]').forEach(el => { el.checked = el.value === st.purpose; });
      doc.querySelectorAll('input[name=build]').forEach(el => { el.checked = el.value === st.build; });
      (T.montage || []).forEach(m => { const el = doc.querySelector('[data-price="build-' + m.id + '"]'); if (el) el.innerHTML = m.prix === 0 ? 'compris' : price(m.prix === undefined ? null : m.prix); });
      doc.querySelectorAll('#sizeChips button').forEach(b => b.classList.toggle('on', b.dataset.f === cfg.frequency && +b.dataset.d === cfg.diameter));
      $('winMinus').disabled = !cfg.windows.length;
      doc.querySelectorAll('input[name=outdoor]').forEach(el => { el.checked = st.outdoor.has(el.value); });
      // devis
      $('quoteTable').innerHTML = est.lines.map(l => '<tr><td>' + esc(l.label) + (l.qty > 1 ? ' × ' + l.qty : '') + '</td><td>' + price(l.amount) + '</td></tr>').join('');
      const from = est.presentation === 'a-partir-de';
      $('total').innerHTML = est.total > 0 ? (from ? 'à partir de ' : '') + PX.euros(est.total) : '<span class="tbd">à chiffrer</span>';
      $('footTotal').innerHTML = $('total').innerHTML;
      $('range').textContent = est.total > 0 && !from ? 'Fourchette : de ' + PX.euros(est.low) + ' à ' + PX.euros(est.high) + ' (± ' + Math.round(est.marge * 100) + ' %)' : '';
      $('missing').textContent = est.missing ? est.missing + ' poste(s) à chiffrer : le total ne les comprend pas.' : '';
      $('taxNote').textContent = 'Prix estimatif ' + (est.affichage === 'HTVA' ? 'hors TVA' : 'TVA comprise') + ', hors transport. Le devis définitif vous est envoyé par e-mail.';
      $('quoteWarn').hidden = !cfg.windows.length;
      const resume = pageUrl() + '?' + encodeConfig(cfg);
      $('resume').href = resume;
      const e = T.entrees.find(x => x.id === cfg.entry), c = T.couleurs.find(x => x.id === cfg.color), bm = (T.montage || []).find(x => x.id === cfg.build);
      $('quote').href = buildQuoteUrl(cfg, { estimate: est, entryLabel: e && e.label, colorLabel: c && c.label, buildLabel: bm && bm.label, resumeUrl: resume });
      // étapes
      doc.querySelectorAll('.step').forEach(el => { el.hidden = +el.dataset.step !== st.step; });
      doc.querySelectorAll('#steps button').forEach(b => { b.classList.toggle('on', +b.dataset.go === st.step); b.classList.toggle('done', +b.dataset.go < st.step); });
      $('prev').disabled = st.step === 0; $('next').hidden = st.step === STEPS.length - 1;
      $('view').classList.toggle('picking', st.step === S.ouvertures);
      const hex = (c && c.hex) || '#ece4d0';
      // modèle de l'atelier : son rendu Design à la place de la vue de la vitrine
      const useAtelier = locked();
      $('viewAtelier').hidden = !useAtelier; $('view').style.visibility = $('labels').style.visibility = useAtelier ? 'hidden' : '';
      $('modelLock').hidden = !useAtelier; doc.body.classList.toggle('locked', useAtelier);
      doc.querySelectorAll('#steps button').forEach(b => { b.hidden = useAtelier && +b.dataset.go < S.finition; });
      if (useAtelier) { $('prev').disabled = st.step <= S.finition; atelier.show(st.model, hex); } else if (atelier) atelier.hide();
      if (useAtelier) { /* vue de la vitrine en pause : le rendu de l'atelier la remplace */ }
      else if (view.kind === '3d') view.update({ dome, sizes, windows: st.windows, openers: new Set(cfg.openers), hoverPick: st.step === S.ouvertures, color: hex, entry: cfg.entry, usage: cfg.usage, outdoor: cfg.outdoor, domeKey: dk,
        layout: cfg.usage === 'modele' && mm ? mm.items : null, layoutScale: cfg.layoutScale || 1, modelOut: mm ? mm.items.filter(it => it.zone === 'ext') : null });
      else { view.windows = st.windows; view.color = hex; view.set(dome, sizes); }
    }

    // boutons de la scène 3D : vue extérieure / intérieure / en coupe, jour / nuit
    const setMode = m => { if (atelier) atelier.setMode(m); if (view.kind !== '3d') return; view.setMode(m);
      doc.querySelectorAll('#tools [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m))); };
    const setNight = on => { if (atelier) atelier.setNight(on); if (view.kind !== '3d') return; view.setNight(on); $('night').setAttribute('aria-pressed', String(on)); $('night').querySelector('span').textContent = on ? 'Nuit' : 'Jour'; };
    $('tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mode) setMode(b.dataset.mode); else if (b.id === 'night') setNight(!view.night); });
    // Taille : cotes et ossature ; Ouvertures : vue extérieure pour toucher les triangles
    const stepView = () => { if (view.kind !== '3d') return; view.setGuides(st.step === S.taille);
      if (st.step === S.ouvertures && view.mode !== 'ext') setMode('ext'); };
    const go = i => { st.step = Math.max(locked() ? S.finition : 0, Math.min(STEPS.length - 1, i)); render(); stepView(); };
    if (view.kind === '3d') {
      $('zoomIn').addEventListener('click', () => (locked() ? atelier : view).zoomBy(1 / 1.2)); $('zoomOut').addEventListener('click', () => (locked() ? atelier : view).zoomBy(1.2));
      $('view').addEventListener('pointerdown', () => { $('hint').style.opacity = 0; }, { once: true });
      global.setTimeout(() => { $('hint').style.opacity = 0; }, 7000);
    }
    // modèle de l'atelier : forme, ouvertures, entrée, couleur et meubles repris ; le visiteur peut ensuite tout changer
    function applyModel(id) { const mm = findModel(id); if (!mm) return;
      st.model = mm.id; st.freq = mm.frequency; st.D = mm.diameter; st.windows = new Set(mm.windows); st.purpose = null;
      if (mm.entry) st.entry = mm.entry; if (mm.color && T.couleurs.some(c => c.id === mm.color)) st.color = mm.color;
      // l'aménagement est celui du modèle : intérieur et extérieur du Design, sans décor ajouté par la vitrine
      if (mm.items.some(it => it.zone !== 'ext')) st.usage = 'modele'; else st.usage = 'vide';
      st.outdoor = new Set(); doc.querySelectorAll('input[name=outdoor]').forEach(el => { el.checked = false; });
      // rendu de l'atelier : le modèle est fixé (forme, ouvertures, aménagement) ; on passe directement à la couleur
      if (locked()) st.step = S.finition;
      setRange(st.freq); render(); setMode(st.usage === 'modele' || locked() ? 'int' : 'ext'); }
    const leaveModel = () => { if (!st.model) return; st.model = null; if (st.usage === 'modele') st.usage = 'sejour'; };
    $('modelLeave').addEventListener('click', () => { leaveModel(); st.step = 0; render(); setMode('ext'); });
    $('modelList').addEventListener('change', e => applyModel(e.target.value));
    freq.addEventListener('change', () => { leaveModel(); st.freq = freq.value; st.D = model(st.freq).defaultD; st.windows = new Set(); setRange(st.freq); render(); });
    dRange.addEventListener('input', () => { st.D = dRange.value; render(); });
    dNum.addEventListener('change', () => { st.D = dNum.value; render(); });
    $('entryList').addEventListener('change', e => { st.entry = e.target.value; render(); });
    $('colorList').addEventListener('change', e => { st.color = e.target.value; render(); });
    // finition intérieure et vue éclatée de la paroi (NOMAD-2026-019)
    const CL = global.CoverLayers;
    if (CL && $('finishList')) {
      $('finishList').innerHTML = CL.FINISHES.map(f => '<label class="opt"><input type="radio" name="finish" value="' + esc(f.id) + '"' + (f.id === st.finish ? ' checked' : '') +
        '><span><b>' + esc(f.label) + '</b><small>' + (f.id === 'aucune' ? 'la structure bois reste visible' : 'sur devis') + '</small></span></label>').join('');
      $('finishList').addEventListener('change', e => { if (e.target.name === 'finish') { st.finish = e.target.value; render(); } });
    }
    const coverNow = () => (st.model && SCENES[st.model] && SCENES[st.model].cover) || 'toile';
    if ($('btnLayers')) $('btnLayers').addEventListener('click', () => {
      if (!CL || !global.Exploded3D || !dome) return;
      const cover = coverNow();
      global.Exploded3D.show({ title: 'Les couches de la paroi — ' + (cover === 'liege' ? 'liège projeté' : 'toile'), tris: CL.patch(dome), layers: CL.layers(cover, st.finish),
        subtitle: 'de l\'intérieur (en bas) vers l\'extérieur (en haut) · glisser pour tourner', note: 'Épaisseurs indicatives, à confirmer avec l\'atelier' }) || $('btnLayers').setAttribute('disabled', '');
    });
    $('usageList').addEventListener('change', e => { st.usage = e.target.value; render(); if (st.usage !== 'vide') setMode('int'); });
    $('purposeList').addEventListener('change', e => { const u = PURPOSES.find(x => x.id === e.target.value); st.purpose = u.id; st.usage = u.usage;
      if (u.frequency) { leaveModel(); if (u.frequency !== st.freq) { st.freq = u.frequency; st.windows = new Set(); setRange(st.freq); } st.D = u.diameter; }
      render(); setMode(u.usage === 'vide' ? 'ext' : 'int'); });
    $('buildList').addEventListener('change', e => { st.build = e.target.value; render(); });
    const pickSize = b => { if (!b) return; if (b.dataset.f !== st.freq) { leaveModel(); st.freq = b.dataset.f; st.windows = new Set(); setRange(st.freq); } st.D = +b.dataset.d; render(); };
    $('sizeChips').addEventListener('click', e => pickSize(e.target.closest('button')));
    // ajouter une fenêtre du type choisi (châssis fixe ou ouvrant) ; un triangle déjà fenêtre se retire
    const addWin = i => { st.windows.add(i); if (st.winType === 'ouvrant') st.openers.add(i); else st.openers.delete(i); };
    $('winPlus').addEventListener('click', () => { const next = windowOrder(dome).find(i => !st.windows.has(i)); if (next !== undefined) { addWin(next); render(); } });
    document.querySelectorAll('input[name="winType"]').forEach(r => r.addEventListener('change', () => { if (r.checked) { st.winType = r.value; render(); } }));
    $('winMinus').addEventListener('click', () => { const l = [...st.windows]; if (l.length) { st.windows.delete(l[l.length - 1]); render(); } });
    // accueil : titre, gamme des tailles, bouton pour commencer (sauté si l'adresse porte une configuration)
    const start = b => { doc.body.classList.remove('intro'); if (b && b.dataset && b.dataset.d) { pickSize(b); go(S.taille); } if (view.kind === '3d') view.setInset(); };
    $('start').addEventListener('click', () => start());
    $('lineup').addEventListener('click', e => start(e.target.closest('button')));
    $('introModels').addEventListener('click', e => { const b = e.target.closest('button[data-model]'); if (!b) return; start(); applyModel(b.dataset.model); go(S.taille); });
    if (!fromUrl) { doc.body.classList.add('intro'); if (view.kind === '3d') view.setInset(); }
    $('outdoorList').addEventListener('change', e => { e.target.checked ? st.outdoor.add(e.target.value) : st.outdoor.delete(e.target.value); render(); setMode('ext'); });
    $('winClear').addEventListener('click', () => { st.windows = new Set(); render(); });
    $('steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.go); });
    $('prev').addEventListener('click', () => go(st.step - 1));
    $('next').addEventListener('click', () => go(st.step + 1));
    view.onPick = i => { if (st.step !== S.ouvertures) return; if (st.windows.has(i)) { st.windows.delete(i); st.openers.delete(i); } else addWin(i); render(); };

    setRange(st.freq); view.resize(); render(); stepView();
    return { get config() { return current; }, go, view, atelier, setMode, setNight, start, applyModel, toggleWindow: i => view.onPick(i) };
  }

  const ClientApp = { setCatalogue, findModel, catalogueOf, QUOTE_EMAIL, PRODUCT, CATALOGUE, STEP, STEPS, S, PURPOSES, USAGES, OUTDOOR, PVC_WARNING, windowOrder, model, clampDiameter, configFor, buildDome, publicSizes,
    encodeConfig, decodeConfig, buildQuoteUrl, init };
  if (typeof module !== 'undefined' && module.exports) module.exports = ClientApp;
  else {
    global.ClientApp = ClientApp;
    if (global.document) {
      const start = () => { global.clientApp = init(global.document); };
      global.document.readyState === 'loading' ? global.document.addEventListener('DOMContentLoaded', start) : start();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
