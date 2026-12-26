// Agencements prêts à l'emploi (onglet Design) : suite, studio avec cuisine, séjour, yoga / atelier.
// Meubles de la bibliothèque Design, posés selon l'entrée et le diamètre : chaque meuble « contre la paroi »
// recule vers le centre jusqu'à passer les contrôles du Design (paroi, hauteur sous toile) ; un meuble qui ne
// trouve pas sa place est laissé de côté, avec une note. Tout reste modifiable ensuite, comme un meuble posé à la main.
// Angles en degrés, comptés depuis l'entrée (0 = devant la porte, 180 = au fond).
(function (global) {
  'use strict';

  // run : meubles côte à côte le long de la paroi, groupe centré sur « at » ;
  // free : meuble posé dans la pièce, à la fraction k du rayon, tourné vers le centre (+ turn) ;
  // ring : n meubles en cercle à la fraction k du rayon, en évitant l'entrée ;
  // around : meubles placés autour du précédent (repère du meuble : dx à droite, dy vers l'avant)
  const LAYOUTS = [
    { id: 'suite', label: 'Suite (lit + bain)', parts: [
      { run: 180, pieces: [{ type: 'rect', name: 'Chevet', w: 0.45, d: 0.4, h: 0.5 }, { type: 'lit2xl', alt: ['lit2', 'lit1'] }, { type: 'rect', name: 'Chevet', w: 0.45, d: 0.4, h: 0.5 }] },
      { run: 72, pieces: [{ type: 'wc' }, { type: 'lavabo' }, { type: 'douche' }] },
      { free: 'rect', name: 'Cloison', at: 118, k: 0.62, w: 1.2, d: 0.08, h: 2.0, radial: true },
      { run: -100, pieces: [{ type: 'rect', name: 'Penderie', w: 1.0, d: 0.55, h: 1.6 }] },
      { free: 'tableR', name: 'Guéridon', at: -62, k: 0.42, w: 0.7, d: 0.7 }, { around: 'chaise', dx: -0.6, dy: 0, turn: 90 }
    ] },
    { id: 'studio', label: 'Studio avec cuisine', parts: [
      { run: 180, pieces: [{ type: 'frigo' }, { type: 'plan', w: 1.2 }, { type: 'evier' }, { type: 'cuisson' }] },
      { run: 90, pieces: [{ type: 'lit2', alt: ['lit1'] }] },
      { free: 'table', at: -60, k: 0.35, w: 1.2, d: 0.8 },
      { around: 'chaise', dx: -0.35, dy: -0.7, turn: 0 }, { around: 'chaise', dx: 0.35, dy: -0.7, turn: 0 },
      { around: 'chaise', dx: -0.35, dy: 0.7, turn: 180 }, { around: 'chaise', dx: 0.35, dy: 0.7, turn: 180 },
      { run: -140, gap: 0.45, pieces: [{ type: 'poele' }] }
    ] },
    { id: 'sejour', label: 'Séjour / salon', parts: [
      { run: 180, pieces: [{ type: 'canape' }] },
      { free: 'rect', name: 'Table basse', at: 180, k: 0.32, w: 1.0, d: 0.55, h: 0.4 },
      { free: 'rect', name: 'Fauteuil', at: 140, k: 0.5, w: 0.75, d: 0.75, h: 0.8, turn: 0 },
      { free: 'rect', name: 'Fauteuil', at: -140, k: 0.5, w: 0.75, d: 0.75, h: 0.8, turn: 0 },
      { run: 85, gap: 0.45, pieces: [{ type: 'poele' }] },
      { run: -85, pieces: [{ type: 'rect', name: 'Étagère', w: 1.2, d: 0.35, h: 1.1 }] }
    ] },
    { id: 'yoga', label: 'Yoga / atelier', parts: [
      { run: 180, pieces: [{ type: 'rect', name: 'Rangement', w: 1.6, d: 0.45, h: 0.9 }] },
      { run: 110, gap: 0.45, pieces: [{ type: 'poele' }] },
      { rows: 'rect', name: 'Tapis', w: 0.6, d: 1.8, h: 0.02, max: 12 }
    ] }
  ];

  const JIT = [0, 8, -8, 16, -16, 24, -24];   // essais voisins (degrés autour du dôme)
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI, r3 = v => Math.round(v * 1000) / 1000;
  // contours convexes : séparation par les axes (aucun chevauchement)
  function overlap(P, Q) {
    for (const poly of [P, Q]) for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], nx = b.z - a.z, nz = a.x - b.x;
      const pr = S => S.map(p => p.x * nx + p.z * nz), p = pr(P), q = pr(Q);
      if (Math.max(...p) < Math.min(...q) + 1e-6 || Math.max(...q) < Math.min(...p) + 1e-6) return false;
    }
    return true;
  }

  // pose l'agencement : retourne { items, notes } ; seq() donne des identifiants uniques
  function place(id, Z, model, state, entryAngle, seq) {
    const L = LAYOUTS.find(x => x.id === id); if (!L) return { items: [], notes: ['agencement inconnu'] };
    const ground = Z.section(model, 0), R = Math.max(...ground.map(p => Math.hypot(p.x, p.z)));
    const st0 = Object.assign({}, state, { items: [] }), items = [], notes = [], polys = [];
    const keep = (state.items || []).filter(it => it.model || (it.level || 0) > 0);   // objets de décor et mezzanine gardés
    keep.forEach(it => { if ((it.level || 0) === 0) polys.push(Z.itemPolygon(it)); });
    const mk = spec => { const B = Z.libOf(spec.type); return { id: seq(), type: spec.type, name: spec.name || B.label, x: 0, z: 0, rot: 0,
      w: spec.w || B.w, d: spec.d || B.d, h: spec.h || B.h, level: 0 }; };
    // passage d'un mètre devant l'entrée : aucun meuble à moins de 60 cm de ce point
    const door = { x: Math.cos(entryAngle) * (R - 0.5), z: Math.sin(entryAngle) * (R - 0.5) };
    // un poêle garde sa zone de sécurité (distance aux matériaux) libre de tout meuble
    const zone = it => { const c = Z.libOf(it.type).clearance || 0; return c ? Z.itemPolygon(Object.assign({}, it, { w: it.w + 2 * c, d: it.d + 2 * c })) : Z.itemPolygon(it); };
    let why = '';
    const fits = it => { const P = zone(it), iss = Z.checkItem(model, st0, it);
      why = iss.length ? iss[0].replace(/ :.*/, '') : polys.some(Q => overlap(Q, P)) ? 'gêne un autre meuble' + (Z.libOf(it.type).clearance ? ' (zone de sécurité)' : '')
        : Z.itemPolygon(it).concat([{ x: it.x, z: it.z }]).some(p => Math.hypot(p.x - door.x, p.z - door.z) <= 0.6) ? 'dans le passage de l\'entrée' : '';
      return !why; };
    const put = it => { items.push(it); polys.push(zone(it)); return it; };
    const at = (it, th, r, turn) => { it.x = r3(r * Math.cos(th)); it.z = r3(r * Math.sin(th)); it.rot = r3(((deg(th) + 90 + (turn || 0)) % 360 + 360) % 360); return it; };
    const miss = it => notes.push('« ' + it.name + ' » : pas la place dans ce dôme (' + (why || '?') + ')');
    let last = null;
    L.parts.forEach(part => {
      if (part.run !== undefined) {
        const gap = part.gap || 0.04, ps = part.pieces.map(p => mk(p));
        // contre la paroi : on recule le groupe jusqu'à ce que chaque meuble passe ; le groupe reste centré sur « at »
        const span = ps.reduce((a, p) => a + p.w, 0) + 0.02 * (ps.length - 1);
        let done = false;
        for (let r = R - gap - Math.max(...ps.map(p => p.d)) / 2; r > R * 0.25 && !done; r -= 0.02) {
          let s = -span / 2; const th0 = rad(part.run) + entryAngle;
          // la paroi est courbe : l'écart se mesure sur l'avant des meubles (côté centre), là où ils se rapprochent
          const rf = Math.max(R * 0.5, r + Math.max(...ps.map(q => q.d)) / 2 - Math.min(...ps.map(q => q.d)));
          ps.forEach(p => { const c = s + p.w / 2; s += p.w + 0.02; at(p, th0 - c / rf, r + (Math.max(...ps.map(q => q.d)) - p.d) / 2); });
          if (ps.every(fits) && ps.every((p, i) => ps.slice(i + 1).every(q => !overlap(zone(p), zone(q))))) { ps.forEach(put); done = true; }
        }
        if (!done) {   // le groupe ne passe pas d'un bloc : chaque meuble seul, à sa place
          let s = -span / 2;
          // (plus petit si le modèle le prévoit : lit 160 → 140 → 90) ; il reste près de sa place prévue
          ps.forEach((p0, j) => { const c = s + p0.w / 2; s += p0.w + 0.02; let ok = false, p = p0;
            for (const t of [p0.type].concat(part.pieces[j].alt || [])) {
              p = t === p0.type ? p0 : mk({ type: t });
              for (let r = R - gap - p.d / 2; r > R * 0.25 && !ok; r -= 0.02) for (const dj of JIT) { at(p, rad(part.run + dj) + entryAngle - c / Math.max(R * 0.6, r - p.d / 2), r); if ((ok = fits(p))) break; }
              if (ok) break;
            }
            if (ok) put(p); else miss(p0); });
        }
        last = null;
      } else if (part.free) {
        const it = mk({ type: part.free, name: part.name, w: part.w, d: part.d, h: part.h }), th = rad(part.at) + entryAngle;
        // à sa place, sinon un peu plus près du centre ou un peu tourné autour du dôme
        let ok = false;
        for (let k = part.k; !ok && k > 0.1; k -= 0.04) for (const dj of JIT) { at(it, th + rad(dj), R * k, part.radial ? -90 : part.turn); if ((ok = fits(it))) break; }
        if (ok) { put(it); last = it; } else { miss(it); last = null; }
      } else if (part.around) {
        if (!last) return;
        const it = mk({ type: part.around }), a = rad(last.rot), c = Math.cos(a), s = Math.sin(a);
        it.x = r3(last.x + c * part.dx - s * part.dy); it.z = r3(last.z + s * part.dx + c * part.dy); it.rot = r3(((last.rot + (part.turn || 0)) % 360 + 360) % 360);
        if (fits(it)) put(it); else miss(it);
      } else if (part.rows) {
        // en rangs parallèles, tournés vers le fond du dôme ; autant que le plancher en accepte
        const ux = Math.cos(entryAngle), uz = Math.sin(entryAngle), vx = -uz, vz = ux, a = deg(Math.atan2(-ux, uz));
        const cand = [];
        for (let i = -6; i <= 6; i++) for (let j = -8; j <= 8; j++) { const b = i * (part.d + 0.3), c = j * (part.w + 0.2);
          cand.push({ x: c * vx + b * ux, z: c * vz + b * uz, d: Math.hypot(b, c) }); }
        cand.sort((p, q) => p.d - q.d);
        let n = 0;
        for (const q of cand) { if (n >= part.max) break;
          const it = mk({ type: part.rows, name: part.name, w: part.w, d: part.d, h: part.h }); it.x = r3(q.x); it.z = r3(q.z); it.rot = r3((a % 360 + 360) % 360);
          if (fits(it)) { put(it); n++; } }
        if (!n) notes.push('« ' + part.name + ' » : pas la place dans ce dôme');
      } else if (part.ring) {
        // en rayons, pieds vers le centre : le nombre se compte au bout intérieur, là où ils se rapprochent
        const free = 360 - 2 * part.skip, rc = R - 0.15 - part.d / 2, n = Math.max(1, Math.min(part.max, Math.floor(rad(free) * Math.max(0.3, rc - part.d / 2) / (part.w + 0.12))));
        let put0 = 0;
        for (let i = 0; i < n; i++) {
          const it = mk({ type: part.ring, name: part.name, w: part.w, d: part.d, h: part.h });
          let ok = false;
          for (let r = rc; r > R * 0.3 && !ok; r -= 0.03) { at(it, entryAngle + rad(part.skip + (i + 0.5) * free / n), r, 0); ok = fits(it); }
          if (ok) { put(it); put0++; }
        }
        if (put0 < n) notes.push(put0 + ' ' + part.name.toLowerCase() + '(s) sur ' + n + ' : le reste ne trouve pas la place');
      }
    });
    return { items: keep.concat(items), placed: items.length, notes };
  }

  const Agencements = { LAYOUTS, place, overlap };
  if (typeof module !== 'undefined' && module.exports) module.exports = Agencements;
  else global.Agencements = Agencements;
})(typeof window !== 'undefined' ? window : globalThis);
