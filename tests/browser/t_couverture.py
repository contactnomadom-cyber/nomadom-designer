# Couverture choisie dans Base (NOMAD-2026-017) : toile avec les coutures du plan de découpe Cover+,
# ou liège projeté sur support (aperçu 🟠) : aucune fiche de toile, statut 🟠, Design et vitrine suivent.
# Usage : python3 tests/browser/t_couverture.py dist/nomadom-designer.html   (SHOT=dossier pour garder les images)
import sys, os, time
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1]); SHOT = os.environ.get('SHOT')
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1400, 'height': 950})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(1500)
    def wait_info():
        t0 = time.time()
        while time.time() - t0 < 120:
            i = pg.inner_text('#dev2dInfo')
            if 'calcul' not in i and i.strip(): return i
            pg.wait_for_timeout(300)
        return 'TIMEOUT'
    pg.click('#tabBase'); pg.wait_for_timeout(800)
    check(pg.eval_on_selector('#paramCover', 'e => e.value') == 'toile' and pg.evaluate('CoverApp.cover()') == 'toile', 'par défaut : couverture toile')
    pg.wait_for_function('() => CoverApp.coverSeams() !== null', timeout=120000)
    n = pg.evaluate('CoverApp.coverSeams().length'); pg.wait_for_timeout(1500)
    check(n > 20 and 'coutures' in pg.inner_text('#baseInfo3d'), 'toile : %d coutures du plan de découpe montrées dans la 3D de Base (%s)' % (n, pg.inner_text('#baseInfo3d')))
    ok = pg.evaluate('''() => { const s = CoverApp.coverSeams(), R = CoverApp.dome(), ys = R.points.map(p => p.y), H = Math.max(...ys) - Math.min(...ys);
      return s.every(e => e.every(q => q.y > -1e-6 && q.y < H + 1e-6)); }''')
    check(ok, 'coutures posées sur le dôme (repère du rendu)')
    if SHOT: pg.locator('#base3d').screenshot(path=SHOT + '/base-toile.png')
    # Design : la toile et ses coutures, puis le liège, sans réglage propre
    pg.select_option('#paramCover', 'liege'); pg.wait_for_timeout(1500)
    check(pg.evaluate('CoverApp.cover()') == 'liege' and pg.evaluate('CoverApp.coverSeams().length') == 0, 'liège : plus de coutures')
    check('liège' in pg.inner_text('#baseInfo3d') and '🟠' in pg.inner_text('#headStatus') and 'liège' in pg.inner_text('#headStatus'), 'liège : statut 🟠 « non vérifié en atelier » (%s)' % pg.inner_text('#headStatus'))
    if SHOT: pg.locator('#base3d').screenshot(path=SHOT + '/base-liege.png')
    pg.click('#tabDesign'); pg.wait_for_timeout(2500)
    check(pg.locator('#ds3dCover').count() == 0, 'Design : plus de choix de couverture séparé (il se fait dans Base)')
    sc = pg.evaluate('() => { const s = CoverDesign.sceneForVitrine(); return s && { cover: s.cover, n: s.draws.length }; }')
    check(sc and sc['cover'] == 'liege', 'vitrine : le rendu de l\'atelier porte la couverture liège (%s)' % sc)
    if SHOT: pg.locator('#ds3d').screenshot(path=SHOT + '/design-liege.png')
    # Cover+ : pas de toile à fabriquer
    pg.click('#tabCover'); pg.wait_for_timeout(500)
    pg.select_option('#paramCutStrategy', 'pieces'); pg.click('#btnDevelopEtages'); wait_info()
    check(pg.locator('#btnPrintAll').count() == 0 and 'Couverture liège' in pg.inner_text('body'), 'Cover+ avec liège : pas de « Tout exporter », message clair')
    pg.click('#btnRoll'); wait_info()
    check(pg.locator('#btnPrintAll2').count() == 0, 'Cover+ avec liège : plan de coupe sans export des fiches')
    # retour à la toile : les fiches reviennent ; le choix est enregistré dans le projet
    pg.click('#tabBase'); pg.select_option('#paramCover', 'toile'); pg.click('#tabCover'); pg.click('#btnDevelopEtages'); wait_info()
    check(pg.locator('#btnPrintAll').count() == 1, 'retour à la toile : « Tout exporter » de nouveau disponible')
    pg.click('#tabBase'); pg.select_option('#paramCover', 'liege'); pg.wait_for_timeout(300)
    snap = pg.evaluate('ProjetUI.capture()')
    check(snap['fields'].get('paramCover') == 'liege', 'projet : le choix de couverture est enregistré')
    pg.select_option('#paramCover', 'toile'); pg.evaluate('s => ProjetUI.restore(s)', snap); pg.wait_for_timeout(500)
    check(pg.evaluate('CoverApp.cover()') == 'liege', 'projet rouvert : couverture liège reprise')
    # vue éclatée des couches (NOMAD-2026-019)
    pg.click('#tabBase'); pg.select_option('#paramCover', 'liege'); pg.wait_for_timeout(500)
    check(pg.is_visible('#paramLayerInsul'), 'liège : épaisseurs des couches réglables')
    pg.select_option('#paramFinish', 'argile'); pg.fill('#paramLayerCork', '30'); pg.dispatch_event('#paramLayerCork', 'change'); pg.wait_for_timeout(300)
    check(abs(pg.evaluate('CoverApp.coverSupport().cork') - 0.03) < 1e-9, 'liège 30 mm : le support de la 3D suit')
    pg.click('#btnExploded'); pg.wait_for_timeout(1500)
    labs = pg.evaluate('() => Exploded3D.current ? Exploded3D.current.labels() : []')
    check(len(labs) == 8 and labs[0].startswith('Enduit argile') and labs[-1].startswith('Liège projeté') and '30 mm' in labs[-1], 'vue éclatée liège : 8 couches, argile → liège 30 mm')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check(pg.evaluate('() => !Exploded3D.current'), 'Échap ferme la vue éclatée')
    pg.fill('#paramLayerCork', '20'); pg.dispatch_event('#paramLayerCork', 'change'); pg.select_option('#paramCover', 'toile'); pg.wait_for_timeout(400)
    check(not pg.is_visible('#paramLayerInsul'), 'toile : réglages des couches liège masqués')
    pg.click('#btnExploded'); pg.wait_for_timeout(1200)
    check(pg.evaluate('() => Exploded3D.current.layers.join()') == 'argile,structure,toile', 'vue éclatée toile : finition, structure, toile')
    pg.keyboard.press('Escape'); pg.select_option('#paramFinish', 'aucune')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + errs[0] if errs else ''))
    b.close()
print('\n' + ('TOUT PASSE' if not fails else '%d échec(s)' % len(fails)))
sys.exit(1 if fails else 0)
