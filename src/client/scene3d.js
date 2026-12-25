// ---------------------------------------------------------
// scene3d.js — Scène 3D de la vitrine (fiche NOMAD-2026-011)
// Écrite pour Nomad'Om, avec Three.js (bibliothèque libre, MIT) intégré au fichier :
//  - ciel, soleil et ombres douces, passage jour / nuit animé, étoiles ;
//  - paysage : herbe, collines, arbres, buissons, rochers, étang, allée ;
//  - dôme : barres, nœuds, toile, fenêtres PVC cristal, plateau de base ;
//  - entrées : porte d'aplomb, sas, ouverture zippée ;
//  - aménagement intérieur (séjour, chambre, bureau, yoga) et extérieur
//    (terrasse, transats, salon, brasero, jardinières) ;
//  - vues : extérieur, intérieur, coupe ; animations douces (caméra, taille, apparition).
// La géométrie vient de DomeEngine (moteur vérifié) ; aucune donnée de fabrication.
// Si WebGL ou Three.js manque, client-app.js garde le rendu 2D.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const PLAT = 0.3;                     // hauteur du plateau de base (m)
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeBack = t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, t) => a + (b - a) * t;
  // hasard reproductible : le même paysage à chaque visite
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function available() {
    if (!global.THREEKIT || !global.document) return false;
    try { const c = global.document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  function create(canvas, opts) {
    const K = global.THREEKIT, T = K.THREE, o = opts || {};
    const reduce = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!o.keepBuffer });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8;
    renderer.localClippingEnabled = true;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(42, 1, 0.05, 2000);
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new K.RoomEnvironment(), 0.04).texture;
    scene.fog = new T.Fog(0xcfdde6, 45, 260);
    const sky = new K.Sky(); sky.scale.setScalar(900); scene.add(sky);
    const su = sky.material.uniforms;
    su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;

    // ---------------- textures dessinées (aucun fichier image) ----------------
    function canvasTex(size, draw, rx, ry) {
      const c = global.document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      t.repeat.set(rx || 1, ry || rx || 1); return t;
    }
    const R0 = rng(11);
    const grassTex = canvasTex(256, (g, s) => { g.fillStyle = '#6f8f4e'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) { const v = R0(); g.fillStyle = v < 0.5 ? 'rgba(92,124,60,0.55)' : v < 0.85 ? 'rgba(132,160,84,0.5)' : 'rgba(170,176,110,0.45)';
        g.fillRect(R0() * s, R0() * s, 1 + R0() * 2, 2 + R0() * 4); } }, 70);
    const woodTex = canvasTex(256, (g, s) => { g.fillStyle = '#b98a5a'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 70; i++) { g.strokeStyle = 'rgba(110,72,40,' + (0.08 + R0() * 0.18) + ')'; g.lineWidth = 1 + R0() * 2;
        const y = R0() * s; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y + R0() * 6 - 3, s * 0.6, y + R0() * 6 - 3, s, y); g.stroke(); } });
    const plankTex = canvasTex(256, (g, s) => { for (let i = 0; i < 8; i++) { g.fillStyle = 'hsl(30,' + (34 + R0() * 10) + '%,' + (44 + R0() * 9) + '%)';
      g.fillRect(0, i * s / 8, s, s / 8 - 2); g.fillStyle = 'rgba(60,40,20,0.5)'; g.fillRect(0, i * s / 8 + s / 8 - 2, s, 2); } }, 2);
    const gravelTex = canvasTex(128, (g, s) => { g.fillStyle = '#b9ad98'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (120 + R0() * 80 | 0) + ',' + (110 + R0() * 70 | 0) + ',' + (90 + R0() * 60 | 0) + ',0.8)'; g.fillRect(R0() * s, R0() * s, 2, 2); } }, 1, 6);

    const M = (color, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.8 }, extra || {}));
    const MAT = {
      grass: M(0xffffff, { map: grassTex, roughness: 1 }), wood: M(0xffffff, { map: woodTex, roughness: 0.65 }),
      woodDark: M(0x6b4a2e, { roughness: 0.6 }), plank: M(0xffffff, { map: plankTex, roughness: 0.75 }),
      gravel: M(0xffffff, { map: gravelTex, roughness: 1 }), hub: M(0x2b2b2b, { roughness: 0.4, metalness: 0.6 }),
      metal: M(0x202020, { roughness: 0.45, metalness: 0.7 }), white: M(0xf2efe8), linen: M(0xe6dccb), blanket: M(0x8a5a44),
      cushion: M(0xc98a4b), fabricGreen: M(0x5f7558), fabricBlue: M(0x4a6378), rock: M(0x8c8a84, { flatShading: true, roughness: 1 }),
      trunk: M(0x5c4030), leaf: M(0x4f7a3a, { flatShading: true }), leafDark: M(0x355e33, { flatShading: true }), bush: M(0x5d8a43, { flatShading: true }),
      water: M(0x4f7d96, { roughness: 0.08, metalness: 0.2 }), hill: M(0x7f9a6a, { flatShading: true, roughness: 1 }),
      person: M(0x3d4a55, { roughness: 0.7 }), pot: M(0xa65f3c), mat: M(0x7a9a8c), fire: M(0xff8a2a, { emissive: 0xff6a10, emissiveIntensity: 0 }),
      stove: M(0x1d1d1d, { roughness: 0.5, metalness: 0.5 })
    };

    // ---------------- lumières ----------------
    const hemi = new T.HemisphereLight(0xdfe9f5, 0x5d6b4a, 0.9); scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff1dc, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
    const moon = new T.DirectionalLight(0x8fa6ff, 0); moon.position.set(-30, 40, -20); scene.add(moon);
    const lamp = new T.PointLight(0xffd8a8, 3, 0, 2); scene.add(lamp);
    const fireLight = new T.PointLight(0xff7a30, 0, 8, 2); scene.add(fireLight);

    // étoiles
    const starGeo = new T.BufferGeometry(), sp = [], R1 = rng(5);
    for (let i = 0; i < 900; i++) { const a = R1() * Math.PI * 2, h = 0.08 + R1() * 0.92, r = 700;
      sp.push(r * Math.cos(a) * Math.sqrt(1 - h * h), r * h, r * Math.sin(a) * Math.sqrt(1 - h * h)); }
    starGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(stars);

    // ---------------- paysage fixe ----------------
    const ground = new T.Mesh(new T.CircleGeometry(260, 72).rotateX(-Math.PI / 2), MAT.grass); ground.receiveShadow = true; scene.add(ground);
    const land = new T.Group(); scene.add(land);
    const R2 = rng(23);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + R2() * 0.4, r = 150 + R2() * 70;
      const h = new T.Mesh(new T.IcosahedronGeometry(1, 2), MAT.hill); h.scale.set(40 + R2() * 40, 10 + R2() * 14, 30 + R2() * 30);
      h.position.set(Math.cos(a) * r, -2, Math.sin(a) * r); land.add(h); }
    const pond = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), MAT.water); pond.position.y = 0.015; land.add(pond);
    const path = new T.Mesh(new T.PlaneGeometry(1.3, 14).rotateX(-Math.PI / 2), MAT.gravel); path.position.y = 0.01; path.receiveShadow = true; land.add(path);
    // arbres, buissons, rochers en instances (placés selon la taille du dôme)
    const trunkI = new T.InstancedMesh(new T.CylinderGeometry(0.12, 0.2, 1, 7).translate(0, 0.5, 0), MAT.trunk, 60);
    const coneI = new T.InstancedMesh(new T.ConeGeometry(1, 1, 8).translate(0, 0.5, 0), MAT.leafDark, 60);
    const roundI = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), MAT.leaf, 60);
    const bushI = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), MAT.bush, 50);
    const rockI = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), MAT.rock, 30);
    [trunkI, coneI, roundI, bushI, rockI].forEach(m => { m.castShadow = true; m.receiveShadow = true; land.add(m); });

    function placeLandscape(rb) {
      const r = rng(42), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), up = new T.Vector3(0, 1, 0);
      const free = (x, z) => !(Math.abs(x) < 3 && z > 0) && !(x < -10 && x > -22 && z < -4 && z > -16);
      let nt = 0, nc = 0, nr = 0;
      for (let i = 0; i < 60; i++) { let x, z, k = 0; do { const a = r() * Math.PI * 2, d = rb + 8 + r() * 55; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!free(x, z) && ++k < 20);
        const h = 3 + r() * 5, conif = r() < 0.45;
        q.setFromAxisAngle(up, r() * 6); m4.compose(p.set(x, 0, z), q, s.set(1 + h * 0.06, conif ? h * 0.4 : h * 0.55, 1 + h * 0.06)); trunkI.setMatrixAt(nt++, m4);
        if (conif) { m4.compose(p.set(x, h * 0.3, z), q, s.set(h * 0.28, h * 0.85, h * 0.28)); coneI.setMatrixAt(nc++, m4); }
        else { m4.compose(p.set(x, h * 0.62, z), q, s.set(h * 0.3, h * 0.27, h * 0.3)); roundI.setMatrixAt(nr++, m4); } }
      trunkI.count = nt; coneI.count = nc; roundI.count = nr;
      for (let i = 0; i < 50; i++) { let x, z, k = 0; do { const a = r() * Math.PI * 2, d = rb + 3.5 + r() * 20; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (!free(x, z) && ++k < 20);
        const sc = 0.35 + r() * 0.6; m4.compose(p.set(x, sc * 0.5, z), q.setFromAxisAngle(up, r() * 6), s.set(sc * 1.3, sc, sc * 1.2)); bushI.setMatrixAt(i, m4); }
      for (let i = 0; i < 30; i++) { const a = r() * Math.PI * 2, d = rb + 4 + r() * 25, sc = 0.15 + r() * 0.5;
        m4.compose(p.set(Math.cos(a) * d, sc * 0.3, Math.sin(a) * d), q.setFromEuler(new T.Euler(r(), r() * 6, r())), s.set(sc * 1.4, sc, sc)); rockI.setMatrixAt(i, m4); }
      [trunkI, coneI, roundI, bushI, rockI].forEach(m => { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); });
      pond.scale.set(4.5, 1, 2.8); pond.position.set(-16, 0.015, -10);
      path.position.set(0, 0.01, rb + 7);
      const ext = rb + 12; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix();
    }

    // ---------------- état ----------------
    const st = { dome: null, sizes: null, key: '', windows: new Set(), color: '#ece4d0', entry: null, usage: 'sejour', outdoor: new Set(),
      night: 0, nightTarget: 0, mode: 'ext', auto: !reduce, lastUser: -1e9 };
    const domeG = new T.Group(), entryG = new T.Group(), inG = new T.Group(), outG = new T.Group();
    scene.add(domeG); domeG.add(entryG); scene.add(inG, outG);
    let cover = null, wins = null, struts = null, hubs = null, plat = null, geo = null;
    const clip = new T.Plane(new T.Vector3(0, 0, -1), 0);          // coupe : garde la moitié arrière
    const coverMat = new T.MeshStandardMaterial({ color: st.color, roughness: 0.92, side: T.DoubleSide, emissive: 0xffb36b, emissiveIntensity: 0 });
    const winMat = new T.MeshPhysicalMaterial({ color: 0xdff0f7, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.26, side: T.DoubleSide,
      depthWrite: false, emissive: 0xffc58a, emissiveIntensity: 0 });
    // matériaux propres au dôme et à l'entrée (la coupe les tranche, pas les meubles)
    const DM = { wood: MAT.wood.clone(), woodDark: MAT.woodDark.clone(), plank: MAT.plank.clone(), hub: MAT.hub.clone(), metal: MAT.metal.clone() };
    const strutMat = DM.wood;
    const clipped = [coverMat, winMat, DM.wood, DM.woodDark, DM.plank, DM.hub, DM.metal];

    // géométrie publique tirée du moteur : centre de la sphère à y = cy
    function domeGeo(dome) {
      const ys = dome.points.map(p => p.y), yMin = Math.min(...ys), R = dome.params.radius, cy = PLAT - yMin;
      const P = new Map(dome.points.map(p => [p._id, new T.Vector3(p.x, p.y + cy, p.z)]));
      const sel = dome.lines.filter(l => l.selvage);
      // tour de la base dans l'ordre
      const adj = new Map(); sel.forEach(l => { const [a, b] = l.pointIds; (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); });
      const ring = []; if (sel.length) { let prev = null, cur = sel[0].pointIds[0]; do { ring.push(cur); const nx = adj.get(cur).find(x => x !== prev); prev = cur; cur = nx; } while (cur !== ring[0] && ring.length <= sel.length); }
      const rb = Math.max(...ring.map(i => Math.hypot(P.get(i).x, P.get(i).z)));
      // face d'entrée : face du bas la plus tournée vers +z
      const selSet = new Set(sel.map(l => l.pointIds.slice().sort().join('-')));
      let entryFace = -1, best = -9;
      dome.faces.forEach((f, i) => { const ids = f.pointIds; for (let k = 0; k < 3; k++) { const a = ids[k], b = ids[(k + 1) % 3];
        if (selSet.has([a, b].sort().join('-'))) { const m = P.get(a).clone().add(P.get(b)).multiplyScalar(0.5), sc = m.z / Math.hypot(m.x, m.z);
          if (sc > best) { best = sc; entryFace = i; } } } });
      const ef = dome.faces[entryFace].pointIds, baseIds = ef.filter(i => ring.includes(i));
      const mid = P.get(baseIds[0]).clone().add(P.get(baseIds[1])).multiplyScalar(0.5); mid.y = PLAT;
      const dir = new T.Vector3(mid.x, 0, mid.z).normalize();
      return { P, R, cy, ring, rb, entryFace, mid, dir, apexY: cy + R };
    }

    function buildDome() {
      const d = st.dome, g = geo;
      [cover, wins, struts, hubs, plat].forEach(m => { if (m) { domeG.remove(m); m.geometry.dispose(); } });
      // plateau
      const sh = new T.Shape(g.ring.map(i => { const p = g.P.get(i), k = (Math.hypot(p.x, p.z) + 0.12) / Math.hypot(p.x, p.z); return new T.Vector2(p.x * k, -p.z * k); }));
      const pg = new T.ExtrudeGeometry(sh, { depth: PLAT, bevelEnabled: false }).rotateX(-Math.PI / 2);
      plat = new T.Mesh(pg, DM.plank); plat.castShadow = plat.receiveShadow = true; domeG.add(plat);
      // barres et nœuds
      const r = 0.032 + 0.002 * g.R, up = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), c = new T.Vector3();
      struts = new T.InstancedMesh(new T.CylinderGeometry(r, r, 1, 6), strutMat, d.lines.length);
      d.lines.forEach((l, i) => { const a = g.P.get(l.pointIds[0]), b = g.P.get(l.pointIds[1]), v = b.clone().sub(a), len = v.length();
        q.setFromUnitVectors(up, v.normalize()); m4.compose(c.copy(a).add(b).multiplyScalar(0.5), q, s.set(1, len, 1)); struts.setMatrixAt(i, m4); });
      hubs = new T.InstancedMesh(new T.IcosahedronGeometry(r * 1.55, 1), DM.hub, d.points.length);
      d.points.forEach((p, i) => { m4.makeTranslation(g.P.get(p._id).x, g.P.get(p._id).y, g.P.get(p._id).z); hubs.setMatrixAt(i, m4); });
      [struts, hubs].forEach(m => { m.castShadow = true; m.receiveShadow = true; domeG.add(m); });
      buildCover();
    }

    // toile et fenêtres : chaque triangle garde son numéro de face (pour le clic)
    function buildCover() {
      const d = st.dome, g = geo, k = 1 + 0.05 / g.R, center = new T.Vector3(0, g.cy, 0);
      [cover, wins].forEach(m => { if (m) { domeG.remove(m); m.geometry.dispose(); } });
      const pos = { c: [], w: [] }, map = { c: [], w: [] };
      d.faces.forEach((f, i) => { const w = st.windows.has(i) ? 'w' : 'c';
        f.pointIds.forEach(id => { const p = g.P.get(id).clone().sub(center).multiplyScalar(k).add(center); pos[w].push(p.x, p.y, p.z); }); map[w].push(i); });
      const mk = (arr, mat) => { const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); bg.computeVertexNormals(); return new T.Mesh(bg, mat); };
      cover = mk(pos.c, coverMat); cover.castShadow = cover.receiveShadow = true; cover.userData.faceMap = map.c; domeG.add(cover);
      wins = mk(pos.w, winMat); wins.userData.faceMap = map.w; wins.renderOrder = 2; domeG.add(wins);
    }

    // ---------------- petits modèles (boîtes, cylindres) ----------------
    const box = (w, h, dp, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, dp), mat); m.position.set(x || 0, (y || 0) + h / 2, z || 0); m.castShadow = m.receiveShadow = true; return m; };
    const cyl = (rt, rbot, h, mat, x, y, z, seg) => { const m = new T.Mesh(new T.CylinderGeometry(rt, rbot, h, seg || 16), mat); m.position.set(x || 0, (y || 0) + h / 2, z || 0); m.castShadow = m.receiveShadow = true; return m; };
    const grp = (...ch) => { const g = new T.Group(); ch.forEach(c => g.add(c)); return g; };
    const at = (g, x, z, ry, y) => { g.position.set(x, y === undefined ? 0 : y, z); g.rotation.y = ry || 0; return g; };
    const coverCol = () => new T.MeshStandardMaterial({ color: st.color, roughness: 0.92, side: T.DoubleSide });

    // silhouette de 1,75 m pour l'échelle
    function person() { const g = grp(cyl(0.065, 0.055, 0.86, MAT.person, -0.1, 0, 0, 8), cyl(0.065, 0.055, 0.86, MAT.person, 0.1, 0, 0, 8),
      cyl(0.19, 0.15, 0.6, MAT.person, 0, 0.84, 0, 12), cyl(0.05, 0.045, 0.62, MAT.person, -0.25, 0.8, 0, 8), cyl(0.05, 0.045, 0.62, MAT.person, 0.25, 0.8, 0, 8),
      cyl(0.05, 0.05, 0.08, MAT.person, 0, 1.43, 0, 8), (() => { const h = new T.Mesh(new T.SphereGeometry(0.115, 16, 12), MAT.person); h.position.y = 1.62; h.scale.y = 1.15; h.castShadow = true; return h; })());
      g.children[3].rotation.z = -0.08; g.children[4].rotation.z = 0.08; return g; }
    const bed = () => grp(box(1.7, 0.3, 2.1, MAT.wood), box(1.6, 0.2, 2.0, MAT.white, 0, 0.3), box(1.62, 0.06, 1.2, MAT.blanket, 0, 0.5, 0.35),
      box(0.55, 0.12, 0.35, MAT.linen, -0.4, 0.5, -0.75), box(0.55, 0.12, 0.35, MAT.linen, 0.4, 0.5, -0.75), box(1.7, 0.7, 0.08, MAT.wood, 0, 0.3, -1.05),
      box(0.4, 0.45, 0.4, MAT.wood, -1.15, 0, -0.8), box(0.4, 0.45, 0.4, MAT.wood, 1.15, 0, -0.8));
    const sofa = () => grp(box(2.0, 0.42, 0.85, MAT.fabricBlue), box(2.0, 0.45, 0.2, MAT.fabricBlue, 0, 0.42, -0.33), box(0.18, 0.25, 0.85, MAT.fabricBlue, -0.91, 0.42), box(0.18, 0.25, 0.85, MAT.fabricBlue, 0.91, 0.42),
      box(0.5, 0.1, 0.45, MAT.cushion, -0.5, 0.42, 0.05), box(0.5, 0.1, 0.45, MAT.linen, 0.5, 0.42, 0.05));
    const table = (w, dp) => grp(box(w, 0.05, dp, MAT.wood, 0, 0.72), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.06, 0.72, 0.06, MAT.woodDark, a * (w / 2 - 0.08), 0, b * (dp / 2 - 0.08))));
    const chair = () => grp(box(0.42, 0.04, 0.42, MAT.wood, 0, 0.44), box(0.42, 0.45, 0.04, MAT.wood, 0, 0.48, -0.19), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.035, 0.44, 0.035, MAT.woodDark, a * 0.18, 0, b * 0.18)));
    const rug = (r, mat) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 0.015, 40), mat); m.position.y = 0.008; m.receiveShadow = true; return m; };
    const plant = (h) => { const p = cyl(0.16, 0.12, 0.3, MAT.pot); const l = new T.Mesh(new T.IcosahedronGeometry(0.25 + h * 0.2, 1), MAT.leaf); l.position.y = 0.3 + h * 0.3; l.castShadow = true; return grp(p, l); };
    function stove(x, z) {
      const r = Math.hypot(x, z), top = geo.cy + Math.sqrt(Math.max(0, geo.R * geo.R - r * r)) + 0.3 - PLAT;
      return at(grp(cyl(0.25, 0.25, 0.75, MAT.stove, 0, 0, 0, 20), cyl(0.07, 0.07, Math.max(0.5, top - 0.75), MAT.metal, 0, 0.75, 0, 12), box(0.9, 0.02, 0.9, MAT.rock, 0, 0, 0)), x, z, 0, PLAT);
    }

    function buildInterior() {
      while (inG.children.length) inG.remove(inG.children[0]);
      const rb = geo.rb, f = Math.min(1, rb / 2.6), L = [];
      const put = (g, x, z, ry) => { L.push(at(g, x * f, z * f, ry, PLAT)); };
      if (st.usage === 'sejour') { put(rug(1.1 * Math.max(f, 0.7), MAT.fabricGreen), 0, -0.4); put(sofa(), 0, -1.35, 0); put(table(0.9, 0.5), 0, -0.25, 0); L[L.length - 1].scale.y = 0.6;
        put(table(1.2, 0.8), 1.05, 0.95, 0); put(chair(), 1.05, 0.38, 0); put(chair(), 1.05, 1.52, Math.PI); L.push(stove(-1.35 * f, 0.6 * f)); put(plant(0.6), 1.7, -0.9); }
      else if (st.usage === 'chambre') { put(rug(1.2 * Math.max(f, 0.7), MAT.linen), 0, 0.5); put(bed(), 0, -0.55, 0); put(plant(0.5), -1.6, 0.9); put(chair(), 1.5, 0.8, -2.2); }
      else if (st.usage === 'bureau') { put(table(1.4, 0.7), 0, -1.2, 0); put(chair(), 0, -0.7, Math.PI); put(grp(box(1.0, 1.8, 0.35, MAT.wood), box(0.9, 0.03, 0.3, MAT.woodDark, 0, 0.6), box(0.9, 0.03, 0.3, MAT.woodDark, 0, 1.2)), -1.45, 0.2, Math.PI / 2);
        put(sofa(), 1.2, 0.9, -Math.PI / 2); L[L.length - 1].scale.set(0.6, 1, 1); put(plant(0.8), 1.5, -1.2); }
      else if (st.usage === 'yoga') { [-0.9, 0, 0.9].forEach(x => put(box(0.6, 0.012, 1.8, MAT.mat), x, -0.2, 0));
        [[-1.4, 1.1], [1.4, 1.1], [0, 1.5]].forEach(([x, z]) => put(cyl(0.3, 0.3, 0.14, MAT.cushion, 0, 0, 0, 20), x, z));
        [[-1.6, -1.1], [1.6, -1.1]].forEach(([x, z]) => put(plant(0.9), x, z)); put(rug(1.3 * Math.max(f, 0.7), MAT.linen), 0, 0); }
      L.forEach(g => { inG.add(g); appear(g); });
    }

    function buildEntry() {
      while (entryG.children.length) entryG.remove(entryG.children[0]);
      const g = geo, ang = Math.atan2(g.dir.x, g.dir.z), out = Math.max(0, g.R - g.rb) + 0.18, col = coverCol();
      clipped.length = 7; const clipMe = mt => { mt.clippingPlanes = st.mode === 'coupe' ? [clip] : []; clipped.push(mt); return mt; }; clipMe(col);
      const E = new T.Group(); E.position.copy(g.mid); E.rotation.y = ang; entryG.add(E);
      let depth = 0;
      if (st.entry === 'aplomb' || st.entry === 'sas') {
        const len = st.entry === 'sas' ? out + 1.3 : out, w = st.entry === 'sas' ? 1.3 : 1.15, h = 2.15;
        // joues et toit qui relient la porte au dôme
        E.add(box(0.06, h, len + 0.3, st.entry === 'sas' ? col : DM.wood, -w / 2, 0, len / 2 - 0.15), box(0.06, h, len + 0.3, st.entry === 'sas' ? col : DM.wood, w / 2, 0, len / 2 - 0.15));
        [-1, 1].forEach(sgn => { const r = box(w * 0.62, 0.05, len + 0.45, st.entry === 'sas' ? col : DM.woodDark); r.position.set(sgn * w * 0.25, h + 0.16, len / 2 - 0.1); r.rotation.z = -sgn * 0.5; E.add(r); });
        // cadre et porte
        E.add(box(0.09, h, 0.12, DM.woodDark, -0.49, 0, len), box(0.09, h, 0.12, DM.woodDark, 0.49, 0, len), box(1.07, 0.1, 0.12, DM.woodDark, 0, h - 0.05, len),
          box(0.88, 2.02, 0.05, DM.wood, 0, 0.03, len + 0.02), cyl(0.025, 0.025, 0.04, DM.metal, 0.33, 1.0, len + 0.06, 10));
        E.add(box(1.4, 0.06, 0.9, DM.plank, 0, -0.06, len + 0.45));
        depth = len + 0.9;
      } else if (st.entry === 'zip') {
        const ids = st.dome.faces[g.entryFace].pointIds.map(i => g.P.get(i)), center = new T.Vector3(0, g.cy, 0);
        const pts = ids.map(p => p.clone().sub(center).multiplyScalar(1 + 0.08 / g.R).add(center));
        const bg = new T.BufferGeometry().setFromPoints(pts); bg.setIndex([0, 1, 2]); bg.computeVertexNormals();
        const panel = new T.Mesh(bg, clipMe(new T.MeshStandardMaterial({ color: new T.Color(st.color).multiplyScalar(0.55), roughness: 0.9, side: T.DoubleSide })));
        entryG.add(panel);
        const base = pts.slice().sort((a, b) => a.y - b.y), top = base[2], bot = base[0].clone().add(base[1]).multiplyScalar(0.5);
        const v = top.clone().sub(bot), zip = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, v.length(), 6), DM.metal);
        zip.position.copy(bot).add(top).multiplyScalar(0.5); zip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); entryG.add(zip);
        depth = 0.2;
      }
      g.entryDepth = depth;
    }

    function buildOutdoor() {
      while (outG.children.length) outG.remove(outG.children[0]);
      const g = geo, rb = g.rb, ang = Math.atan2(g.dir.x, g.dir.z), z0 = g.mid.length() + (g.entryDepth || 0.2) + 0.05, L = [];
      const F = new T.Group(); F.rotation.y = ang; outG.add(F);     // repère : +z = devant l'entrée
      const deck = st.outdoor.has('terrasse'), dw = Math.min(5.2, Math.max(3, rb * 1.7)), dd = 2.8, dy = deck ? 0.22 : 0;
      if (deck) { const d = box(dw, 0.22, dd, MAT.plank, 0, 0, z0 + dd / 2); F.add(d); L.push(d); }
      if (st.outdoor.has('transats')) [-1, 1].forEach(s => { const t = grp(box(0.62, 0.28, 1.7, MAT.wood), box(0.6, 0.08, 1.2, MAT.linen, 0, 0.28, 0.2));
        const back = box(0.6, 0.08, 0.7, MAT.linen); back.position.set(0, 0.55, -0.6); back.rotation.x = 0.75; t.add(back);
        L.push(at(t, (deck ? dw / 2 - 0.6 : rb * 0.8) * (s > 0 ? 1 : 0.35) + (s > 0 ? 0 : -0.1), z0 + (deck ? 1.3 : 1.6) + (s > 0 ? 0 : 0.1), s > 0 ? -0.3 : -0.15, dy)); });
      if (st.outdoor.has('salon')) { const x = -(deck ? dw / 2 + 1.6 : rb * 0.7 + 1.4), z = z0 + 0.6;
        const arm = () => grp(box(0.8, 0.4, 0.75, MAT.wood), box(0.8, 0.5, 0.12, MAT.wood, 0, 0.4, -0.32), box(0.7, 0.1, 0.6, MAT.cushion, 0, 0.4, 0.03));
        L.push(at(arm(), x - 0.6, z, 0.5), at(arm(), x + 0.7, z, -0.5), at(grp(cyl(0.35, 0.35, 0.05, MAT.wood, 0, 0.42), cyl(0.05, 0.08, 0.42, MAT.woodDark)), x, z + 0.9)); }
      if (st.outdoor.has('brasero')) { const x = (deck ? dw / 2 + 2.2 : rb + 2.0), z = z0 + 1.6;
        const fire = new T.Mesh(new T.ConeGeometry(0.22, 0.45, 9), MAT.fire); fire.position.y = 0.42; fire.name = 'fire';
        L.push(at(grp(cyl(0.45, 0.32, 0.3, MAT.metal, 0, 0.08, 0, 20), cyl(0.06, 0.06, 0.08, MAT.metal), fire,
          ...[0, 2.1, 4.2].map(a => { const lg = cyl(0.17, 0.17, 0.9, MAT.trunk); lg.rotation.z = Math.PI / 2; lg.position.set(Math.cos(a) * 1.15, 0.17, Math.sin(a) * 1.15); lg.rotation.y = -a; return lg; })), x, z)); }
      if (st.outdoor.has('jardinieres')) [-2.3, -1.6, 1.6, 2.3, 3.4].forEach((a, i) => { const r = rb + 0.55;
        L.push(at(grp(box(0.9, 0.4, 0.4, MAT.wood), ...[-0.25, 0.08, 0.3].map(x => { const l = new T.Mesh(new T.IcosahedronGeometry(0.2 + (i % 2) * 0.06, 1), i % 2 ? MAT.leaf : MAT.bush); l.position.set(x, 0.5, 0); l.castShadow = true; return l; })),
          Math.sin(a) * r, Math.cos(a) * r, a + Math.PI / 2)); });
      L.forEach(o => { F.add(o); appear(o); });
      // personnage pour l'échelle, à droite de l'entrée
      const p = at(person(), rb + 1.0, Math.max(0.3, rb * 0.35), -0.6); F.add(p);
      st.fire = F.getObjectByName('fire') || null;
    }

    // ---------------- animations ----------------
    const anims = [];
    function appear(obj) { if (reduce) return; const s = obj.scale.clone(); obj.scale.multiplyScalar(0.001); anims.push({ t: 0, dur: 0.55, f: k => obj.scale.copy(s).multiplyScalar(Math.max(0.001, easeBack(k))) }); }
    function tween(dur, f) { if (reduce) { f(1); return; } anims.push({ t: 0, dur, f }); }

    // caméra : orbite autour du dôme (extérieur, coupe) ou regard depuis le centre (intérieur)
    const cam = { yaw: 0.55, pitch: 0.28, dist: 12, target: new T.Vector3(0, 1.5, 0), goal: null };
    function camGoal(mode) {
      const g = geo; if (!g) return null; const h = g.apexY;
      if (mode === 'int') return { yaw: Math.atan2(g.dir.x, g.dir.z), pitch: -0.2, dist: 0.01, target: g.dir.clone().multiplyScalar(g.rb * 0.62).setY(PLAT + 1.55) };
      if (mode === 'coupe') return { yaw: cam.yaw, pitch: 0.42, dist: g.R * 2.6 + 6, target: new T.Vector3(0, h * 0.35, 0) };
      return { yaw: cam.yaw, pitch: 0.3, dist: g.R * 2.8 + 8, target: new T.Vector3(0, h * 0.42, 0) };
    }
    function applyCam() {
      if (st.mode === 'int') { const dir = new T.Vector3(Math.sin(cam.yaw + Math.PI) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw + Math.PI) * Math.cos(cam.pitch));
        camera.position.copy(cam.target); camera.lookAt(cam.target.clone().add(dir)); return; }
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.target.x + cam.dist * Math.sin(cam.yaw) * cp, cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * Math.cos(cam.yaw) * cp);
      if (camera.position.y < 0.4) camera.position.y = 0.4;
      camera.lookAt(cam.target);
    }

    // jour / nuit
    const cDayFog = new T.Color(0xcfdde6), cNightFog = new T.Color(0x0b1322), cTmp = new T.Color();
    function applyLight(n) {
      const el = lerp(0.62, -0.12, n), az = 0.9, sunDir = new T.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      su.sunPosition.value.copy(sunDir); sun.position.copy(sunDir).multiplyScalar(60); sun.target.position.set(0, 0, 0);
      sun.intensity = 2.6 * (1 - n) * (1 - n); hemi.intensity = lerp(0.9, 0.07, n); moon.intensity = 0.35 * n;
      scene.environmentIntensity = lerp(0.55, 0.04, n); renderer.toneMappingExposure = lerp(0.8, 0.95, n);
      sky.visible = n < 0.75; scene.background = n >= 0.75 ? cNightFog : null;
      scene.fog.color.copy(cTmp.copy(cDayFog).lerp(cNightFog, n)); stars.material.opacity = Math.max(0, (n - 0.4) / 0.6);
      lamp.intensity = lerp(9, 22, n); lamp.color.setHex(n > 0.5 ? 0xffc890 : 0xfff3e0);
      coverMat.emissiveIntensity = 0.14 * n; winMat.emissiveIntensity = 0.9 * n; winMat.opacity = lerp(0.26, 0.55, n);
      MAT.fire.emissiveIntensity = 0.5 + 2.5 * n; fireLight.intensity = st.fire ? 6 * n : 0;
    }

    // ---------------- boucle d'affichage ----------------
    let last = 0, visible = true, running = false;
    function frame(ts) {
      running = false; const dt = Math.min(0.1, last ? (ts - last) / 1000 : 0.016); last = ts;
      for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt / a.dur; a.f(ease(Math.min(1, a.t)) === 1 ? 1 : Math.min(1, a.t)); if (a.t >= 1) { a.f(1); anims.splice(i, 1); } }
      if (cam.goal) { const g = cam.goal, k = reduce ? 1 : Math.min(1, dt * 3.2);
        cam.yaw = lerp(cam.yaw, g.yaw, k); cam.pitch = lerp(cam.pitch, g.pitch, k); cam.dist = lerp(cam.dist, g.dist, k); cam.target.lerp(g.target, k);
        if (Math.abs(cam.dist - g.dist) < 0.01 && Math.abs(cam.yaw - g.yaw) < 0.002 && cam.target.distanceTo(g.target) < 0.005) cam.goal = null; }
      if (st.auto && st.mode !== 'int' && !drag && !cam.goal && performance.now() - st.lastUser > 6000) cam.yaw += dt * 0.08;
      if (Math.abs(st.night - st.nightTarget) > 0.001) { st.night = reduce ? st.nightTarget : lerp(st.night, st.nightTarget, Math.min(1, dt * 2.2)); applyLight(st.night); }
      if (st.fire) { const fl = 0.85 + 0.15 * Math.sin(ts * 0.013) * Math.sin(ts * 0.007); st.fire.scale.set(1, fl, 1); fireLight.intensity = 6 * st.night * fl; }
      if (st.mode === 'coupe') clip.normal.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
      applyCam(); renderer.render(scene, camera);
      if (visible) { running = true; global.requestAnimationFrame(frame); }
    }
    function kick() { if (!running && visible) { running = true; global.requestAnimationFrame(frame); } }
    if (global.IntersectionObserver) new global.IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(canvas);

    function resize() {
      const r = canvas.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); applyCam(); renderer.render(scene, camera);
    }
    if (global.addEventListener) global.addEventListener('resize', resize);

    // ---------------- souris, doigt ----------------
    const ray = new T.Raycaster(), ptr = new Map();
    let drag = null, start = null, pinch = 0;
    function ndc(x, y) { const r = canvas.getBoundingClientRect(); return new T.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); }
    function pick(x, y) {
      if (!cover) return -1; applyCam(); camera.updateMatrixWorld(); ray.setFromCamera(ndc(x, y), camera);
      const hits = ray.intersectObjects([cover, wins], false).filter(h => st.mode !== 'coupe' || clip.distanceToPoint(h.point) >= -0.001);
      return hits.length ? hits[0].object.userData.faceMap[hits[0].faceIndex] : -1;
    }
    canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId);
      if (ptr.size === 1) { drag = [e.clientX, e.clientY]; start = [e.clientX, e.clientY]; } else { start = null; const p = [...ptr.values()]; pinch = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); }
      st.lastUser = performance.now(); cam.goal = null; kick(); });
    canvas.addEventListener('pointermove', e => { if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 2) { const p = [...ptr.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (pinch) zoom(pinch / d); pinch = d; return; }
      if (!drag) return; const s = st.mode === 'int' ? -0.004 : 0.008;
      cam.yaw -= (e.clientX - drag[0]) * s; cam.pitch = Math.max(st.mode === 'int' ? -0.6 : 0.02, Math.min(st.mode === 'int' ? 0.9 : 1.25, cam.pitch + (e.clientY - drag[1]) * (st.mode === 'int' ? 0.004 : 0.006)));
      drag = [e.clientX, e.clientY]; st.lastUser = performance.now(); kick(); });
    const up = e => { const click = start && ptr.size === 1 && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5;
      ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; if (!ptr.size) { drag = null; start = null; }
      if (click && api.onPick) { const i = pick(e.clientX, e.clientY); if (i >= 0) api.onPick(i); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); drag = null; start = null; });
    function zoom(f) { if (st.mode === 'int' || !geo) return; cam.dist = Math.max(geo.R * 1.3 + 1, Math.min(geo.R * 6 + 20, cam.dist * f)); st.lastUser = performance.now(); kick(); }
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1 / 1.1 : 1.1); }, { passive: false });

    // ---------------- interface publique ----------------
    const api = {
      kind: '3d', onPick: null,
      // dome, sizes ; windows (Set), color, entry, usage, outdoor (Set)
      update(u) {
        const key = u.dome.params.detail + '|' + u.dome.params.radius;
        const newDome = key !== st.key, oldR = geo ? geo.R : null;
        if (newDome) { st.dome = u.dome; st.sizes = u.sizes; st.key = key; geo = domeGeo(u.dome); placeLandscape(geo.rb); lamp.position.set(0, geo.apexY - 0.6, 0); }
        const winKey = [...u.windows].sort((a, b) => a - b).join(','), outKey = [...u.outdoor].sort().join(',');
        const colorChanged = u.color !== st.color, entryChanged = newDome || u.entry !== st.entry || colorChanged, usageChanged = newDome || u.usage !== st.usage;
        const outChanged = entryChanged || outKey !== [...st.outdoor].sort().join(','), winChanged = winKey !== [...st.windows].sort((a, b) => a - b).join(',');
        st.windows = new Set(u.windows); st.color = u.color; st.entry = u.entry; st.usage = u.usage; st.outdoor = new Set(u.outdoor);
        coverMat.color.set(st.color);
        if (newDome) { buildDome();
          if (oldR) { const k0 = oldR / geo.R; tween(0.7, k => domeG.scale.setScalar(lerp(k0, 1, k))); }
          else tween(1.1, k => domeG.scale.set(1, Math.max(0.001, k), 1));
          cam.goal = camGoal(st.mode); if (!oldR) { const g = cam.goal; cam.dist = g.dist * 1.5; cam.pitch = 0.5; cam.target.copy(g.target); } }
        else if (winChanged) buildCover();
        if (entryChanged) buildEntry();
        if (usageChanged) buildInterior();
        if (outChanged) buildOutdoor();
        applyLight(st.night); kick();
      },
      setNight(on) { st.nightTarget = on ? 1 : 0; kick(); },
      setMode(m) { st.mode = m; clipped.forEach(mt => { mt.clippingPlanes = m === 'coupe' ? [clip] : []; mt.needsUpdate = true; });
        cam.goal = camGoal(m); if (m === 'int') { const g = cam.goal; cam.yaw = g.yaw; cam.pitch = g.pitch; cam.dist = g.dist; cam.target.copy(g.target); cam.goal = null; }
        camera.fov = m === 'int' ? 68 : 42; camera.updateProjectionMatrix(); kick(); },
      setAuto(on) { st.auto = on && !reduce; },
      get mode() { return st.mode; }, get night() { return st.nightTarget; }, get color() { return st.color; },
      pick, resize,
      busy() { return anims.length > 0 || !!cam.goal || Math.abs(st.night - st.nightTarget) > 0.001; },
      // pour les tests : centre à l'écran d'une face, et face la mieux tournée vers le visiteur
      faceScreen(i) { applyCam(); camera.updateMatrixWorld(); domeG.updateMatrixWorld(true);
        const ids = st.dome.faces[i].pointIds, c = new T.Vector3(); ids.forEach(id => c.add(geo.P.get(id))); c.multiplyScalar(1 / 3);
        const center = new T.Vector3(0, geo.cy, 0); c.sub(center).multiplyScalar(1 + 0.05 / geo.R).add(center); c.applyMatrix4(domeG.matrixWorld).project(camera);
        const r = canvas.getBoundingClientRect(); return [r.left + (c.x + 1) / 2 * r.width, r.top + (1 - c.y) / 2 * r.height]; },
      frontFace() { const toCam = camera.position.clone(), center = new T.Vector3(0, geo.cy, 0), list = [];
        st.dome.faces.forEach((f, i) => { const c = new T.Vector3(); f.pointIds.forEach(id => c.add(geo.P.get(id))); c.multiplyScalar(1 / 3);
          const n = c.clone().sub(center).normalize(), v = toCam.clone().sub(c).normalize(); list.push([n.dot(v), i]); });
        list.sort((a, b) => b[0] - a[0]);
        for (const [, i] of list.slice(0, 40)) { const s = api.faceScreen(i); if (pick(s[0], s[1]) === i) return i; } return -1; },
      info() { return { entryFace: geo && geo.entryFace, inside: inG.children.length, outside: outG.children[0] ? outG.children[0].children.length : 0, apexY: geo && geo.apexY, camY: camera.position.y, night: st.night }; }
    };
    resize();
    return api;
  }

  const ClientScene = { available, create, PLAT };
  if (typeof module !== 'undefined' && module.exports) module.exports = ClientScene;
  else global.ClientScene = ClientScene;
})(typeof window !== 'undefined' ? window : globalThis);
