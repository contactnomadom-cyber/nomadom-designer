// ---------------------------------------------------------
// panneau-fiche.js — Fiche de traçage d'un panneau Cover+ (NOMAD-2026-011).
// Construit, pour un groupe quelconque de triangles connectés, une « fiche » à plat (points, bords,
// contour de coupe avec marge), puis la page imprimable : coupon, tracé par la corde ET par l'équerre,
// contrôles de longueurs et d'angles, marges, points du trait de coupe, emplacement de chaque exemplaire.
// Même méthode que les fiches de morceaux (export.js) : une corde tendue = un compas.
// Données pures, sans DOM, testées sous Node (tests/node/panneaux.test.js).
// Statut : 🟠 non vérifié en atelier ; pour le PVC cristal la marge de coupe et la pose sont des repères à valider.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const mm = v => Math.round(v * 1000);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const vkey = v => Math.round(v.x * 1e6) + ',' + Math.round(v.y * 1e6);
  const ek = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
  const CHORD_R = 0.3; // contrôle d'angle : marques à 300 mm du sommet sur chaque bord

  // deps = { Unfold, Toile, Export (CoverExport) } ; labels = Map idNoeud -> « N12 » (facultatif)
  // Renvoie la fiche à plat, ou null (groupe vide / non connecté).
  function sheet(dome, faces, deps, margin, labels) {
    const U = deps.Unfold, T = deps.Toile;
    if (!faces || !faces.length) return null;
    const r = U.unfoldGroup(dome, faces);
    if (!r.placements.length) return null;
    const pl = r.placements.map(p => ({ idx: p.idx, pointIds: p.pointIds.slice(), pts: p.pointIds.map(id => ({ x: r.placedPts.get(id).x, y: r.placedPts.get(id).y })) }));
    const P3 = id => dome.pointById.get(id);

    // a) ENDROIT : si le dépliage montre l'envers, on le retourne (miroir)
    const f0 = dome.faces[pl[0].idx], Q = f0.pointIds.map(P3), q = pl[0].pts;
    const e1 = { x: Q[1].x - Q[0].x, y: Q[1].y - Q[0].y, z: Q[1].z - Q[0].z }, e2 = { x: Q[2].x - Q[0].x, y: Q[2].y - Q[0].y, z: Q[2].z - Q[0].z };
    const nrm = { x: e1.y * e2.z - e1.z * e2.y, y: e1.z * e2.x - e1.x * e2.z, z: e1.x * e2.y - e1.y * e2.x };
    const cen = { x: (Q[0].x + Q[1].x + Q[2].x) / 3, y: (Q[0].y + Q[1].y + Q[2].y) / 3, z: (Q[0].z + Q[1].z + Q[2].z) / 3 };
    const ccwOut = (nrm.x * cen.x + nrm.y * cen.y + nrm.z * cen.z) >= 0;
    const s2 = (q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[1].y - q[0].y) * (q[2].x - q[0].x);
    if ((s2 > 0) !== ccwOut) pl.forEach(p => p.pts.forEach(v => { v.x = -v.x; }));

    // b) contour : arêtes qui n'appartiennent qu'à un seul triangle, chaînées en polygone fermé
    const cnt = new Map();
    pl.forEach(p => { for (let k = 0; k < 3; k++) { const key = ek(p.pointIds[k], p.pointIds[(k + 1) % 3]); cnt.set(key, (cnt.get(key) || 0) + 1); } });
    const segs = [];
    pl.forEach(p => { for (let k = 0; k < 3; k++) {
      const a = p.pointIds[k], b = p.pointIds[(k + 1) % 3]; if (cnt.get(ek(a, b)) !== 1) continue;
      segs.push({ ids: [a, b], A: p.pts[k], B: p.pts[(k + 1) % 3] });
    } });
    const byKey = new Map();
    segs.forEach(s => [s.A, s.B].forEach(v => { const k = vkey(v); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(s); }));
    const lowest = segs.flatMap(s => [s.A, s.B]).sort((u, v) => (u.x - v.x) || (u.y - v.y))[0];
    const loop = [], used = new Set();
    let cur = byKey.get(vkey(lowest))[0], curV = lowest;
    while (cur && !used.has(cur)) {
      used.add(cur);
      const fromA = vkey(cur.A) === vkey(curV), nextV = fromA ? cur.B : cur.A;
      loop.push({ from: curV, to: nextV, fromId: fromA ? cur.ids[0] : cur.ids[1], toId: fromA ? cur.ids[1] : cur.ids[0] });
      curV = nextV; cur = (byKey.get(vkey(curV)) || []).find(s => !used.has(s));
    }
    const holes = used.size < segs.length; // des bords restent hors de la boucle principale : trou ou pincement
    let area2 = 0; loop.forEach(e => { area2 += e.from.x * e.to.y - e.to.x * e.from.y; });
    if (area2 < 0) { loop.reverse(); loop.forEach(e => { [e.from, e.to] = [e.to, e.from]; [e.fromId, e.toId] = [e.toId, e.fromId]; }); }
    if (loop.length < 3) return null;

    // c) marge de coupe uniforme, puis orientation : plus petite largeur de coupe, sommet du dôme en haut, origine bas-gauche
    // marge PAR BORD : nombre (uniforme) ou fonction({key, side}) → mètres.
    // Côté : A si le gabarit passe DESSUS son voisin (bord plus haut), B s'il est recouvert, H (ourlet) sans voisin.
    const inSet = new Set(faces), eMap = new Map();
    dome.faces.forEach((f, fi) => { for (let k = 0; k < 3; k++) { const key = ek(f.pointIds[k], f.pointIds[(k + 1) % 3]); if (!eMap.has(key)) eMap.set(key, []); eMap.get(key).push(fi); } });
    const hOf = id => P3(id).y;
    const info = loop.map(e => {
      const key = ek(e.fromId, e.toId), nb = (eMap.get(key) || []).filter(fi => !inSet.has(fi));
      if (!nb.length) return { key, side: 'H' };
      const hN = dome.faces[nb[0]].pointIds.reduce((s, id) => s + hOf(id), 0) / 3, hE = (hOf(e.fromId) + hOf(e.toId)) / 2;
      return { key, side: hN < hE - 1e-9 ? 'A' : 'B' };
    });
    const mOf = typeof margin === 'function' ? margin : () => Math.max(0, Number(margin) || 0);
    const margins = info.map(x => Math.max(0, Number(mOf(x)) || 0));
    const m = Math.max(0, ...margins);
    const outline = loop.map(e => ({ x: e.from.x, y: e.from.y }));
    const cut0 = T.cutOutline(outline, margins);
    const mw = T.minWidthPoly(cut0), ca = Math.cos(-mw.angle), sa = Math.sin(-mw.angle);
    const allPts = [...pl.flatMap(p => p.pts), ...outline, ...cut0];
    const seen = new Set(); // chaque point d'objet n'est transformé qu'une fois
    const tf = f => allPts.forEach(v => { if (seen.has(v)) return; const w = f(v); v.x = w.x; v.y = w.y; seen.add(v); });
    const apply = f => { seen.clear(); tf(f); };
    apply(v => ({ x: v.x * ca - v.y * sa, y: v.x * sa + v.y * ca }));
    // sommet du dôme en haut : la hauteur réelle des points doit croître avec y
    const ids = [...new Set(pl.flatMap(p => p.pointIds))];
    const hm = ids.reduce((s, id) => s + P3(id).y, 0) / ids.length;
    const ym = ids.reduce((s, id) => { const p = pl.find(x => x.pointIds.includes(id)); return s + p.pts[p.pointIds.indexOf(id)].y; }, 0) / ids.length;
    let corr = 0; ids.forEach(id => { const p = pl.find(x => x.pointIds.includes(id)); corr += (P3(id).y - hm) * (p.pts[p.pointIds.indexOf(id)].y - ym); });
    if (corr < 0) apply(v => ({ x: -v.x, y: -v.y }));
    const mx = Math.min(...cut0.map(v => v.x)), my = Math.min(...cut0.map(v => v.y));
    apply(v => ({ x: v.x - mx, y: v.y - my }));

    // d) points : contour d'abord (P1…), puis les nœuds intérieurs ; angles du contour
    const lab = id => (labels && labels.get(id)) || ('n' + id);
    const points = loop.map((e, i) => ({ label: 'P' + (i + 1), node: lab(e.fromId), nodeId: e.fromId, h: P3(e.fromId).y, x: e.from.x, y: e.from.y, interior: false }));
    points.forEach((p, i) => {
      const prev = points[(i - 1 + points.length) % points.length], next = points[(i + 1) % points.length];
      const ux = next.x - p.x, uy = next.y - p.y, vx = prev.x - p.x, vy = prev.y - p.y;
      let th = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); if (th < 0) th += 2 * Math.PI; p.angle = th * 180 / Math.PI;
    });
    const onLoop = new Set(points.map(p => p.nodeId));
    ids.filter(id => !onLoop.has(id)).forEach(id => {
      const p = pl.find(x => x.pointIds.includes(id)), v = p.pts[p.pointIds.indexOf(id)];
      points.push({ label: 'P' + (points.length + 1), node: lab(id), nodeId: id, h: P3(id).y, x: v.x, y: v.y, interior: true, angle: 360 });
    });
    const nOut = loop.length;
    const edges = loop.map((e, i) => ({ from: points[i].label, to: points[(i + 1) % nOut].label, length: d2(e.from, e.to), length3D: Math.hypot(P3(e.fromId).x - P3(e.toId).x, P3(e.fromId).y - P3(e.toId).y, P3(e.fromId).z - P3(e.toId).z), allowance: m }));
    const triangles = pl.map(p => ({ idx: p.idx, pts: p.pts, nodes: p.pointIds.map(lab) }));
    const cut = cut0;
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const cutLength = Math.max(...cut.map(v => v.x)), cutWidth = Math.max(...cut.map(v => v.y));
    let a = 0; pl.forEach(p => { const P = p.pts; a += Math.abs((P[1].x - P[0].x) * (P[2].y - P[0].y) - (P[1].y - P[0].y) * (P[2].x - P[0].x)) / 2; });
    return { triangles, points, nOut, edges, cut, cutLength, cutWidth, length: Math.max(...xs) - Math.min(...xs), width: Math.max(...ys) - Math.min(...ys), area: a, margin: m, margins, sides: info.map(x => x.side), keys: info.map(x => x.key), holes, mirrored: (s2 > 0) !== ccwOut };
  }

  // ---------- schéma SVG (pas à l'échelle 1:1) ----------
  function svg(sh, W, H) {
    const pad = 46, sc = Math.min((W - 2 * pad) / sh.cutLength, (H - 2 * pad) / sh.cutWidth);
    const ox = (W - sh.cutLength * sc) / 2, oy = (H + sh.cutWidth * sc) / 2, S = p => ({ x: ox + p.x * sc, y: oy - p.y * sc }), f = v => v.toFixed(1);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="display:block">`;
    s += `<polygon points="${sh.cut.map(S).map(v => f(v.x) + ',' + f(v.y)).join(' ')}" fill="#fff" stroke="#000" stroke-width="1.4"/>`;
    sh.triangles.forEach(t => { const q = t.pts.map(S);
      s += `<polygon points="${q.map(v => f(v.x) + ',' + f(v.y)).join(' ')}" fill="#eef2f6" stroke="#999" stroke-width="0.6" stroke-dasharray="4 3"/>`;
      s += `<text x="${f((q[0].x + q[1].x + q[2].x) / 3)}" y="${f((q[0].y + q[1].y + q[2].y) / 3)}" class="tri">#${t.idx}</text>`; });
    const n = sh.nOut;
    sh.edges.forEach((e, i) => {
      const A = S(sh.points[i]), B = S(sh.points[(i + 1) % n]);
      s += `<line x1="${f(A.x)}" y1="${f(A.y)}" x2="${f(B.x)}" y2="${f(B.y)}" stroke="#000" stroke-width="1" stroke-dasharray="6 2 1 2"/>`;
      const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1; if (L < 46) return;
      let ang = Math.atan2(dy, dx) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
      const mx = (A.x + B.x) / 2 - dy / L * 10, my = (A.y + B.y) / 2 + dx / L * 10;
      s += `<text x="${f(mx)}" y="${f(my)}" transform="rotate(${ang.toFixed(1)} ${f(mx)} ${f(my)})" class="edge">${mm(e.length)}</text>`;
    });
    sh.points.forEach((p, i) => { const v = S(p);
      s += `<circle cx="${f(v.x)}" cy="${f(v.y)}" r="2.2" fill="#000"/>`;
      let ox2 = 0, oy2 = -9;
      if (i < n) { const prev = S(sh.points[(i - 1 + n) % n]), next = S(sh.points[(i + 1) % n]);
        const u1 = { x: prev.x - v.x, y: prev.y - v.y }, u2 = { x: next.x - v.x, y: next.y - v.y }, l1 = Math.hypot(u1.x, u1.y) || 1, l2 = Math.hypot(u2.x, u2.y) || 1;
        let bx = u1.x / l1 + u2.x / l2, by = u1.y / l1 + u2.y / l2, bl = Math.hypot(bx, by); if (bl < 1e-6) { bx = -u2.y; by = u2.x; bl = Math.hypot(bx, by) || 1; }
        bx /= bl; by /= bl; if (p.angle > 180) { bx = -bx; by = -by; } ox2 = -bx * 15; oy2 = -by * 15; }
      s += `<text x="${f(v.x + ox2)}" y="${f(v.y + oy2)}" class="pt">${p.label}</text><text x="${f(v.x + ox2)}" y="${f(v.y + oy2 + 9)}" class="node">${esc(p.node)}</text>`;
    });
    s += `<text x="${W / 2}" y="14" class="note">↑ côté sommet du dôme · ENDROIT (vu de l'extérieur)</text><text x="${W / 2}" y="26" class="note">trait mixte = ligne de couture / de pose · trait plein = coupe</text>`;
    return s + '</svg>';
  }

  const couponLength = sh => Math.ceil(sh.cutLength * 100 + 1e-9) / 100;

  // ---------- une page par panneau ----------
  // p = { id, material, qty, margin, faceIndices, copies:[[faces]…] } ; meta = { dome, structure, seams, laize, usable, selvage, date, materials }
  function page(p, sh, meta, X) {
    const toile = p.material === 'toile', sel = toile ? (meta.selvage || 0) : 0, L = couponLength(sh), n = Math.max(1, p.qty || 1);
    const steps = X.triangulationSteps({ triangles: sh.triangles, points: sh.points }), ctrl = X.controlMeasures({ points: sh.points.slice(0, sh.nOut) });
    const onCoupon = q => ({ x: q.x, y: q.y + sel }), K1 = { x: 0, y: 0 }, K2 = { x: L, y: 0 };
    const XY = q => { const c = onCoupon(q); return `X <b>${mm(c.x)}</b> · Y <b>${mm(c.y)}</b>`; };
    const matLabel = meta.materials[p.material].label;
    let h = `<section class="page"><header><div><h1>Gabarit #${p.id} <span class="times">× ${n}</span></h1>` +
      `<div class="sub">${esc(matLabel)} · ${esc(meta.dome)} · ${esc(meta.structure)}</div></div>` +
      `<div class="kpi"><div>Coupe ${mm(sh.cutLength)} × ${mm(sh.cutWidth)} mm · ${sh.triangles.length} △</div><div>Surface nette ${(Math.round(sh.area * 100) / 100).toString().replace('.', ',')} m² · marge ${mm(sh.margin)} mm</div></div></header>`;
    if (sh.holes) h += `<div class="tip" style="color:#b23a2f"><b>⚠ Panneau percé ou pincé</b> : un trou intérieur ou un point de contact ne sont pas tracés ; seul le contour extérieur l'est.</div>`;
    if (toile) {
      h += `<div class="rollbox"><b>1. Couper le coupon</b> : dérouler et couper <b>${mm(L)} mm</b> de rouleau, sur toute la laize (${esc(meta.laize).replace(/ \(utile .*\)/, '')}). ` +
        (n > 1 ? `Il en faut <b>${n}</b>, soit <b>${(n * L).toFixed(2).replace('.', ',')} m</b> au total. ` : '') +
        `La lisière du bas sert de <b>bord de référence</b> ; le panneau occupe ${mm(sh.cutWidth)} mm de haut, à partir de ${mm(sel)} mm de ce bord.` +
        (meta.usable && sh.cutWidth > meta.usable + 1e-9 ? ` <b style="color:#b23a2f">⚠ Trop large pour la laize utile (${mm(meta.usable)} mm) : ce panneau ne tient pas en une seule pièce.</b>` : '') + `</div>`;
    } else {
      h += `<div class="rollbox"><b>1. Préparer le PVC cristal</b> : pièce d'au moins <b>${mm(L)} × ${mm(sh.cutWidth)} mm</b> (${n} exemplaire${n > 1 ? 's' : ''}). Plan de travail propre et plat, film de protection conservé jusqu'à la pose, tracer au feutre fin lavable sans appuyer. ` +
        `K1 = coin bas-gauche de la pièce. Le PVC ne se coud pas comme la toile : la marge (${mm(sh.margin)} mm) sert au recouvrement de pose (soudure, cadre ou bavette) — <b>🟠 à valider en atelier</b>.</div>`;
    }
    h += `<div class="fig">${svg(sh, 720, Math.max(185, Math.min(430, Math.round(720 * sh.cutWidth / sh.cutLength + 92))))}</div>`;
    h += `<div class="legend">Points P = ligne de couture (contour du panneau) et nœuds intérieurs · #n = numéro du triangle sur le dôme · chiffres sur les bords = longueur en mm, de nœud à nœud. Schéma non à l'échelle.</div>`;

    h += `<h2>2. Tracer le panneau — deux méthodes croisées</h2>`;
    h += `<div class="tip"><b>Corde</b> : corde fixée sur un point, tendue à la longueur indiquée → arc ; même chose depuis le second point ; le point est au croisement des deux arcs, du côté indiqué. ` +
      `<b>Équerre</b> : mesurer <b>X</b> le long du bord de référence depuis K1, puis <b>Y</b> perpendiculairement. Faire les deux : les marques doivent tomber au même endroit (écart ≤ 5 mm).</div>`;
    h += `<table class="steps-x${steps.length > 16 ? ' long' : ''}"><tr><th>Point</th><th>Méthode corde (2 arcs)</th><th>Méthode équerre (depuis K1)</th></tr>`;
    h += `<tr><td>K1, K2</td><td colspan="2">Les deux coins le long du bord de référence : K1 à gauche (X = 0, Y = 0), K2 à droite, à ${mm(L)} mm.</td></tr>`;
    steps.forEach(st => {
      if (st.kind === 'base') { const A = onCoupon(st.a), B = onCoupon(st.b);
        h += `<tr><td><b>${st.a.label}</b></td><td><b>${mm(d2(K1, A))}</b> de K1 · <b>${mm(d2(K2, A))}</b> de K2</td><td>${XY(st.a)}</td></tr>`;
        h += `<tr><td><b>${st.b.label}</b></td><td><b>${mm(d2(K1, B))}</b> de K1 · <b>${mm(d2(K2, B))}</b> de K2 <span class="muted">· contrôle ${st.a.label}–${st.b.label} = ${mm(st.len)}</span></td><td>${XY(st.b)}</td></tr>`;
      } else if (st.kind === 'point') {
        const side = st.opp ? 'opposé à ' + st.opp.label : (st.sideText || '').replace('du côté ', '');
        h += `<tr><td><b>${st.p.label}</b></td><td><b>${mm(st.from[0][1])}</b> de ${st.from[0][0].label} · <b>${mm(st.from[1][1])}</b> de ${st.from[1][0].label} <span class="muted">→ ${side}</span></td><td>${XY(st.p)}</td></tr>`;
      } else h += `<tr class="muted"><td>△#${st.tri}</td><td colspan="2">déjà tracé — contrôle ${st.a.label}–${st.b.label} = ${mm(d2(st.a, st.b))}</td></tr>`;
    });
    h += `</table><div class="cols"><div>`;
    h += `<div class="tip">Relier les points du contour au cordeau (corde tendue) : c'est la ligne de couture / de pose. Les points intérieurs servent de contrôle (ou de repères de plis).</div>`;
    h += `<h3>Contrôles des longueurs</h3><table>` + ctrl.map(c => `<tr><td>${c.a.label} – ${c.b.label}</td><td><b>${mm(c.len)} mm</b></td><td class="muted">${c.why}</td></tr>`).join('') + `</table>`;
    const angRows = sh.points.slice(0, sh.nOut).filter(q => Math.abs(q.angle - 180) > 10);
    h += `<h3>Contrôle des angles (à la corde)</h3><div class="tip">Depuis le point, marquer ${mm(CHORD_R)} mm sur chacun des deux bords : l'écart entre les marques doit faire la valeur indiquée.</div>`;
    h += `<table class="small"><tr><th>Point</th><th>Angle</th><th>Écart à ${mm(CHORD_R)} mm</th></tr>` + angRows.map(q => `<tr><td>${q.label}</td><td>${q.angle.toFixed(1)}°${q.angle > 180 ? ' (rentrant)' : ''}</td><td><b>${mm(2 * CHORD_R * Math.sin(q.angle * Math.PI / 360))} mm</b></td></tr>`).join('') + `</table>`;
    h += `</div><div>`;
    // marges par bord : une valeur par famille de bord (A dessus, B dessous, H ourlet), ou une seule si uniforme
    const famTxt = k => { const vs = [...new Set(sh.sides.map((s, i) => s === k ? mm(sh.margins[i]) : null).filter(v => v !== null))]; return vs.length ? vs.map(v => '<b>' + v + ' mm</b>').join(' / ') : null; };
    const parts = [['A', 'dessus (A, recouvrant)'], ['B', 'dessous (B, recouvert)'], ['H', 'ourlet']].map(([k, t]) => [t, famTxt(k)]).filter(x => x[1]).map(x => x[0] + ' : ' + x[1]);
    const marginTxt = toile && parts.length ? 'Marges par bord — ' + parts.join(' · ') : 'Marge uniforme de <b>' + mm(sh.margin) + ' mm</b>';
    h += `<h2>3. Marge et trait de coupe</h2><div class="tip">${marginTxt} tout autour de la ligne de couture` + (toile ? ' (réglages de coupe de Cover+ par défaut, modifiables sur le gabarit).' : ' (recouvrement de pose, à valider).') + `</div>`;
    h += `<table class="small"><tr><th>Point</th><th>Corde (dehors du bord)</th><th>Équerre</th></tr>`;
    const P = sh.points, nP = sh.nOut;
    sh.cut.forEach((c, i) => {
      const near = P.slice(0, nP).map(q => ({ q, d: d2(q, c) })).sort((u, v) => u.d - v.d), a = near[0].q, ia = P.indexOf(a);
      const nb = [P[(ia + 1) % nP], P[(ia - 1 + nP) % nP]].sort((u, v) => d2(u, c) - d2(v, c))[0];
      h += `<tr><td>C${i + 1}</td><td><b>${mm(d2(a, c))}</b> de ${a.label} · <b>${mm(d2(nb, c))}</b> de ${nb.label}</td><td>${XY(c)}</td></tr>`;
    });
    h += `</table></div></div>`;

    h += `<h2>4. Où va chaque exemplaire sur le dôme</h2><table class="small"><tr><th>Exemplaire</th><th>Triangles du dôme</th><th>Sens</th></tr>` +
      p.copies.map((c, k) => `<tr><td>${k === 0 ? 'Modèle (n° 1)' : 'Copie ' + (k + 1)}</td><td>${c.join(', ')}</td><td>${c.mirrored ? '<b>⇋ gabarit retourné</b> : tracer en miroir (pièce retournée)' : 'même sens que le modèle'}</td></tr>`).join('') + `</table>`;
    if (p.qty > p.copies.length) h += `<div class="tip" style="color:#b23a2f">⚠ ${p.qty} exemplaire(s) demandé(s) mais seulement ${p.copies.length} emplacement(s) identique(s) libre(s) sur ce dôme : les ${p.qty - p.copies.length} autre(s) n'ont pas d'emplacement.</div>`;
    h += `<footer>${esc(meta.seams)} · statut 🟠 non vérifié en atelier · Nomad'Om Designer Beta · ${esc(meta.date)}</footer></section>`;
    return h;
  }

  // Document complet (une page par panneau). panels = liste des panneaux ; renvoie le HTML ou '' si rien à tracer.
  function document_(panels, dome, deps, meta, labels) {
    const X = deps.Export;
    const pages = panels.map(p => { const sh = sheet(dome, p.faceIndices, deps, meta.marginOf ? meta.marginOf(p) : p.margin, labels); return sh ? page(p, sh, meta, X) : ''; }).join('');
    if (!pages) return '';
    // en tête : matière à commander, une ligne par référence de rouleau (plan de coupe, marges comprises)
    const tots = meta.refTotals || [];
    const summary = tots.length ? `<section class="page"><header><div><h1>Matière à commander</h1></div></header>` +
      `<table><tr><th>Référence rouleau</th><th>Matière</th><th>Laize (mm)</th><th>Utile (mm)</th><th>Longueur (m)</th><th>Gabarits</th></tr>` +
      tots.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.material)}</td><td>${Math.round(t.laize * 1000)}</td><td>${Math.round(t.U * 1000)}</td><td><b>${t.metres.toFixed(2).replace('.', ',')}</b></td><td>${esc(t.names.join(', '))}</td></tr>`).join('') +
      `</table><p class="muted">Longueur = plan de coupe de chaque rouleau (marges et placement compris).</p></section>` : '';
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(meta.title)}</title><style>${X.CSS}</style></head><body>${summary}${pages}</body></html>`;
  }

  const PanneauFiche = { sheet, svg, page, document: document_, couponLength };
  if (typeof module !== 'undefined' && module.exports) module.exports = PanneauFiche;
  else global.PanneauFiche = PanneauFiche;
})(typeof window !== 'undefined' ? window : globalThis);
