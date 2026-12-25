# Onglet « Vitrine » de l'atelier (NOMAD-2026-014) : choisir des projets enregistrés, voir la vitrine, publier son fichier.
# Le projet d'essai est le dôme de référence 3V Kruschke 7/12 Ø 5 m, avec une porte d'aplomb tracée dans Base,
# une ouverture en hauteur (fenêtre) et deux meubles du Design (dont un sur la mezzanine, non montré).
# Usage : python3 tests/browser/t_vitrine_tab.py dist/nomadom-designer.html
import sys, os, json, subprocess, tempfile
from playwright.sync_api import sync_playwright
HTML = os.path.abspath(sys.argv[1]); APP = 'file://' + HTML
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)

MAKE = r'''() => {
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
    { id: 'b', type: 'douche', name: 'Douche', x: 1, z: 0, rot: 0, w: 0.9, d: 0.9, h: 2, level: 1 }], openings: [] });
  const r = Projets.add(localStorage, 'Suite essai', snap);
  return { ok: r.ok, error: r.error, id: r.entry && r.entry.id, doorFace: best.i, win: w };
}'''

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(1500)
    check(pg.is_visible('#tabVitrine'), 'onglet « Vitrine » présent')
    made = pg.evaluate(MAKE)
    check(made['ok'], 'projet d\'essai enregistré dans le carnet' + ('' if made['ok'] else ' : ' + str(made.get('error'))))
    pg.click('#tabVitrine')
    check(pg.is_visible('#viewVitrine') and not pg.is_visible('#viewCover'), 'onglet Vitrine affiché, les autres vues masquées')
    check('Suite essai' in pg.inner_text('#viewVitrine'), 'le projet enregistré est proposé')
    check(pg.is_disabled('#vtPreview'), 'aucun projet coché : aperçu désactivé')
    pg.check('input[data-vt-on="%s"]' % made['id'])
    sumtxt = pg.inner_text('.vt-item.on .vt-sum')
    check('3V Kruschke 7/12' in sumtxt and 'porte d\'aplomb' in sumtxt and '1 fenêtre' in sumtxt and '1 meuble' in sumtxt, 'résumé du modèle : ' + sumtxt)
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
    check(v.returncode == 0, 'fichier publié : coffre-fort de la vitrine respecté' + ('' if v.returncode == 0 else ' — ' + v.stdout[-600:]))
    # aperçu dans l'onglet : la vitrine elle-même, avec le modèle
    pg.click('#vtPreview'); fr = pg.frame_locator('#vtFrame')
    pg.wait_for_function('() => { const w = document.getElementById("vtFrame").contentWindow; return w && w.clientApp; }', timeout=60000)
    check(fr.locator('.mcard').count() == 1 and 'Suite Ardennes' in fr.locator('.mcard').inner_text(), 'aperçu : carte du modèle sur l\'accueil')
    fr.locator('.mcard').click(); pg.wait_for_timeout(800)
    c = pg.evaluate('() => document.getElementById("vtFrame").contentWindow.clientApp.config')
    check(c['model'] and c['usage'] == 'modele' and c['entry'] == 'aplomb' and c['color'] == 'sable' and c['windows'] == [made['win']] and not c['offCatalogue'],
          'aperçu : modèle repris (forme, porte, fenêtre, couleur, meubles), au catalogue')
    fw = pg.evaluate('() => { const v = document.getElementById("vtFrame").contentWindow.clientApp.view; return v.kind === "3d" ? v.info() : null; }')
    if fw is not None:
        zones = pg.evaluate('''() => [...document.getElementById("vtFrame").contentDocument.querySelectorAll('#labels .tag.zone')].map(t => t.textContent)''')
        check('Grand lit' in zones, 'aperçu 3D : meuble du Design à sa place (' + ' · '.join(zones) + ')')
        check(fw['entryFace'] == made['doorFace'], 'aperçu 3D : l\'entrée est la porte tracée dans Base (triangle %s)' % fw['entryFace'])
    pg.click('#tabCover')
    check(not pg.is_visible('#viewVitrine') and pg.is_visible('#viewCover'), 'retour à Cover+ : la vitrine se ferme')
    check(not errs, 'aucune erreur JavaScript' + ((' : ' + ' | '.join(errs)) if errs else ''))
    b.close()
print('\n' + ('TOUT PASSE' if not fails else str(len(fails)) + ' échec(s)'))
sys.exit(1 if fails else 0)
