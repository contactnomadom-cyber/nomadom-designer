# Gabarits étape 2 — laize propre à chaque gabarit : suit la laize globale tant qu'elle n'est pas saisie,
# puis reste la sienne ; « ↺ Laize globale » la remet à la valeur de Cover+.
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
    # un gabarit de deux triangles voisins (même méthode que t_panneaux)
    pg.click('#btnCreatePanel'); pg.wait_for_timeout(200)
    cx, cy = box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.55
    pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
    pg.mouse.click(cx + 40, cy + 8); pg.wait_for_timeout(200)
    pg.click('#btnPnGabarit'); pg.wait_for_timeout(400)
    # ouvrir « Tester laize / marges » du gabarit 1
    pg.click('[data-pn-lzopen="1"]'); pg.wait_for_timeout(300)
    laize = lambda: pg.evaluate("document.querySelector('[data-pn-lz=\"1:laize\"]').value")
    g0 = pg.evaluate("document.getElementById('paramFabricW').value")
    check(laize() == g0, 'laize du gabarit = laize globale par défaut (' + g0 + ' mm)')
    check(pg.query_selector('[data-pn-lzreset="1"]') is None, 'pas de bouton « Laize globale » tant que la laize n\'est pas saisie')
    # le gabarit suit la laize globale tant qu'il n'est pas saisi
    pg.fill('#paramFabricW', '1300'); pg.dispatch_event('#paramFabricW', 'change'); pg.wait_for_timeout(500)
    check(laize() == '1300', 'sans saisie, le gabarit suit la laize globale (1300 mm)')
    # saisie propre : la laize du gabarit ne suit plus la globale
    pg.click('[data-pn-lz="1:laize"]'); pg.fill('[data-pn-lz="1:laize"]', '1100');  # clic réel avant saisie (sinon la frappe irait dans le champ focalisé) pg.dispatch_event('[data-pn-lz="1:laize"]', 'change'); pg.wait_for_timeout(400)
    pg.fill('#paramFabricW', '1400'); pg.dispatch_event('#paramFabricW', 'change'); pg.wait_for_timeout(500)
    check(laize() == '1100', 'après saisie, la laize du gabarit reste 1100 mm même si la globale change (1400)')
    check(pg.query_selector('[data-pn-lzreset="1"]') is not None, 'bouton « Laize globale » proposé après saisie')
    # le bouton remet la laize globale actuelle
    # le champ de la globale perd le focus d'abord (son « change » redessine la liste, qui avalerait le clic)
    pg.evaluate("document.activeElement && document.activeElement.blur()"); pg.wait_for_timeout(400)
    pg.click('[data-pn-lzreset="1"]'); pg.wait_for_timeout(400)
    check(laize() == '1400', '« ↺ Laize globale » reprend la laize globale actuelle (1400 mm)')
    check(pg.query_selector('[data-pn-lzreset="1"]') is None, 'après remise : de nouveau liée à la laize globale')
    # NOMAD-2026-021 : gabarit en toile → le test se fait avec SES marges (A, B, ourlet), celles de la fiche de traçage
    lz = lambda: pg.inner_text('#pnList .pn-lz')
    check('Marges du gabarit' in lz() and pg.query_selector('[data-pn-lz="1:margin"]') is None and pg.query_selector('[data-pn-lzapply="1"]') is None,
          'toile : marges A / B / ourlet du gabarit affichées, plus de marge unique ni de bouton « Appliquer »')
    check('pas une marge de couture' in lz(), 'lisière : bande perdue du rouleau, pas une marge de couture')
    wid = lambda: float(pg.evaluate("(document.querySelector('#pnList .pn-verdict').textContent.match(/largeur de coupe ([0-9 ,]+) mm/) || [0, 'NaN'])[1].replace(/\\s/g, '').replace(',', '.')"))
    w0 = wid()
    pg.evaluate("document.activeElement && document.activeElement.blur()")
    pg.fill('[data-pn-seam="1:B"]', '0'); pg.dispatch_event('[data-pn-seam="1:B"]', 'change'); pg.wait_for_timeout(500)
    w1 = wid()
    check('B 0' in lz() and w1 < w0, 'marge B du gabarit à 0 : le test suit (largeur de coupe %.1f → %.1f mm)' % (w0, w1))
    # les autres gabarits ne changent pas
    check(pg.evaluate("document.querySelectorAll('.pn-card').length") == 1, 'un seul gabarit créé, rien d\'autre touché')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + str(errs[:2]) if errs else ''))
    b.close()
print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(1 if fails else 0)
