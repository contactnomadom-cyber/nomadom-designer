# NOMAD-2026-010 — onglet Bibliothèque : fiches de coutures liées à Cover+, patrons sur fond millimétré
import sys, os
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(ok, msg):
    print(('OK   ' if ok else 'ÉCHEC ') + msg)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={'width': 1400, 'height': 1250}); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.goto(APP); pg.wait_for_timeout(2000)
    # réglage Cover+ : rabattue, A 50, B 25
    pg.click('#tabCover'); pg.wait_for_timeout(500)
    pg.select_option('#paramSeamType', 'rabattue')
    pg.fill('#paramSeamA', '50'); pg.fill('#paramSeamB', '25')
    pg.dispatch_event('#paramSeamA', 'change'); pg.dispatch_event('#paramSeamB', 'change')
    pg.click('#tabBibli'); pg.wait_for_timeout(500)
    vis = pg.evaluate("[...document.querySelectorAll('main > section, main > div')].filter(e => e.offsetParent !== null).map(e => e.id)")
    check(vis == ['viewBibli'], 'seule la vue Bibliothèque est visible (' + str(vis) + ')')
    check(pg.evaluate("document.getElementById('tabBibli').classList.contains('active')"), 'onglet Bibliothèque actif')
    t = pg.evaluate("document.getElementById('viewBibli').innerText")
    check('Couture rabattue' in t and 'A 50 mm' in t and 'B 25 mm' in t, 'la fiche reprend les réglages de Cover+ (A 50, B 25)')
    check(pg.evaluate("document.querySelectorAll('#bibResult svg').length") == 3, 'trois croquis pour la couture rabattue')
    # changer le type : les marges par défaut changent, la fiche aussi
    pg.select_option('[data-bib-s="type"]', 'recouvrement'); pg.wait_for_timeout(300)
    t = pg.evaluate("document.getElementById('bibResult').innerText")
    check('Recouvrement' in t and 'A 40 mm' in t and pg.evaluate("document.querySelectorAll('#bibResult svg').length") == 1, 'type Recouvrement : fiche et marges mises à jour')
    # écartement trop grand -> avertissement
    pg.select_option('[data-bib-s="type"]', 'rabattue'); pg.wait_for_timeout(200)
    pg.fill('[data-bib-s="gap"]', '30'); pg.wait_for_timeout(300)
    check(pg.evaluate("document.querySelectorAll('#bibResult .bib-warn').length") >= 1, 'écartement des aiguilles trop grand : avertissement visible')
    # patrons
    pg.click('[data-bib-sub="patrons"]'); pg.wait_for_timeout(300)
    check(pg.evaluate("document.querySelectorAll('.bib-card').length") >= 16, 'liste des patrons de l\'atelier (rayon par défaut)')
    pg.click('[data-bib-open="pochon"]'); pg.wait_for_timeout(300)
    check(pg.evaluate("!!document.querySelector('.bib-planbox svg pattern#mm10')"), 'patron sur fond millimétré')
    pg.click('[data-bib-p="W"]')
    w1 = pg.evaluate("document.querySelector('.bib-planbox svg').getAttribute('viewBox')")
    pg.fill('[data-bib-p="W"]', '300'); pg.wait_for_timeout(300)
    check(pg.evaluate("document.activeElement && document.activeElement.dataset.bibP === 'W'"), 'le champ garde le curseur pendant la frappe')
    w2 = pg.evaluate("document.querySelector('.bib-planbox svg').getAttribute('viewBox')")
    check(w1 != w2, 'changer la largeur redessine le patron (' + w1 + ' → ' + w2 + ')')
    pg.check('[data-bib-real="1"]'); pg.wait_for_timeout(300)
    check(pg.evaluate("/mm$/.test(document.querySelector('.bib-planbox svg').getAttribute('width'))"), 'taille réelle : largeur en millimètres')
    pg.select_option('[data-bib-shelf]', 'tous'); pg.wait_for_timeout(200)
    pg.click('[data-bib-open="banane-2"]'); pg.wait_for_timeout(300)
    check(pg.evaluate("!!document.querySelector('#bibResult a[href^=\"https://\"][rel~=noopener]')"), 'fiche web : lien de recherche sécurisé')
    # retour aux autres onglets
    for tab, view in [('tabCover', 'viewCover'), ('tabInfo', 'viewInfo'), ('tabBase', 'viewBase'), ('tabQuadri', 'viewQuadri'), ('tabDesign', 'viewDesign')]:
        pg.click('#' + tab); pg.wait_for_timeout(700)
        vis = pg.evaluate("[...document.querySelectorAll('main > section, main > div')].filter(e => e.offsetParent !== null).map(e => e.id)")
        check('viewBibli' not in vis and view in vis, 'onglet ' + tab + ' : la Bibliothèque se referme (' + str(vis) + ')')
    pg.click('#tabBibli'); pg.wait_for_timeout(300)
    check(pg.evaluate("document.getElementById('viewBibli').innerText.length") > 200, 'réouverture de la Bibliothèque')
    check(not errs, 'aucune erreur de console ' + str(errs[:3]))
    print('RÉSULTAT :', 'OK' if not fails else 'ÉCHEC (' + str(len(fails)) + ')')
    pg.click('#tabBibli'); pg.wait_for_timeout(200)
    pg.click('[data-bib-sub="coutures"]') if pg.query_selector('[data-bib-sub="coutures"]') else None
    pg.select_option('[data-bib-s="type"]', 'anglaise'); pg.wait_for_timeout(300)
    ta = pg.inner_text('#bibResult')
    check('Couture à l\'anglaise' in ta and 'ENVERS contre ENVERS' in ta and pg.evaluate("document.querySelectorAll('#bibResult svg').length") == 3, 'couture à l\'anglaise : fiche, étape envers contre envers, trois croquis')
    b.close()
sys.exit(1 if fails else 0)
