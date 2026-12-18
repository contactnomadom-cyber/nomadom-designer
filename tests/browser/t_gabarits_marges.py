# Gabarits étape 3 — marges de couture par gabarit (toile) : A dessus, B dessous, ourlet ; exception par bord.
# Défaut = réglages globaux de Cover+ ; modifier un gabarit ne change ni Cover+ ni les autres gabarits.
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
    val = lambda sel: pg.evaluate("(s) => document.querySelector(s).value", sel)
    gA = val('#paramSeamA'); gB = val('#paramSeamB'); gH = val('#paramHem')
    check(val('[data-pn-seam="1:A"]') == gA and val('[data-pn-seam="1:B"]') == gB and val('[data-pn-seam="1:H"]') == gH,
          'gabarit toile : A / B / ourlet = réglages globaux de Cover+ par défaut (' + gA + ' / ' + gB + ' / ' + gH + ' mm)')
    # réglage général du gabarit : A = 25 ; Cover+ ne bouge pas
    pg.click('[data-pn-seam="1:A"]'); pg.fill('[data-pn-seam="1:A"]', '25'); pg.dispatch_event('[data-pn-seam="1:A"]', 'change'); pg.wait_for_timeout(300)
    check(val('[data-pn-seam="1:A"]') == '25' and val('#paramSeamA') == gA, 'A du gabarit = 25 mm, réglage A de Cover+ inchangé (' + gA + ')')
    # exception sur un bord précis
    pg.click('.pn-sides summary'); pg.wait_for_timeout(200)
    inputs = pg.query_selector_all('[data-pn-ov]')
    check(len(inputs) >= 2, 'liste bord par bord proposée (' + str(len(inputs)) + ' bords)')
    if inputs:
        pg.click('[data-pn-ov="' + inputs[0].get_attribute('data-pn-ov') + '"]'); pg.fill('[data-pn-ov="' + inputs[0].get_attribute('data-pn-ov') + '"]', '12')
        pg.dispatch_event('[data-pn-ov="' + inputs[0].get_attribute('data-pn-ov') + '"]', 'change'); pg.wait_for_timeout(300)
        check(val('[data-pn-ov="' + inputs[0].get_attribute('data-pn-ov') + '"]') == '12', 'exception : le bord 1 prend 12 mm')
    # fiche : marges par bord écrites
    with pg.expect_popup() as pop:
        pg.click('[data-pn-fiche="1"]')
    fw = pop.value; fw.wait_for_load_state(); ft = fw.content()
    check('Marges par bord' in ft and '<b>25 mm</b>' in ft, 'fiche : marges par bord (A à 25 mm)')
    check('<b>12 mm</b>' in ft if inputs else False, 'fiche : l\'exception 12 mm apparaît sur le bord concerné')
    fw.close()
    # retour aux réglages Cover+ : A redevient la valeur globale
    pg.click('[data-pn-seamreset="1"]'); pg.wait_for_timeout(300)
    check(val('[data-pn-seam="1:A"]') == gA, 'bouton « Réglages Cover+ » : A revient à ' + gA + ' mm')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + str(errs[:2]) if errs else ''))
    b.close()
print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(1 if fails else 0)
