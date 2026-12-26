# Onglet « Vitrine » de l'atelier (NOMAD-2026-014) : choisir des projets enregistrés, voir la vitrine, publier son fichier.
# Le projet d'essai est le dôme de référence 3V Kruschke 7/12 Ø 5 m, avec une porte d'aplomb tracée dans Base,
# une ouverture en hauteur (fenêtre) et deux meubles du Design (dont un sur la mezzanine, non montré).
# Usage : python3 tests/browser/t_vitrine_tab.py dist/nomadom-designer.html
import sys, os, json, subprocess, tempfile, struct, base64
from playwright.sync_api import sync_playwright
HTML = os.path.abspath(sys.argv[1]); APP = 'file://' + HTML
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
fails = []

def tiny_glb():
    # un triangle : le plus petit modèle .glb lisible (comme un objet de la bibliothèque de décor)
    bin_ = struct.pack('<9f', 0, 0, 0, 1, 0, 0, 0, 1, 0)
    j = json.dumps({'asset': {'version': '2.0'}, 'scenes': [{'nodes': [0]}], 'scene': 0, 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': 0}}]}],
        'buffers': [{'byteLength': 36}], 'bufferViews': [{'buffer': 0, 'byteLength': 36}],
        'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': 3, 'type': 'VEC3', 'min': [0, 0, 0], 'max': [1, 1, 0]}]}).encode()
    j += b' ' * ((4 - len(j) % 4) % 4)
    body = struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_
    return base64.b64encode(b'glTF' + struct.pack('<II', 2, 12 + len(body)) + body).decode()
GLB = tiny_glb()
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)

MAKE = r'''GLB => {
  const f = { paramDetail: '3', paramMethod: 'Kruschke', paramSymmetry: 'Pentad', paramPartial: '7/12', paramAlign: false, paramDiameter: '5' };
  const d = DomeEngine.generateDome({ base: 'Icosahedron', subdivClass: 'I', radius: 2.5, detail: 3, subdivMethod: 'Kruschke', symmetry: 'Pentad', partial: '7/12', alignTheBase: false });
  const L = Ouvertures.nodeLabels(d), byL = new Map([...L].map(([i, l]) => [l, i]));
  const sel = new Set(d.lines.filter(l => l.selvage).map(l => l.pointIds.slice().sort((a, b) => a - b).join('-')));
  let best = null;
  d.faces.forEach((fc, i) => { const e = [[0, 1], [1, 2], [2, 0]].map(([a, b]) => [fc.pointIds[a], fc.pointIds[b]]);
    const g = e.filter(([a, b]) => sel.has([a, b].sort((x, y) => x - y).join('-')));
    if (g.length === 1) { const x = fc.pointIds.reduce((s, id) => s + d.pointById.get(id).x, 0); if (!best || x > best.x) best = { i, x, e: e.filter(p => p !== g[0]) }; } });
  const pairs = best.e.map(([a, b]) => [L.get(a), L.get(b)].sort());
  const ys = d.points.map(p => p.y), y0 = Math.min(...ys), H = Math.max(...ys) - y0;
  const w = d.faces.findIndex(fc => { const c = fc.pointIds.map(id => d.pointById.get(id)); const y = c.reduce((s, p) => s + p.y / 3, 0) - y0, z = c.reduce((s, p) => s + p.z / 3, 0); return y > H * .3 && y < H * .6 && z > 1; });
  d.faces[w].pointIds.forEach((a, k, arr) => pairs.push([L.get(a), L.get(arr[(k + 1) % 3])].sort()));
  const res = Ouvertures.analyse(d, pairs.map(([a, b]) => Ouvertures.edgeKey(byL.get(a), byL.get(b))));
  const door = res.openings.find(o => o.closedByGround);
  const key = door.seuil.map(k => k.split('-').map(id => L.get(+id)).sort().join('–')).sort().join(' ');
  const snap = ProjetUI.capture();
  Object.assign(snap.fields, f);
  snap.app = Object.assign({}, snap.app, { openings: { labels: pairs, doors: { [key]: { width: 0.9, height: 2, offset: 0, setback: 0 } } } });
  snap.design = Object.assign({}, snap.design || {}, { items: [
    { id: 'a', type: 'lit2xl', name: 'Grand lit', x: 0, z: -1, rot: 0, w: 1.6, d: 2, h: 0.5, level: 0 },
    { id: 'b', type: 'douche', name: 'Douche', x: 1, z: 0, rot: 0, w: 0.9, d: 0.9, h: 2, level: 1 },
    { id: 'c', type: 'lit1', name: 'Olivier', model: 'lib-ol', zone: 'ext', x: 4, z: 0.5, rot: 0, w: 1.5, d: 1.5, h: 3, level: 0 }], openings: [],
    models: [{ id: 'lib-ol', name: 'Olivier', data: '' }] });   // comme le carnet : référence seule, le modèle est dans la bibliothèque de décor
  const r = Projets.add(localStorage, 'Suite essai', snap);
  CoverApp.setOpenings(pairs);   // le dôme en cours reçoit les mêmes ouvertures (sans porte)
  return { ok: r.ok, error: r.error, id: r.entry && r.entry.id, doorFace: best.i, win: w };
}'''

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(1500)
    check(pg.is_visible('#tabVitrine'), 'onglet « Vitrine » présent')
    # bibliothèque de décor : l'objet « Olivier » et son modèle 3D (stockage du navigateur)
    pg.evaluate('''G => new Promise(ok => { const rq = indexedDB.open('nomadom-decor', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('objets', { keyPath: 'id' });
      rq.onsuccess = () => { const db = rq.result, b = atob(G), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        const tx = db.transaction('objets', 'readwrite'); tx.objectStore('objets').put({ id: 'ol', name: 'Olivier', zone: 'ext', glb: u, size: [1.5, 3, 1.5], created: 1 });
        tx.oncomplete = () => { db.close(); ok(); }; }; })''', GLB)
    made = pg.evaluate(MAKE, GLB)
    check(made['ok'], 'projet d\'essai enregistré dans le carnet' + ('' if made['ok'] else ' : ' + str(made.get('error'))))
    pg.click('#tabVitrine')
    check(pg.is_visible('#viewVitrine') and not pg.is_visible('#viewCover'), 'onglet Vitrine affiché, les autres vues masquées')
    check('Suite essai' in pg.inner_text('#viewVitrine'), 'le projet enregistré est proposé')
    check(pg.is_disabled('#vtPreview'), 'aucun projet coché : aperçu désactivé')
    check('Dôme en cours' in pg.inner_text('#viewVitrine'), '« Dôme en cours » proposé sans enregistrer')
    pg.check('input[data-vt-on="encours"]')
    cur = pg.inner_text('.vt-item.on .vt-sum')
    check('ouverture zippée' in cur and '1 fenêtre' in cur, 'dôme en cours : ouvertures tracées dans Base reprises (' + cur + ')')
    pg.uncheck('input[data-vt-on="encours"]')
    rs = pg.evaluate('''G => CoverDesign.restore({ version: 1, items: [{ id: 'z', type: 'lit1', name: 'Olivier', model: 'lib-ol', zone: 'ext', x: 4, z: 0, rot: 0, w: 1, d: 1, h: 1, level: 0 }],
      openings: [], models: [{ id: 'lib-ol', name: 'Olivier', data: G }] })''', GLB)
    snap_models = pg.evaluate('() => ProjetUI.capture().design.models || []')
    stored = pg.evaluate("() => { const k = Object.keys(localStorage).find(k => /design/i.test(k) && !/\\./.test(k.replace('nomadom.', ''))); return k ? localStorage.getItem(k) : ''; }")
    check(rs['ok'] and len(snap_models) == 1 and snap_models[0]['data'] == '' and GLB not in stored,
          'modèle de la bibliothèque gardé par référence : ni dans le carnet ni dans la mémoire courte (mémoire du navigateur épargnée)')
    # projet restauré en « référence seule » (retour de Nathan du 26/12/2026 : tout devenait des lits) : l'objet garde son modèle 3D
    pg.evaluate('() => CoverDesign.restore(ProjetUI.capture().design)')
    pg.click('#tabDesign'); pg.wait_for_timeout(1500)
    ds = pg.evaluate('() => ({ data: (CoverDesign.state().models[0] || {}).data || "", top: CoverDesign._topView("lib-ol") })')
    check(ds['data'] == GLB, "projet restauré : l'objet de décor retrouve son modèle 3D (pas la forme d'un lit)")
    pg.wait_for_function('() => CoverDesign._topView("lib-ol")', timeout=15000)
    check(pg.evaluate('() => CoverDesign._topView("lib-ol")'), "plan 2D : l'objet importé est dessiné par sa vue de dessus")
    # agencement prêt à l'emploi : posé, modifiable, objet de décor gardé
    pg.on('dialog', lambda d: d.accept('Studio Ardennes') if d.type == 'prompt' else d.accept())   # confirmations et nom de l'agencement
    # éléments des agencements proposés dans « Ajouter un élément »
    pg.select_option('#dsAddType', 'fauteuil'); pg.click('#dsAdd'); pg.wait_for_timeout(300)
    pg.select_option('#dsAddType', 'preset:gueridon'); pg.click('#dsAdd'); pg.wait_for_timeout(300)
    fa = pg.evaluate('() => CoverDesign.state().items.filter(i => i.name === "Fauteuil" || i.name === "Guéridon").map(i => [i.type, i.w, i.d, i.h])')
    check(fa == [['fauteuil', 0.75, 0.75, 0.8], ['tableR', 0.7, 0.7, 0.75]], "« Ajouter un élément » : Fauteuil (vrai meuble) et Guéridon des agencements, à leurs dimensions (%s)" % fa)
    pg.select_option('#dsLayout', 'studio'); pg.click('#dsLayoutGo'); pg.wait_for_timeout(500)
    lay = pg.evaluate('() => CoverDesign.state().items.map(i => i.type + (i.model ? ":" + i.model : ""))')
    check(len(lay) >= 6 and 'frigo' in lay and 'lit1:lib-ol' in lay, "agencement « Studio avec cuisine » posé, objet de décor gardé (%d éléments)" % len(lay))
    # sauvegarder l'agencement : il rejoint la liste, après les agencements prêts à l'emploi, et se repose
    pg.click('#dsLayoutSave'); pg.wait_for_timeout(300)
    opts = pg.evaluate('() => [...document.querySelectorAll("#dsLayout option")].map(o => o.textContent)')
    check(opts[:4] == ['Suite (lit + bain)', 'Studio avec cuisine', 'Séjour / salon', 'Yoga / atelier'] and opts[4:] == ['Studio Ardennes'] and not pg.is_disabled('#dsLayoutDel'),
          'agencement sauvegardé : dans la liste après les prêts à l\'emploi (%s)' % ' · '.join(opts))
    before_l = pg.evaluate('() => CoverDesign.state().items.length')
    pg.evaluate('() => CoverDesign.restore(Object.assign({}, CoverDesign.state(), { items: [] }))')
    pg.select_option('#dsLayoutScope', 'all'); pg.click('#dsLayoutGo'); pg.wait_for_timeout(600)
    after_l = pg.evaluate('() => CoverDesign.state().items.map(i => i.model || i.type)')
    check(len(after_l) == before_l and 'lib-ol' in after_l, 'agencement sauvegardé reposé : %d éléments, objet de décor compris' % len(after_l))
    # remplacer seulement l'extérieur : l'intérieur reste tel quel
    inner = pg.evaluate('() => CoverDesign.state().items.filter(i => i.zone !== "ext").map(i => i.id).sort().join()')
    pg.select_option('#dsLayoutScope', 'ext'); pg.click('#dsLayoutGo'); pg.wait_for_timeout(600)
    st2 = pg.evaluate('() => ({ inner: CoverDesign.state().items.filter(i => i.zone !== "ext").map(i => i.id).sort().join(), ext: CoverDesign.state().items.filter(i => i.zone === "ext").map(i => i.model) })')
    check(st2['inner'] == inner and st2['ext'] == ['lib-ol'], "pose en remplaçant l'extérieur : intérieur inchangé, extérieur du dessin reposé")
    pg.click('#dsLayoutDel'); pg.wait_for_timeout(300)
    check(pg.evaluate('() => document.querySelectorAll("#dsLayout option").length') == 4, 'agencement sauvegardé supprimé de la liste')
    pg.evaluate('() => CoverDesign.restore(ProjetUI.capture().design)')
    pg.click('#tabVitrine'); pg.wait_for_timeout(300)
    pg.check('input[data-vt-on="%s"]' % made['id'])
    sumtxt = pg.inner_text('.vt-item.on .vt-sum')
    check('3V Kruschke 7/12' in sumtxt and 'porte d\'aplomb' in sumtxt and '1 fenêtre' in sumtxt and '1 objet(s) intérieur' in sumtxt and '1 extérieur' in sumtxt and '1 en 3D' in sumtxt, 'résumé du modèle : ' + sumtxt)
    check('mezzanine' in pg.inner_text('.vt-item.on .vt-notes'), 'note : meuble de mezzanine non montré')
    pg.fill('input[data-vt-f=description]', 'Chambre d\'hôtes'); pg.dispatch_event('input[data-vt-f=description]', 'change')
    pg.select_option('select[data-vt-f=color]', 'sable')
    pg.fill('input[data-vt-f=name]', 'Suite avec patron'); pg.dispatch_event('input[data-vt-f=name]', 'change')
    check('nom refusé' in pg.inner_text('.vt-item.on .vt-notes'), 'nom contenant un mot réservé à l\'atelier : refusé')
    pg.fill('input[data-vt-f=name]', 'Suite Ardennes'); pg.dispatch_event('input[data-vt-f=name]', 'change')
    cat = pg.evaluate('() => VitrineUI.build().catalogue')
    m = cat['models'][0] if cat['models'] else {}
    check(len(cat['models']) == 1 and m.get('name') == 'Suite Ardennes' and m.get('color') == 'sable' and m.get('entry') == 'aplomb' and m.get('windows') == [made['win']],
          'catalogue : 1 modèle, nom, couleur, porte, fenêtre au bon triangle')
    # publication : fichier HTML de la vitrine avec le catalogue
    with pg.expect_download() as dl: pg.click('#vtPublish')
    out = os.path.join(tempfile.mkdtemp(), 'nomadom-vitrine.html'); dl.value.save_as(out)
    html = open(out, encoding='utf8').read()
    check(dl.value.suggested_filename == 'nomadom-vitrine.html' and 'Suite Ardennes' in html and 'id="catalogue-data"' in html, 'fichier publié : nomadom-vitrine.html avec le modèle')
    check('✔' in pg.inner_text('.vt-msg'), 'message de publication : ' + pg.inner_text('.vt-msg'))
    v = subprocess.run(['node', os.path.join(ROOT, 'tests/node/t_client_vault.test.js'), out], capture_output=True, text=True)
    check(v.returncode == 0, 'fichier publié : coffre-fort de la vitrine respecté' + ('' if v.returncode == 0 else ' — ' + ' / '.join(l for l in v.stdout.splitlines() if 'ÉCHEC' in l)))
    # aperçu dans l'onglet : la vitrine elle-même, avec le modèle
    before = pg.evaluate('() => JSON.stringify([CoverApp.captureApp(), CoverDesign.snapshot().design])')
    pg.click('#vtPreview'); fr = pg.frame_locator('#vtFrame')
    pg.wait_for_function('() => { const w = document.getElementById("vtFrame").contentWindow; return w && w.clientApp; }', timeout=60000)
    check(fr.locator('.mcard').count() == 1 and 'Suite Ardennes' in fr.locator('.mcard').inner_text(), 'aperçu : carte du modèle sur l\'accueil')
    after = pg.evaluate('() => JSON.stringify([CoverApp.captureApp(), CoverDesign.snapshot().design])')
    check(before == after, "aperçu : après le rendu des projets, l'atelier retrouve exactement le dôme en cours")
    fr.locator('.mcard').click(); pg.wait_for_timeout(800)
    c = pg.evaluate('() => document.getElementById("vtFrame").contentWindow.clientApp.config')
    check(c['model'] and c['usage'] == 'modele' and c['entry'] == 'aplomb' and c['color'] == 'sable' and c['windows'] == [made['win']] and not c['offCatalogue'],
          'aperçu : modèle repris (forme, porte, fenêtre, couleur, meubles), au catalogue')
    check(c['outdoor'] == [], 'aperçu : aucun décor ajouté par la vitrine (terrasse, transats…) : seulement celui du modèle')
    # rendu de l'atelier (NOMAD-2026-015) : le modèle est montré tel que l'onglet Design le dessine, seule la couleur change
    W = 'document.getElementById("vtFrame").contentWindow'
    pg.wait_for_function('() => { const a = %s.clientApp.atelier; return a && a.info().ready; }' % W, timeout=60000)
    ai = pg.evaluate('() => %s.clientApp.atelier.info()' % W)
    check(ai['verts'] > 1000 and ai['shown'] >= 1, "aperçu : rendu 3D de l'atelier affiché (%d points)" % ai['verts'])
    check(ai['yaw'] is not None and abs(ai['yaw'] - c['phi']) < 1e-6, 'aperçu : vue tournée vers la porte tracée dans Base')
    check(ai['glb'] == 1, "aperçu : objet de décor .glb posé dans le rendu de l'atelier")
    dd = pg.evaluate("""() => { const w = %s, d = w.document, vis = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none';
      return { atelier: vis(d.getElementById('viewAtelier')), simple: d.getElementById('view').style.visibility, lock: vis(d.getElementById('modelLock')),
        steps: [...d.querySelectorAll('#steps button')].filter(b => !b.hidden).map(b => +b.dataset.go), step: d.querySelector('.step:not([hidden])').dataset.step,
        outdoor: vis(d.getElementById('outdoorList')) }; }""" % W)
    check(dd['atelier'] and dd['simple'] == 'hidden' and dd['lock'], "aperçu : rendu de l'atelier à la place de la vue simplifiée, modèle annoncé comme fixé")
    check(dd['steps'] == [4, 5, 6] and dd['step'] == '4' and not dd['outdoor'], 'aperçu : seules la couleur, le montage et le devis restent à choisir (%s, étape %s)' % (dd['steps'], dd['step']))
    if os.environ.get('SHOT'):
        pg.wait_for_timeout(1500); pg.locator('#vtFrame').screenshot(path=os.environ['SHOT'])
    t0 = ai['tint']
    pg.evaluate('() => { const i = %s.document.querySelector("#colorList input:not(:checked)"); i.click(); }' % W); pg.wait_for_timeout(400)
    t1 = pg.evaluate('() => %s.clientApp.atelier.info().tint' % W)
    check(t0 and t1 and t0 != t1, "aperçu : changer la couleur teinte la toile du rendu de l'atelier")
    fr.locator('#modelLeave').click(); pg.wait_for_timeout(300)
    back = pg.evaluate('() => { const w = %s; return { model: w.clientApp.config.model, simple: w.document.getElementById("view").style.visibility, atelier: w.document.getElementById("viewAtelier").hidden }; }' % W)
    check(not back['model'] and back['simple'] == '' and back['atelier'], '« Configurer un autre dôme » : retour au configurateur simple')
    pg.click('#tabCover')
    check(not pg.is_visible('#viewVitrine') and pg.is_visible('#viewCover'), 'retour à Cover+ : la vitrine se ferme')
    check(not errs, 'aucune erreur JavaScript' + ((' : ' + ' | '.join(errs)) if errs else ''))
    b.close()
print('\n' + ('TOUT PASSE' if not fails else str(len(fails)) + ' échec(s)'))
sys.exit(1 if fails else 0)
