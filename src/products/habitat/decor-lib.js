// Bibliothèque de décor (pure logique, testable sous Node) :
//  - lecture d'une archive .zip (méthodes 0 « stocké » et 8 « deflate », sans dépendance) ;
//  - écriture d'un .zip (méthode 0) pour la sauvegarde de la bibliothèque ;
//  - conversion d'un .gltf (JSON + fichiers .bin / images à côté) en un seul .glb ;
//  - repérage des modèles d'une archive, avec erreurs par fichier.
// Formats pris en charge : .glb et .gltf. .obj et .fbx sont listés, mais pas encore lus.
'use strict';
(function (global) {

  // archive complète : 400 Mo ; un modèle : 40 Mo (au-delà, le navigateur ralentit ou manque de mémoire)
  const LIMITS = { zipBytes: 400 * 1024 * 1024, modelBytes: 40 * 1024 * 1024 };
  const SUPPORTED = ['glb', 'gltf'];
  const LATER = ['obj', 'fbx'];

  // ---------- utilitaires ----------
  const TEXT = new TextEncoder(), UTF8 = new TextDecoder('utf-8');
  let CRC_TABLE = null;
  function crc32(u8) {
    if (!CRC_TABLE) { CRC_TABLE = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  const extOf = p => { const m = /\.([A-Za-z0-9]+)$/.exec(p); return m ? m[1].toLowerCase() : ''; };
  const baseName = p => p.split('/').pop();
  const stemName = p => baseName(p).replace(/\.[A-Za-z0-9]+$/, '');
  const dirOf = p => (p.indexOf('/') >= 0 ? p.slice(0, p.lastIndexOf('/')) : '');
  function joinPath(dir, rel) {
    const parts = (dir ? dir + '/' + rel : rel).split('/'), out = [];
    parts.forEach(s => { if (s === '' || s === '.') return; if (s === '..') out.pop(); else out.push(s); });
    return out.join('/');
  }
  function normPath(p) { return String(p).replace(/\\/g, '/').replace(/^\/+/, ''); }
  function isGlb(u8) { return u8.length >= 12 && u8[0] === 0x67 && u8[1] === 0x6C && u8[2] === 0x54 && u8[3] === 0x46; }

  // ---------- lecture .zip ----------
  async function inflateRaw(u8) {
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function readZip(u8) {
    if (!(u8 instanceof Uint8Array)) throw new Error('archive illisible');
    if (u8.length > LIMITS.zipBytes) throw new Error('archive trop lourde (au plus ' + Math.round(LIMITS.zipBytes / 1048576) + ' Mo)');
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054B50) { eocd = i; break; }
    if (eocd < 0) throw new Error('ce n\'est pas une archive .zip');
    const count = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
    if (count === 0xFFFF || cdOff === 0xFFFFFFFF) throw new Error('archive .zip64 non prise en charge');
    const out = []; let p = cdOff;
    for (let k = 0; k < count; k++) {
      if (p + 46 > u8.length || dv.getUint32(p, true) !== 0x02014B50) throw new Error('répertoire de l\'archive abîmé');
      const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const loc = dv.getUint32(p + 42, true);
      const name = normPath(UTF8.decode(u8.subarray(p + 46, p + 46 + nlen)));
      p += 46 + nlen + xlen + clen;
      if (flags & 1) throw new Error('archive protégée par mot de passe : « ' + name + ' »');
      if (name.endsWith('/')) continue;                       // dossier
      if (loc + 30 > u8.length || dv.getUint32(loc, true) !== 0x04034B50) throw new Error('entrée abîmée : « ' + name + ' »');
      const start = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true);
      const raw = u8.subarray(start, start + csize);
      if (raw.length !== csize) throw new Error('entrée tronquée : « ' + name + ' »');
      let bytes;
      if (method === 0) bytes = raw;
      else if (method === 8) bytes = await inflateRaw(raw);
      else throw new Error('méthode de compression non prise en charge : « ' + name + ' »');
      if (bytes.length !== usize) throw new Error('taille incorrecte : « ' + name + ' »');
      out.push({ name, bytes });
    }
    return out;
  }

  // ---------- écriture .zip (méthode 0, sans compression) ----------
  function writeZip(entries) {
    const enc = entries.map(e => ({ name: TEXT.encode(normPath(e.name)), bytes: e.bytes instanceof Uint8Array ? e.bytes : TEXT.encode(String(e.bytes)) }));
    let size = 0;
    enc.forEach(e => { size += 30 + e.name.length + e.bytes.length; });
    let cdSize = 0; enc.forEach(e => { cdSize += 46 + e.name.length; });
    const buf = new Uint8Array(size + cdSize + 22), dv = new DataView(buf.buffer);
    const offsets = []; let p = 0;
    enc.forEach(e => {
      offsets.push(p);
      const crc = crc32(e.bytes);
      dv.setUint32(p, 0x04034B50, true); dv.setUint16(p + 4, 20, true); dv.setUint16(p + 6, 0x0800, true); dv.setUint16(p + 8, 0, true);
      dv.setUint16(p + 10, 0, true); dv.setUint16(p + 12, 0x21, true); dv.setUint32(p + 14, crc, true);
      dv.setUint32(p + 18, e.bytes.length, true); dv.setUint32(p + 22, e.bytes.length, true);
      dv.setUint16(p + 26, e.name.length, true); dv.setUint16(p + 28, 0, true);
      buf.set(e.name, p + 30); buf.set(e.bytes, p + 30 + e.name.length);
      p += 30 + e.name.length + e.bytes.length;
    });
    const cdStart = p;
    enc.forEach((e, i) => {
      const crc = crc32(e.bytes);
      dv.setUint32(p, 0x02014B50, true); dv.setUint16(p + 4, 20, true); dv.setUint16(p + 6, 20, true); dv.setUint16(p + 8, 0x0800, true);
      dv.setUint16(p + 10, 0, true); dv.setUint16(p + 12, 0, true); dv.setUint16(p + 14, 0x21, true); dv.setUint32(p + 16, crc, true);
      dv.setUint32(p + 20, e.bytes.length, true); dv.setUint32(p + 24, e.bytes.length, true);
      dv.setUint16(p + 28, e.name.length, true); dv.setUint16(p + 30, 0, true); dv.setUint16(p + 32, 0, true);
      dv.setUint16(p + 34, 0, true); dv.setUint16(p + 36, 0, true); dv.setUint32(p + 38, 0, true); dv.setUint32(p + 42, offsets[i], true);
      buf.set(e.name, p + 46); p += 46 + e.name.length;
    });
    dv.setUint32(p, 0x06054B50, true); dv.setUint16(p + 8, enc.length, true); dv.setUint16(p + 10, enc.length, true);
    dv.setUint32(p + 12, p - cdStart, true); dv.setUint32(p + 16, cdStart, true);
    return buf;
  }

  // ---------- .gltf (+ .bin, images) -> .glb unique ----------
  // files : Map(chemin normalisé -> Uint8Array), chemins relatifs à la racine de l'archive
  function gltfToGlb(text, files, baseDir) {
    const json = JSON.parse(text);
    const fetchRes = uri => {
      if (/^data:/i.test(uri)) { const i = uri.indexOf(','); const b64 = uri.slice(i + 1); return { bytes: Uint8Array.from(atob(b64), c => c.charCodeAt(0)), mime: /^data:([^;,]+)/i.exec(uri)[1] }; }
      const key = joinPath(baseDir || '', decodeURIComponent(uri));
      if (!files.has(key)) throw new Error('fichier manquant dans l\'archive : « ' + uri + ' »');
      return { bytes: files.get(key), mime: '' };
    };
    const chunks = []; let total = 0;
    const append = (bytes) => { const pad = (4 - (total % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); total += pad; } const off = total; chunks.push(bytes); total += bytes.length; return off; };
    const bufOff = [];
    (json.buffers || []).forEach(b => {
      if (b.uri) { const r = fetchRes(b.uri); bufOff.push(append(r.bytes)); }
      else bufOff.push(null);                              // buffer GLB d'origine : non géré ici
    });
    if (bufOff.some(o => o === null)) throw new Error('buffer sans fichier associé');
    const views = json.bufferViews || [];
    views.forEach(v => { const bo = bufOff[v.buffer || 0]; v.byteOffset = bo + (v.byteOffset || 0); v.buffer = 0; });
    const extraViews = [];
    (json.images || []).forEach(img => {
      if (img.bufferView !== undefined || !img.uri) return;
      const r = fetchRes(img.uri);
      const off = append(r.bytes);
      const mime = r.mime || (/\.jpe?g$/i.test(img.uri) ? 'image/jpeg' : 'image/png');
      views.push({ buffer: 0, byteOffset: off, byteLength: r.bytes.length });
      img.bufferView = views.length - 1; img.mimeType = img.mimeType || mime; delete img.uri;
    });
    json.bufferViews = views;
    json.buffers = [{ byteLength: total }];
    // JSON : complété par des espaces ; BIN : complété par des zéros (4 octets)
    let jb = TEXT.encode(JSON.stringify(json)); const jpad = (4 - (jb.length % 4)) % 4;
    if (jpad) { const t = new Uint8Array(jb.length + jpad); t.set(jb); t.fill(0x20, jb.length); jb = t; }
    const bpad = (4 - (total % 4)) % 4; if (bpad) { chunks.push(new Uint8Array(bpad)); total += bpad; }
    const bin = new Uint8Array(total); let q = 0; chunks.forEach(c => { bin.set(c, q); q += c.length; });
    const len = 12 + 8 + jb.length + 8 + bin.length, out = new Uint8Array(len), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, len, true);
    dv.setUint32(12, jb.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(jb, 20);
    const bo = 20 + jb.length; dv.setUint32(bo, bin.length, true); dv.setUint32(bo + 4, 0x004E4942, true); out.set(bin, bo + 8);
    return out;
  }

  // ---------- repérage des modèles d'une archive ----------
  // Renvoie { models:[{path,name,glb,error}], later:[{path,ext}], ignored:n }
  function scanEntries(entries) {
    const files = new Map(); entries.forEach(e => files.set(normPath(e.name), e.bytes));
    const models = [], later = []; let ignored = 0;
    entries.forEach(e => {
      const path = normPath(e.name), ext = extOf(path);
      if (SUPPORTED.indexOf(ext) < 0) { if (LATER.indexOf(ext) >= 0) later.push({ path, ext }); else ignored++; return; }
      const m = { path, name: stemName(path), glb: null, error: '' };
      try {
        if (e.bytes.length > LIMITS.modelBytes && ext === 'glb') throw new Error('fichier trop lourd (au plus ' + Math.round(LIMITS.modelBytes / 1048576) + ' Mo)');
        if (ext === 'glb') { if (!isGlb(e.bytes)) throw new Error('ce n\'est pas un fichier .glb valide'); m.glb = e.bytes; }
        else {
          m.glb = gltfToGlb(UTF8.decode(e.bytes), files, dirOf(path));
          if (m.glb.length > LIMITS.modelBytes) throw new Error('modèle trop lourd après conversion (au plus ' + Math.round(LIMITS.modelBytes / 1048576) + ' Mo)');
        }
      } catch (err) { m.glb = null; m.error = err && err.message ? err.message : 'fichier illisible'; }
      models.push(m);
    });
    return { models, later, ignored };
  }

  // ---------- sauvegarde de la bibliothèque ----------
  // records : [{id,name,glb:Uint8Array}] -> archive .zip avec manifest.json et un .glb par objet
  function exportLibrary(records) {
    const used = new Set(), entries = [], manifest = [];
    records.forEach(r => {
      let base = String(r.name || r.id).replace(/[^A-Za-z0-9_\- ]+/g, '_').trim() || r.id, file = base, k = 2;
      while (used.has(file)) file = base + '_' + (k++);
      used.add(file);
      entries.push({ name: 'objets/' + file + '.glb', bytes: r.glb });
      manifest.push({ id: r.id, name: r.name, zone: r.zone === 'ext' ? 'ext' : 'int', file: 'objets/' + file + '.glb' });
    });
    entries.unshift({ name: 'manifest.json', bytes: JSON.stringify({ version: 1, objets: manifest }, null, 2) });
    return writeZip(entries);
  }

  const DecorLib = { LIMITS, SUPPORTED, LATER, crc32, readZip, writeZip, gltfToGlb, scanEntries, exportLibrary, isGlb, stemName };
  if (typeof module !== 'undefined' && module.exports) module.exports = DecorLib;
  else global.DecorLib = DecorLib;
})(typeof window !== 'undefined' ? window : globalThis);
