// Bibliothèque de décor (decor-lib.js) : archives .zip, conversion .gltf -> .glb, sauvegarde
// Usage : node tests/node/decor-lib.test.js <dossier des modules>
'use strict';
const path = require('path');
const zlib = require('zlib');
const SRC = path.resolve(process.argv[2] || 'src');
const L = require(path.join(SRC, 'decor-lib.js'));
const fails = []; let n = 0;
const check = (ok, msg) => { n++; if (!ok) fails.push(msg); };
const enc = s => new TextEncoder().encode(s);
const dec = u8 => new TextDecoder().decode(u8);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// zip « deflate » écrit à la main (pour tester le chemin de décompression)
function zipDeflate(name, bytes) {
  const nm = enc(name), comp = zlib.deflateRawSync(Buffer.from(bytes)), crc = L.crc32(bytes);
  const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034B50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8);
  loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(bytes.length, 22); loc.writeUInt16LE(nm.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014B50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10);
  cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(bytes.length, 24); cd.writeUInt16LE(nm.length, 28); cd.writeUInt32LE(0, 42);
  const eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054B50, 0); eo.writeUInt16LE(1, 8); eo.writeUInt16LE(1, 10);
  eo.writeUInt32LE(46 + nm.length, 12); eo.writeUInt32LE(30 + nm.length + comp.length, 16);
  return new Uint8Array(Buffer.concat([loc, Buffer.from(nm), comp, cd, Buffer.from(nm), eo]));
}

(async () => {
  // 1. somme de contrôle CRC-32 (valeur de référence)
  check(L.crc32(enc('123456789')) === 0xCBF43926, 'crc32 : valeur de référence fausse');

  // 2. aller-retour zip stocké
  const sample = [{ name: 'a.txt', bytes: enc('bonjour') }, { name: 'sous/dossier/b.bin', bytes: Uint8Array.from({ length: 1000 }, (_, i) => i % 251) }];
  const z = L.writeZip(sample);
  const back = await L.readZip(z);
  check(back.length === 2, 'zip : nombre d\'entrées relu');
  check(back[0].name === 'a.txt' && dec(back[0].bytes) === 'bonjour', 'zip : texte relu');
  check(back[1].name === 'sous/dossier/b.bin' && same(back[1].bytes, sample[1].bytes), 'zip : binaire relu à l\'identique');

  // 3. zip compressé (méthode deflate)
  const payload = enc('{"asset":{"version":"2.0"}}'.repeat(20));
  const zd = await L.readZip(zipDeflate('dossier/fichier.gltf', payload));
  check(zd.length === 1 && zd[0].name === 'dossier/fichier.gltf' && same(zd[0].bytes, payload), 'zip deflate : contenu relu');

  // 4. fichier qui n'est pas un zip
  let err = ''; try { await L.readZip(enc('pas un zip du tout, sans signature de fin')); } catch (e) { err = e.message; }
  check(/pas une archive/.test(err), 'zip : un fichier quelconque doit être refusé');

  // 5. conversion .gltf (+ .bin externe + image externe) -> .glb
  const bin = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const png = Uint8Array.from([0x89, 0x50, 0x4E, 0x47, 1, 2, 3]);
  const gltf = JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri: 'data/scene.bin', byteLength: 12 }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 12 }], images: [{ uri: 'tex/color.png' }] });
  const files = new Map([['modele/data/scene.bin', bin], ['modele/tex/color.png', png]]);
  const glb = L.gltfToGlb(gltf, files, 'modele');
  check(dec(glb.subarray(0, 4)) === 'glTF', 'gltf -> glb : en-tête glTF absent');
  const dv = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  check(dv.getUint32(8, true) === glb.length, 'gltf -> glb : longueur d\'en-tête fausse');
  const jl = dv.getUint32(12, true), json = JSON.parse(dec(glb.subarray(20, 20 + jl)).trim());
  const binLen = dv.getUint32(20 + jl, true);
  const bl = json.buffers[0].byteLength;
  check(json.buffers.length === 1 && bl <= binLen && binLen - bl < 4, 'gltf -> glb : buffer unique incohérent (le chunk BIN peut être complété de moins de 4 octets)');
  check(json.images[0].uri === undefined && json.images[0].bufferView !== undefined && json.images[0].mimeType === 'image/png', 'gltf -> glb : image non intégrée');
  const imgView = json.bufferViews[json.images[0].bufferView], binStart = 28 + jl;
  check(same(glb.subarray(binStart + imgView.byteOffset, binStart + imgView.byteOffset + imgView.byteLength), png), 'gltf -> glb : octets de l\'image mal placés');
  check(same(glb.subarray(binStart, binStart + 12), bin), 'gltf -> glb : octets du buffer mal placés');

  // 6. buffer en data: URI
  const b64 = Buffer.from(bin).toString('base64');
  const glb2 = L.gltfToGlb(JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri: 'data:application/octet-stream;base64,' + b64, byteLength: 12 }] }), new Map(), '');
  check(dec(glb2.subarray(0, 4)) === 'glTF', 'data: URI : conversion échouée');

  // 7. fichier manquant : erreur claire
  let miss = ''; try { L.gltfToGlb(gltf, new Map(), 'modele'); } catch (e) { miss = e.message; }
  check(/fichier manquant/.test(miss), 'gltf sans son .bin : erreur attendue');

  // 8. tri d'une archive : .glb, .gltf, .obj (plus tard), .txt (ignoré), .glb abîmé
  const scan = L.scanEntries([
    { name: 'pack/arbre.glb', bytes: glb },
    { name: 'pack/plante/fleur.gltf', bytes: enc(gltf) },            // référence data/scene.bin et tex/color.png
    { name: 'pack/plante/data/scene.bin', bytes: bin },
    { name: 'pack/plante/tex/color.png', bytes: png },
    { name: 'pack/banc.obj', bytes: enc('v 0 0 0') },
    { name: 'pack/License.txt', bytes: enc('CC0') },
    { name: 'pack/casse.glb', bytes: enc('ceci n\'est pas un glb') },
    { name: 'pack/orphelin.gltf', bytes: enc(gltf) },                 // son .bin n'est pas dans l'archive
  ]);
  const okNames = scan.models.filter(m => m.glb && !m.error).map(m => m.name).sort();
  check(okNames.join(',') === 'arbre,fleur', 'tri : .glb et .gltf dans un sous-dossier attendus valides : ' + okNames.join(','));
  check(scan.models.some(m => m.name === 'casse' && /valide/.test(m.error)), 'tri : .glb abîmé doit être signalé');
  check(scan.models.some(m => m.name === 'orphelin' && /fichier manquant/.test(m.error)), 'tri : .gltf sans son .bin doit être signalé');
  check(scan.later.length === 1 && scan.later[0].ext === 'obj', 'tri : .obj doit être listé comme « plus tard »');
  check(scan.ignored === 3, 'tri : fichiers ignorés attendus : 3 (.bin, .png, .txt)');

  // 9. sauvegarde : aller-retour bibliothèque -> zip -> lecture
  const lib = L.exportLibrary([{ id: 'd1', name: 'Palmier : grand', glb }, { id: 'd2', name: 'Palmier : grand', glb: glb2 }]);
  const libBack = await L.readZip(lib);
  const man = JSON.parse(dec(libBack.find(e => e.name === 'manifest.json').bytes));
  check(man.objets.length === 2 && man.objets[0].file !== man.objets[1].file, 'sauvegarde : noms de fichiers en double non évités');
  check(libBack.some(e => e.name === man.objets[0].file && same(e.bytes, glb)), 'sauvegarde : objet absent ou modifié dans le zip');

  if (fails.length) { console.log('ÉCHEC decor-lib : ' + fails.length + ' sur ' + n); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
  console.log('OK decor-lib : ' + n + '/' + n);
})().catch(e => { console.log('ÉCHEC decor-lib : exception ' + e.message); process.exit(1); });
