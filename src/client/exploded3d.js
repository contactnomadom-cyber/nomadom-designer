// Vue éclatée de la paroi (NOMAD-2026-019) : un morceau du dôme, couches écartées vers l'extérieur, chacune nommée.
// Image : un millefeuille qu'on soulève couche par couche pour voir ce qu'il y a dedans.
// Affichage seul (Three.js) : reçoit des triangles du dôme et la liste des couches de CoverLayers ; aucun calcul d'atelier.
(function (global) {
  'use strict';
  let open = null;

  function show(spec) {
    const K = global.THREEKIT, doc = global.document;
    if (!K || !doc || !spec || !spec.tris || !spec.tris.length || !spec.layers || !spec.layers.length) return false;
    close();
    const T = K.THREE, L = spec.layers;
    // ---------- fenêtre ----------
    const box = doc.createElement('div'); box.id = 'explodedView';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Vue éclatée de la paroi');
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(30,26,22,.55);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif';
    box.innerHTML = '<div style="position:relative;width:min(1100px,96vw);height:min(720px,92vh);background:#fbf8f2;border-radius:14px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.35)">' +
      '<canvas style="position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab"></canvas>' +
      '<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></svg><div class="xl-labels" style="position:absolute;inset:0;pointer-events:none"></div>' +
      '<div style="position:absolute;left:16px;top:12px;right:60px"><b style="font-size:17px;color:#2b2520">' + esc(spec.title || 'Vue éclatée de la paroi') + '</b>' +
      '<div style="font-size:12px;color:#6d645a;margin-top:2px">' + esc(spec.subtitle || 'de l\'intérieur (en bas) vers l\'extérieur (en haut) · glisser pour tourner') + '</div></div>' +
      '<label style="position:absolute;left:16px;bottom:14px;font-size:13px;color:#4a423a;display:flex;gap:8px;align-items:center">Écarter les couches' +
      '<input type="range" min="0" max="100" value="100" style="width:160px" aria-label="Écarter les couches"></label>' +
      (spec.note ? '<div style="position:absolute;right:16px;bottom:14px;max-width:55%;text-align:right;font-size:11px;color:#8a5a2b">' + esc(spec.note) + '</div>' : '') +
      '<button type="button" class="xl-close" aria-label="Fermer" style="position:absolute;right:12px;top:10px;width:34px;height:34px;border-radius:50%;border:1px solid #d9cfbd;background:#fff;font-size:18px;cursor:pointer">×</button></div>';
    doc.body.appendChild(box);
    const card = box.firstChild, canvas = card.querySelector('canvas'), svg = card.querySelector('svg'), lab = card.querySelector('.xl-labels'), range = card.querySelector('input');

    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true }); } catch (e) { box.remove(); return false; }
    renderer.setPixelRatio(Math.min(2, global.devicePixelRatio || 1));
    const scene = new T.Scene(); scene.background = new T.Color(0xfbf8f2);
    scene.add(new T.HemisphereLight(0xffffff, 0xb9a88f, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4); scene.add(sun);
    const camera = new T.PerspectiveCamera(32, 1, 0.05, 100);

    // ---------- géométrie : le morceau de paroi ramené à plat (normale moyenne vers +y) ----------
    const V = p => new T.Vector3(p.x, p.y, p.z), tris = spec.tris.map(t => t.map(V));
    const c = new T.Vector3(); tris.forEach(t => t.forEach(p => c.add(p))); c.multiplyScalar(1 / (tris.length * 3));
    const n = c.clone().normalize();   // centre de la sphère = origine : la normale extérieure part de là
    const q = new T.Quaternion().setFromUnitVectors(n, new T.Vector3(0, 1, 0));
    // point d'une couche à la distance o de la surface (direction radiale : les couches restent jointives) ;
    // shrink resserre la couche vers l'axe du morceau, pour voir le bord de chacune (comme un escalier)
    const at = (p, o, shrink) => { const v = p.clone().normalize().multiplyScalar(p.length() + o).sub(c).applyQuaternion(q); v.x *= shrink; v.z *= shrink; return v; };
    const size = Math.max.apply(null, tris.map(t => t.map(p => p.distanceTo(c))).flat());
    const GAP = size * 0.16, MINH = 0.006;
    const edges = (() => { const m = new Map(); tris.forEach(t => [0, 1, 2].forEach(k => { const a = t[k], b = t[(k + 1) % 3], key = [a, b].map(p => p.toArray().map(v => v.toFixed(4)).join(',')).sort().join('|');
      const e = m.get(key) || { a, b, n: 0 }; e.n++; m.set(key, e); })); return [...m.values()]; })();
    const group = new T.Group(); scene.add(group);
    const mats = []; const mat = (col, o) => { const m = new T.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.8, side: T.DoubleSide }, o || {})); mats.push(m); return m; };
    const shells = [];
    function slab(o, h, shrink, m, only) {   // plaque : dessus, dessous, chants du bord
      const pos = [], add = (a, b, cc) => [a, b, cc].forEach(p => pos.push(p.x, p.y, p.z));
      tris.forEach(t => { const lo = t.map(p => at(p, o, shrink)), hi = t.map(p => at(p, o + h, shrink)); add(lo[0], lo[2], lo[1]); add(hi[0], hi[1], hi[2]); });
      edges.filter(e => e.n === 1 || only).forEach(e => { const a0 = at(e.a, o, shrink), b0 = at(e.b, o, shrink), a1 = at(e.a, o + h, shrink), b1 = at(e.b, o + h, shrink); add(a0, b0, b1); add(a0, b1, a1); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return new T.Mesh(g, m);
    }
    function bar(a, b, o, h, w, shrink, m) {  // pièce de bois le long d'un côté
      const A = at(a, o + h / 2, shrink), B = at(b, o + h / 2, shrink), len = A.distanceTo(B);
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, len), m); mesh.position.copy(A).add(B).multiplyScalar(0.5); mesh.lookAt(B); return mesh;
    }
    let real = 0;
    L.forEach((l, i) => {
      const h = Math.max(l.t, MINH), shrink = 1 - 0.035 * i, g = new T.Group(), m = mat(l.color, l.film ? { transparent: true, opacity: 0.85 } : null);
      if (l.kind === 'frame') {
        edges.forEach(e => g.add(bar(e.a, e.b, real, h, 0.045, shrink, m)));
        if (l.insulation) g.add(slab(real + (h - l.insulation) / 2, l.insulation, shrink * 0.97, mat(l.fill || '#e8d9a8')));
      } else if (l.kind === 'battens') {
        edges.forEach(e => g.add(bar(e.a, e.b, real, h, 0.035, shrink, m)));
        // lattes intermédiaires : parallèles au côté le plus bas, tous les 40 cm environ
        tris.forEach(t => { for (let k = 1; k < 4; k++) { const f = k / 4, a = t[0].clone().lerp(t[1], f), b = t[0].clone().lerp(t[2], f); g.add(bar(a, b, real, h, 0.03, shrink, m)); } });
      } else g.add(slab(real, h, shrink, m));
      group.add(g); shells.push({ g, real, h, shrink, layer: l }); real += h;
    });
    const top = real + GAP * (L.length - 1);

    // ---------- étiquettes ----------
    const tags = L.map((l, i) => { const d = doc.createElement('div');
      d.style.cssText = 'position:absolute;right:18px;font-size:12px;line-height:1.25;color:#2b2520;background:rgba(255,255,255,.92);border:1px solid #e2d8c7;border-radius:8px;padding:3px 8px;max-width:440px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      d.innerHTML = '<b style="display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;background:' + l.color + ';border:1px solid #0003"></b>' + esc(l.label) +
        ' <span style="color:#7a6f63">· ' + esc(l.film ? 'film' : Math.round(l.t * 1000) + ' mm') + '</span>';
      d.title = l.label + (l.role ? ' — ' + l.role : ''); lab.appendChild(d); return d; });
    // point d'accroche : sur le bord de la couche, du côté droit de l'image
    const anchorDir = (() => { let far = tris[0][0]; tris.forEach(t => t.forEach(p => { if (p.distanceTo(c) > far.distanceTo(c)) far = p; })); return far; })();

    // ---------- caméra, rotation, écartement ----------
    const view = { yaw: 0.7, pitch: 0.45, dist: size * 3.6 + top, k: 0 };
    let goal = 1, raf = 0, drag = null;
    function draw() {
      const w = card.clientWidth, hgt = card.clientHeight; renderer.setSize(w, hgt, false); camera.aspect = w / hgt; camera.updateProjectionMatrix();
      shells.forEach((s, i) => { s.g.position.y = GAP * i * view.k; });
      const tgt = new T.Vector3(-size * 0.25, (real + GAP * (L.length - 1) * view.k) / 2, 0);
      camera.position.set(tgt.x + view.dist * Math.cos(view.pitch) * Math.sin(view.yaw), tgt.y + view.dist * Math.sin(view.pitch), tgt.z + view.dist * Math.cos(view.pitch) * Math.cos(view.yaw));
      camera.lookAt(tgt); renderer.render(scene, camera);
      // étiquettes : colonne à droite, de l'extérieur (haut) à l'intérieur (bas), reliées à leur couche
      const H = hgt - 120, step = Math.min(34, H / L.length); let lines = '';
      shells.forEach((s, i) => { const y = 70 + (L.length - 1 - i) * step + (H - step * L.length) / 2, tag = tags[i]; tag.style.top = y + 'px';
        const p = at(anchorDir, s.real + s.h / 2, s.shrink * 0.9).add(new T.Vector3(0, GAP * i * view.k, 0)).project(camera);
        const px = (p.x + 1) / 2 * w, py = (1 - p.y) / 2 * hgt, tx = w - 18 - tag.offsetWidth;
        lines += '<line x1="' + px.toFixed(1) + '" y1="' + py.toFixed(1) + '" x2="' + tx.toFixed(1) + '" y2="' + (y + tag.offsetHeight / 2).toFixed(1) + '" stroke="#8a7a66" stroke-width="1"/><circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="2.5" fill="#2b2520"/>'; });
      svg.innerHTML = lines;
    }
    function tick() { raf = 0; const d = goal - view.k; if (Math.abs(d) > 0.002) { view.k += d * 0.12; raf = global.requestAnimationFrame(tick); } else view.k = goal; draw(); }
    const kick = () => { if (!raf) raf = global.requestAnimationFrame(tick); };
    range.addEventListener('input', () => { goal = range.value / 100; kick(); });
    canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
    canvas.addEventListener('pointermove', e => { if (!drag) return; view.yaw -= (e.clientX - drag[0]) * 0.008; view.pitch = Math.max(-0.2, Math.min(1.4, view.pitch + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; draw(); });
    canvas.addEventListener('pointerup', () => { drag = null; canvas.style.cursor = 'grab'; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); view.dist = Math.max(size, Math.min(size * 12, view.dist * (e.deltaY < 0 ? 0.92 : 1.08))); draw(); }, { passive: false });
    const onKey = e => { if (e.key === 'Escape') close(); };
    const onResize = () => draw();
    global.addEventListener('keydown', onKey); global.addEventListener('resize', onResize);
    card.querySelector('.xl-close').addEventListener('click', close);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    open = { box, renderer, mats, group, onKey, onResize, get k() { return view.k; }, layers: L.map(l => l.id), labels: () => tags.map(t => t.textContent), redraw: draw,
      set: k => { goal = view.k = k; range.value = Math.round(k * 100); draw(); } };
    draw(); kick();
    return true;
  }

  function close() {
    if (!open) return;
    global.removeEventListener('keydown', open.onKey); global.removeEventListener('resize', open.onResize);
    open.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); open.mats.forEach(m => m.dispose());
    open.renderer.dispose(); open.box.remove(); open = null;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  global.Exploded3D = { show, close, get current() { return open; } };
})(typeof window !== 'undefined' ? window : globalThis);
