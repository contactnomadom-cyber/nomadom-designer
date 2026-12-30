// ---------------------------------------------------------
// panneaux.js — Panneaux Cover+ : gabarit d'un groupe de triangles, matière, nombre d'exemplaires,
// et positions des copies sur le dôme (NOMAD-2026-011).
// Données pures, sans DOM, testées sous Node (tests/node/panneaux.test.js).
//
// Image : le panneau choisi est un « emporte-pièce ». On le pose sur le dôme, puis on cherche
// les autres endroits où il tombe EXACTEMENT sur des triangles de même forme et de mêmes voisins :
// c'est là que les copies peuvent aller (même gabarit, mêmes cotes).
//
// Statut : 🟠 la matière (toile / PVC cristal) est un repère de fabrication, non vérifié en atelier.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const MATERIALS = {
    toile: { label: 'Toile', rgb: [196, 160, 110], note: 'Se coud : les marges de couture suivent les réglages de Cover+ (A recouvrante, B recouverte).' },
    pvc: { label: 'PVC cristal transparent', rgb: [140, 214, 235], note: 'Fenêtre cousue dans la toile (pratique de l\'atelier, NOMAD-2026-022) : marges A recouvrante / B recouverte / ourlet comme la toile. Pas de point, aiguille et tenue du PVC au froid à valider en atelier. 🟠' }
  };
  const TOL = 0.002; // 2 mm : deux côtés sont « de même longueur » en dessous de cet écart

  const faceMap = dome => { const m = new Map(); (dome.faces || []).forEach((f, i) => m.set(f.index != null ? f.index : i, f)); return m; };
  const dist = (dome, a, b) => { const p = dome.pointById.get(a), q = dome.pointById.get(b); return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); };
  const sameEdge = (a, b, c, d) => (a === c && b === d) || (a === d && b === c);
  const PERMS = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]]; // les 3 premières gardent le sens, les 3 dernières retournent

  // Surface (m²) d'un ensemble de triangles.
  function area(dome, faces) {
    const F = faceMap(dome); let s = 0;
    (faces || []).forEach(i => {
      const f = F.get(i); if (!f) return;
      const P = f.pointIds.map(id => dome.pointById.get(id));
      const e1 = { x: P[1].x - P[0].x, y: P[1].y - P[0].y, z: P[1].z - P[0].z }, e2 = { x: P[2].x - P[0].x, y: P[2].y - P[0].y, z: P[2].z - P[0].z };
      s += Math.hypot(e1.y * e2.z - e1.z * e2.y, e1.z * e2.x - e1.x * e2.z, e1.x * e2.y - e1.y * e2.x) / 2;
    });
    return s;
  }

  const centroid = (dome, faces) => {
    const F = faceMap(dome); let x = 0, y = 0, z = 0, n = 0;
    faces.forEach(i => { const f = F.get(i); if (!f) return; f.pointIds.forEach(id => { const p = dome.pointById.get(id); x += p.x; y += p.y; z += p.z; n++; }); });
    return n ? { x: x / n, y: y / n, z: z / n } : { x: 0, y: 0, z: 0 };
  };

  // Groupe connecté ? (par arêtes communes)
  function connected(dome, faces) {
    const S = new Set(faces); if (!S.size) return false;
    const seen = new Set([faces[0]]), q = [faces[0]];
    while (q.length) { const c = q.pop(); (dome.faceAdjacency[c] || []).forEach(a => { if (S.has(a.neighbor) && !seen.has(a.neighbor)) { seen.add(a.neighbor); q.push(a.neighbor); } }); }
    return seen.size === S.size;
  }

  // Cherche tous les groupes de triangles de même forme que le modèle : { faces, mirrored }.
  // Le groupe d'origine et ceux qui le touchent par un triangle sont exclus (une copie ne chevauche pas le modèle).
  function candidates(dome, model, tol) {
    tol = tol || TOL;
    const M = new Set(model); if (!M.size || !connected(dome, model)) return [];
    const F = faceMap(dome), seed = Math.min(...model), fs = F.get(seed);
    const out = [], seenKeys = new Set();
    F.forEach((tf, ti) => {
      PERMS.forEach((perm, pi) => {
        const sig = new Map(); const used = new Set();
        const bind = (a, b) => { if (sig.has(a)) return sig.get(a) === b; if (used.has(b)) return false; sig.set(a, b); used.add(b); return true; };
        let ok = true;
        for (let i = 0; i < 3 && ok; i++) ok = bind(fs.pointIds[i], tf.pointIds[perm[i]]);
        const sameLen = (f, g) => { for (let i = 0; i < 3; i++) { const a = f.pointIds[i], b = f.pointIds[(i + 1) % 3]; if (Math.abs(dist(dome, a, b) - dist(dome, sig.get(a), sig.get(b))) > tol) return false; } return true; };
        if (!ok || !sameLen(fs, tf)) return;
        const image = new Map([[seed, ti]]), imgUsed = new Set([ti]), queue = [seed];
        while (queue.length && ok) {
          const m = queue.shift(), t = image.get(m);
          for (const a of (dome.faceAdjacency[m] || [])) {
            if (!M.has(a.neighbor) || image.has(a.neighbor)) continue;
            const e0 = sig.get(a.edgePointIds[0]), e1 = sig.get(a.edgePointIds[1]);
            const ta = (dome.faceAdjacency[t] || []).find(x => sameEdge(x.edgePointIds[0], x.edgePointIds[1], e0, e1));
            if (!ta || imgUsed.has(ta.neighbor)) { ok = false; break; }
            const nf = F.get(a.neighbor), tn = F.get(ta.neighbor);
            const third = nf.pointIds.find(id => id !== a.edgePointIds[0] && id !== a.edgePointIds[1]);
            const tthird = tn.pointIds.find(id => id !== e0 && id !== e1);
            if (!bind(third, tthird) || !sameLen(nf, tn)) { ok = false; break; }
            image.set(a.neighbor, ta.neighbor); imgUsed.add(ta.neighbor); queue.push(a.neighbor);
          }
        }
        if (!ok || image.size !== M.size) return;
        const faces = [...image.values()].sort((a, b) => a - b);
        if (faces.some(i => M.has(i))) return;
        const key = faces.join(',');
        if (seenKeys.has(key)) return; seenKeys.add(key);
        out.push({ faces, mirrored: pi >= 3 });
      });
    });
    return out;
  }

  // Les copies ne se chevauchent pas : on garde, dans l'ordre de proximité avec le modèle, celles qui ne touchent aucune copie déjà posée.
  function place(dome, model, cands, qty) {
    const taken = new Set(model), chosen = [model.slice()];
    const c0 = centroid(dome, model);
    const sorted = (cands || []).map(c => ({ c, d: Math.hypot(...['x', 'y', 'z'].map(k => centroid(dome, c.faces)[k] - c0[k])) })).sort((a, b) => a.d - b.d || a.c.faces[0] - b.c.faces[0]);
    for (const s of sorted) {
      if (chosen.length >= qty) break;
      if (s.c.faces.some(i => taken.has(i))) continue;
      s.c.faces.forEach(i => taken.add(i)); chosen.push(Object.assign(s.c.faces.slice(), { mirrored: !!s.c.mirrored }));
    }
    return chosen;
  }

  // Déplace la copie k (k ≥ 1) sur le prochain emplacement libre (sens +1 ou −1). Renvoie les copies mises à jour.
  function move(dome, copies, k, cands, dir) {
    if (k < 1 || k >= copies.length || !cands.length) return copies;
    const others = new Set(); copies.forEach((c, i) => { if (i !== k) c.forEach(f => others.add(f)); });
    const keyOf = c => c.join(',');
    const cur = cands.findIndex(c => keyOf(c.faces) === keyOf(copies[k]));
    const n = cands.length;
    for (let s = 1; s <= n; s++) {
      const idx = (((cur < 0 ? (dir > 0 ? -1 : 0) : cur) + dir * s) % n + n) % n;
      if (!cands[idx].faces.some(f => others.has(f))) { const r = copies.slice(); r[k] = Object.assign(cands[idx].faces.slice(), { mirrored: !!cands[idx].mirrored }); return r; }
    }
    return copies;
  }

  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const f2 = v => (Math.round(v * 100) / 100).toString().replace('.', ',');

  // Un panneau : { id, faceIndices (modèle), material, qty, copies:[[faces]…] }.
  // margin = marge unique de repli (mètres), utilisée seulement sans réglage A / B / ourlet ; toile et PVC se cousent (marges A, B, ourlet)
  function make(id, faceIndices, margin) { return { id, faceIndices: faceIndices.slice(), material: 'toile', qty: 1, margin: margin == null ? 0.02 : margin, copies: [faceIndices.slice()], cands: null }; }

  // HTML de la liste des panneaux (l'interface branche les évènements sur les attributs data-pn-*).
  // ui (facultatif) = { seam(p) : champs A / B / ourlet (toile), sides(p) : liste des bords }, fournis par l'appli
  function html(panels, dome, selectedKey, lzHtml, ui) {
    if (!panels.length) return '';
    let tot = { toile: 0, pvc: 0 };
    const rows = panels.map(p => {
      const a = area(dome, p.faceIndices), q = p.qty;
      tot[p.material] += a * q;
      const mat = Object.keys(MATERIALS).map(k => '<option value="' + k + '"' + (k === p.material ? ' selected' : '') + '>' + esc(MATERIALS[k].label) + '</option>').join('');
      const copies = p.copies.map((c, k) => '<div class="pn-copy' + (selectedKey === p.id + ':' + k ? ' sel' : '') + '"><button type="button" data-pn-sel="' + p.id + ':' + k + '" title="Montrer cette copie sur le dôme (sélectionne ses triangles)">' + (k === 0 ? 'Modèle' : 'Copie ' + (k + 1)) + '</button> triangles ' + c.join(', ') + (c.mirrored ? ' <span title="Gabarit retourné (miroir) : tracer côté envers de la fiche">⇋ retournée</span>' : '') +
        (k > 0 ? ' <button type="button" data-pn-move="' + p.id + ':' + k + ':-1" title="Emplacement précédent">◀</button><button type="button" data-pn-move="' + p.id + ':' + k + ':1" title="Emplacement suivant">▶</button>' : '') + '</div>').join('');
      const miss = p.qty > p.copies.length ? '<div class="ds-warn">Seulement ' + p.copies.length + ' emplacement(s) identique(s) libre(s) sur ce dôme pour ' + p.qty + ' exemplaire(s) demandé(s).</div>' : '';
      return '<div class="pn-card"><b>Gabarit #' + p.id + '</b> — ' + p.faceIndices.length + ' triangle(s), ' + f2(a) + ' m² l\'exemplaire' +
        ' <button type="button" data-pn-del="' + p.id + '" title="Supprimer ce gabarit">✕</button><div class="pn-row">' +
        '<label>Matière <select data-pn-mat="' + p.id + '"' + (p.refId ? ' disabled title="Imposée par la référence de rouleau"' : '') + '>' + mat + '</select></label>' +
        '<label>Exemplaires <input type="number" min="1" max="60" step="1" value="' + q + '" data-pn-qty="' + p.id + '"></label>' +
        (ui && ui.seam ? ui.seam(p) : '<label>Marge de coupe (mm) <input type="number" min="0" max="200" step="1" value="' + Math.round(p.margin * 1000) + '" data-pn-margin="' + p.id + '"></label>') + '</div>' +
        '<div class="pn-row"><button type="button" data-pn-fiche="' + p.id + '" title="Ouvre la fiche de traçage de ce panneau, prête à imprimer">🖨 Fiche de traçage</button> <button type="button" data-pn-lzopen="' + p.id + '" title="Essayer ce gabarit sur un rouleau : laize, lisière, marge de couture">📏 Tester laize / marges' + (p.lzOpen ? ' ▲' : ' ▼') + '</button></div>' + (p.lzOpen && lzHtml ? lzHtml(p) : '') +
        '<div class="muted">' + esc(MATERIALS[p.material].note) + '</div>' + (ui && ui.sides ? ui.sides(p) : '') + (ui && ui.split ? ui.split(p) : '') + copies + miss + '</div>';
    }).join('');
    const all = panels.length > 1 ? '<div class="pn-row"><button type="button" data-pn-fiche="all">🖨 Toutes les fiches de traçage des gabarits</button></div>' : '';
    const sum = all + '<div class="muted">Total : ' + Object.keys(MATERIALS).filter(k => tot[k] > 0).map(k => esc(MATERIALS[k].label) + ' ' + f2(tot[k]) + ' m²' + (ui && ui.metres ? ui.metres(k) : '')).join(' · ') + ' · statut 🟠</div>';
    // bloc de gestion des références de rouleau (fourni par l'appli), puis les gabarits
    return (ui && ui.refs ? ui.refs : '') + rows + sum;
  }

  // ----- test de laize et de marge : le gabarit tient-il dans CE rouleau ? -----
  // widthAt(margeEnMètres) → largeur de coupe du gabarit (m), orientée au plus étroit ; croissante avec la marge.
  // o = { laizeMm, selvageMm (chaque côté), marginMm, widthMm? }. Rien n'est modifié dans les réglages de Cover+.
  // widthMm (facultatif) = largeur de coupe réelle du gabarit avec SES marges (toile : A, B, ourlet, bord par bord) ;
  // le verdict se fait alors sur elle, le tableau reste « si toutes les marges valaient… » (NOMAD-2026-021).
  const MARGIN_STEPS = [0, 5, 10, 15, 20, 25, 30, 40, 50];
  function laizeTest(widthAt, o) {
    const lz = Math.max(0, +o.laizeMm || 0), sv = Math.max(0, +o.selvageMm || 0), usableMm = Math.max(0, lz - 2 * sv);
    const wMm = mg => widthAt(Math.max(0, mg) / 1000) * 1000;
    const width = isFinite(o.widthMm) ? +o.widthMm : wMm(+o.marginMm || 0);
    const fitsAt = mg => wMm(mg) <= usableMm + 1e-6;
    let maxMargin = null;
    if (fitsAt(0)) { let lo = 0, hi = 200; if (fitsAt(hi)) lo = hi; else while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (fitsAt(mid)) lo = mid; else hi = mid; } maxMargin = lo; }
    const table = MARGIN_STEPS.map(mg => { const w = wMm(mg); return { marginMm: mg, widthMm: w, minLaizeMm: w + 2 * sv, fits: w <= usableMm + 1e-6 }; });
    return { usableMm, widthMm: width, fits: width <= usableMm + 1e-6, overMm: width - usableMm, minLaizeMm: width + 2 * sv, maxMarginMm: maxMargin, table };
  }
  const nMm = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  // bloc interactif d'un panneau ; res = laizeTest(...) calculé par l'appli
  // rf = { select: <select> de la référence de rouleau, ref: référence choisie ou null }
  // real (toile) = { A, B, H, ov } : marges du gabarit, celles de la fiche de traçage ; absent = marge unique (PVC)
  function laizeBox(p, lz, res, rf, real) {
    const inp = (k, label, v, extra) => '<label>' + label + ' <input type="number" min="0" step="' + (extra || 1) + '" value="' + v + '" data-pn-lz="' + p.id + ':' + k + '" style="width:76px"></label>';
    const ref = rf && rf.ref;
    const laizeRow = ref
      ? '<div class="pn-row"><span>Laize imposée par la référence « ' + esc(ref.name) + ' » : <b>' + nMm(ref.laize) + ' mm</b>, lisière perdue ' + nMm(ref.selvage) + ' mm par côté</span></div>'
      : '<div class="pn-row">' + inp('laize', 'Laize du gabarit (mm)', lz.laize) +
        (lz.laizeTouched ? ' <button type="button" data-pn-lzreset="' + p.id + '" title="Reprendre la laize globale de Cover+">↺ Laize globale</button> <span class="muted">propre à ce gabarit</span>' : ' <span class="muted">= laize globale de Cover+ (saisir une valeur la rend propre au gabarit)</span>') +
        '</div><div class="pn-row">' + inp('selvage', 'Lisière du rouleau, perdue (mm, par côté)', lz.selvage) + ' <span class="muted">bande inutilisable au bord du rouleau — ce n\'est pas une marge de couture</span></div>';
    let h = '<div class="pn-lz"><div class="pn-row">Rouleau ' + (rf ? rf.select : '') + '</div>' + laizeRow +
      (real
        ? '<div class="pn-row">Marges du gabarit (celles de la fiche de traçage) : <b>A ' + real.A + ' · B ' + real.B + ' · ourlet ' + real.H + ' mm</b>' +
          (real.ov ? ' · ' + real.ov + ' bord(s) réglé(s) à part' : '') + ' <span class="muted">— à changer dans « Marge A / B / Ourlet » du gabarit</span></div>'
        : '<div class="pn-row">' + inp('margin', 'Marge de coupe (mm)', lz.margin) + '</div>');
    if (!res) return h + '<div class="ds-warn">Calcul impossible pour ce gabarit.</div></div>';
    h += '<div class="pn-verdict ' + (res.fits ? 'ok' : 'bad') + '" style="font-weight:700;margin:6px 0">' + (res.fits
      ? '✅ Le gabarit rentre' + (real ? ' avec ses marges' : '') + ' : largeur de coupe ' + nMm(res.widthMm) + ' mm pour ' + nMm(res.usableMm) + ' mm utiles (reste ' + nMm(-res.overMm) + ' mm)'
      : '⛔ Ne rentre pas' + (real ? ' avec ses marges' : '') + ' : largeur de coupe ' + nMm(res.widthMm) + ' mm pour ' + nMm(res.usableMm) + ' mm utiles (dépasse de ' + nMm(res.overMm) + ' mm)') + '</div>' +
      '<div>Laize minimale avec ' + (real ? 'ces marges' : 'cette marge') + ' et cette lisière : <b>' + nMm(res.minLaizeMm) + ' mm</b>. ' +
      (res.maxMarginMm === null ? 'Même sans marge, le gabarit ne rentre pas dans cette laize.' : res.maxMarginMm >= 200 ? 'Toutes les marges testées (jusqu\'à 200 mm) rentrent.' : 'Marge maximale possible dans cette laize' + (real ? ', si elle était la même sur tous les bords' : '') + ' : <b>' + res.maxMarginMm + ' mm</b>.') + '</div>' +
      '<table class="pn-lztab"><tr><th>' + (real ? 'Même marge sur tous les bords (mm)' : 'Marge (mm)') + '</th><th>Largeur de coupe (mm)</th><th>Laize minimale (mm)</th><th>Rentre ?</th></tr>' +
      res.table.map(r => '<tr><td>' + r.marginMm + '</td><td>' + nMm(r.widthMm) + '</td><td>' + nMm(r.minLaizeMm) + '</td><td>' + (r.fits ? '✅' : '⛔') + '</td></tr>').join('') + '</table>' +
      (real ? '' : '<div class="pn-row"><button type="button" data-pn-lzapply="' + p.id + '" title="Reprend cette marge comme marge de coupe du panneau (fiche de traçage)">Appliquer cette marge au panneau</button></div>') +
      '<div class="muted">Test indépendant : les réglages de Cover+ ne changent pas. Gabarit tourné au plus étroit ; 🟠 à vérifier en atelier.</div>';
    return h + '</div>';
  }

  // Gabarit à plat d'un panneau (mètres) : triangles dépliés, bords extérieurs (couture) et bords intérieurs (plis), boîte englobante.
  // Unfold = module de dépliage (src/geometry/unfold.js).
  function gabarit(dome, faces, Unfold) {
    if (!faces || !faces.length || !Unfold) return null;
    const r = Unfold.unfoldGroup(dome, faces);
    if (!r.placements.length) return null;
    const cnt = new Map(), key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
    r.placements.forEach(pl => { for (let i = 0; i < 3; i++) { const k = key(pl.pointIds[i], pl.pointIds[(i + 1) % 3]); cnt.set(k, (cnt.get(k) || 0) + 1); } });
    const tris = r.placements.map(pl => pl.pointIds.map(id => r.placedPts.get(id)));
    const edges = [], seen = new Set();
    r.placements.forEach(pl => { for (let i = 0; i < 3; i++) {
      const a = pl.pointIds[i], b = pl.pointIds[(i + 1) % 3], k = key(a, b); if (seen.has(k)) continue; seen.add(k);
      const A = r.placedPts.get(a), B = r.placedPts.get(b);
      edges.push({ a: A, b: B, len: dist(dome, a, b), outer: cnt.get(k) === 1 });
    } });
    const xs = [], ys = []; tris.forEach(t => t.forEach(p => { xs.push(p.x); ys.push(p.y); }));
    const minx = Math.min(...xs), miny = Math.min(...ys);
    return { tris, edges, minx, miny, w: Math.max(...xs) - minx, h: Math.max(...ys) - miny, placed: r.placements.length, wanted: faces.length };
  }

  // ----- laize manquante (étape 4) -----
  // Le gabarit trop large est coupé le long d'arêtes de triangles : on retire, un par un, le triangle le plus haut
  // (dans le sens de la largeur) qui laisse le reste connecté, jusqu'à ce que la largeur tienne dans la laize utile.
  // measure(faces) → { width (mm), tops: Map(triangle → hauteur max dans la coupe, mm) } : fourni par l'appli.
  function connectedWithout(dome, S, f) {
    const T = new Set(S); T.delete(f); if (!T.size) return false;
    const start = [...T][0], seen = new Set([start]), q = [start];
    while (q.length) { const c = q.pop(); (dome.faceAdjacency[c] || []).forEach(a => { if (T.has(a.neighbor) && !seen.has(a.neighbor)) { seen.add(a.neighbor); q.push(a.neighbor); } }); }
    return seen.size === T.size;
  }
  function splitToFit(dome, faces, measure, usableMm) {
    const keep = new Set(faces), band = [];
    let m = measure([...keep]); const widthBefore = m.width;
    if (!(m.width > usableMm + 1e-6)) return { ok: true, keep: [...keep], band, widthBefore, widthAfter: m.width };
    while (m.width > usableMm + 1e-6) {
      if (keep.size <= 1) return { ok: false, reason: 'un seul triangle ne tient pas dans la laize', widthBefore };
      const cands = [...keep].filter(f => connectedWithout(dome, keep, f)).sort((a, b) => (m.tops.get(b) || 0) - (m.tops.get(a) || 0));
      if (!cands.length) return { ok: false, reason: 'aucune arête de triangle ne permet de couper sans séparer le gabarit', widthBefore };
      keep.delete(cands[0]); band.push(cands[0]);
      m = measure([...keep]);
    }
    return { ok: true, keep: [...keep], band, widthBefore, widthAfter: m.width };
  }
  // Voisin qui reprend la bande : le gabarit qui partage le plus d'arêtes avec elle (null si aucun).
  // others = [{ id, faces }]
  function neighbourFor(dome, band, others) {
    let best = null, bestN = 0;
    others.forEach(o => {
      const S = new Set(o.faces); let n = 0;
      band.forEach(b => (dome.faceAdjacency[b] || []).forEach(a => { if (S.has(a.neighbor)) n++; }));
      if (n > bestN) { bestN = n; best = o.id; }
    });
    return best;
  }

  const Panneaux = { MATERIALS, TOL, gabarit, area, centroid, connected, candidates, place, move, make, html, laizeTest, laizeBox, MARGIN_STEPS, splitToFit, neighbourFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = Panneaux;
  else global.Panneaux = Panneaux;
})(typeof window !== 'undefined' ? window : globalThis);
