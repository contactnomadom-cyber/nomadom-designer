# Gabarits étape 4 — laize manquante : l'avertissement apparaît ; « Couper à la laize » refuse proprement
# quand aucune coupe ne tient (rien n'est changé). La coupe réussie est couverte par tests/node/panneaux.test.js.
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
    pg.click('#btnCreatePanel'); pg.wait_for_timeout(200)
    cx, cy = box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.55
    pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
    pg.mouse.click(cx + 40, cy + 8); pg.wait_for_timeout(200)
    pg.click('#btnPnGabarit'); pg.wait_for_timeout(400)
    check(pg.query_selector('[data-pn-split="1"]') is None, 'gabarit qui tient : pas d\'avertissement de laize manquante')
    # laize du gabarit trop étroite (120 mm, lisière 10 mm → 100 mm utiles)
    pg.click('[data-pn-lzopen="1"]'); pg.wait_for_timeout(300)
    pg.click('[data-pn-lz="1:laize"]'); pg.fill('[data-pn-lz="1:laize"]', '120'); pg.dispatch_event('[data-pn-lz="1:laize"]', 'change'); pg.wait_for_timeout(400)
    check('Laize manquante' in pg.inner_text('#pnList'), 'laize trop étroite : avertissement « Laize manquante » affiché')
    before = pg.evaluate("document.querySelectorAll('.pn-card').length")
    pg.click('[data-pn-split="1"]'); pg.wait_for_timeout(400)
    t = pg.inner_text('#pnList')
    check('Impossible' in t and 'Rien n' in t, 'coupe impossible : message explicite, rien n\'est changé')
    check(pg.evaluate("document.querySelectorAll('.pn-card').length") == before, 'coupe impossible : même nombre de gabarits')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + str(errs[:2]) if errs else ''))
    b.close()
print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(1 if fails else 0)
