# Références de rouleau dans un projet : enregistrées avec le projet et rétablies à la restauration.
# Gabarit 1 posé sur la référence « PVC cristal 1820 » ; projet enregistré ; référence supprimée ; projet restauré.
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
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.goto(APP); pg.wait_for_timeout(2000)
    pg.click('#tabCover') if pg.query_selector('#tabCover') else pg.click('text=Cover+'); pg.wait_for_timeout(600)
    box = pg.locator('#viewer3d').bounding_box()
    cx, cy = box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.55
    # gabarit 1 : deux triangles voisins
    pg.click('#btnCreatePanel'); pg.wait_for_timeout(200)
    pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
    pg.mouse.click(cx + 40, cy + 8); pg.wait_for_timeout(200)
    pg.click('#btnPnGabarit'); pg.wait_for_timeout(400)
    # référence hors gabarit, puis affectée au gabarit 1
    pg.click('[data-pn-refadd="1"]'); pg.wait_for_timeout(400)
    pg.fill('[data-pn-refname="R1"]', 'PVC cristal 1820'); pg.dispatch_event('[data-pn-refname="R1"]', 'change'); pg.wait_for_timeout(300)
    pg.select_option('[data-pn-refmat="R1"]', 'pvc'); pg.wait_for_timeout(300)
    pg.fill('[data-pn-reflaize="R1"]', '1820'); pg.dispatch_event('[data-pn-reflaize="R1"]', 'change'); pg.wait_for_timeout(400)
    open1 = lambda: pg.evaluate("document.querySelector('[data-pn-lzopen=\"1\"]') && document.querySelector('[data-pn-lzopen=\"1\"]').click()")
    open1(); pg.wait_for_timeout(300)
    pg.select_option('[data-pn-refsel="1"]', 'R1'); pg.wait_for_timeout(500)
    check(pg.eval_on_selector('[data-pn-refsel="1"]', 'e => e.value') == 'R1', 'gabarit 1 posé sur la référence R1')
    # enregistrer le projet
    pg.click('#tabProjet'); pg.fill('#pjName', 'Avec référence'); pg.click('#pjSave'); pg.wait_for_timeout(400)
    check(pg.query_selector('.pj-item:has-text("Avec référence")') is not None, 'projet « Avec référence » enregistré')
    # supprimer la référence : le gabarit repasse sur le rouleau général
    pg.click('#tabCover'); pg.wait_for_timeout(400)
    pg.click('[data-pn-refdel="R1"]'); pg.wait_for_timeout(500)
    open1(); pg.wait_for_timeout(300)
    check(pg.query_selector('[data-pn-refsel="1"] option[value="R1"]') is None, 'référence supprimée avant restauration')
    # restaurer le projet : la référence et l'affectation reviennent
    pg.click('#tabProjet'); pg.wait_for_timeout(200)
    pg.click('.pj-item:has-text("Avec référence") [data-pj-restore]'); pg.wait_for_timeout(1000)
    pg.click('#tabCover'); pg.wait_for_timeout(500); open1(); pg.wait_for_timeout(300)
    check(pg.query_selector('[data-pn-refsel="1"] option[value="R1"]') is not None, 'restauration : la référence R1 est de nouveau proposée')
    check(pg.eval_on_selector('[data-pn-refsel="1"]', 'e => e.value') == 'R1', 'restauration : le gabarit 1 est de nouveau sur la référence R1')
    check('PVC cristal 1820' in pg.inner_text('#pnList'), 'restauration : le nom « PVC cristal 1820 » est revenu')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + str(errs[:2]) if errs else ''))
    b.close()
print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(1 if fails else 0)
