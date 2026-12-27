// ---------------------------------------------------------
// scene3d.js — Scène 3D de la vitrine (fiches NOMAD-2026-011 et 012)
// Écrite pour Nomad'Om, avec Three.js (bibliothèque libre, MIT) intégré au fichier.
//  - décor qui se fond dans la page : ciel en dégradé crème, brume, herbe en touffes,
//    lavandes, herbes de la pampa, oliviers, pas japonais, ombre de contact ;
//  - dôme en toile tendue : la toile se creuse entre les barres (les barres se devinent),
//    fenêtres PVC cristal à cadre noir, plateau rond en lames de bois ;
//  - entrées : porte d'aplomb, sas voûté, ouverture zippée ;
//  - aménagement intérieur (séjour, chambre, bureau, bien-être) et extérieur
//    (terrasse ronde, transats, salon, brasero, jardinières) ;
//  - vues : extérieur, « par dedans » (vue plongeante, parois coupées à 1,15 m), coupe ;
//    jour / nuit (le dôme devient une lanterne) ; cotes de hauteur et de diamètre ;
//  - animations : le dôme se dresse, change de taille, la toile s'efface pour montrer
//    l'ossature, les meubles apparaissent, la caméra glisse d'une vue à l'autre.
// La géométrie vient de DomeEngine (moteur vérifié) ; aucune donnée de fabrication.
// Si WebGL ou Three.js manque, client-app.js garde le rendu 2D.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const PLAT = 0.3;                       // hauteur du plateau (m)
  const CUT = 1.15;                       // hauteur de coupe de la vue « par dedans » (m au-dessus du plancher)
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeBack = t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function available() {
    if (!global.THREEKIT || !global.document) return false;
    try { const c = global.document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  function create(canvas, opts) {
    const K = global.THREEKIT, T = K.THREE, o = opts || {}, doc = global.document;
    const reduce = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.NeutralToneMapping || T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;   // neutre : garde la teinte de la toile
    renderer.localClippingEnabled = true;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, 0.05, 1500);
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new K.RoomEnvironment(), 0.04).texture;

    // ---------------- ciel : dégradé qui rejoint la couleur de la page ----------------
    const C = { dayTop: new T.Color(0xf8f5ee), dayHor: new T.Color(0xf4eee3), nightTop: new T.Color(0x070d1a), nightHor: new T.Color(0x1b2436) };
    const skyU = { top: { value: C.dayTop.clone() }, hor: { value: C.dayHor.clone() } };
    const sky = new T.Mesh(new T.SphereGeometry(700, 32, 16), new T.ShaderMaterial({ uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying float h; void main(){ gl_FragColor = vec4(mix(hor, top, smoothstep(0.0, 0.55, h)), 1.0);\n#include <colorspace_fragment>\n}' }));
    scene.add(sky);
    scene.fog = new T.Fog(C.dayHor.clone(), 20, 60);

    // ---------------- textures dessinées (aucun fichier image) ----------------
    function canvasTex(size, draw, rx, ry, srgb) {
      const c = doc.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb !== false) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
      t.repeat.set(rx || 1, ry || rx || 1); return t;
    }
    const R0 = rng(11);
    const grassTex = canvasTex(256, (g, s) => { g.fillStyle = '#7d8a55'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 3200; i++) { const v = R0(); g.fillStyle = v < 0.45 ? 'rgba(98,112,62,0.5)' : v < 0.8 ? 'rgba(140,150,92,0.45)' : 'rgba(176,170,118,0.4)';
        g.fillRect(R0() * s, R0() * s, 1 + R0() * 2, 2 + R0() * 4); } }, 60);
    const woodTex = canvasTex(256, (g, s) => { g.fillStyle = '#c29a6b'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 60; i++) { g.strokeStyle = 'rgba(120,80,45,' + (0.06 + R0() * 0.14) + ')'; g.lineWidth = 1 + R0() * 2;
        const y = R0() * s; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s * 0.3, y + R0() * 6 - 3, s * 0.6, y + R0() * 6 - 3, s, y); g.stroke(); } });
    const plankTex = canvasTex(512, (g, s) => { const n = 10; for (let i = 0; i < n; i++) { g.fillStyle = 'hsl(' + (27 + R0() * 6) + ',' + (38 + R0() * 10) + '%,' + (46 + R0() * 8) + '%)';
      g.fillRect(0, i * s / n, s, s / n); for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(90,55,25,' + R0() * 0.12 + ')'; g.fillRect(0, i * s / n + R0() * s / n, s, 1); }
      g.fillStyle = 'rgba(55,32,15,0.55)'; g.fillRect(0, (i + 1) * s / n - 3, s, 3); const cut = R0() * s; g.fillRect(cut, i * s / n, 3, s / n); } }, 1);
    // toile : trame fine (couleur et relief)
    const weave = canvasTex(256, (g, s) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) { g.fillStyle = 'rgba(0,0,0,' + (0.03 + R0() * 0.03) + ')'; g.fillRect(0, y, s, 1); }
      for (let x = 0; x < s; x += 2) { g.fillStyle = 'rgba(0,0,0,' + (0.02 + R0() * 0.03) + ')'; g.fillRect(x, 0, 1, s); }
      for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(255,255,255,' + R0() * 0.25 + ')'; g.fillRect(R0() * s, R0() * s, 2, 1); } }, 1, 1, false);
    const radial = (inner, outer, a) => canvasTex(128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, s * inner, s / 2, s / 2, s * outer);
      gr.addColorStop(0, 'rgba(30,22,12,' + a + ')'); gr.addColorStop(1, 'rgba(30,22,12,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });

    const M = (color, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, extra || {}));
    const MAT = {
      grass: M(0xffffff, { map: grassTex, roughness: 1 }), wood: M(0xffffff, { map: woodTex, roughness: 0.6 }), woodDark: M(0x6e4b2c, { roughness: 0.6 }),
      plank: M(0xffffff, { map: plankTex, roughness: 0.7 }), plankSide: M(0x7a5434, { roughness: 0.7 }), hub: M(0x2a2a2a, { roughness: 0.35, metalness: 0.7 }),
      metal: M(0x1e1e1e, { roughness: 0.4, metalness: 0.6 }), frame: M(0x161616, { roughness: 0.35, metalness: 0.3 }),
      white: M(0xf4f1ea, { roughness: 0.9 }), linen: M(0xe9e1d2, { roughness: 0.95 }), terra: M(0xc0603e, { roughness: 0.9 }), sand: M(0xd8c3a0, { roughness: 0.95 }),
      olive: M(0x7c8a5a, { roughness: 0.95 }), slate: M(0x5d6670, { roughness: 0.9 }), cream: M(0xf1e9da, { roughness: 0.95 }),
      stone: M(0xb3ad9f, { roughness: 1 }), rock: M(0x8f897d, { roughness: 1, flatShading: true }), trunk: M(0x6b5a48, { roughness: 1 }), leaf: M(0x7f8f5c, { roughness: 1 }), leaf2: M(0x95a06b, { roughness: 1 }),
      person: M(0x2b2723, { roughness: 0.8 }), pot: M(0xb86a45, { roughness: 0.9 }), stove: M(0x1c1c1c, { roughness: 0.5, metalness: 0.5 }),
      fire: M(0xff9a3a, { emissive: 0xff6a10, emissiveIntensity: 1 }), mat: M(0x8aa596, { roughness: 1 }),
      grassBlade: new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }),
      flower: M(0x9a86c9, { roughness: 1 }), plume: M(0xe6dcc3, { roughness: 1 }),
      shadow: new T.MeshBasicMaterial({ map: radial(0.05, 0.5, 0.55), transparent: true, depthWrite: false })
    };

    // ---------------- lumières ----------------
    const hemi = new T.HemisphereLight(0xf2efe8, 0x6b7450, 0.85); scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff0d8, 2.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
    const moon = new T.DirectionalLight(0x8fa6ff, 0); moon.position.set(-30, 40, -20); scene.add(moon);
    const lamp = new T.PointLight(0xffc98a, 2, 0, 1.6); scene.add(lamp);
    const fireLight = new T.PointLight(0xff7a30, 0, 9, 2); scene.add(fireLight);
    const starGeo = new T.BufferGeometry(), sp = [], R1 = rng(5);
    for (let i = 0; i < 1200; i++) { const a = R1() * Math.PI * 2, h = 0.12 + R1() * 0.88, r = 600;
      sp.push(r * Math.cos(a) * Math.sqrt(1 - h * h), r * h, r * Math.sin(a) * Math.sqrt(1 - h * h)); }
    starGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(stars);

    // ---------------- sol et végétation ----------------
    const ground = new T.Mesh(new T.CircleGeometry(300, 80).rotateX(-Math.PI / 2), MAT.grass); ground.receiveShadow = true; scene.add(ground);
    const land = new T.Group(); scene.add(land);
    function mergeGeos(list) {   // fusion simple de géométries non indexées (position, normal, color)
      list = list.map(g => g.index ? g.toNonIndexed() : g);
      let n = 0; list.forEach(g => { n += g.attributes.position.count; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let k = 0;
      list.forEach(gi => { gi.computeVertexNormals();
        pos.set(gi.attributes.position.array, k * 3); nor.set(gi.attributes.normal.array, k * 3);
        if (gi.attributes.color) col.set(gi.attributes.color.array, k * 3); else col.fill(1, k * 3, (k + gi.attributes.position.count) * 3);
        k += gi.attributes.position.count; });
      const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3));
      out.setAttribute('color', new T.BufferAttribute(col, 3)); return out;
    }
    // touffe d'herbe : brins effilés, pied sombre, pointe claire
    const tuftGeo = (() => { const r = rng(3), pos = [], col = [], base = new T.Color(0x5d6b3a), tip = new T.Color(0xaeb271);
      for (let i = 0; i < 11; i++) { const a = r() * Math.PI * 2, lean = 0.2 + r() * 0.4, h = 0.1 + r() * 0.14, w = 0.016 + r() * 0.01, ox = (r() - 0.5) * 0.16, oz = (r() - 0.5) * 0.16;
        const ca = Math.cos(a), sa = Math.sin(a), px = -sa * w, pz = ca * w, tx = ox + ca * lean * h, tz = oz + sa * lean * h;
        pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tx, h, tz); col.push(...base.toArray(), ...base.toArray(), ...tip.toArray()); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      // normales vers le haut : l'herbe prend la lumière du ciel comme le sol
      const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); return g; })();
    const lavGeo = (() => { const r = rng(9), parts = [];
      for (let i = 0; i < 9; i++) { const a = r() * 6.28, l = 0.1 + r() * 0.12, h = 0.35 + r() * 0.2, x = Math.cos(a) * l, z = Math.sin(a) * l;
        const st = new T.CylinderGeometry(0.006, 0.008, h, 3).translate(0, h / 2, 0); st.rotateZ(-x * 0.9); st.rotateX(z * 0.9); st.translate(x * 0.3, 0, z * 0.3);
        const fl = new T.CylinderGeometry(0.018, 0.012, 0.11, 5).translate(x * 0.3 + x * 0.25, h, z * 0.3 + z * 0.25);
        const c1 = new T.Color(0x6f7b4a), c2 = new T.Color(0x9b86cc);
        [[st, c1], [fl, c2]].forEach(([g, c]) => { const n = g.attributes.position.count, cc = []; for (let j = 0; j < n; j++) cc.push(c.r, c.g, c.b); g.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); parts.push(g); }); }
      return mergeGeos(parts); })();
    const pampaGeo = (() => { const r = rng(17), parts = [];
      for (let i = 0; i < 6; i++) { const a = r() * 6.28, lean = 0.08 + r() * 0.12, h = 1.0 + r() * 0.5;
        const st = new T.CylinderGeometry(0.008, 0.012, h, 3).translate(0, h / 2, 0); st.rotateZ(Math.cos(a) * lean); st.rotateX(Math.sin(a) * lean);
        const pl = new T.CylinderGeometry(0.012, 0.055, 0.5, 6).translate(0, h + 0.2, 0); pl.rotateZ(Math.cos(a) * lean); pl.rotateX(Math.sin(a) * lean);
        const c1 = new T.Color(0x8d8a58), c2 = new T.Color(0xeadfc4);
        [[st, c1], [pl, c2]].forEach(([g, c]) => { const n = g.attributes.position.count, cc = []; for (let j = 0; j < n; j++) cc.push(c.r, c.g, c.b); g.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); parts.push(g); }); }
      return mergeGeos(parts); })();
    const vegMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const grassI = new T.InstancedMesh(tuftGeo, MAT.grassBlade, 6000), lavI = new T.InstancedMesh(lavGeo, vegMat, 160), pampaI = new T.InstancedMesh(pampaGeo, vegMat, 0);
    const stoneI = new T.InstancedMesh(new T.CylinderGeometry(0.28, 0.3, 0.06, 9), MAT.stone, 8), rockI = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), MAT.rock, 9);
    grassI.frustumCulled = false; [lavI, pampaI, rockI].forEach(m => { m.castShadow = true; }); [stoneI, rockI].forEach(m => { m.receiveShadow = true; });
    land.add(grassI, lavI, pampaI, stoneI, rockI);
    // oliviers : troncs tordus et boules de feuillage irrégulières
    function blob(rad, mat, seed) { const g = new T.IcosahedronGeometry(rad, 2), r = rng(seed), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 1 + (r() - 0.5) * 0.14; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
      g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; }
    function tree(seed, s) { const r = rng(seed), g = new T.Group();
      const t1 = new T.Mesh(new T.CylinderGeometry(0.1, 0.16, 1.4, 7).translate(0, 0.7, 0), MAT.trunk); t1.rotation.z = (r() - 0.5) * 0.4;
      const t2 = new T.Mesh(new T.CylinderGeometry(0.06, 0.1, 1.1, 6).translate(0, 0.55, 0), MAT.trunk); t2.position.set(Math.sin(t1.rotation.z) * -1.2, 1.2, 0); t2.rotation.z = (r() - 0.5) * 1.1;
      [t1, t2].forEach(t => { t.castShadow = true; g.add(t); });
      for (let i = 0; i < 11; i++) { const a = r() * 6.28, rr = 0.3 + r() * 0.8, b = blob(0.38 + r() * 0.34, r() < 0.5 ? MAT.leaf : MAT.leaf2, seed * 20 + i);
        b.position.set(Math.cos(a) * rr + t2.position.x * 0.5, 1.9 + r() * 1.0 + (1 - rr) * 0.3, Math.sin(a) * rr); g.add(b); }
      g.scale.setScalar(s); return g; }
    const trees = new T.Group(); land.add(trees);
    const contact = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), MAT.shadow); contact.position.y = 0.006; contact.renderOrder = 1; scene.add(contact);

    function placeLandscape(g) {
      const rb = g.rb, r = rng(42), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), up = new T.Vector3(0, 1, 0);
      const ang = Math.atan2(g.dir.x, g.dir.z), fx = Math.sin(ang), fz = Math.cos(ang);
      const deckR = rb + 2.0;
      const inPath = (x, z) => { const along = x * fx + z * fz, side = Math.abs(x * fz - z * fx); return along > 0 && side < 0.75; };
      let n = 0;
      for (let i = 0; i < grassI.count; i++) { let x, z, d, k = 0;
        do { const a = r() * Math.PI * 2; d = rb + 0.35 + Math.pow(r(), 1.9) * 30; x = Math.cos(a) * d; z = Math.sin(a) * d; } while ((inPath(x, z) && d < deckR + 6) && ++k < 10);
        const sc = 0.6 + r() * 0.8; q.setFromAxisAngle(up, r() * 6.28); m4.compose(p.set(x, 0, z), q, s.set(sc, sc * (0.8 + r() * 0.5), sc)); grassI.setMatrixAt(n++, m4); }
      for (let i = 0; i < lavI.count; i++) { let x, z, k = 0; do { const a = r() * Math.PI * 2, d = deckR + 0.3 + r() * 5; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (inPath(x, z) && ++k < 10);
        const sc = 0.8 + r() * 0.6; m4.compose(p.set(x, 0, z), q.setFromAxisAngle(up, r() * 6.28), s.set(sc, sc, sc)); lavI.setMatrixAt(i, m4); }
      for (let i = 0; i < pampaI.count; i++) { let x, z, k = 0; do { const a = r() * Math.PI * 2, d = deckR + 4 + r() * 12; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (inPath(x, z) && ++k < 10);
        const sc = 0.8 + r() * 0.6; m4.compose(p.set(x, 0, z), q.setFromAxisAngle(up, r() * 6.28), s.set(sc, sc, sc)); pampaI.setMatrixAt(i, m4); }
      for (let i = 0; i < stoneI.count; i++) { const d = deckR + 0.6 + i * 0.75, side = (i % 2 ? 0.15 : -0.15);
        m4.compose(p.set(fx * d + fz * side, 0.02, fz * d - fx * side), q.setFromAxisAngle(up, r() * 6.28), s.set(1 + r() * 0.3, 1, 0.8 + r() * 0.3)); stoneI.setMatrixAt(i, m4); }
      for (let i = 0; i < rockI.count; i++) { const a = r() * Math.PI * 2, d = deckR + 1 + r() * 14, sc = 0.12 + r() * 0.35;
        m4.compose(p.set(Math.cos(a) * d, sc * 0.25, Math.sin(a) * d), q.setFromEuler(new T.Euler(r(), r() * 6, r())), s.set(sc * 1.4, sc * 0.7, sc)); rockI.setMatrixAt(i, m4); }
      [grassI, lavI, pampaI, stoneI, rockI].forEach(m => { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); });
      while (trees.children.length) trees.remove(trees.children[0]);
      const spots = [[2.5, rb + 9], [3.3, rb + 13], [-2.5, rb + 10], [-3.4, rb + 16], [0.3, rb + 22], [1.8, rb + 19], [-1.5, rb + 24], [4.3, rb + 18], [-4.5, rb + 21]];
      spots.forEach(([a, d], i) => { const t = tree(7 + i, 0.85 + (i % 3) * 0.2); t.position.set(Math.sin(ang + a) * d, 0, Math.cos(ang + a) * d); t.rotation.y = i * 1.3; trees.add(t); });
      contact.scale.set(rb * 2.9, 1, rb * 2.9);
      const ext = rb + 14; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 140 }); sun.shadow.camera.updateProjectionMatrix();
      scene.fog.near = rb * 4 + 10; scene.fog.far = rb * 4 + 48;
    }

    // ---------------- état ----------------
    const st = { dome: null, sizes: null, key: '', windows: new Set(), openers: new Set(), hoverPick: false, color: '#ece4d0', entry: null, usage: 'sejour', outdoor: new Set(),
      night: 0, nightTarget: 0, mode: 'ext', auto: !reduce, lastUser: -1e9, guides: false, coverA: 1, coverTarget: 1, inset: 0 };
    const domeG = new T.Group(), entryG = new T.Group(), inG = new T.Group(), outG = new T.Group(), guideG = new T.Group();
    scene.add(domeG, inG, outG, guideG); domeG.add(entryG);
    let cover = null, wins = null, frames = null, struts = null, hubs = null, plat = null, geo = null;
    const clipV = new T.Plane(new T.Vector3(0, 0, -1), 0), clipH = new T.Plane(new T.Vector3(0, -1, 0), PLAT + CUT);
    const coverMat = new T.MeshPhysicalMaterial({ color: st.color, roughness: 0.92, sheen: 0.25, sheenRoughness: 0.8, sheenColor: new T.Color(st.color),
      bumpMap: weave, bumpScale: 0.6, envMapIntensity: 0.35, roughnessMap: null, side: T.DoubleSide, emissive: 0xffb36b, emissiveIntensity: 0, transparent: false });
    const winMat = new T.MeshPhysicalMaterial({ color: 0xcfe4ee, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.3, side: T.DoubleSide,
      depthWrite: false, emissive: 0xffc58a, emissiveIntensity: 0, envMapIntensity: 1.4 });
    // matériaux du dôme et de l'entrée : ce sont eux que les coupes tranchent (jamais le plancher ni les meubles)
    const DM = { wood: MAT.wood.clone(), woodDark: MAT.woodDark.clone(), hub: MAT.hub.clone(), metal: MAT.metal.clone(), frame: MAT.frame.clone(),
      wall: new T.MeshStandardMaterial({ color: 0xf3ede2, roughness: 0.9, side: T.DoubleSide }) };
    // présélection d'un triangle (étape fenêtres) : surbrillance rouge sous le pointeur, un clic valide
    const hoverMat = new T.MeshBasicMaterial({ color: 0xd62828, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false });
    const CLIP_BASE = [coverMat, winMat, DM.wood, DM.woodDark, DM.hub, DM.metal, DM.frame, DM.wall, hoverMat];
    const glow = new T.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc070, emissiveIntensity: 0, roughness: 0.4 });
    let clipped = CLIP_BASE.slice();
    const clipFor = m => m === 'coupe' ? [clipV] : m === 'int' ? [clipH] : [];

    function domeGeo(dome) {
      const ys = dome.points.map(p => p.y), yMin = Math.min(...ys), R = dome.params.radius, cy = PLAT - yMin;
      const P = new Map(dome.points.map(p => [p._id, new T.Vector3(p.x, p.y + cy, p.z)]));
      const sel = dome.lines.filter(l => l.selvage);
      const adj = new Map(); sel.forEach(l => { const [a, b] = l.pointIds; (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); });
      const ring = []; if (sel.length) { let prev = null, cur = sel[0].pointIds[0]; do { ring.push(cur); const nx = adj.get(cur).find(x => x !== prev); prev = cur; cur = nx; } while (cur !== ring[0] && ring.length <= sel.length); }
      const rb = Math.max(...ring.map(i => Math.hypot(P.get(i).x, P.get(i).z)));
      const selSet = new Set(sel.map(l => l.pointIds.slice().sort().join('-')));
      let entryFace = -1, best = -9;
      dome.faces.forEach((f, i) => { const ids = f.pointIds; for (let k = 0; k < 3; k++) { const a = ids[k], b = ids[(k + 1) % 3];
        if (selSet.has([a, b].sort().join('-'))) { const m = P.get(a).clone().add(P.get(b)).multiplyScalar(0.5), sc = m.z / Math.hypot(m.x, m.z);
          if (sc > best) { best = sc; entryFace = i; } } } });
      const baseIds = dome.faces[entryFace].pointIds.filter(i => ring.includes(i));
      const mid = P.get(baseIds[0]).clone().add(P.get(baseIds[1])).multiplyScalar(0.5); mid.y = PLAT;
      const dir = new T.Vector3(mid.x, 0, mid.z).normalize();
      const sr = 0.03 + 0.002 * R;                                  // rayon des barres (m)
      return { P, R, cy, ring, rb, entryFace, mid, dir, apexY: cy + R, sr, center: new T.Vector3(0, cy, 0) };
    }

    // point de la toile : sur les barres aux bords, creusée au milieu (toile tendue)
    function coverPoint(f, u, v, w, sag) {
      const g = geo, A = g.P.get(f[0]), B = g.P.get(f[1]), Cc = g.P.get(f[2]);
      const p = new T.Vector3(A.x * u + B.x * v + Cc.x * w, A.y * u + B.y * v + Cc.y * w, A.z * u + B.z * v + Cc.z * w);
      const n = p.clone().sub(g.center).normalize();
      return p.addScaledVector(n, g.sr * 1.15 - sag * 27 * u * v * w);
    }
    function buildCover() {
      const d = st.dome, g = geo, N = 5;
      [cover, wins, frames].forEach(m => { if (m) { domeG.remove(m); m.geometry.dispose(); } });
      const mk = (faceIds, sag, mat) => {
        const pos = [], uv = [], idx = [], map = [];
        faceIds.forEach(fi => { const f = d.faces[fi].pointIds, base = pos.length / 3, rowStart = [];
          let k = 0; for (let i = 0; i <= N; i++) { rowStart.push(k); for (let j = 0; j <= N - i; j++) { const u = 1 - (i + j) / N, v = i / N, w = j / N;
            const p = coverPoint(f, u, v, w, sag); pos.push(p.x, p.y, p.z); uv.push((p.x + p.z) * 1.4, p.y * 1.4); k++; } }
          for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const a = base + rowStart[i] + j, b = a + 1, c = base + rowStart[i + 1] + j;
            idx.push(a, c, b); map.push(fi); if (j < N - i - 1) { idx.push(b, c, c + 1); map.push(fi); } } });
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        bg.setIndex(idx); bg.computeVertexNormals(); const m = new T.Mesh(bg, mat); m.userData.faceMap = map; return m; };
      const all = d.faces.map((f, i) => i), cIds = all.filter(i => !st.windows.has(i)), wIds = all.filter(i => st.windows.has(i));
      cover = mk(cIds, 0.012 * g.R, coverMat); cover.castShadow = cover.receiveShadow = true; domeG.add(cover);
      wins = mk(wIds, 0.004 * g.R, winMat); wins.renderOrder = 2; domeG.add(wins);
      // cadres noirs des fenêtres
      const fr = 0.022, up = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), c = new T.Vector3();
      // ouvrant : un second cadre intérieur (le battant) et une poignée en bas ; châssis fixe : le cadre seul
      const oIds = wIds.filter(i => st.openers.has(i)), nBars = wIds.length * 3 + oIds.length * 4;
      frames = new T.InstancedMesh(new T.CylinderGeometry(fr, fr, 1, 6), DM.frame, Math.max(1, nBars)); frames.count = nBars;
      const bar = (a, b, w) => { const v = b.clone().sub(a), len = v.length(); q.setFromUnitVectors(up, v.normalize()); m4.compose(c.copy(a).add(b).multiplyScalar(0.5), q, s.set(w, len + fr * w, w)); frames.setMatrixAt(n++, m4); };
      let n = 0; wIds.forEach(fi => { const f = d.faces[fi].pointIds, pts = [coverPoint(f, 1, 0, 0, 0), coverPoint(f, 0, 1, 0, 0), coverPoint(f, 0, 0, 1, 0)];
        for (let k = 0; k < 3; k++) bar(pts[k], pts[(k + 1) % 3], 1);
        if (!st.openers.has(fi)) return;
        const t = 0.8, g3 = 1 / 3 * (1 - t), ip = [coverPoint(f, t + g3, g3, g3, 0.004 * g.R), coverPoint(f, g3, t + g3, g3, 0.004 * g.R), coverPoint(f, g3, g3, t + g3, 0.004 * g.R)];
        for (let k = 0; k < 3; k++) bar(ip[k], ip[(k + 1) % 3], 0.7);
        // poignée : petit tronçon au milieu du côté le plus bas du battant
        let lo = 0; for (let k = 1; k < 3; k++) if (ip[k].y + ip[(k + 1) % 3].y < ip[lo].y + ip[(lo + 1) % 3].y) lo = k;
        const mid = ip[lo].clone().add(ip[(lo + 1) % 3]).multiplyScalar(0.5), cen = ip[0].clone().add(ip[1]).add(ip[2]).multiplyScalar(1 / 3);
        bar(mid, mid.clone().add(cen.sub(mid).normalize().multiplyScalar(0.12)), 1.3); });
      frames.castShadow = true; domeG.add(frames); applyCoverAlpha(); setHover(-1);
    }

    function buildDome() {
      const d = st.dome, g = geo;
      [struts, hubs, plat].forEach(m => { if (m) { domeG.remove(m); m.geometry.dispose(); } });
      // plateau rond (lames de bois) : jamais coupé
      const sh = new T.Shape(g.ring.map(i => { const p = g.P.get(i), k = (Math.hypot(p.x, p.z) + 0.14) / Math.hypot(p.x, p.z); return new T.Vector2(p.x * k, -p.z * k); }));
      const pg = new T.ExtrudeGeometry(sh, { depth: PLAT, bevelEnabled: false }).rotateX(-Math.PI / 2);
      const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6);
      plat = new T.Mesh(pg, [MAT.plank, MAT.plankSide]); plat.castShadow = plat.receiveShadow = true; domeG.add(plat);
      const r = g.sr, up = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), c = new T.Vector3();
      struts = new T.InstancedMesh(new T.CylinderGeometry(r, r, 1, 8), DM.wood, d.lines.length);
      d.lines.forEach((l, i) => { const a = g.P.get(l.pointIds[0]), b = g.P.get(l.pointIds[1]), v = b.clone().sub(a), len = v.length();
        q.setFromUnitVectors(up, v.normalize()); m4.compose(c.copy(a).add(b).multiplyScalar(0.5), q, s.set(1, len, 1)); struts.setMatrixAt(i, m4); });
      hubs = new T.InstancedMesh(new T.CylinderGeometry(r * 1.45, r * 1.45, r * 1.1, 14), DM.hub, d.points.length);
      d.points.forEach((p, i) => { const v = g.P.get(p._id), n = v.clone().sub(g.center).normalize(); q.setFromUnitVectors(up, n); m4.compose(v, q, s.set(1, 1, 1)); hubs.setMatrixAt(i, m4); });
      [struts, hubs].forEach(m => { m.castShadow = true; m.receiveShadow = true; domeG.add(m); });
      buildCover();
    }

    // ---------------- petits modèles ----------------
    const box = (w, h, dp, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, dp), mat); m.position.set(x || 0, (y || 0) + h / 2, z || 0); m.castShadow = m.receiveShadow = true; return m; };
    const cyl = (rt, rbot, h, mat, x, y, z, seg) => { const m = new T.Mesh(new T.CylinderGeometry(rt, rbot, h, seg || 16), mat); m.position.set(x || 0, (y || 0) + h / 2, z || 0); m.castShadow = m.receiveShadow = true; return m; };
    // boîte aux arêtes arrondies (coussins, matelas, assises)
    const rbox = (w, h, dp, rad, mat, x, y, z) => { const r = Math.min(rad, w / 2.2, dp / 2.2, h / 2.2), s = new T.Shape(), W = w / 2 - r, D = dp / 2 - r;
      s.moveTo(-W, -D); s.lineTo(W, -D); s.lineTo(W, D); s.lineTo(-W, D); s.lineTo(-W, -D);
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
      g.rotateX(-Math.PI / 2); g.translate(0, r, 0); const m = new T.Mesh(g, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; return m; };
    const grp = (...ch) => { const g = new T.Group(); ch.forEach(c => g.add(c)); return g; };
    const at = (g, x, z, ry, y) => { g.position.set(x, y === undefined ? 0 : y, z); g.rotation.y = ry || 0; return g; };

    function person() { const g = grp(cyl(0.065, 0.055, 0.86, MAT.person, -0.1, 0, 0, 8), cyl(0.065, 0.055, 0.86, MAT.person, 0.1, 0, 0, 8),
      rbox(0.4, 0.62, 0.24, 0.1, MAT.person, 0, 0.82, 0), cyl(0.05, 0.045, 0.64, MAT.person, -0.25, 0.8, 0, 8), cyl(0.05, 0.045, 0.64, MAT.person, 0.25, 0.8, 0, 8),
      cyl(0.05, 0.05, 0.08, MAT.person, 0, 1.43, 0, 8), (() => { const h = new T.Mesh(new T.SphereGeometry(0.115, 16, 12), MAT.person); h.position.y = 1.62; h.scale.y = 1.15; h.castShadow = true; return h; })());
      g.children[3].rotation.z = -0.07; g.children[4].rotation.z = 0.07; return g; }
    const bed = () => grp(rbox(1.75, 0.32, 2.15, 0.03, MAT.wood), rbox(1.62, 0.22, 2.0, 0.06, MAT.white, 0, 0.3), rbox(1.66, 0.08, 1.25, 0.04, MAT.terra, 0, 0.5, 0.37),
      rbox(0.6, 0.14, 0.36, 0.06, MAT.linen, -0.4, 0.52, -0.74), rbox(0.6, 0.14, 0.36, 0.06, MAT.linen, 0.4, 0.52, -0.74), rbox(1.75, 0.75, 0.09, 0.03, MAT.wood, 0, 0.3, -1.06),
      box(0.42, 0.46, 0.4, MAT.wood, -1.15, 0, -0.85), box(0.42, 0.46, 0.4, MAT.wood, 1.15, 0, -0.85), cyl(0.1, 0.12, 0.25, MAT.cream, 1.15, 0.46, -0.85, 14));
    const sofa = () => grp(rbox(2.0, 0.42, 0.9, 0.06, MAT.sand), rbox(2.0, 0.5, 0.22, 0.08, MAT.sand, 0, 0.36, -0.34), rbox(0.2, 0.32, 0.9, 0.07, MAT.sand, -0.9, 0.36), rbox(0.2, 0.32, 0.9, 0.07, MAT.sand, 0.9, 0.36),
      rbox(0.78, 0.14, 0.62, 0.06, MAT.cream, -0.4, 0.4, 0.06), rbox(0.78, 0.14, 0.62, 0.06, MAT.cream, 0.4, 0.4, 0.06), rbox(0.42, 0.36, 0.12, 0.06, MAT.terra, -0.55, 0.52, -0.2), rbox(0.42, 0.36, 0.12, 0.06, MAT.olive, 0.6, 0.52, -0.2));
    const table = (w, dp, h) => { h = h || 0.74; return grp(rbox(w, 0.045, dp, 0.015, MAT.wood, 0, h - 0.045), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.055, h - 0.045, 0.055, MAT.woodDark, a * (w / 2 - 0.08), 0, b * (dp / 2 - 0.08)))); };
    const chair = () => grp(rbox(0.44, 0.05, 0.44, 0.015, MAT.wood, 0, 0.44), rbox(0.44, 0.42, 0.05, 0.015, MAT.wood, 0, 0.5, -0.2), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.035, 0.44, 0.035, MAT.woodDark, a * 0.18, 0, b * 0.18)));
    const rug = (rx, rz, mat) => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 0.012, 48), mat); m.scale.set(rx, 1, rz); m.position.y = 0.006; m.receiveShadow = true; return m; };
    const plant = (h) => { const p = cyl(0.17, 0.13, 0.32, MAT.pot); const l = blob(0.26 + h * 0.18, MAT.leaf, 77 + Math.round(h * 10)); l.position.y = 0.34 + h * 0.3; return grp(p, l); };
    const pouf = (mat) => rbox(0.5, 0.36, 0.5, 0.15, mat);
    function stove(x, z) {
      const r = Math.hypot(x, z), top = geo.cy + Math.sqrt(Math.max(0, geo.R * geo.R - r * r)) + 0.35 - PLAT;
      return at(grp(cyl(0.24, 0.24, 0.72, MAT.stove, 0, 0.06, 0, 24), cyl(0.07, 0.07, Math.max(0.5, top - 0.78), MAT.metal, 0, 0.78, 0, 12), cyl(0.5, 0.5, 0.03, MAT.stone, 0, 0, 0, 28),
        (() => { const f = new T.Mesh(new T.CircleGeometry(0.1, 16), MAT.fire); f.position.set(0, 0.4, 0.241); return f; })()), x, z, 0, PLAT);
    }

    // cloison droite à z0 (repère de l'aménagement) qui épouse la toile, avec une baie de porte [d0, d1]
    function partition(z0, d0, d1) {
      const g = geo, top = 2.1, m = 0.12, pts = [];
      const hw = y => { const dy = PLAT + y - g.cy, v = g.R * g.R - dy * dy - z0 * z0; return v > 0 ? Math.sqrt(v) - m : 0; };
      const w0 = Math.min(hw(0.01), Math.sqrt(Math.max(0, g.rb * g.rb - z0 * z0)) - m);
      pts.push(new T.Vector2(-w0, 0)); pts.push(new T.Vector2(w0, 0));
      for (let i = 1; i <= 12; i++) { const y = top * i / 12; pts.push(new T.Vector2(Math.min(w0, hw(y)), y)); }
      for (let i = 12; i >= 1; i--) { const y = top * i / 12; pts.push(new T.Vector2(-Math.min(w0, hw(y)), y)); }
      const sh = new T.Shape(pts), hole = new T.Path(); hole.moveTo(d0, 0.02); hole.lineTo(d1, 0.02); hole.lineTo(d1, 2.0); hole.lineTo(d0, 2.0); hole.lineTo(d0, 0.02); sh.holes.push(hole);
      const ge = new T.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }); ge.translate(0, 0, -0.04);
      const w = new T.Mesh(ge, DM.wall); w.castShadow = w.receiveShadow = true; w.position.set(0, PLAT, z0); return w;
    }

    // meuble du Design (atelier), à ses cotes : largeur w (x), profondeur d (z, dos vers -z), hauteur h
    const glass = new T.MeshPhysicalMaterial({ color: 0xdfeef2, roughness: 0.05, transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false });
    // modèles 3D (.glb) des objets de décor, lus une fois (base64 → glTF), posés aux cotes de l'objet comme dans l'atelier
    let assets = {}, glbShown = 0; const gltfs = new Map();
    function loadAsset(id) {
      if (!gltfs.has(id)) gltfs.set(id, new Promise((ok, ko) => {
        try { const bin = global.atob(assets[id]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          new K.GLTFLoader().parse(u8.buffer, '', ok, ko); } catch (e) { ko(e); } }));
      return gltfs.get(id);
    }
    function withAsset(it, holder, ph) {
      if (!it.asset || !assets[it.asset] || !K.GLTFLoader) return;
      loadAsset(it.asset).then(g => {
        const obj = g.scene.clone(true), box = new T.Box3().setFromObject(obj), sz = box.getSize(new T.Vector3());
        obj.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        const sc = new T.Group(); sc.add(obj); sc.scale.set(it.w / (sz.x || 1), it.h / (sz.y || 1), it.d / (sz.z || 1));
        obj.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
        if (ph.parent === holder) holder.remove(ph); holder.add(sc); glbShown++; kick();
      }).catch(() => { /* modèle illisible : le volume simple reste */ });
    }
    // objet du Design posé à sa place (repère du dôme) ; un .glb remplace le volume simple dès qu'il est lu
    function placeItem(it, k) {
      const ph = itemMesh(it), holder = new T.Group(); holder.add(ph);
      const g = at(holder, it.x * k, it.z * k, -it.rot * Math.PI / 180, PLAT * (it.zone === 'ext' ? 0 : 1)); g.userData.label = it.label;
      withAsset(it, holder, ph); return g;
    }
    function itemMesh(it) {
      const w = it.w, d = it.d, h = it.h, t = it.type;
      if (t === 'lit1' || t === 'lit2' || t === 'lit2xl') { const g = bed(); g.scale.set(w / 1.75, 1, d / 2.15); return g; }
      if (t === 'canape') { const g = sofa(); g.scale.set(w / 2.0, h / 0.85, d / 0.9); return g; }
      if (t === 'table') return table(w, d, h);
      if (t === 'tableR') return grp(cyl(w / 2, w / 2, 0.045, MAT.wood, 0, h - 0.045, 0, 36), cyl(0.05, 0.08, h - 0.045, MAT.woodDark, 0, 0, 0, 12));
      if (t === 'chaise') return chair();
      if (t === 'poele') return grp(cyl(Math.min(w, d) * 0.48, Math.min(w, d) * 0.48, h * 0.72, MAT.stove, 0, 0.06, 0, 24), cyl(0.07, 0.07, 1.2, MAT.metal, 0, h * 0.78, 0, 12));
      if (t === 'plan' || t === 'evier' || t === 'cuisson') { const g = grp(rbox(w, h - 0.04, d, 0.02, MAT.wood), rbox(w + 0.02, 0.04, d + 0.02, 0.01, MAT.cream, 0, h - 0.04));
        if (t === 'evier') g.add(cyl(Math.min(w, d) * 0.28, Math.min(w, d) * 0.24, 0.02, MAT.metal, 0, h, 0, 20));
        if (t === 'cuisson') g.add(box(w * 0.7, 0.015, d * 0.7, MAT.stove, 0, h, 0));
        return g; }
      if (t === 'frigo') return rbox(w, h, d, 0.03, MAT.white);
      if (t === 'douche') return grp(rbox(w, 0.06, d, 0.02, MAT.white), (() => { const m = new T.Mesh(new T.BoxGeometry(0.015, Math.min(h, 1.9), d), glass); m.position.set(w / 2, Math.min(h, 1.9) / 2 + 0.06, 0); return m; })(),
        (() => { const m = new T.Mesh(new T.BoxGeometry(w, Math.min(h, 1.9), 0.015), glass); m.position.set(0, Math.min(h, 1.9) / 2 + 0.06, d / 2); return m; })());
      if (t === 'wc') return grp(rbox(w * 0.76, 0.4, d * 0.78, 0.12, MAT.white, 0, 0, 0.05), rbox(w * 0.72, 0.42, 0.16, 0.04, MAT.white, 0, 0.36, -d / 2 + 0.08));
      if (t === 'lavabo') return grp(rbox(w, h * 0.92, d, 0.02, MAT.wood), cyl(Math.min(w, d) * 0.36, Math.min(w, d) * 0.3, 0.08, MAT.white, 0, h * 0.92, 0, 18));
      if (t === 'escalier' || t === 'echelle') { const g = new T.Group(), n = t === 'echelle' ? 9 : 11;
        for (let k = 0; k < n; k++) g.add(box(w, 0.04, d / n * 1.2, MAT.wood, 0, h * (k + 1) / (n + 1), -d / 2 + d * (k + 0.5) / n)); return g; }
      if (t === 'rond') return cyl(w / 2, w / 2, h, MAT.sand, 0, 0, 0, 32);
      return rbox(w, h, d, 0.03, MAT.sand);
    }

    // aménagements intérieurs : chaque objet porte son nom (étiquettes de la vue « par dedans »)
    function buildInterior() {
      while (inG.children.length) inG.remove(inG.children[0]);
      if (st.usage === 'modele' && st.layout) {           // modèle de l'atelier : meubles du Design, à leur place (repère du dôme)
        const k = st.layoutScale || 1, M = new T.Group(); inG.add(M);
        st.layout.filter(it => it.zone !== 'ext').forEach(it => { const g = placeItem(it, k); M.add(g); appear(g); });
        return;
      }
      const rb = geo.rb, f = Math.min(1.05, rb / 2.45), L = [];
      const ang = Math.atan2(geo.dir.x, geo.dir.z);
      const R = new T.Group(); R.rotation.y = ang; inG.add(R);             // repère : +z = vers l'entrée
      const put = (g, x, z, ry, label) => { const o = at(g, x * f, z * f, ry, PLAT); if (label) o.userData.label = label; L.push(o); };
      const usage = st.usage === 'suite' && rb < 2.2 ? 'chambre' : st.usage;      // la suite demande au moins 4,4 m au sol
      if (usage === 'suite') { const zb = -0.85;
        const wall = partition(zb, 0.25, 0.95); R.add(wall);
        put(grp(rbox(0.85, 0.06, 0.85, 0.02, MAT.white), box(0.02, 1.9, 0.85, MAT.frame, 0.42, 0.06, 0)), -0.95, -1.55, 0, 'Salle d\'eau');
        put(grp(rbox(0.38, 0.4, 0.55, 0.12, MAT.white), rbox(0.36, 0.42, 0.16, 0.04, MAT.white, 0, 0.36, -0.22)), 0.15, -1.75, 0);
        put(grp(rbox(0.6, 0.82, 0.42, 0.02, MAT.wood), cyl(0.17, 0.12, 0.08, MAT.white, 0, 0.82, 0, 18)), 1.05, -1.5, -0.35);
        put(grp(rbox(0.6, 0.88, 1.6, 0.02, MAT.wood), rbox(0.62, 0.04, 1.62, 0.01, MAT.cream, 0, 0.88), cyl(0.15, 0.15, 0.02, MAT.metal, 0, 0.92, 0.35, 18), box(0.4, 0.02, 0.4, MAT.stove, 0, 0.92, -0.35)),
          -1.65, 0.3, Math.PI / 2, 'Kitchenette');
        put(bed(), 0.55, 0.45, 0, 'Lit double 160'); put(rug(0.9, 0.7, MAT.linen), -0.6, 1.2); put(plant(0.6), -1.3, 1.5); }
      else if (usage === 'sejour') { put(rug(1.25 * f, 0.95 * f, MAT.linen), 0, -0.35); put(sofa(), 0, -1.45, 0, 'Coin salon'); put(table(0.95, 0.55, 0.42), 0, -0.4, 0);
        put(table(1.2, 0.8), 1.15, 0.75, 0.4, 'Table à manger'); put(chair(), 1.33, 0.2, 0.4 + Math.PI); put(chair(), 0.95, 1.3, 0.4); const sv = stove(-1.45 * f, 0.55 * f); sv.userData.label = 'Poêle à bois'; L.push(sv); put(plant(0.7), 1.65, -0.95); put(pouf(MAT.terra), -0.95, -0.25); }
      else if (usage === 'chambre') { put(rug(1.3 * f, 1.0 * f, MAT.cream), 0, 0.45); put(bed(), 0, -0.6, 0, 'Lit double 160'); put(plant(0.55), -1.6, 0.85); put(chair(), 1.45, 0.85, -2.2, 'Coin lecture');
        put(rbox(0.9, 0.85, 0.45, 0.03, MAT.wood), -1.5, -0.1, Math.PI / 2 - 0.35, 'Commode'); }
      else if (usage === 'bureau') { put(table(1.5, 0.75), 0, -1.25, 0, 'Bureau'); put(chair(), 0, -0.72, Math.PI);
        put(grp(rbox(1.0, 1.8, 0.36, 0.02, MAT.wood), box(0.92, 0.03, 0.32, MAT.woodDark, 0, 0.6), box(0.92, 0.03, 0.32, MAT.woodDark, 0, 1.2), box(0.18, 0.26, 0.24, MAT.terra, -0.25, 0.63), box(0.3, 0.22, 0.24, MAT.olive, 0.2, 1.23)), -1.5, 0.15, Math.PI / 2, 'Bibliothèque');
        put(sofa(), 1.3, 0.8, -Math.PI / 2, 'Canapé'); L[L.length - 1].scale.set(0.65, 1, 1); put(plant(0.9), 1.55, -1.2); put(rug(0.9 * f, 0.7 * f, MAT.linen), 0, -0.9); }
      else if (usage === 'yoga') { put(rug(1.45 * f, 1.45 * f, MAT.cream), 0, 0); [-0.85, 0, 0.85].forEach((x, i) => put(rbox(0.62, 0.014, 1.82, 0.005, MAT.mat), x, -0.15, 0, i === 1 ? 'Tapis de yoga' : null));
        [[-1.35, 1.1], [1.35, 1.1], [0, 1.45]].forEach(([x, z], i) => put(pouf(i === 2 ? MAT.terra : MAT.sand), x, z, 0, i === 2 ? 'Coussins' : null));
        [[-1.6, -1.05], [1.6, -1.05]].forEach(([x, z]) => put(plant(0.95), x, z)); }
      L.forEach(g => { R.add(g); appear(g); });
    }

    function buildEntry() {
      while (entryG.children.length) entryG.remove(entryG.children[0]);
      clipped = CLIP_BASE.slice();
      const g = geo, ang = Math.atan2(g.dir.x, g.dir.z), out = Math.max(0, g.R - g.rb) + 0.2;
      const clipMe = mt => { mt.clippingPlanes = clipFor(st.mode); clipped.push(mt); return mt; };
      const fab = clipMe(new T.MeshPhysicalMaterial({ color: st.color, roughness: 0.92, sheen: 0.45, sheenColor: new T.Color(st.color).lerp(new T.Color(0xffffff), 0.25), bumpMap: weave, bumpScale: 0.5, envMapIntensity: 0.6, side: T.DoubleSide }));
      const E = new T.Group(); E.position.copy(g.mid); E.rotation.y = ang; entryG.add(E);
      const door = (z) => [box(0.08, 2.12, 0.1, DM.frame, -0.5, 0, z), box(0.08, 2.12, 0.1, DM.frame, 0.5, 0, z), box(1.08, 0.08, 0.1, DM.frame, 0, 2.08, z),
        box(0.9, 2.04, 0.045, DM.wood, 0, 0.03, z + 0.01), box(0.03, 0.28, 0.03, DM.metal, 0.33, 0.95, z + 0.05)];
      let depth = 0;
      if (st.entry === 'aplomb') {
        const len = out + 0.45, w = 1.3, h = 2.3;
        E.add(box(0.06, h, len + 0.4, fab, -w / 2, 0, len / 2 - 0.2), box(0.06, h, len + 0.4, fab, w / 2, 0, len / 2 - 0.2), box(w + 0.06, 0.06, len + 0.4, fab, 0, h, len / 2 - 0.2), ...door(len));
        E.add(box(1.5, 0.16, 0.7, MAT.plank, 0, -PLAT + 0.14, len + 0.42)); depth = len + 0.8;
      } else if (st.entry === 'sas') {
        const len = out + 1.35, w = 1.4, hw = 1.35, ra = w / 2;                     // voûte : murs droits + demi-cercle
        const arch = (o) => { const s = new T.Shape(); s.moveTo(-ra - o, 0); s.lineTo(-ra - o, hw); s.absarc(0, hw, ra + o, Math.PI, 0, true); s.lineTo(ra + o, 0); s.lineTo(-ra - o, 0); return s; };
        const shp = arch(0.03), hole = new T.Path(arch(-0.01).getPoints(24)); shp.holes.push(hole);
        const tg = new T.ExtrudeGeometry(shp, { depth: len + 0.3, bevelEnabled: false, curveSegments: 24 }); tg.translate(0, 0, -0.3);
        const tun = new T.Mesh(tg, fab); tun.castShadow = tun.receiveShadow = true; E.add(tun);
        const front = arch(0); const fp = new T.Path(); fp.moveTo(-0.5, 0); fp.lineTo(-0.5, 2.1); fp.lineTo(0.5, 2.1); fp.lineTo(0.5, 0); fp.lineTo(-0.5, 0); front.holes.push(fp);
        const fm = new T.Mesh(new T.ShapeGeometry(front, 24), fab); fm.position.z = len; E.add(fm); E.add(...door(len));
        E.add(box(1.6, 0.16, 0.7, MAT.plank, 0, -PLAT + 0.14, len + 0.42)); depth = len + 0.8;
      } else if (st.entry === 'zip') {
        const f = st.dome.faces[g.entryFace].pointIds, pts = [coverPoint(f, 1, 0, 0, 0), coverPoint(f, 0, 1, 0, 0), coverPoint(f, 0, 0, 1, 0)].map(p => p.addScaledVector(p.clone().sub(g.center).normalize(), 0.02));
        const bg = new T.BufferGeometry().setFromPoints(pts); bg.setIndex([0, 1, 2]); bg.computeVertexNormals();
        entryG.add(new T.Mesh(bg, clipMe(new T.MeshStandardMaterial({ color: new T.Color(st.color).multiplyScalar(0.62), roughness: 0.9, side: T.DoubleSide }))));
        const srt = pts.slice().sort((a, b) => a.y - b.y), top = srt[2], bot = srt[0].clone().add(srt[1]).multiplyScalar(0.5), v = top.clone().sub(bot);
        const zip = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, v.length(), 6), DM.metal); zip.position.copy(bot).add(top).multiplyScalar(0.5);
        zip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); entryG.add(zip);
        depth = 0.25;
      }
      g.entryDepth = depth;
    }

    function buildOutdoor() {
      while (outG.children.length) outG.remove(outG.children[0]);
      const g = geo, rb = g.rb, ang = Math.atan2(g.dir.x, g.dir.z), L = [];
      const F = new T.Group(); F.rotation.y = ang; outG.add(F);                      // +z = devant l'entrée
      const deck = st.outdoor.has('terrasse'), deckR = rb + 1.9, dy = deck ? 0.22 : 0;
      if (deck) {   // terrasse ronde autour du dôme
        const s = new T.Shape(); s.absarc(0, 0, deckR, 0, Math.PI * 2, false); const h = new T.Path(); h.absarc(0, 0, rb + 0.05, 0, Math.PI * 2, true); s.holes.push(h);
        const dg = new T.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false, curveSegments: 64 }).rotateX(-Math.PI / 2);
        const uv = dg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6);
        const dm = new T.Mesh(dg, [MAT.plank, MAT.plankSide]); dm.castShadow = dm.receiveShadow = true; F.add(dm); L.push(dm);
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.5) continue;
          const bo = grp(cyl(0.05, 0.05, 0.5, MAT.metal, 0, 0, 0, 10), (() => { const h = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.1, 12), glow); h.position.y = 0.52; return h; })());
          F.add(at(bo, Math.sin(a) * (deckR - 0.15), Math.cos(a) * (deckR - 0.15), 0, 0.22)); }
      }
      const onDeck = (a, d) => [Math.sin(a) * d, Math.cos(a) * d];
      if (st.outdoor.has('transats')) [0.55, 0.9].forEach((a, i) => { const t = grp(rbox(0.64, 0.26, 1.8, 0.03, MAT.wood), rbox(0.6, 0.09, 1.25, 0.04, MAT.white, 0, 0.26, 0.22));
        const back = rbox(0.6, 0.09, 0.72, 0.04, MAT.white); back.position.set(0, 0.42, -0.62); back.rotation.x = 0.85; t.add(back, rbox(0.42, 0.1, 0.22, 0.04, MAT.terra, 0, 0.62, -0.78));
        const [x, z] = onDeck(a, deck ? deckR - 0.95 : rb + 1.4); L.push(at(t, x, z, a + Math.PI, dy)); });
      if (st.outdoor.has('salon')) { const [x, z] = onDeck(-0.75, deck ? deckR - 0.9 : rb + 1.6);
        const arm = () => grp(rbox(0.78, 0.4, 0.75, 0.03, MAT.wood), rbox(0.78, 0.5, 0.12, 0.03, MAT.wood, 0, 0.36, -0.32), rbox(0.68, 0.12, 0.6, 0.05, MAT.white, 0, 0.4, 0.03), rbox(0.5, 0.3, 0.1, 0.05, MAT.terra, 0, 0.55, -0.22));
        const S = new T.Group(); S.add(at(arm(), -0.65, 0, 0.45), at(arm(), 0.65, 0, -0.45), at(grp(cyl(0.34, 0.34, 0.045, MAT.wood, 0, 0.42), cyl(0.05, 0.08, 0.42, MAT.woodDark)), 0, 0.75));
        L.push(at(S, x, z, -0.75 + Math.PI, dy)); }
      if (st.outdoor.has('brasero')) { const [x, z] = onDeck(0.15, (deck ? deckR : rb) + 2.6);
        const fire = new T.Mesh(new T.ConeGeometry(0.2, 0.42, 9), MAT.fire); fire.position.y = 0.42; fire.name = 'fire';
        L.push(at(grp(cyl(0.45, 0.3, 0.3, MAT.metal, 0, 0.08, 0, 24), cyl(0.06, 0.06, 0.08, MAT.metal), fire,
          ...[0.4, 2.5, 4.6].map(a => { const lg = rbox(1.0, 0.36, 0.3, 0.06, MAT.trunk); lg.position.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25); lg.rotation.y = -a + Math.PI / 2; return lg; })), x, z)); }
      if (st.outdoor.has('jardinieres')) [-2.2, -1.5, 1.5, 2.2, 3.1].forEach((a, i) => { const [x, z] = onDeck(a, deck ? deckR - 0.35 : rb + 0.5);
        L.push(at(grp(rbox(0.85, 0.42, 0.42, 0.03, MAT.wood), ...[-0.25, 0.06, 0.3].map((xx, k) => { const l = blob(0.2 + ((i + k) % 2) * 0.05, k % 2 ? MAT.leaf : MAT.leaf2, 300 + i * 3 + k); l.position.set(xx, 0.52, 0); return l; })),
          x, z, a + Math.PI / 2, dy)); });
      L.forEach(o => { F.add(o); if (o.parent === F) appear(o); });
      // modèle de l'atelier : objets extérieurs du Design, à leur place (sol), comme dans l'atelier
      (st.modelOut || []).forEach(it => { const o = placeItem(it, st.layoutScale || 1); o.position.y = dy * (Math.hypot(o.position.x, o.position.z) < deckR ? 1 : 0); outG.add(o); appear(o); });
      const [px, pz] = onDeck(0.62, (deck ? deckR : rb) + 0.75); F.add(at(person(), px, pz, 0.5, 0));
      st.fire = F.getObjectByName('fire') || null;
    }

    // ---------------- cotes (étape Taille) ----------------
    const guideMat = new T.LineBasicMaterial({ color: 0x2b2219, transparent: true, opacity: 0.85, depthTest: false });
    function buildGuides() {
      while (guideG.children.length) guideG.remove(guideG.children[0]);
      const g = geo, ang = Math.atan2(g.dir.x, g.dir.z), side = new T.Vector3(Math.cos(ang), 0, -Math.sin(ang)), fr = g.dir;
      const hx = side.clone().multiplyScalar(g.rb + 1.0), top = g.apexY, tk = 0.15;
      const seg = (pts) => { const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), guideMat); l.renderOrder = 10; guideG.add(l); };
      seg([hx.clone().setY(PLAT), hx.clone().setY(top)]); seg([hx.clone().addScaledVector(side, -tk).setY(top), hx.clone().addScaledVector(side, tk).setY(top)]);
      seg([hx.clone().addScaledVector(side, -tk).setY(PLAT), hx.clone().addScaledVector(side, tk).setY(PLAT)]);
      const dz = fr.clone().multiplyScalar(g.rb + 0.9), a = dz.clone().addScaledVector(side, -g.rb).setY(0.03), b = dz.clone().addScaledVector(side, g.rb).setY(0.03);
      seg([a, b]); seg([a.clone().addScaledVector(fr, -tk), a.clone().addScaledVector(fr, tk)]); seg([b.clone().addScaledVector(fr, -tk), b.clone().addScaledVector(fr, tk)]);
      guideG.userData.labels = [{ p: hx.clone().setY((PLAT + top) / 2).addScaledVector(side, 0.25), text: fmtM(st.sizes.height) + ' m' },
        { p: dz.clone().setY(0.05).addScaledVector(fr, 0.35), text: 'Ø ' + fmtM(st.sizes.floorDiameter) + ' m' }];
      guideG.visible = st.guides;
    }
    const fmtM = x => x.toFixed(2).replace('.', ',');

    // ---------------- étiquettes HTML ----------------
    const labelBox = o.labels || null, tags = [];
    function drawLabels() {
      if (!labelBox) return;
      const list = [];
      if (st.guides && guideG.userData.labels) guideG.userData.labels.forEach(l => list.push([l.p, l.text, 'cote']));
      if ((st.mode === 'int' || st.mode === 'coupe') && inG.children[0]) inG.children[0].children.forEach(c => { if (c.userData.label) { const p = new T.Vector3(); c.getWorldPosition(p); p.y += 0.9; list.push([p, c.userData.label, 'zone']); } });
      const r = canvas.getBoundingClientRect();
      while (tags.length < list.length) { const s = doc.createElement('span'); labelBox.appendChild(s); tags.push(s); }
      tags.forEach((s, i) => { const it = list[i]; if (!it) { s.hidden = true; return; }
        const v = it[0].clone().project(camera); s.hidden = v.z > 1; s.className = 'tag ' + it[2]; if (s.textContent !== it[1]) s.textContent = it[1];
        s.style.transform = 'translate(' + ((v.x + 1) / 2 * r.width).toFixed(1) + 'px,' + ((1 - v.y) / 2 * r.height).toFixed(1) + 'px) translate(-50%,-50%)'; });
    }

    // ---------------- animations ----------------
    const anims = [];
    function appear(obj) { if (reduce) return; const s = obj.scale.clone(); obj.scale.multiplyScalar(0.001); anims.push({ t: 0, dur: 0.6, f: k => obj.scale.copy(s).multiplyScalar(Math.max(0.001, easeBack(k))) }); }
    function tween(dur, f) { if (reduce) { f(1); return; } anims.push({ t: 0, dur, f: k => f(ease(k)) }); }
    function applyCoverAlpha() {
      const a = st.coverA, show = a > 0.01;
      coverMat.transparent = a < 0.999; coverMat.opacity = a; coverMat.depthWrite = a > 0.5;
      if (cover) { cover.visible = show; cover.castShadow = a > 0.5; } if (wins) wins.visible = show; if (frames) frames.visible = show;
      entryG.visible = a > 0.3;
    }

    const cam = { yaw: 0.6, pitch: 0.3, dist: 14, target: new T.Vector3(0, 1.4, 0), goal: null };
    function camGoal(mode) {
      const g = geo; if (!g) return null; const h = g.apexY;
      if (mode === 'int') return { yaw: Math.atan2(g.dir.x, g.dir.z) + 0.35, pitch: 1.1, dist: g.R * 2.6 + 8, target: new T.Vector3(0, PLAT, 0) };
      if (mode === 'coupe') return { yaw: cam.yaw, pitch: 0.4, dist: g.R * 3.1 + 10, target: new T.Vector3(0, h * 0.35, 0) };
      return { yaw: cam.yaw, pitch: 0.27, dist: g.R * 3.2 + 11.5, target: new T.Vector3(0, h * 0.38, 0) };
    }
    function applyCam() {
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.target.x + cam.dist * Math.sin(cam.yaw) * cp, cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * Math.cos(cam.yaw) * cp);
      if (camera.position.y < 0.35) camera.position.y = 0.35;
      camera.lookAt(cam.target);
    }

    const cTmp = new T.Color();
    function applyLight(n) {
      const el = lerp(0.68, -0.15, n), az = 0.85, sd = new T.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      sun.position.copy(sd).multiplyScalar(60); sun.target.position.set(0, 0, 0);
      sun.intensity = 2.0 * (1 - n) * (1 - n); hemi.intensity = lerp(0.7, 0.06, n); moon.intensity = 0.4 * n;
      scene.environmentIntensity = lerp(0.5, 0.03, n); renderer.toneMappingExposure = lerp(0.9, 1.05, n);
      skyU.top.value.copy(cTmp.copy(C.dayTop).lerp(C.nightTop, n)); skyU.hor.value.copy(cTmp.copy(C.dayHor).lerp(C.nightHor, n)); scene.fog.color.copy(skyU.hor.value);
      stars.material.opacity = Math.max(0, (n - 0.45) / 0.55);
      lamp.intensity = lerp(3, 30, n);
      coverMat.emissiveIntensity = 0.22 * n * n; winMat.emissiveIntensity = 1.1 * n; winMat.opacity = lerp(0.3, 0.6, n);
      MAT.shadow.opacity = 1 - n * 0.8; glow.emissiveIntensity = 2.2 * n; fireLight.intensity = st.fire ? 7 * n : 0;
    }

    // ---------------- boucle d'affichage ----------------
    let last = 0, visible = true, running = false, drag = null;
    function frame(ts) {
      running = false; const dt = Math.min(0.1, last ? (ts - last) / 1000 : 0.016); last = ts;
      for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t = Math.min(1, a.t + dt / a.dur); a.f(a.t); if (a.t >= 1) anims.splice(i, 1); }
      if (cam.goal) { const g = cam.goal, k = reduce ? 1 : Math.min(1, dt * 3);
        let dy = g.yaw - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        cam.yaw += dy * k; cam.pitch = lerp(cam.pitch, g.pitch, k); cam.dist = lerp(cam.dist, g.dist, k); cam.target.lerp(g.target, k);
        if (Math.abs(cam.dist - g.dist) < 0.01 && Math.abs(dy) < 0.002 && Math.abs(cam.pitch - g.pitch) < 0.002 && cam.target.distanceTo(g.target) < 0.005) cam.goal = null; }
      if (st.auto && !drag && !cam.goal && performance.now() - st.lastUser > 6000) cam.yaw += dt * 0.06;
      if (Math.abs(st.night - st.nightTarget) > 0.001) { st.night = reduce ? st.nightTarget : lerp(st.night, st.nightTarget, Math.min(1, dt * 2)); if (Math.abs(st.night - st.nightTarget) < 0.002) st.night = st.nightTarget; applyLight(st.night); }
      if (Math.abs(st.coverA - st.coverTarget) > 0.001) { st.coverA = reduce ? st.coverTarget : lerp(st.coverA, st.coverTarget, Math.min(1, dt * 3.5)); if (Math.abs(st.coverA - st.coverTarget) < 0.004) st.coverA = st.coverTarget; applyCoverAlpha(); }
      if (st.fire) { const fl = 0.85 + 0.15 * Math.sin(ts * 0.013) * Math.sin(ts * 0.007); st.fire.scale.set(1, fl, 1); fireLight.intensity = 7 * st.night * fl; }
      if (st.mode === 'coupe') clipV.normal.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
      applyCam(); renderer.render(scene, camera); drawLabels();
      if (visible) { running = true; global.requestAnimationFrame(frame); }
    }
    function kick() { if (!running && visible) { running = true; global.requestAnimationFrame(frame); } }
    if (global.IntersectionObserver) new global.IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(canvas);

    function resize() {
      const r = canvas.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      renderer.setSize(w, h, false); camera.aspect = w / h;
      // le panneau couvre la droite de la vue : on décale le centre de l'image vers la gauche
      if (st.inset && Math.abs(st.inset) < w * 0.6) camera.setViewOffset(w, h, st.inset / 2, 0, w, h); else camera.clearViewOffset();
      camera.updateProjectionMatrix(); applyCam(); renderer.render(scene, camera);
    }
    if (global.addEventListener) global.addEventListener('resize', () => { if (o.inset) st.inset = o.inset(); resize(); });

    // ---------------- souris, doigt ----------------
    const ray = new T.Raycaster(), ptr = new Map();
    let start = null, pinch = 0;
    function ndc(x, y) { const r = canvas.getBoundingClientRect(); return new T.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); }
    let hover = null, hoverIdx = -1;
    function setHover(i) {
      if (i === hoverIdx && (i < 0 || hover)) return; hoverIdx = i;
      if (hover) { domeG.remove(hover); hover.geometry.dispose(); hover = null; }
      if (i >= 0 && st.dome && geo) {
        const f = st.dome.faces[i].pointIds, sag = (st.windows.has(i) ? 0.004 : 0.012) * geo.R + 0.006, N = 4, pos = [];
        for (let a = 0; a < N; a++) for (let b = 0; b < N - a; b++) {
          const P = (i2, j2) => coverPoint(f, 1 - (i2 + j2) / N, i2 / N, j2 / N, sag);
          [P(a, b), P(a + 1, b), P(a, b + 1)].forEach(p => pos.push(p.x, p.y, p.z));
          if (b < N - a - 1) [P(a + 1, b), P(a + 1, b + 1), P(a, b + 1)].forEach(p => pos.push(p.x, p.y, p.z)); }
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        hover = new T.Mesh(bg, hoverMat); hover.renderOrder = 3; domeG.add(hover); }
      canvas.style.cursor = i >= 0 ? 'pointer' : ''; kick();
    }
    function pick(x, y) {
      if (!cover || !cover.visible) return -1; applyCam(); camera.updateMatrixWorld(); domeG.updateMatrixWorld(true); ray.setFromCamera(ndc(x, y), camera);
      const planes = clipFor(st.mode);
      const hits = ray.intersectObjects([cover, wins], false).filter(h => planes.every(pl => pl.distanceToPoint(h.point) >= -0.001));
      return hits.length ? hits[0].object.userData.faceMap[hits[0].faceIndex] : -1;
    }
    function zoom(f) { if (!geo) return; cam.goal = null; cam.dist = Math.max(geo.R * 1.4 + 1.5, Math.min(geo.R * 6 + 25, cam.dist * f)); st.lastUser = performance.now(); kick(); }
    canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
      if (ptr.size === 1) { drag = [e.clientX, e.clientY]; start = [e.clientX, e.clientY]; } else { start = null; const p = [...ptr.values()]; pinch = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); }
      st.lastUser = performance.now(); cam.goal = null; kick(); });
    canvas.addEventListener('pointermove', e => { if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 2) { const p = [...ptr.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (pinch) zoom(pinch / d); pinch = d; return; }
      if (!drag) return;
      cam.yaw -= (e.clientX - drag[0]) * 0.008; cam.pitch = Math.max(0.03, Math.min(1.35, cam.pitch + (e.clientY - drag[1]) * 0.006));
      drag = [e.clientX, e.clientY]; st.lastUser = performance.now(); kick(); });
    const up = e => { const click = start && ptr.size === 1 && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5;
      ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; if (!ptr.size) { drag = null; start = null; }
      if (click && api.onPick) { const i = pick(e.clientX, e.clientY); if (i >= 0) api.onPick(i); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); drag = null; start = null; });
    // survol à la souris (sans bouton enfoncé) : le triangle visé passe en rouge
    canvas.addEventListener('pointermove', e => { if (!st.hoverPick || e.pointerType === 'touch' || ptr.size) { if (!st.hoverPick && hoverIdx >= 0) setHover(-1); return; }
      setHover(pick(e.clientX, e.clientY)); });
    canvas.addEventListener('pointerleave', () => setHover(-1));
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1 / 1.1 : 1.1); }, { passive: false });

    // ---------------- interface publique ----------------
    const api = {
      kind: '3d', onPick: null,
      update(u) {
        const key = u.domeKey || u.dome.params.detail + '|' + u.dome.params.radius;
        const newDome = key !== st.key, oldR = geo ? geo.R : null;
        if (newDome) { st.dome = u.dome; st.sizes = u.sizes; st.key = key; geo = domeGeo(u.dome); placeLandscape(geo); lamp.position.set(0, geo.apexY - 0.7, 0); }
        const winKey = [...u.windows].sort((a, b) => a - b).join(','), outKey = [...u.outdoor].sort().join(',') + '|' + JSON.stringify([u.modelOut || null, u.layoutScale]);
        const colorChanged = u.color !== st.color, entryChanged = newDome || u.entry !== st.entry || colorChanged, layKey = u.layout ? JSON.stringify([u.layout, u.layoutScale]) : '', usageChanged = newDome || u.usage !== st.usage || layKey !== st.layKey;
        const outChanged = newDome || outKey !== st.outKey, winChanged = winKey !== [...st.windows].sort((a, b) => a - b).join(',');
        const opKey = [...(u.openers || [])].sort((a, b) => a - b).join(','), opChanged = opKey !== [...st.openers].sort((a, b) => a - b).join(',');
        st.openers = new Set(u.openers || []); st.hoverPick = !!u.hoverPick; if (!st.hoverPick) setHover(-1);
        st.windows = new Set(u.windows); st.color = u.color; st.entry = u.entry; st.usage = u.usage; st.outdoor = new Set(u.outdoor); st.layout = u.layout || null; st.layoutScale = u.layoutScale || 1; st.layKey = layKey; st.modelOut = u.modelOut || null; st.outKey = outKey;
        coverMat.color.set(st.color); coverMat.sheenColor.set(st.color);
        if (newDome) { buildDome(); buildGuides();
          if (oldR) { const k0 = oldR / geo.R; tween(0.7, k => { domeG.scale.setScalar(lerp(k0, 1, k)); inG.scale.copy(domeG.scale); }); }
          else tween(1.3, k => domeG.scale.set(1, Math.max(0.001, k), 1));
          const goal = camGoal(st.mode); if (!oldR) { cam.dist = goal.dist * 1.45; cam.pitch = 0.55; cam.target.copy(goal.target); } cam.goal = goal; }
        else if (winChanged || opChanged) buildCover();
        if (entryChanged) buildEntry();
        if (usageChanged) buildInterior();
        if (outChanged) buildOutdoor();
        applyLight(st.night); kick();
      },
      setAssets(map) { assets = map || {}; gltfs.clear(); },
      setNight(on) { st.nightTarget = on ? 1 : 0; kick(); },
      setMode(m) { st.mode = m; const planes = clipFor(m); clipped.forEach(mt => { mt.clippingPlanes = planes; mt.needsUpdate = true; });
        cam.goal = camGoal(m); kick(); },
      // étape Taille : cotes visibles et toile effacée pour montrer l'ossature
      setGuides(on) { st.guides = !!on; guideG.visible = st.guides; st.coverTarget = on ? 0 : 1; kick(); },
      setInset(px) { st.inset = px !== undefined ? px : (o.inset ? o.inset() : 0); resize(); },
      zoomBy(f) { zoom(f); },
      setAuto(on) { st.auto = on && !reduce; },
      get mode() { return st.mode; }, get night() { return st.nightTarget; }, get color() { return st.color; },
      pick, resize, setHover, get hovered() { return hoverIdx; },
      busy() { return anims.length > 0 || !!cam.goal || Math.abs(st.night - st.nightTarget) > 0.001 || Math.abs(st.coverA - st.coverTarget) > 0.001; },
      // pour les tests : centre à l'écran d'une face, et face visible la mieux tournée vers le visiteur
      faceScreen(i) { applyCam(); camera.updateMatrixWorld(); domeG.updateMatrixWorld(true);
        const c = coverPoint(st.dome.faces[i].pointIds, 1 / 3, 1 / 3, 1 / 3, st.windows.has(i) ? 0.004 * geo.R : 0.012 * geo.R).applyMatrix4(domeG.matrixWorld).project(camera);
        const r = canvas.getBoundingClientRect(); return [r.left + (c.x + 1) / 2 * r.width, r.top + (1 - c.y) / 2 * r.height]; },
      frontFace() { const toCam = camera.position.clone(), list = [];
        st.dome.faces.forEach((f, i) => { const c = coverPoint(f.pointIds, 1 / 3, 1 / 3, 1 / 3, 0); const n = c.clone().sub(geo.center).normalize(); list.push([n.dot(toCam.clone().sub(c).normalize()), i]); });
        list.sort((a, b) => b[0] - a[0]);
        for (const [, i] of list.slice(0, 40)) { const s = api.faceScreen(i); if (pick(s[0], s[1]) === i) return i; } return -1; },
      info() { const zone = inG.children[0] ? inG.children[0].children.filter(c => c.userData.label).length : 0;
        return { entryFace: geo && geo.entryFace, inside: inG.children[0] ? inG.children[0].children.length : 0, zones: zone,
          outside: outG.children[0] ? outG.children[0].children.length : 0, modelOutside: Math.max(0, outG.children.length - 1), glbShown, apexY: geo && geo.apexY, camY: camera.position.y, night: st.night,
          cut: st.mode === 'int' ? PLAT + CUT : null, cover: st.coverA, guides: st.guides, floorClipped: !!(plat && plat.material.some(m => m.clippingPlanes && m.clippingPlanes.length)) }; }
    };
    if (o.inset) st.inset = o.inset();
    resize();
    return api;
  }

  const ClientScene = { available, create, PLAT, CUT };
  if (typeof module !== 'undefined' && module.exports) module.exports = ClientScene;
  else global.ClientScene = ClientScene;
})(typeof window !== 'undefined' ? window : globalThis);
