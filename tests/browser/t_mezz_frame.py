# Ossature de la mezzanine (onglet Design) : barre de choix, solidité, épaisseur conseillée, liste de débits.
# Usage : python3 tests/browser/t_mezz_frame.py dist/nomadom-designer.html [dossier_images]
import sys, os
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
OUT = sys.argv[2] if len(sys.argv) > 2 else None
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width': 1400, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(1500)
    pg.click('#tabDesign'); pg.wait_for_timeout(2500)
    check(not pg.is_visible('#dsMezzFrameBar'), 'sans mezzanine : pas de barre « Ossature mezzanine »')
    pg.check('#dsMezzOn'); pg.wait_for_timeout(1500)
    check(pg.is_visible('#dsMezzFrameBar'), 'mezzanine cochée : barre « Ossature mezzanine » visible')
    check(pg.input_value('#dsMfJoist') == 'cls-38x184' and pg.input_value('#dsMfSpacing') == '0.5' and pg.input_value('#dsMfPost') == 'kvh-100x100', 'par défaut : solives CLS 38 × 184 à 50 cm, poteaux KVH 100 × 100')
    t = pg.inner_text('#dsMezzFrame')
    check('tout passe' in t and 'Solives' in t and 'Poutre de rive' in t and '🟡 calculé' in t, 'solidité affichée : tout passe')
    check('Épaisseur réglée 150 mm' in t and pg.is_visible('#dsMfThick'), 'épaisseur 150 mm trop faible : alerte et bouton')
    check(pg.input_value('#dsMfWall') == 'poteaux' and 'la paroi ne porte rien' in t and 'Poutre côté paroi' in t, 'par défaut : mezzanine indépendante (poutre côté paroi sur poteaux)')
    pg.select_option('#dsMfWall', 'paroi'); pg.wait_for_timeout(1200)
    t2 = pg.inner_text('#dsMezzFrame')
    check('🟠' in t2 and 'montants du dôme' in t2 and 'Poutre côté paroi' not in t2, 'appui sur les montants : charge sur le dôme signalée 🟠')
    check(pg.evaluate('CoverDesign.state().mezz.frame.wallSupport') == 'paroi', 'appui gardé dans l\'aménagement')
    pg.select_option('#dsMfWall', 'poteaux'); pg.wait_for_timeout(1200)
    pg.click('#dsMfThick'); pg.wait_for_timeout(1200)
    check(pg.input_value('#dsMezzT') == '0.23' and 'Épaisseur réglée' not in pg.inner_text('#dsMezzFrame') and not pg.is_visible('#dsMfThick'), 'bouton : épaisseur réglée à 0,23 m, alerte levée')
    pg.click('#dsMezzCuts > summary'); pg.wait_for_timeout(300)
    t = pg.inner_text('#dsMezzCuts')
    check('Solives CLS 38 × 184' in t and 'Poutres KVH 80 × 200' in t and 'poutre côté paroi' in t and 'À commander' in t and 'panneaux de 2,44 m × 1,22 m' in t, 'liste de débits : solives, poutre de rive, panneaux')
    # plancher ajusté (NOMAD-2026-018) : arrêté contre la face intérieure des montants (Base) + 1 cm, plan de découpe des panneaux
    dk = pg.evaluate('(() => { const r = CoverDesign._mezzFrame(); return { n: r.deck.sheets, inset: CoverDesign._model().wallInset, refs: r.deck.panels.map(p => p.ref) }; })()')
    check(abs(dk['inset'] - 0.0575) < 1e-9 and dk['n'] >= 3 and pg.locator('#dsMezzDeck polygon').count() == dk['n'] and 'plan de découpe' in t and 'M1' in t and 'points depuis le coin' in t,
          'plancher : arrêté à 57,5 mm des faces (montant 95 mm + 1 cm), plan de découpe de %d panneaux dessiné et coté' % dk['n'])
    a0 = pg.evaluate('CoverDesign._mezzFrame().deckArea')
    pg.click('#tabBase'); pg.fill('#paramStrutDepth', '145'); pg.dispatch_event('#paramStrutDepth', 'change'); pg.click('#tabDesign'); pg.wait_for_timeout(1500)
    a1 = pg.evaluate('CoverDesign._mezzFrame().deckArea')
    check(a1 < a0 - 0.01, 'montants plus épais (145 mm) : plancher plus petit (%.2f → %.2f m²)' % (a0, a1))
    pg.click('#tabBase'); pg.fill('#paramStrutDepth', '95'); pg.dispatch_event('#paramStrutDepth', 'change'); pg.click('#tabDesign'); pg.wait_for_timeout(1500)
    pg.click('#dsMezzCuts > summary') if not pg.evaluate('document.getElementById("dsMezzCuts").open') else None
    if OUT:
        os.makedirs(OUT, exist_ok=True); pg.locator('#dsMezzFrameBar').screenshot(path=os.path.join(OUT, 'mezz-ossature.png'))
    # 3D : ossature dessinée sous la mezzanine, elle suit l'appui choisi
    i_ind = pg.eval_on_selector('#ds3d', 'c => c.toDataURL()')
    pg.select_option('#dsMfWall', 'paroi'); pg.wait_for_timeout(1500)
    i_par = pg.eval_on_selector('#ds3d', 'c => c.toDataURL()')
    check(i_par != i_ind, '3D : l\'ossature suit l\'appui choisi (poteaux côté paroi présents ou non)')
    pg.select_option('#dsMfWall', 'poteaux'); pg.wait_for_timeout(1500)
    check(pg.eval_on_selector('#ds3d', 'c => c.toDataURL()') == i_ind, '3D : retour à l\'appui indépendant, même image')
    # côtés droits : poteaux
    pg.select_option('#dsMezzShape', 'droit'); pg.wait_for_timeout(1500)
    t = pg.inner_text('#dsMezzFrame')
    check('Poteaux (' in t and 'compression' in t, 'côtés droits : poteaux contrôlés en compression')
    # section trop faible
    pg.select_option('#dsMfJoist', 'cls-38x89'); pg.wait_for_timeout(1200)
    t = pg.inner_text('#dsMezzFrame')
    check('🔴' in t and 'il faut au moins CLS 38 × 140' in t and 'masquée' in t, 'solives CLS 38 × 89 : 🔴, conseil CLS 38 × 140, débits masqués')
    check(pg.evaluate('CoverDesign.state().mezz.frame.joistSection') == 'cls-38x89', 'choix gardé dans l\'aménagement')
    pg.select_option('#dsMfSpacing', '0.3'); pg.wait_for_timeout(1200)
    r = pg.evaluate('(() => { const r = CoverDesign._mezzFrame(); return { sp: r.spacing, n: r.joists.length }; })()')
    check(r['sp'] == 0.3, 'entraxe 30 cm pris en compte (' + str(r['n']) + ' solives)')
    pg.select_option('#dsMfJoist', 'cls-38x184'); pg.select_option('#dsMfSpacing', '0.5'); pg.select_option('#dsMezzShape', 'demi'); pg.wait_for_timeout(1000)
    pg.uncheck('#dsMezzOn'); pg.wait_for_timeout(1000)
    check(not pg.is_visible('#dsMezzFrameBar'), 'mezzanine décochée : barre cachée')
    check(not errs, 'aucune erreur JavaScript' + ('' if not errs else ' : ' + errs[0]))
    b.close()
print('\n' + ('TOUT PASSE' if not fails else str(len(fails)) + ' échec(s)'))
sys.exit(1 if fails else 0)
