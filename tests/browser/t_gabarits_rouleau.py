# Gabarits étape 5 bis — un gabarit à la laize du rouleau entre dans le plan de coupe principal ; une autre laize
# a son rouleau séparé (laize, métrage, gabarits). Avertissement seulement si le gabarit ne tient pas dans sa laize.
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
    pg.click('#btnRoll'); pg.wait_for_timeout(1500)
    rt = lambda: pg.inner_text('#panelsReadout') if pg.query_selector('#panelsReadout') else ''
    check('G1·1' in rt(), 'gabarit à la laize du rouleau : présent dans le plan de coupe (G1·1)')
    check('non inclus' not in rt(), 'gabarit à la laize du rouleau : pas d\'avertissement d\'exclusion')
    # laize différente : hors de ce rouleau, signalé
    pg.evaluate("document.querySelector('[data-pn-lzopen=\"1\"]') && document.querySelector('[data-pn-lzopen=\"1\"]').click()")
    pg.wait_for_timeout(300)
    pg.click('[data-pn-lz="1:laize"]'); pg.fill('[data-pn-lz="1:laize"]', '1100'); pg.dispatch_event('[data-pn-lz="1:laize"]', 'change'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    check('Rouleau Toile' in rt() and 'laize 1100' in rt(), 'laize 1100 mm : rouleau séparé affiché à la laize 1100')
    check('G1·1' in rt() and 'non inclus' not in rt(), 'laize 1100 mm : le gabarit est dans son rouleau séparé, sans avertissement')
    # laize trop étroite pour le gabarit lui-même : avertissement, pas de rouleau séparé
    pg.click('[data-pn-lz="1:laize"]'); pg.fill('[data-pn-lz="1:laize"]', '900'); pg.dispatch_event('[data-pn-lz="1:laize"]', 'change'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    check('non inclus' in rt() and 'Rouleau Toile' not in rt(), 'laize 900 mm (trop étroite pour le gabarit) : avertissement, pas de rouleau')
    # matière PVC : gabarit remis à la laize globale, puis passé en PVC → son propre rouleau PVC, plus sur le rouleau toile
    pg.click('[data-pn-lzreset="1"]') if pg.query_selector('[data-pn-lzreset="1"]') else None; pg.wait_for_timeout(300)
    pg.select_option('[data-pn-mat="1"]', 'pvc'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    tot = ' '.join(pg.eval_on_selector_all('.muted', 'els => els.map(e => e.innerText)'))
    check('m linéaires (rouleau dédié)' in tot, 'total : mètres linéaires du rouleau dédié affichés à côté des m²')
    # référence rouleau : deux gabarits PVC sous la même référence → un seul rouleau, métrage additionné
    pg.fill('[data-pn-lz="1:label"]', 'PVC cristal 1820'); pg.dispatch_event('[data-pn-lz="1:label"]', 'change'); pg.wait_for_timeout(500)
    check(pg.query_selector('#pnRefList option') is not None, 'référence : proposée dans la liste des références')
    pg.click('#btnCreatePanel'); pg.wait_for_timeout(200)
    pg.mouse.click(cx - 160, cy - 60); pg.wait_for_timeout(200); pg.mouse.click(cx - 120, cy - 52); pg.wait_for_timeout(200)
    pg.click('#btnPnGabarit'); pg.wait_for_timeout(400)
    pg.select_option('[data-pn-mat="2"]', 'pvc')
    pg.evaluate("document.querySelector('[data-pn-lzopen=\"2\"]') && document.querySelector('[data-pn-lzopen=\"2\"]').click()"); pg.wait_for_timeout(300)
    pg.fill('[data-pn-lz="2:label"]', 'PVC cristal 1820'); pg.dispatch_event('[data-pn-lz="2:label"]', 'change'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    sec = rt().split('Rouleau PVC cristal 1820')
    check(len(sec) == 2 and 'G1·1' in sec[1] and 'G2·1' in sec[1], 'deux gabarits de la même référence : un seul rouleau « PVC cristal 1820 » les contient tous les deux')
    check('Rouleau PVC cristal' in rt() and 'G1·1' in rt() and 'G1·1' not in rt().split('Rouleau PVC cristal')[0], 'matière PVC : le gabarit passe sur son rouleau PVC, pas sur le rouleau toile')
    pg.evaluate("document.querySelector('[data-pn-lzreset=\"1\"]') && document.querySelector('[data-pn-lzreset=\"1\"]').click()")
    pg.wait_for_timeout(300)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    check('G1·1' in rt(), 'laize globale reprise : le gabarit revient dans le plan de coupe')
    # découpe personnalisée : bandeau automatique, retour au standard, reprise des gabarits
    check('Découpe personnalisée' in pg.inner_text('#pnList'), 'gabarit présent : bandeau « Découpe personnalisée » affiché')
    pg.click('#btnCutStd'); pg.wait_for_timeout(800)
    check('Découpage standard' in pg.inner_text('#pnList') and 'Découpe personnalisée' not in pg.inner_text('#pnList'), 'retour au standard : bandeau standard, plus de découpe personnalisée')
    pg.click('#btnCutCustom'); pg.wait_for_timeout(800)
    check('Découpe personnalisée' in pg.inner_text('#pnList'), 'reprise des gabarits : découpe personnalisée à nouveau active')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + str(errs[:2]) if errs else ''))
    b.close()
print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(1 if fails else 0)
