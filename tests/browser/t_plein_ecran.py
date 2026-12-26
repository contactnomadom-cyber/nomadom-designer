# Plein écran d'une vue (NOMAD-2026-018) : bouton ⛶ sur le plan 2D et le rendu 3D du Design (et les autres vues dessinées),
# entrée, sortie par le bouton ou Échap, dessin redimensionné. Objets extérieurs posés sur le sol sous un plancher sur pilotis.
# Usage : python3 tests/browser/t_plein_ecran.py dist/nomadom-designer.html
import sys, os
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(1500)
    pg.click('#tabDesign'); pg.wait_for_timeout(1500)
    for cid, what in [('dsPlan', 'plan 2D'), ('ds3d', 'rendu 3D')]:
        pane = 'section.pane:has(#%s)' % cid
        btn = pane + ' .pane-full-btn'
        check(pg.locator(btn).count() == 1, what + ' : bouton plein écran présent')
        h0 = pg.evaluate('id => document.getElementById(id).getBoundingClientRect().height', cid)
        pg.click(btn); pg.wait_for_timeout(700)
        r = pg.evaluate('id => { const c = document.getElementById(id), r = c.getBoundingClientRect(); return { w: r.width, h: r.height, px: c.width, full: c.closest("section.pane").classList.contains("pane-full") }; }', cid)
        check(r['full'] and r['w'] >= 1390 and r['h'] >= 820 and r['px'] >= r['w'], what + ' : plein écran, dessin agrandi (%dx%d, avant %d de haut)' % (r['w'], r['h'], h0))
        check('Quitter' in pg.inner_text(btn), what + ' : bouton « Quitter le plein écran »')
        if cid == 'dsPlan': pg.click(btn)
        else: pg.keyboard.press('Escape')
        pg.wait_for_timeout(600)
        h1 = pg.evaluate('id => document.getElementById(id).getBoundingClientRect().height', cid)
        check(abs(h1 - h0) < 2 and pg.locator('.pane.pane-full').count() == 0, what + ' : retour à la vue normale (%s)' % ('bouton' if cid == 'dsPlan' else 'Échap'))
    # groupes de réglages repliables partout, comme « Bibliothèque de décor »
    pg.click('#tabBase'); pg.wait_for_timeout(800)
    n = pg.evaluate('document.querySelectorAll(".toolbar.foldable > .group-title").length')
    check(n >= 12, 'groupes de réglages repliables (Base, Cover+, Design, Quadrisphère) : %d' % n)
    bar = '.toolbar:has(> .group-title:text-is("Structure")):has(#paramStructure)'
    check(pg.is_visible('#paramStructure'), 'Base « Structure » ouvert par défaut')
    pg.click(bar + ' > .group-title'); pg.wait_for_timeout(300)
    check(not pg.is_visible('#paramStructure'), 'clic sur le titre : groupe replié')
    pg.reload(); pg.wait_for_timeout(1500); pg.click('#tabBase'); pg.wait_for_timeout(800)
    check(not pg.is_visible('#paramStructure'), 'repli gardé après rechargement')
    pg.click(bar + ' > .group-title'); pg.wait_for_timeout(300)
    check(pg.is_visible('#paramStructure'), 'second clic : groupe déplié')
    check(pg.locator('section.pane:has(#base3d) .pane-full-btn').count() == 1, 'Base : plein écran aussi sur le dôme 3D')
    # plancher sur pilotis : le sol extérieur descend, l'objet de décor extérieur y repose
    pg.click('[data-floor-on]'); pg.wait_for_timeout(1500)
    g = pg.evaluate('''() => { const m = Design.domeModel(CoverApp.dome()), st = Design.defaultState(), fl = CoverApp.floorScene();
      const sc = Design3D.buildScene(Design, m, st, { style: 'real', toile: 'coupe', floor: fl, models: new Map() });
      return { g: sc.groundY, y: Design.baseY(m, st, { type: 'rond', zone: 'ext', x: 3.6, z: 0 }, sc.groundY) }; }''')
    check(g['g'] < -0.1 and g['y'] == g['g'], 'plancher sur pilotis : objet extérieur posé sur le sol (%.2f m sous le plancher)' % -g['g'])
    check(not errs, 'aucune erreur JavaScript' + (' : ' + errs[0] if errs else ''))
    b.close()
print('\n' + ('TOUT PASSE' if not fails else '%d échec(s)' % len(fails)))
sys.exit(1 if fails else 0)
