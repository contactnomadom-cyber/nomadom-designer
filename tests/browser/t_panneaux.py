# NOMAD-2026-011 — Cover+ : « Créer panneau » avec matière (toile / PVC cristal), exemplaires et copies sur le dôme
import sys, os
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(ok, msg):
    print(('OK   ' if ok else 'ÉCHEC ') + msg)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width': 1400, 'height': 1000}); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.goto(APP); pg.wait_for_timeout(2000)
    pg.click('#tabCover') if pg.query_selector('#tabCover') else pg.click('text=Cover+'); pg.wait_for_timeout(600)
    box = pg.locator('#viewer3d').bounding_box()
    pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.55); pg.wait_for_timeout(300)
    check('Sélection (1)' in pg.inner_text('#selectionReadout'), 'un clic sur le dôme sélectionne un triangle')
    pg.click('#btnCreatePanel'); pg.wait_for_timeout(300)
    t = pg.inner_text('#panelsReadout')
    check('Panneau #1' in t and 'Toile' in t, 'panneau créé, matière Toile par défaut')
    pg.select_option('[data-pn-mat="1"]', 'pvc'); pg.wait_for_timeout(300)
    check('PVC cristal transparent' in pg.inner_text('#panelsReadout') and 'ne se coud pas' in pg.inner_text('#panelsReadout'), 'matière PVC cristal : note de fabrication affichée')
    pg.fill('[data-pn-qty="1"]', '3'); pg.dispatch_event('[data-pn-qty="1"]', 'change'); pg.wait_for_timeout(400)
    check(pg.evaluate("document.querySelectorAll('#panelsReadout .pn-copy').length") == 3, 'trois exemplaires : le modèle + 2 copies placées sur le dôme')
    check('Copie 2' in pg.inner_text('#panelsReadout') and 'Copie 3' in pg.inner_text('#panelsReadout'), 'copies numérotées')
    before = pg.inner_text('#panelsReadout .pn-copy:nth-child(2)') if False else pg.evaluate("document.querySelectorAll('#panelsReadout .pn-copy')[1].textContent")
    pg.click('[data-pn-move="1:1:1"]'); pg.wait_for_timeout(300)
    after = pg.evaluate("document.querySelectorAll('#panelsReadout .pn-copy')[1].textContent")
    check(before != after, 'le bouton ▶ déplace la copie 2 sur un autre emplacement identique')
    check('Sélection (1)' in pg.inner_text('#selectionReadout'), 'la copie déplacée est sélectionnée (visible sur le dôme)')
    pg.click('[data-pn-sel="1:0"]'); pg.wait_for_timeout(200)
    check('Sélection (1)' in pg.inner_text('#selectionReadout'), 'le modèle se montre sur le dôme')
    pg.click('[data-pn-del="1"]'); pg.wait_for_timeout(200)
    check(pg.evaluate("getComputedStyle(document.getElementById('panelsReadout')).display") == 'none', 'supprimer le panneau vide la liste')
    check(not errs, 'aucune erreur de console ' + str(errs[:3]))
    b.close()
print('RÉSULTAT :', 'OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')')
sys.exit(1 if fails else 0)
