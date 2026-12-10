# NOMAD-2026-012 — onglet Projet : enregistrer sous un nom, historique, restaurer, renommer, supprimer, exporter/importer
import sys, os, json, tempfile
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(ok, msg):
    print(('OK   ' if ok else 'ÉCHEC ') + msg)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width': 1400, 'height': 1000}, accept_downloads=True); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.goto(APP); pg.wait_for_timeout(2000)
    pg.click('#tabCover'); pg.wait_for_timeout(500)
    def setf(id, v):
        pg.evaluate("([i,v])=>{const e=document.getElementById(i); if(e.type==='checkbox') e.checked=!!v; else e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}));}", [id, v])
    val = lambda id: pg.evaluate("i=>{const e=document.getElementById(i); return e.type==='checkbox'?e.checked:e.value}", id)
    # ----- état A
    setf('paramFabricW', '1300'); setf('paramSeamType', 'recouvrement'); pg.wait_for_timeout(300)
    seamA = val('paramSeamA'); seamB = val('paramSeamB')
    setf('paramSeamA', '33'); pg.wait_for_timeout(200)   # A modifié à la main (le type bascule en « perso »)
    typeA = val('paramSeamType'); seamA = val('paramSeamA'); seamB = val('paramSeamB')
    setf('qdSide', '6'); setf('qdMat', 'steel')
    box = pg.locator('#viewer3d').bounding_box()
    pg.click('#btnCreatePanel'); pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.55); pg.click('#btnPnGabarit'); pg.wait_for_timeout(300)
    check('Panneau #1' in pg.inner_text('#pnList'), 'état A prêt : un panneau créé')
    headA = pg.inner_text('#headDome')
    pg.click('#btnSaveQuick'); pg.wait_for_timeout(300)
    check(pg.is_visible('#viewProjet') and pg.evaluate("document.activeElement.id") == 'pjName', 'bouton 💾 Enregistrer : ouvre l\'onglet Projet, champ nom prêt')
    check(pg.input_value('#pjName') != '', 'nom proposé par défaut')
    pg.fill('#pjName', 'Config A'); pg.click('#pjSave'); pg.wait_for_timeout(300)
    check('Config A' in pg.inner_text('.pj-list') and 'enregistré' in pg.inner_text('#pjMsg'), 'Config A enregistrée et listée')
    check('Panneaux : 1' in pg.inner_text('.pj-list'), 'le résumé montre le panneau')
    # ----- état B
    pg.click('#tabCover'); pg.wait_for_timeout(300)
    check(not pg.is_visible('#viewProjet'), 'changer d\'onglet cache le Projet')
    setf('paramDetail', '2'); pg.wait_for_timeout(200); setf('paramDiameter', '4'); setf('paramSeamType', 'simple'); setf('paramFabricW', '1500'); setf('qdSide', '5'); pg.wait_for_timeout(500)
    check(not pg.is_visible('#pnList'), 'état B : panneau disparu (autre dôme)')
    headB = pg.inner_text('#headDome'); check(headB != headA, 'état B : dôme différent (' + headB + ')')
    pg.click('#tabProjet'); pg.fill('#pjName', 'Config B'); pg.click('#pjSave'); pg.wait_for_timeout(300)
    items = pg.evaluate("[...document.querySelectorAll('.pj-item b')].map(x=>x.textContent)")
    check(items == ['Config B', 'Config A'], 'historique : le plus récent en tête ' + str(items))
    # ----- restaurer A
    pg.click('[data-pj-id] >> nth=1 >> [data-pj-restore]'); pg.wait_for_timeout(800)
    check('restauré' in pg.inner_text('#pjMsg') and 'Config A' in pg.inner_text('#pjMsg'), 'restauration annoncée')
    check(pg.evaluate("[...document.querySelectorAll('.pj-item b')].some(x=>x.textContent.startsWith('Avant restauration'))"), 'copie automatique de l\'état avant restauration')
    pg.click('#tabCover'); pg.wait_for_timeout(500)
    check(val('paramFabricW') == '1300' and val('paramDetail') == '3' and val('paramDiameter') != '4', 'Cover+ : laize, dôme et diamètre revenus')
    check(val('paramSeamType') == typeA and val('paramSeamA') == seamA and val('paramSeamB') == seamB, 'couture : type et valeurs A/B exactement comme enregistrés (' + typeA + ' ' + seamA + '/' + seamB + ')')
    check(pg.inner_text('#headDome') == headA, 'même dôme qu\'à l\'enregistrement')
    check(pg.is_visible('#pnList') and 'Panneau #1' in pg.inner_text('#pnList'), 'le panneau est de retour')
    check(val('qdSide') == '6' and val('qdMat') == 'steel', 'Quadrisphère : côté et matière revenus')
    # ----- restaurer B
    pg.click('#tabProjet'); pg.wait_for_timeout(200)
    pg.click('[data-pj-id] >> nth=1 >> [data-pj-restore]'); pg.wait_for_timeout(800)   # nth(0)=avant restauration
    pg.click('#tabCover'); pg.wait_for_timeout(300)
    check(val('paramDetail') in ('2', '3'), 'restauration d\'une autre ligne sans erreur')
    # ----- renommer / supprimer
    pg.click('#tabProjet'); pg.wait_for_timeout(200)
    nm = pg.evaluate("[...document.querySelectorAll('.pj-item b')].map(x=>x.textContent)")
    pg.click('[data-pj-rename] >> nth=0'); pg.fill('[data-pj-rename-in]', 'Renommé'); pg.press('[data-pj-rename-in]', 'Enter'); pg.wait_for_timeout(200)
    check('Renommé' in pg.inner_text('.pj-list'), 'renommer')
    n0 = pg.evaluate("document.querySelectorAll('.pj-item').length")
    pg.click('[data-pj-del] >> nth=0'); pg.wait_for_timeout(100)
    check(pg.evaluate("document.querySelectorAll('.pj-item').length") == n0 and 'Confirmer' in pg.inner_text('.pj-list'), 'supprimer demande une confirmation')
    pg.click('[data-pj-del] >> nth=0'); pg.wait_for_timeout(200)
    check(pg.evaluate("document.querySelectorAll('.pj-item').length") == n0 - 1, 'supprimer après confirmation')
    # ----- export / import
    with pg.expect_download() as dl: pg.click('[data-pj-export] >> nth=0')
    path = dl.value.path(); data = open(path, encoding='utf-8').read(); j = json.loads(data)
    check(j['kind'] == 'nomadom-projet' and 'paramFabricW' in j['fields'], 'export : fichier .json lisible')
    tmp = tempfile.mkdtemp(); bad = os.path.join(tmp, 'mauvais.json'); open(bad, 'w').write('{"kind":"autre"}')
    n1 = pg.evaluate("document.querySelectorAll('.pj-item').length")
    pg.set_input_files('#pjImport', bad); pg.wait_for_timeout(300)
    check('refusé' in pg.inner_text('#pjMsg') and pg.evaluate("document.querySelectorAll('.pj-item').length") == n1, 'import d\'un mauvais fichier : refusé, rien ajouté')
    good = os.path.join(tmp, 'bon.json'); open(good, 'w', encoding='utf-8').write(data)
    pg.set_input_files('#pjImport', good); pg.wait_for_timeout(300)
    check(pg.evaluate("document.querySelectorAll('.pj-item').length") == n1 + 1 and 'importé' in pg.inner_text('#pjMsg'), 'import d\'un bon fichier : ajouté à la liste')
    # ----- ouvertures : contour retiré, enregistré, effacé, restauré
    pg.click('#tabCover'); pg.wait_for_timeout(300)
    pairs = pg.evaluate("""() => { const d = CoverApp.dome(), L = CoverApp.labels(), pt = id => d.pointById.get(id);
      const f = d.faces.slice().sort((a, b) => Math.max(...b.pointIds.map(i => pt(i).y)) - Math.max(...a.pointIds.map(i => pt(i).y)))[0], ids = f.pointIds;
      return [[0, 1], [1, 2], [2, 0]].map(([a, b]) => [L.get(ids[a]), L.get(ids[b])]); }""")
    pg.evaluate('pairs => CoverApp.setOpenings(pairs)', pairs); pg.wait_for_timeout(500)
    nOp = pg.evaluate('CoverApp.openings().length'); check(nOp >= 1, 'une ouverture créée pour le test (' + str(nOp) + ')')
    pg.click('#tabProjet'); pg.fill('#pjName', 'Avec ouverture'); pg.click('#pjSave'); pg.wait_for_timeout(300)
    pg.evaluate('CoverApp.setOpenings([])'); pg.wait_for_timeout(400)
    check(pg.evaluate('CoverApp.openings().length') == 0, 'contour effacé')
    pg.click('.pj-item:has-text("Avec ouverture") [data-pj-restore]'); pg.wait_for_timeout(800)
    check(pg.evaluate('CoverApp.openings().length') == nOp, 'ouverture revenue après restauration')
    # persistance
    n1 = pg.evaluate("document.querySelectorAll('.pj-item').length") - 1
    pg.reload(); pg.wait_for_timeout(1500); pg.click('#tabProjet'); pg.wait_for_timeout(300)
    check(pg.evaluate("document.querySelectorAll('.pj-item').length") == n1 + 1, 'après rechargement : l\'historique est toujours là')
    check(not errs, 'aucune erreur dans la console : ' + str(errs[:3]))
    b.close()
print('\n' + (str(len(fails)) + ' ÉCHEC(S)' if fails else 'TOUT PASSE'))
sys.exit(1 if fails else 0)
