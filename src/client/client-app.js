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
  const STEPS = ['Taille', 'Ouvertures', 'Entrée', 'Finition', 'Aménagement', 'Devis'];
  // aménagement : pour se projeter, non compris dans le prix (NOMAD-2026-011)
  const USAGES = [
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

  // configuration complète d'un dôme de la vitrine ; extra = { windows, entry, color, usage, outdoor }
  function configFor(id, D, extra) {
    const m = model(id), x = extra || {};
    return { product: PRODUCT, frequency: m.id, method: m.params.subdivMethod, partial: m.params.partial,
      symmetry: m.params.symmetry, diameter: clampDiameter(id, D),
      windows: (x.windows || []).slice().sort((a, b) => a - b), entry: x.entry || null, color: x.color || null,
      usage: USAGES.some(u => u.id === x.usage) ? x.usage : null, outdoor: OUTDOOR.map(o => o.id).filter(id => (x.outdoor || []).includes(id)) };
  }

  function buildDome(cfg) {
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
  // f = fréquence, d = diamètre, w = fenêtres (indices de faces en base 36, séparés par « . »), e = entrée, c = couleur,
  // u = aménagement intérieur, x = aménagement extérieur (identifiants séparés par « . »)
  function encodeConfig(cfg) {
    const p = ['f=' + cfg.frequency, 'd=' + cfg.diameter.toFixed(2)];
    if (cfg.windows && cfg.windows.length) p.push('w=' + cfg.windows.map(i => i.toString(36)).join('.'));
    if (cfg.entry) p.push('e=' + encodeURIComponent(cfg.entry));
    if (cfg.color) p.push('c=' + encodeURIComponent(cfg.color));
    if (cfg.usage) p.push('u=' + cfg.usage);
    if (cfg.outdoor && cfg.outdoor.length) p.push('x=' + cfg.outdoor.join('.'));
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
    if (!q.f || !CATALOGUE.some(c => c.id === q.f)) return null;
    const nFaces = o.faceCount ? o.faceCount(q.f) : Infinity;
    const windows = [...new Set((q.w || '').split('.').filter(s => /^[0-9a-z]+$/.test(s)).map(s => parseInt(s, 36)))]
      .filter(i => isFinite(i) && i >= 0 && i < nFaces);
    const entry = o.entries && o.entries.includes(q.e) ? q.e : null;
    const color = o.colors && o.colors.includes(q.c) ? q.c : null;
    return configFor(q.f, q.d, { windows, entry, color, usage: q.u, outdoor: (q.x || '').split('.') });
  }

  // ---------------- lien « Demander un devis » ----------------
  // opts = { estimate, entryLabel, colorLabel, resumeUrl } (facultatif)
  function buildQuoteUrl(cfg, opts) {
    const o = opts || {};
    const params = 'produit=' + cfg.product + '&frequence=' + cfg.frequency + '&methode=' + cfg.method +
      '&coupe=' + cfg.partial + '&diametre=' + cfg.diameter.toFixed(2) + '&fenetres=' + (cfg.windows || []).length +
      (cfg.entry ? '&entree=' + cfg.entry : '') + (cfg.color ? '&couleur=' + cfg.color : '');
    const subject = 'Demande de devis — ' + PRODUCT_LABEL + ' ' + cfg.frequency + ' Ø ' + fmt(cfg.diameter) + ' m';
    let body = 'Bonjour,\n\nJe souhaite recevoir un devis pour ce dôme :\n' +
      '- Produit : ' + PRODUCT_LABEL + '\n- Fréquence : ' + cfg.frequency + '\n- Méthode : ' + cfg.method + ' ' + cfg.partial +
      '\n- Diamètre : ' + fmt(cfg.diameter) + ' m' +
      '\n- Fenêtres PVC cristal : ' + (cfg.windows || []).length +
      (o.entryLabel ? '\n- Entrée : ' + o.entryLabel : '') + (o.colorLabel ? '\n- Couleur de toile : ' + o.colorLabel : '') +
      (cfg.usage ? '\n- Aménagement intérieur envisagé : ' + USAGES.find(u => u.id === cfg.usage).label : '') +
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
      inset: () => (global.innerWidth > 820 ? $('panel').getBoundingClientRect().width + 16 : 0) }); } catch (e) { view = null; } }
    if (!view) {   // secours 2D ; une toile déjà prise par WebGL est remplacée par une neuve
      const old = $('view'), fresh = old.cloneNode(false); old.parentNode.replaceChild(fresh, old);
      view = makeView(fresh); doc.body.classList.add('flat'); }
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const faceCount = id => buildDome(configFor(id, model(id).defaultD)).faces.length;
    const pageUrl = () => String(global.location && global.location.href || '').split('#')[0].split('?')[0];

    freq.innerHTML = CATALOGUE.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join('');
    $('entryList').innerHTML = T.entrees.map((e, i) => '<label class="opt"><input type="radio" name="entry" value="' + esc(e.id) + '"' + (i ? '' : ' checked') +
      '><span><b>' + esc(e.label) + '</b><small>' + esc(e.detail || '') + '</small></span><em data-price="entry-' + esc(e.id) + '"></em></label>').join('');
    $('colorList').innerHTML = T.couleurs.map((c, i) => '<label class="swatch" title="' + esc(c.label) + '"><input type="radio" name="color" value="' + esc(c.id) + '"' + (i ? '' : ' checked') +
      '><i style="background:' + esc(c.hex) + '"></i><span>' + esc(c.label) + '</span></label>').join('');
    $('winWarn').textContent = PVC_WARNING; $('quoteWarn').textContent = PVC_WARNING;
    $('usageList').innerHTML = USAGES.map((u, i) => '<label class="opt"><input type="radio" name="usage" value="' + u.id + '"' + (i ? '' : ' checked') +
      '><span><b>' + esc(u.label) + '</b><small>' + esc(u.detail) + '</small></span></label>').join('');
    $('outdoorList').innerHTML = OUTDOOR.map(o => '<label class="chk"><input type="checkbox" name="outdoor" value="' + o.id + '"><span>' + esc(o.label) + '</span></label>').join('');
    $('steps').innerHTML = STEPS.map((s, i) => '<li><button type="button" data-go="' + i + '" title="' + s + '"><b>' + (i + 1) + '</b><span>' + s + '</span></button></li>').join('');

    const st = { step: 0, freq: CATALOGUE[0].id, D: CATALOGUE[0].defaultD, windows: new Set(), entry: T.entrees[0] && T.entrees[0].id, color: T.couleurs[0] && T.couleurs[0].id,
      usage: USAGES[0].id, outdoor: new Set(['terrasse', 'transats']) };
    const fromUrl = decodeConfig(global.location && global.location.search, { faceCount, entries: T.entrees.map(e => e.id), colors: T.couleurs.map(c => c.id) });
    if (fromUrl) { st.freq = fromUrl.frequency; st.D = fromUrl.diameter; st.windows = new Set(fromUrl.windows);
      if (fromUrl.entry) st.entry = fromUrl.entry; if (fromUrl.color) st.color = fromUrl.color;
      if (fromUrl.usage) st.usage = fromUrl.usage; st.outdoor = new Set(fromUrl.outdoor); }
    let current = null, dome = null;

    function setRange(id) {
      const m = model(id);
      [dRange, dNum].forEach(el => { el.min = m.minD; el.max = m.maxD; el.step = STEP; });
      $('diamHint').textContent = 'de ' + fmt(m.minD) + ' à ' + fmt(m.maxD) + ' m';
    }

    const price = v => v === null ? '<span class="tbd">à chiffrer</span>' : PX.euros(v);

    function render() {
      const cfg = configFor(st.freq, st.D, { windows: [...st.windows], entry: st.entry, color: st.color, usage: st.usage, outdoor: [...st.outdoor] });
      st.D = cfg.diameter; dRange.value = cfg.diameter; dNum.value = cfg.diameter.toFixed(2); freq.value = cfg.frequency;
      if (!dome || dome.params.detail !== model(cfg.frequency).params.detail || dome.params.radius !== cfg.diameter / 2) dome = buildDome(cfg);
      const sizes = publicSizes(dome), stt = Status.geometry(dome, cfg.method), est = PX.estimate(cfg, T, { floorDiameter: sizes.floorDiameter });
      current = cfg;
      $('bigD').innerHTML = '<i>Ø</i> ' + fmt(cfg.diameter);
      $('height').textContent = fmt(sizes.height) + ' m';
      $('floorD').textContent = fmt(sizes.floorDiameter) + ' m';
      $('floorA').textContent = fmt(sizes.floorArea, 1) + ' m²';
      $('status').textContent = Status.ICON[stt.level] + ' ' + Status.WORD[stt.level];
      $('summary').textContent = PRODUCT_LABEL + ' ' + cfg.frequency + ' · Ø ' + fmt(cfg.diameter) + ' m';
      $('winCount').textContent = cfg.windows.length ? cfg.windows.length + ' fenêtre' + (cfg.windows.length > 1 ? 's' : '') + ' sur ' + dome.faces.length + ' triangles' : 'Aucune fenêtre';
      $('winWarn').hidden = !cfg.windows.length;
      T.entrees.forEach(e => { const el = doc.querySelector('[data-price="entry-' + e.id + '"]'); if (el) el.innerHTML = price(e.prix === undefined ? null : e.prix); });
      doc.querySelectorAll('input[name=entry]').forEach(el => { el.checked = el.value === st.entry; });
      doc.querySelectorAll('input[name=color]').forEach(el => { el.checked = el.value === st.color; });
      doc.querySelectorAll('input[name=usage]').forEach(el => { el.checked = el.value === st.usage; });
      doc.querySelectorAll('input[name=outdoor]').forEach(el => { el.checked = st.outdoor.has(el.value); });
      // devis
      $('quoteTable').innerHTML = est.lines.map(l => '<tr><td>' + esc(l.label) + (l.qty > 1 ? ' × ' + l.qty : '') + '</td><td>' + price(l.amount) + '</td></tr>').join('');
      const from = est.presentation === 'a-partir-de';
      $('total').innerHTML = est.total > 0 ? (from ? 'à partir de ' : '') + PX.euros(est.total) : '<span class="tbd">à chiffrer</span>';
      $('footTotal').innerHTML = $('total').innerHTML;
      $('range').textContent = est.total > 0 && !from ? 'Fourchette : de ' + PX.euros(est.low) + ' à ' + PX.euros(est.high) + ' (± ' + Math.round(est.marge * 100) + ' %)' : '';
      $('missing').textContent = est.missing ? est.missing + ' poste(s) à chiffrer : le total ne les comprend pas.' : '';
      $('taxNote').textContent = 'Prix estimatif ' + (est.affichage === 'HTVA' ? 'hors TVA' : 'TVA comprise') + ', hors transport et montage. Le devis définitif vous est envoyé par e-mail.';
      $('quoteWarn').hidden = !cfg.windows.length;
      const resume = pageUrl() + '?' + encodeConfig(cfg);
      $('resume').href = resume;
      const e = T.entrees.find(x => x.id === cfg.entry), c = T.couleurs.find(x => x.id === cfg.color);
      $('quote').href = buildQuoteUrl(cfg, { estimate: est, entryLabel: e && e.label, colorLabel: c && c.label, resumeUrl: resume });
      // étapes
      doc.querySelectorAll('.step').forEach(el => { el.hidden = +el.dataset.step !== st.step; });
      doc.querySelectorAll('#steps button').forEach(b => { b.classList.toggle('on', +b.dataset.go === st.step); b.classList.toggle('done', +b.dataset.go < st.step); });
      $('prev').disabled = st.step === 0; $('next').hidden = st.step === STEPS.length - 1;
      $('view').classList.toggle('picking', st.step === 1);
      const hex = (c && c.hex) || '#ece4d0';
      if (view.kind === '3d') view.update({ dome, sizes, windows: st.windows, color: hex, entry: cfg.entry, usage: cfg.usage, outdoor: cfg.outdoor });
      else { view.windows = st.windows; view.color = hex; view.set(dome, sizes); }
    }

    // boutons de la scène 3D : vue extérieure / intérieure / en coupe, jour / nuit
    const setMode = m => { if (view.kind !== '3d') return; view.setMode(m);
      doc.querySelectorAll('#tools [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m))); };
    const setNight = on => { if (view.kind !== '3d') return; view.setNight(on); $('night').setAttribute('aria-pressed', String(on)); $('night').querySelector('span').textContent = on ? 'Nuit' : 'Jour'; };
    $('tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mode) setMode(b.dataset.mode); else if (b.id === 'night') setNight(!view.night); });
    // Taille : cotes et ossature ; Ouvertures : vue extérieure pour toucher les triangles
    const stepView = () => { if (view.kind !== '3d') return; view.setGuides(st.step === 0);
      if ((st.step === 0 || st.step === 1) && view.mode !== 'ext') setMode('ext'); };
    const go = i => { st.step = Math.max(0, Math.min(STEPS.length - 1, i)); render(); stepView(); };
    if (view.kind === '3d') {
      $('zoomIn').addEventListener('click', () => view.zoomBy(1 / 1.2)); $('zoomOut').addEventListener('click', () => view.zoomBy(1.2));
      $('view').addEventListener('pointerdown', () => { $('hint').style.opacity = 0; }, { once: true });
      global.setTimeout(() => { $('hint').style.opacity = 0; }, 7000);
    }
    freq.addEventListener('change', () => { st.freq = freq.value; st.D = model(st.freq).defaultD; st.windows = new Set(); setRange(st.freq); render(); });
    dRange.addEventListener('input', () => { st.D = dRange.value; render(); });
    dNum.addEventListener('change', () => { st.D = dNum.value; render(); });
    $('entryList').addEventListener('change', e => { st.entry = e.target.value; render(); });
    $('colorList').addEventListener('change', e => { st.color = e.target.value; render(); });
    $('usageList').addEventListener('change', e => { st.usage = e.target.value; render(); if (st.usage !== 'vide') setMode('int'); });
    $('outdoorList').addEventListener('change', e => { e.target.checked ? st.outdoor.add(e.target.value) : st.outdoor.delete(e.target.value); render(); setMode('ext'); });
    $('winClear').addEventListener('click', () => { st.windows = new Set(); render(); });
    $('steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.go); });
    $('prev').addEventListener('click', () => go(st.step - 1));
    $('next').addEventListener('click', () => go(st.step + 1));
    view.onPick = i => { if (st.step !== 1) return; st.windows.has(i) ? st.windows.delete(i) : st.windows.add(i); render(); };

    setRange(st.freq); view.resize(); render(); stepView();
    return { get config() { return current; }, go, view, setMode, setNight, toggleWindow: i => view.onPick(i) };
  }

  const ClientApp = { QUOTE_EMAIL, PRODUCT, CATALOGUE, STEP, STEPS, USAGES, OUTDOOR, PVC_WARNING, model, clampDiameter, configFor, buildDome, publicSizes,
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
