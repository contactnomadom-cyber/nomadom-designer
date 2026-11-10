// ---------------------------------------------------------
// client-app.js — Vitrine publique (ADR-0004, fiche NOMAD-2026-009)
// Le visiteur choisit fréquence et diamètre parmi les dômes vérifiés,
// tourne autour du dôme en 3D et demande un devis.
// Aucune donnée de fabrication : ni longueurs de montants, ni patrons, ni angles.
// Dépend seulement de DomeEngine (géométrie) et de Status (statuts).
// Logique pure testée sous Node (tests/node/t_client_vault.test.js).
// ---------------------------------------------------------
(function (global) {
  'use strict';

  // adresse de la demande de devis (un seul endroit à changer pour passer à une page du site)
  const QUOTE_EMAIL = 'contact.nomadom@gmail.com';
  const PRODUCT = 'dome-geodesique';
  const PRODUCT_LABEL = 'Dôme géodésique Nomad\'Om';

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
    if (!isFinite(v)) return m.defaultD;
    const r = Math.round(Math.min(m.maxD, Math.max(m.minD, v)) / STEP) * STEP;
    return Math.round(r * 100) / 100;
  }

  // configuration complète d'un dôme de la vitrine
  function configFor(id, D) {
    const m = model(id);
    return { product: PRODUCT, frequency: m.id, method: m.params.subdivMethod, partial: m.params.partial,
      symmetry: m.params.symmetry, diameter: clampDiameter(id, D) };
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

  // lien « Demander un devis » : mailto avec la configuration en paramètres
  function buildQuoteUrl(cfg) {
    const params = 'produit=' + cfg.product + '&frequence=' + cfg.frequency + '&methode=' + cfg.method +
      '&coupe=' + cfg.partial + '&diametre=' + cfg.diameter.toFixed(2);
    const subject = 'Demande de devis — ' + PRODUCT_LABEL + ' ' + cfg.frequency + ' Ø ' + fmt(cfg.diameter) + ' m';
    const body = 'Bonjour,\n\nJe souhaite recevoir un devis pour ce dôme :\n' +
      '- Produit : ' + PRODUCT_LABEL + '\n- Fréquence : ' + cfg.frequency + '\n- Méthode : ' + cfg.method + ' ' + cfg.partial +
      '\n- Diamètre : ' + fmt(cfg.diameter) + ' m\n\nConfiguration : ' + params + '\n\nMerci.\n';
    return 'mailto:' + QUOTE_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  // ---------------- rendu 3D (canvas 2D, sans Three.js) ----------------
  function makeView(canvas) {
    const view = { yaw: 0.6, pitch: 0.32, zoom: 1, dome: null, sizes: null };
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
      // espace caméra : rotation autour de l'axe vertical, puis inclinaison
      const cam = (x, y, z) => { const x1 = x * cyaw - z * syaw, z1 = x * syaw + z * cyaw, y0 = y - cy;
        return [x1, y0 * cp - z1 * sp, y0 * sp + z1 * cp]; };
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
      const P = new Map(); d.points.forEach(p => P.set(p._id !== undefined ? p._id : p.id, cam(p.x, p.y, p.z)));
      const light = [-0.35, 0.6, -0.72];
      const faces = d.faces.map(fc => {
        const c = fc.pointIds.map(i => P.get(i));
        const u = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], v = [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const m = [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3, (c[0][2] + c[1][2] + c[2][2]) / 3];
        const cc = cam(0, 0, 0);   // centre de la sphère
        const out = [m[0] - cc[0], m[1] - cc[1], m[2] - cc[2]];
        const ln = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / ln);
        if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map(x => -x);   // normale vers l'extérieur
        const toEye = [-m[0], -m[1], -dist - m[2]], front = n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] > 0;
        const lam = Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);   // lumière en haut à gauche, côté visiteur
        return { c, depth: m[2], lam, front };
      }).sort((a, b) => b.depth - a.depth);
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, Math.min(W, H) / 520);
      faces.forEach(fc => {
        const q = fc.c.map(proj), k = fc.front ? 0.55 + 0.45 * fc.lam : 0.42;
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.lineTo(q[2][0], q[2][1]); ctx.closePath();
        ctx.fillStyle = 'rgb(' + Math.round(236 * k) + ',' + Math.round(228 * k) + ',' + Math.round(208 * k) + ')';
        ctx.fill(); ctx.strokeStyle = fc.front ? '#7a5a36' : '#5b4630'; ctx.stroke();
      });
      drawPerson();
    }

    // rotation à la souris ou au doigt, zoom à la molette
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return;
      view.yaw += (e.clientX - drag[0]) * 0.01; view.pitch = Math.max(-0.2, Math.min(1.3, view.pitch + (e.clientY - drag[1]) * 0.01));
      drag = [e.clientX, e.clientY]; draw(); });
    const end = () => { drag = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom = Math.max(0.6, Math.min(2.2, view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); draw(); }, { passive: false });
    if (global.addEventListener) global.addEventListener('resize', resize);

    view.set = (dome, sizes) => { view.dome = dome; view.sizes = sizes; draw(); };
    view.resize = resize; view.draw = draw;
    return view;
  }

  // ---------------- interface ----------------
  function init(doc) {
    const $ = id => doc.getElementById(id);
    const freq = $('freq'), dRange = $('diamRange'), dNum = $('diamNum');
    const view = makeView($('view'));
    freq.innerHTML = CATALOGUE.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join('');
    let current = null;

    function setRange(id) {
      const m = model(id);
      [dRange, dNum].forEach(el => { el.min = m.minD; el.max = m.maxD; el.step = STEP; });
      $('diamHint').textContent = 'de ' + fmt(m.minD) + ' à ' + fmt(m.maxD) + ' m';
    }

    function update(D) {
      const cfg = configFor(freq.value, D);
      dRange.value = cfg.diameter; dNum.value = cfg.diameter.toFixed(2);
      const dome = buildDome(cfg), sizes = publicSizes(dome), st = Status.geometry(dome, cfg.method);
      current = cfg;
      $('height').textContent = fmt(sizes.height) + ' m';
      $('floorD').textContent = fmt(sizes.floorDiameter) + ' m';
      $('floorA').textContent = fmt(sizes.floorArea, 1) + ' m²';
      $('status').textContent = Status.ICON[st.level] + ' ' + Status.WORD[st.level];
      $('summary').textContent = PRODUCT_LABEL + ' ' + cfg.frequency + ' · Ø ' + fmt(cfg.diameter) + ' m';
      $('quote').href = buildQuoteUrl(cfg);
      view.set(dome, sizes);
    }

    freq.addEventListener('change', () => { setRange(freq.value); update(model(freq.value).defaultD); });
    dRange.addEventListener('input', () => update(dRange.value));
    dNum.addEventListener('change', () => update(dNum.value));

    freq.value = CATALOGUE[0].id; setRange(freq.value);
    view.resize(); update(CATALOGUE[0].defaultD);
    return { get config() { return current; }, update, view };
  }

  const ClientApp = { QUOTE_EMAIL, PRODUCT, CATALOGUE, STEP, model, clampDiameter, configFor, buildDome, publicSizes, buildQuoteUrl, init };
  if (typeof module !== 'undefined' && module.exports) module.exports = ClientApp;
  else {
    global.ClientApp = ClientApp;
    if (global.document) {
      const start = () => { global.clientApp = init(global.document); };
      global.document.readyState === 'loading' ? global.document.addEventListener('DOMContentLoaded', start) : start();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
