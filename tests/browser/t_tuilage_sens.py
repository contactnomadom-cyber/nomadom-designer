# Sens du tuilage par étage : réglage dans Cover+, effet sur les côtés A/B, enregistrement dans le projet
import sys, os
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1]); fails = []
def check(ok, msg):
    print(('OK   ' if ok else 'ÉCHEC ') + msg)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width': 1400, 'height': 1000}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
    pg.goto(APP); pg.wait_for_timeout(1500); pg.click('#tabCover'); pg.wait_for_timeout(500)
    boxes = pg.locator('#tuilageFlipBox input[data-flip]')
    n = boxes.count(); check(n >= 4, 'une case par étage (sommet + étages) : ' + str(n))
    check(pg.locator('#tuilageFlipBox input:checked').count() == 0, 'par défaut : aucune case cochée (règle d\'origine)')
    pg.select_option('#paramCutStrategy', 'pieces'); pg.click('#btnDevelopEtages'); pg.wait_for_timeout(1200)
    names = pg.evaluate("CoverApp.sheetNames ? CoverApp.sheetNames() : null")
    ref = {nm: pg.evaluate("n => CoverApp.sheetSides(n)", nm) for nm in ['S1', 'E1-1', 'E2-1', 'E2-2', 'E3-1']}
    check(all(v for v in ref.values()), 'côtés lus pour les morceaux de référence')
    pg.check('#tuilageFlipBox input[data-flip="2"]'); pg.wait_for_timeout(800)
    new = {nm: pg.evaluate("n => CoverApp.sheetSides(n)", nm) for nm in ref}
    ch = {nm: [i for i, (a, b2) in enumerate(zip(ref[nm], new[nm])) if a != b2] for nm in ref}
    check(not ch['S1'] and not ch['E1-1'] and not ch['E3-1'], 'étage 2 inversé : les autres étages ne bougent pas')
    check(len(ch['E2-1']) + len(ch['E2-2']) > 0, 'étage 2 inversé : ses côtés changent')
    check(all(ref['E2-1'][i].split(':')[0] in ('montante', 'fermeture') for i in ch['E2-1']) and all(ref['E2-2'][i].split(':')[0] in ('montante', 'fermeture') for i in ch['E2-2']), 'seules les coutures montantes / fermetures changent (pas la couture d\'étage)')
    # enregistré avec le projet
    pg.click('#tabProjet'); pg.fill('#pjName', 'Sens étage 2'); pg.click('#pjSave'); pg.wait_for_timeout(300)
    check('Sens du tuilage inversé : étage 2' in pg.inner_text('.pj-list'), 'le projet enregistré mentionne l\'étage inversé')
    pg.click('#tabCover'); pg.uncheck('#tuilageFlipBox input[data-flip="2"]'); pg.wait_for_timeout(800)
    back = pg.evaluate("n => CoverApp.sheetSides(n)", 'E2-1'); check(back == ref['E2-1'], 'case décochée : retour exact à la règle d\'origine')
    pg.click('#tabProjet'); pg.click('.pj-item:has-text("Sens étage 2") [data-pj-restore]'); pg.wait_for_timeout(1000); pg.click('#tabCover'); pg.wait_for_timeout(500)
    check(pg.locator('#tuilageFlipBox input[data-flip="2"]').is_checked(), 'restauration : la case de l\'étage 2 est recochée')
    pg.click('#btnDevelopEtages'); pg.wait_for_timeout(800)
    check(pg.evaluate("n => CoverApp.sheetSides(n)", 'E2-1') == new['E2-1'], 'restauration : côtés identiques à ceux enregistrés')
    check(not errs, 'aucune erreur console : ' + str(errs[:3]))
    b.close()
print('\n' + (str(len(fails)) + ' ÉCHEC(S)' if fails else 'TOUT PASSE')); sys.exit(1 if fails else 0)
