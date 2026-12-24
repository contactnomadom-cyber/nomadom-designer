
// ---------------------------------------------------------
// modeles.js — modèles d'aménagement sauvegardés (onglet « Design »).
// Un modèle = un aménagement (sans les fichiers 3D .glb) + un nom + une miniature légère.
// Chaque modèle se télécharge en fichier .json, au même format que « Exporter l'aménagement » :
// le fichier se rouvre donc avec « Importer (.json) ». Une copie reste dans ce navigateur.
// Logique pure, sans DOM, testée sous Node (tests/node/modeles.test.js).
// ---------------------------------------------------------
(function (global) {
  'use strict';
  const KEY = 'coverplus-design-modeles-v1';
  const VERSION = 1;
  const MAX = 30;            // nombre maximum de modèles gardés dans le navigateur
  const MINI_MAX = 300000;   // miniature : au plus environ 300 000 caractères (image JPEG/PNG réduite)
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  // nom lisible : espaces réduits, 80 caractères au plus
  function cleanName(name) {
    return String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  // une miniature n'est gardée que si c'est une image encodée en données (sinon : pas de miniature)
  function cleanMini(m) {
    return typeof m === 'string' && /^data:image\/(jpeg|png);base64,/.test(m) && m.length <= MINI_MAX ? m : null;
  }
  // lecture : une liste illisible n'est jamais effacée, on signale seulement l'erreur
  function load(storage) {
    let raw = null;
    try { raw = storage.getItem(KEY); } catch (e) { return { list: [], error: 'mémoire du navigateur inaccessible' }; }
    if (raw === null) return { list: [] };
    try {
      const j = JSON.parse(raw);
      if (!isObj(j) || j.version !== VERSION || !Array.isArray(j.list)) throw new Error('format');
      const list = j.list
        .filter(e => isObj(e) && typeof e.id === 'string' && isObj(e.design))
        .map(e => ({ id: e.id, name: cleanName(e.name) || 'Sans nom', date: String(e.date || ''), miniature: cleanMini(e.miniature), design: e.design }));
      return { list };
    } catch (e) { return { list: [], error: 'liste de modèles illisible (elle n\'est pas effacée)' }; }
  }
  function save(storage, list) {
    try { storage.setItem(KEY, JSON.stringify({ version: VERSION, list })); return { ok: true }; }
    catch (e) { return { ok: false, error: 'mémoire du navigateur pleine ou refusée : téléchargez le modèle en fichier .json' }; }
  }
  // ajoute un modèle en tête de liste ; au-delà de MAX, les plus anciens sont retirés (dropped)
  function add(storage, name, design, miniature, now) {
    const n = cleanName(name);
    if (!n) return { ok: false, error: 'le nom est vide' };
    if (!isObj(design)) return { ok: false, error: 'aménagement absent' };
    const cur = load(storage); if (cur.error) return { ok: false, error: cur.error };
    const t = now === undefined ? Date.now() : now;
    const entry = {
      id: 'm' + t.toString(36) + Math.random().toString(36).slice(2, 7),
      name: n,
      date: new Date(t).toISOString(),
      miniature: cleanMini(miniature),
      design: JSON.parse(JSON.stringify(design))
    };
    const full = [entry].concat(cur.list);
    const list = full.slice(0, MAX);
    const r = save(storage, list);
    return r.ok ? { ok: true, entry, list, dropped: full.length - list.length } : r;
  }
  function remove(storage, id) {
    const cur = load(storage); if (cur.error) return { ok: false, error: cur.error };
    const list = cur.list.filter(e => e.id !== id);
    const r = save(storage, list);
    return r.ok ? { ok: true, list } : r;
  }
  // texte du fichier .json : l'aménagement tel quel (+ éventuel champ dome) et un bloc « modele » informatif
  function toFile(entry, extra) {
    const body = Object.assign({}, extra || {}, entry.design, {
      modele: { nom: entry.name, date: entry.date, miniature: entry.miniature || null }
    });
    return JSON.stringify(body, null, 1);
  }
  function fileName(entry) {
    return 'modele-' + (cleanName(entry.name) || 'sans-nom').replace(/[^\wÀ-ÿ-]+/g, '_') + '.json';
  }

  const ModelesDesign = { KEY, VERSION, MAX, cleanName, cleanMini, load, add, remove, toFile, fileName };
  if (typeof module !== 'undefined' && module.exports) module.exports = ModelesDesign;
  else global.ModelesDesign = ModelesDesign;
})(typeof window !== 'undefined' ? window : globalThis);
