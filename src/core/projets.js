// ---------------------------------------------------------
// projets.js — Historique des configurations enregistrées (onglet Projet, NOMAD-2026-012).
// Un « projet » = une photo nommée de TOUS les réglages (Base, Cover+, Design, Quadrisphère, Bibliothèque).
// Données pures, sans DOM : la mémoire (localStorage) est passée en paramètre ; testé sous Node
// (tests/node/projets.test.js). Image : un carnet de photos de l'atelier, chaque page porte un nom et une date.
// ---------------------------------------------------------
(function (global) {
  'use strict';

  const KIND = 'nomadom-projet', VERSION = 1, KEY = 'nomadom.projets.v1', MAX = 60;
  const LIMITS = { fileBytes: 20 * 1024 * 1024, fields: 300, fieldChars: 400, name: 80, labels: 4000 };

  // Réglages des formulaires gardés dans une photo (ordre = ordre de reprise : la géométrie d'abord ; Quadrisphère à part).
  const BASE_FIELDS = ['paramBase', 'paramClass', 'paramDetail', 'paramMethod', 'paramSymmetry', 'paramPartial', 'paramAlign', 'paramDiameter',
    'paramStructure', 'paramSupportH', 'paramPeelType', 'optFlatPanels', 'paramDomeImage', 'paramImageProj', 'paramFabricW', 'paramSelvage', 'paramOverlapTol',
    'paramCutStrategy', 'paramSeamWeight', 'paramBaseRow', 'paramSeamType', 'paramSeamA', 'paramSeamB', 'paramHem', 'paramBottomOn', 'paramBotA', 'paramBotB', 'paramBotHem'];
  const QUADRI_FIELDS = ['qdSide', 'qdNu', 'qdArch', 'qdK', 'qdLintel', 'qdMode', 'qdMat', 'qdB', 'qdH', 'qdHub', 'qdStyle', 'qdAmb', 'qdColors', 'qdCover', 'qdPerson'];
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const cleanName = n => String(n == null ? '' : n).replace(/\s+/g, ' ').trim().slice(0, LIMITS.name);

  // Contrôle d'une photo de réglages : refus entier avec la liste des raisons (rien n'est appliqué à moitié).
  function validateSnapshot(s) {
    const errors = [];
    if (!isObj(s)) return { ok: false, errors: ['ce n\'est pas un projet Nomad\'Om'] };
    if (s.kind !== KIND) errors.push('fichier d\'un autre type');
    if (s.version !== VERSION) errors.push('version ' + s.version + ' non reconnue (attendue : ' + VERSION + ')');
    if (!isObj(s.fields)) errors.push('« fields » manquant');
    else {
      const ks = Object.keys(s.fields);
      if (ks.length > LIMITS.fields) errors.push('trop de réglages (' + ks.length + ')');
      ks.forEach(k => { const v = s.fields[k]; if (!(typeof v === 'boolean' || (typeof v === 'string' && v.length <= LIMITS.fieldChars))) errors.push('réglage « ' + String(k).slice(0, 30) + ' » illisible'); });
    }
    if (s.app !== undefined) {
      if (!isObj(s.app)) errors.push('« app » illisible');
      else {
        const o = s.app.openings;
        if (o !== undefined) {
          if (!isObj(o) || !Array.isArray(o.labels) || o.labels.length > LIMITS.labels || !o.labels.every(p => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === 'string' && x.length < 20))) errors.push('contour d\'ouvertures illisible');
          if (isObj(o) && o.doors !== undefined && !isObj(o.doors)) errors.push('portes illisibles');
        }
        if (s.app.floor !== undefined && s.app.floor !== null && !isObj(s.app.floor)) errors.push('plancher illisible');
        if (isObj(o) && isObj(o.doors) && !Object.keys(o.doors).every(k => isObj(o.doors[k]) && ['width', 'height', 'offset', 'setback'].every(f => typeof o.doors[k][f] === 'number' && isFinite(o.doors[k][f])))) errors.push('portes illisibles');
        if (s.app.flip !== undefined && !(Array.isArray(s.app.flip) && s.app.flip.length <= 40 && s.app.flip.every(l => Number.isInteger(l) && l >= 0 && l < 100))) errors.push('sens du tuilage illisible');
        if (s.app.panels !== undefined && (!Array.isArray(s.app.panels) || s.app.panels.length > 200)) errors.push('panneaux illisibles');
      }
    }
    ['design', 'bibli'].forEach(k => { if (s[k] !== undefined && s[k] !== null && !isObj(s[k])) errors.push('« ' + k + ' » illisible'); });
    return { ok: !errors.length, errors };
  }

  // Lignes de résumé affichées sous chaque projet (ce que la photo contient).
  function summary(s) {
    const f = (s && s.fields) || {}, a = (s && s.app) || {}, L = [];
    const num = v => String(v == null ? '' : v).replace('.', ',');
    L.push('Dôme : ' + (f.paramDetail ? f.paramDetail + 'V ' : '') + (f.paramMethod || '') + (f.paramPartial ? ' ' + f.paramPartial : '') + (f.paramDiameter ? ' · Ø ' + num(f.paramDiameter) + ' m' : ''));
    if (f.paramFabricW) L.push('Toile : laize ' + f.paramFabricW + ' mm · couture ' + (f.paramSeamType || '') + ' A ' + (f.paramSeamA || '?') + ' / B ' + (f.paramSeamB || '?') + ' mm · découpe ' + (f.paramCutStrategy || ''));
    const nOp = a.openings && a.openings.labels ? a.openings.labels.length : 0, nDoor = a.openings && a.openings.doors ? Object.keys(a.openings.doors).length : 0;
    if (nOp || nDoor) L.push('Ouvertures : ' + nOp + ' montant(s) retiré(s)' + (nDoor ? ', ' + nDoor + ' porte(s)' : ''));
    if (a.floor) L.push('Plancher et soubassement : réglé');
    if (a.flip && a.flip.length) L.push('Sens du tuilage inversé : ' + a.flip.map(l => l === 0 ? 'sommet' : 'étage ' + l).join(', '));
    if (a.panels && a.panels.length) L.push('Panneaux : ' + a.panels.length + ' (' + a.panels.reduce((t, p) => t + (p.qty || 1), 0) + ' exemplaire(s))');
    if (s && s.design && Array.isArray(s.design.items)) L.push('Design : ' + s.design.items.length + ' élément(s) d\'aménagement');
    if (s && s.design && s.modelsSkipped) L.push('⚠ modèles 3D importés non gardés (trop lourds) : à réimporter');
    if (f.qdNu || f.qdSide) L.push('Quadrisphère : réglée');
    return L;
  }

  // ----- carnet (mémoire du navigateur) -----
  function load(storage) {
    let raw = null;
    try { raw = storage.getItem(KEY); } catch (e) { return { list: [], error: 'mémoire du navigateur inaccessible' }; }
    if (raw === null) return { list: [] };
    try {
      const j = JSON.parse(raw);
      if (!j || j.version !== VERSION || !Array.isArray(j.list)) throw new Error('format');
      return { list: j.list.filter(e => e && typeof e.id === 'string' && validateSnapshot(e.snap).ok).map(e => ({ id: e.id, name: cleanName(e.name) || 'Sans nom', date: String(e.date || ''), snap: e.snap })) };
    } catch (e) { return { list: [], error: 'carnet illisible (il n\'est pas effacé : exporter ou vider à la main)' }; }
  }
  function save(storage, list) {
    try { storage.setItem(KEY, JSON.stringify({ version: VERSION, list })); return { ok: true }; }
    catch (e) { return { ok: false, error: 'mémoire du navigateur pleine ou refusée : exporter ce projet en fichier .json' }; }
  }
  let seq = 0;
  const newId = now => 'p' + (now || Date.now()).toString(36) + (seq++).toString(36);

  // Ajoute (le plus récent en tête). Même nom = nouvelle ligne : on garde l'historique, rien n'est écrasé.
  function add(storage, name, snap, now) {
    const v = validateSnapshot(snap); if (!v.ok) return { ok: false, error: v.errors.join(' ; ') };
    const cur = load(storage); if (cur.error) return { ok: false, error: cur.error };
    const e = { id: newId(now), name: cleanName(name) || 'Sans nom', date: new Date(now || Date.now()).toISOString(), snap };
    const list = [e].concat(cur.list).slice(0, MAX);
    const r = save(storage, list); return r.ok ? { ok: true, entry: e, list, dropped: cur.list.length + 1 - list.length } : r;
  }
  function remove(storage, id) { const cur = load(storage); if (cur.error) return { ok: false, error: cur.error }; const list = cur.list.filter(e => e.id !== id); const r = save(storage, list); return r.ok ? { ok: true, list } : r; }
  function rename(storage, id, name) { const cur = load(storage); if (cur.error) return { ok: false, error: cur.error }; const n = cleanName(name); if (!n) return { ok: false, error: 'le nom est vide' }; const list = cur.list.map(e => e.id === id ? Object.assign({}, e, { name: n }) : e); const r = save(storage, list); return r.ok ? { ok: true, list } : r; }

  // ----- fichier .json (copie de sécurité, ou transfert vers un autre ordinateur) -----
  function exportFile(entry) { return JSON.stringify({ kind: KIND, version: VERSION, name: entry.name, date: entry.date, fields: entry.snap.fields, app: entry.snap.app, design: entry.snap.design, bibli: entry.snap.bibli, modelsSkipped: entry.snap.modelsSkipped, activeTab: entry.snap.activeTab }, null, 1); }
  function importFile(text) {
    if (typeof text !== 'string' || text.length > LIMITS.fileBytes) return { ok: false, errors: ['fichier trop gros (' + Math.round((text || '').length / 1048576) + ' Mo, limite 20 Mo)'] };
    let j; try { j = JSON.parse(text); } catch (e) { return { ok: false, errors: ['fichier illisible (ce n\'est pas du JSON)'] }; }
    const v = validateSnapshot(j); if (!v.ok) return v;
    const snap = { kind: KIND, version: VERSION, fields: j.fields, app: j.app, design: j.design || null, bibli: j.bibli || null, modelsSkipped: !!j.modelsSkipped, activeTab: typeof j.activeTab === 'string' ? j.activeTab : 'tabCover' };
    return { ok: true, name: cleanName(j.name) || 'Projet importé', snap };
  }

  const Projets = { BASE_FIELDS, QUADRI_FIELDS, KIND, VERSION, KEY, MAX, LIMITS, validateSnapshot, summary, load, save, add, remove, rename, exportFile, importFile, cleanName };
  if (typeof module !== 'undefined' && module.exports) module.exports = Projets;
  else global.Projets = Projets;
})(typeof window !== 'undefined' ? window : globalThis);
