# Fiches de traçage : la méthode équerre liste tous les points triés par X (un seul passage de mètre)
import sys, os, time
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(cond, msg):
    print(('OK   ' if cond else 'ÉCHEC ') + msg)
    if not cond: fails.append(msg)
JS = """() => [...document.querySelectorAll('h3')].filter(x => x.textContent.startsWith('Méthode équerre')).map(h => {
  let t = h.nextElementSibling; while (t && t.tagName !== 'TABLE') t = t.nextElementSibling;
  return [...t.querySelectorAll('tr')].slice(1).map(r => [...r.cells].map(c => c.textContent.trim())); })"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width': 1400, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(1500)
    pg.click('#tabCover'); pg.click('#btnDevelopEtages')
    pg.wait_for_selector('#btnPrintAll', timeout=120000)
    with pg.expect_popup() as pop: pg.click('#btnPrintAll')
    pp = pop.value; pp.wait_for_timeout(1000)
    tabs = pp.evaluate(JS)
    check(len(tabs) >= 3, 'fiches pièces : %d tableaux équerre' % len(tabs))
    num = lambda s: float(s.replace(' ', '').replace(' ', '').replace(',', '.'))
    bad = [i for i, t in enumerate(tabs) if [num(r[2]) for r in t] != sorted(num(r[2]) for r in t)]
    check(not bad, 'chaque tableau équerre est trié par X croissant (non triés : %s)' % bad)
    check(all(len(t) >= 3 for t in tabs), 'chaque pièce : au moins 3 points')
    check('Méthode corde' in pp.content() and 'Passe 1' in pp.content(), 'corde et équerre séparées, passes expliquées')
    check(not errs, 'aucune erreur JS ' + str(errs[:2]))
    b.close()
sys.exit(1 if fails else 0)
