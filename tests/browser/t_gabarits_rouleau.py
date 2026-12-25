# Gabarits — plan de coupe par rouleau. Un gabarit sans référence va sur le rouleau général (toile à la laize
# globale) ou sur un rouleau séparé (autre laize / matière). Une référence de rouleau (matière + laize, créée hors
# gabarit) est attribuée à des gabarits : ils s'ajoutent tous à ce rouleau, et leur laize/matière sont imposées.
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
    # gabarit 1 (deux triangles voisins)
    pg.click('#btnCreatePanel'); pg.wait_for_timeout(200)
    pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
    pg.mouse.click(cx + 40, cy + 8); pg.wait_for_timeout(200)
    pg.click('#btnPnGabarit'); pg.wait_for_timeout(400)
    # gabarit 2 : une autre paire de triangles voisins, libre (cherchée, car le dôme peut être occupé)
    n0 = pg.evaluate("document.querySelectorAll('[data-pn-mat]').length")
    for dx, dy in [(-160, -60), (-120, -20), (120, 60), (160, 20), (-200, 40), (200, -40)]:
        pg.click('#btnCreatePanel'); pg.wait_for_timeout(150)
        pg.mouse.click(cx + dx, cy + dy); pg.wait_for_timeout(150); pg.mouse.click(cx + dx + 40, cy + dy + 8); pg.wait_for_timeout(150)
        if pg.is_enabled('#btnPnGabarit'): pg.evaluate("document.getElementById('btnPnGabarit').click()"); pg.wait_for_timeout(300)
        if pg.evaluate("document.querySelectorAll('[data-pn-mat]').length") > n0: break
    check(pg.evaluate("document.querySelectorAll('[data-pn-mat]').length") == 2, 'deux gabarits créés')
    pg.click('#btnRoll'); pg.wait_for_timeout(1500)
    rt = lambda: pg.inner_text('#panelsReadout') if pg.query_selector('#panelsReadout') else ''
    # sélecteur « Rouleau affiché » : choisir un rouleau par une partie de son libellé ('principal' ou un nom)
    def pick(label):
        ok = pg.evaluate("(s) => { const sel = document.getElementById('rollViewSel'); if (!sel) return false; const o = [...sel.options].find(x => x.textContent.includes(s)); if (!o) return false; sel.value = o.value; sel.dispatchEvent(new Event('change')); return true; }", label)
        pg.wait_for_timeout(400)
        return ok
    check('G1·1' in rt() and 'G2·1' in rt(), 'gabarits sans référence : présents sur le rouleau général')
    check('non inclus' not in rt(), 'gabarits à la laize globale : pas d\'avertissement d\'exclusion')
    # laize différente pour le gabarit 1 : rouleau séparé à sa laize
    pg.evaluate("document.querySelector('[data-pn-lzopen=\"1\"]') && document.querySelector('[data-pn-lzopen=\"1\"]').click()")
    pg.wait_for_timeout(300)
    pg.click('[data-pn-lz="1:laize"]'); pg.fill('[data-pn-lz="1:laize"]', '1100'); pg.dispatch_event('[data-pn-lz="1:laize"]', 'change'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    check(pick('« Toile »') and 'laize 1100' in pg.evaluate("document.getElementById('rollViewSel').selectedOptions[0].textContent"), 'laize 1100 mm : rouleau séparé « Toile » proposé et affiché à la laize 1100')
    check('G1·1' in rt() and 'non inclus' not in rt(), 'laize 1100 mm : le gabarit est dans son rouleau séparé, sans avertissement')
    pick('principal')
    check('G1·1' not in rt() and 'G2·1' in rt(), 'rouleau principal : le gabarit posé sur le rouleau séparé n\'y figure pas')
    pick('« Toile »')
    # laize trop étroite pour le gabarit lui-même : avertissement, pas de rouleau
    pg.click('[data-pn-lz="1:laize"]'); pg.fill('[data-pn-lz="1:laize"]', '900'); pg.dispatch_event('[data-pn-lz="1:laize"]', 'change'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    check('non inclus' in rt() and 'Rouleau « Toile »' not in rt(), 'laize 900 mm (trop étroite pour le gabarit) : avertissement, pas de rouleau')
    check('il manque' in rt() and ' mm de laize' in rt(), 'laize 900 mm : le gabarit trop large est signalé avec la laize qui manque')
    pg.evaluate("document.querySelector('[data-pn-lzreset=\"1\"]') && document.querySelector('[data-pn-lzreset=\"1\"]').click()")
    pg.wait_for_timeout(300)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    tot = ' '.join(pg.eval_on_selector_all('.muted', 'els => els.map(e => e.innerText)'))
    check('m linéaires' in tot, 'total : mètres linéaires affichés à côté des m²')

    # 1) créer une référence hors gabarit : PVC cristal 1820
    pg.click('[data-pn-refadd="1"]'); pg.wait_for_timeout(400)
    pg.fill('[data-pn-refname="R1"]', 'PVC cristal 1820'); pg.dispatch_event('[data-pn-refname="R1"]', 'change'); pg.wait_for_timeout(300)
    pg.select_option('[data-pn-refmat="R1"]', 'pvc'); pg.wait_for_timeout(300)
    pg.fill('[data-pn-reflaize="R1"]', '1820'); pg.dispatch_event('[data-pn-reflaize="R1"]', 'change'); pg.wait_for_timeout(500)
    check(pg.query_selector('[data-pn-refsel="1"] option[value="R1"]') is not None, 'référence créée : proposée sur chaque gabarit')
    # 2) attribuer au gabarit 1 : laize et matière imposées
    pg.select_option('[data-pn-refsel="1"]', 'R1'); pg.wait_for_timeout(500)
    check('Laize imposée par la référence' in pg.inner_text('#pnList') and pg.query_selector('[data-pn-lz="1:laize"]') is None, 'gabarit avec référence : laize imposée, plus de champ laize')
    check(pg.is_disabled('[data-pn-mat="1"]'), 'gabarit avec référence : matière imposée (verrouillée)')
    # 3) gabarit 2, même référence : un seul rouleau qui les contient tous les deux
    pg.evaluate("document.querySelector('[data-pn-lzopen=\"2\"]') && document.querySelector('[data-pn-lzopen=\"2\"]').click()"); pg.wait_for_timeout(300)
    pg.select_option('[data-pn-refsel="2"]', 'R1'); pg.wait_for_timeout(500)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    check(pick('PVC cristal 1820') and 'G1·1' in rt() and 'G2·1' in rt(), 'deux gabarits de la référence : un seul rouleau « PVC cristal 1820 » les contient tous les deux')
    pick('principal')
    check('G1·1' not in rt() and 'G2·1' not in rt(), 'les gabarits de la référence ne sont plus sur le rouleau général')
    # « Tous les rouleaux » : rouleaux empilés, total = somme des métrages affichés
    pick('Tous les rouleaux'); tt = rt()
    import re
    ms = [float(x) for x in re.findall(r'Rouleau (?:principal|« [^»]+ ») : ([\d.]+) m', tt)]
    tot = re.search(r'Total tous rouleaux ([\d.]+) m', tt)
    check(tot is not None and len(ms) >= 2 and abs(sum(ms) - float(tot.group(1))) < 0.02, 'tous les rouleaux : total = somme des métrages des rouleaux empilés')
    check('Rouleau « PVC cristal 1820 »' in tt and 'G1·1' in tt and 'G2·1' in tt, 'tous les rouleaux : le rouleau de référence et ses gabarits sont affichés')
    check('Utilisation' in tt and 'Chute' in tt and 'Morceaux' in tt, 'chiffres par rouleau : utilisation, chute et morceaux affichés')
    pick('principal')
    # 4) retirer la référence : le gabarit 1 repasse en toile générale
    pg.select_option('[data-pn-refsel="1"]', ''); pg.wait_for_timeout(400)
    pg.select_option('[data-pn-mat="1"]', 'toile'); pg.wait_for_timeout(400)
    pg.click('#btnRoll'); pg.wait_for_timeout(1200)
    pick('principal')
    check('G1·1' in rt() and 'PVC cristal 1820' in rt(), 'référence retirée : le gabarit 1 repasse sur le rouleau général, le gabarit 2 reste sur la référence')
    # découpe personnalisée : bandeau automatique, retour au standard, reprise des gabarits
    check('Découpe personnalisée' in pg.inner_text('#pnList'), 'gabarits présents : bandeau « Découpe personnalisée » affiché')
    pg.click('#btnCutStd'); pg.wait_for_timeout(800)
    check('Découpage standard' in pg.inner_text('#pnList') and 'Découpe personnalisée' not in pg.inner_text('#pnList'), 'retour au standard : bandeau standard, plus de découpe personnalisée')
    pg.click('#btnCutCustom'); pg.wait_for_timeout(800)
    check('Découpe personnalisée' in pg.inner_text('#pnList'), 'reprise des gabarits : découpe personnalisée à nouveau active')
    # « Tout exporter » : morceaux des Étages + fiches de TOUS les gabarits + matière à commander, dans un même document
    pg.click('#btnRoll'); pg.wait_for_timeout(800)
    check(pg.query_selector('#btnPrintAll2') is not None, 'bouton « Tout exporter » présent')
    if pg.query_selector('#btnPrintAll2'):
        with pg.expect_popup() as pop: pg.click('#btnPrintAll2')
        pg.wait_for_timeout(800)
        ph = pop.value.content()
        check('Matière à commander' in ph and 'Gabarit G1' in ph and 'Gabarit G2' in ph and 'Traçage' in ph, 'tout exporter : fiches de tous les gabarits et matière à commander dans le même document')
    check(not errs, 'aucune erreur JavaScript' + (' : ' + str(errs[:2]) if errs else ''))
    b.close()
print('RÉSULTAT : ' + ('OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')'))
sys.exit(1 if fails else 0)
