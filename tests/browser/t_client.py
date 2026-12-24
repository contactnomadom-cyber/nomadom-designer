# Vitrine (NOMAD-2026-010) : parcours en 5 étapes, clic sur les triangles, devis, lien de reprise
# Usage : python3 tests/browser/t_client.py dist/nomadom-vitrine.html
import sys, os
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
APP = 'file://' + os.path.abspath(sys.argv[1])
fails = []
def check(c, m):
    print(('OK   ' if c else 'ÉCHEC ') + m)
    if not c: fails.append(m)

def face_point(pg, idx):
    # centre à l'écran d'une face visible (côté visiteur), en pixels CSS
    return pg.evaluate('''i => { const v = clientApp.view, f = v.drawn.find(d => d.idx === i && d.front); if (!f) return null;
      const r = document.getElementById('view').getBoundingClientRect(), k = r.width / document.getElementById('view').width;
      const x = (f.q[0][0] + f.q[1][0] + f.q[2][0]) / 3, y = (f.q[0][1] + f.q[1][1] + f.q[2][1]) / 3;
      return [r.left + x * k, r.top + y * k]; }''', idx)

def front_face(pg):
    # face la plus proche du visiteur (dessinée en dernier) : jamais cachée
    return pg.evaluate('() => { const d = clientApp.view.drawn.filter(f => f.front); return d[d.length - 1].idx; }')

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1300, 'height': 820})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(APP); pg.wait_for_timeout(600)
    visible = lambda: pg.evaluate("() => [...document.querySelectorAll('.step')].filter(s => !s.hidden).map(s => +s.dataset.step)")
    check(pg.locator('#steps button').count() == 5, '5 étapes affichées')
    # vue d'au-dessus : les triangles du sommet sont tournés vers le visiteur (pas l'intérieur vu par en dessous)
    top = pg.evaluate('''() => { const v = clientApp.view, d = v.dome, ys = new Map(d.points.map(p => [p._id, p.y])), yMax = Math.max(...ys.values());
      const tops = v.drawn.filter(f => d.faces[f.idx].pointIds.some(i => ys.get(i) > yMax - 1e-6)); return [tops.length, tops.filter(f => f.front).length]; }''')
    check(top[0] == 5 and top[1] == 5, 'vue d\'au-dessus : les 5 triangles du sommet sont vus de l\'extérieur (' + str(top[1]) + '/5)')
    check(visible() == [0], 'étape 1 (Taille) au départ')
    check(pg.is_disabled('#prev'), 'Retour désactivé à la première étape')
    # étape 1 : réglage de la taille
    pg.fill('#diamNum', '4.5'); pg.dispatch_event('#diamNum', 'change')
    check(pg.input_value('#diamNum') == '4.50', 'diamètre 4,50 m')
    pg.click('#next'); check(visible() == [1], 'Suivant → étape 2 (Ouvertures)')
    # étape 2 : clic sur un triangle → fenêtre, nouveau clic → toile
    check(pg.inner_text('#winCount') == 'Aucune fenêtre' and not pg.is_visible('#winWarn'), 'aucune fenêtre au départ, pas d\'avertissement')
    i = front_face(pg); pt = face_point(pg, i)
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(100)
    check(pg.inner_text('#winCount').startswith('1 fenêtre'), 'clic sur un triangle → 1 fenêtre (' + pg.inner_text('#winCount') + ')')
    check(pg.is_visible('#winWarn') and 'PVC cristal' in pg.inner_text('#winWarn'), 'avertissement PVC cristal visible')
    pg.mouse.click(pt[0], pt[1]); pg.wait_for_timeout(100)
    check(pg.inner_text('#winCount') == 'Aucune fenêtre', 'nouveau clic → retour à la toile')
    pg.mouse.click(pt[0], pt[1])
    # un glisser ne doit pas créer de fenêtre
    pg.mouse.move(300, 400); pg.mouse.down(); pg.mouse.move(420, 380, steps=6); pg.mouse.up(); pg.wait_for_timeout(100)
    check(pg.inner_text('#winCount').startswith('1 fenêtre'), 'glisser pour tourner : pas de fenêtre ajoutée')
    j = front_face(pg); pj = face_point(pg, j); pg.mouse.click(pj[0], pj[1]); pg.wait_for_timeout(100)
    check(pg.inner_text('#winCount').startswith('2 fenêtres'), 'deuxième fenêtre après rotation')
    # étape 3 : entrée
    pg.click('#next'); check(visible() == [2], 'étape 3 (Entrée)')
    check(pg.locator('input[name=entry]').count() == 3, '3 entrées proposées')
    check('à chiffrer' in pg.inner_text('#entryList'), 'prix des entrées « à chiffrer » (grille vide)')
    pg.check('input[name=entry][value=sas]')
    # étape 4 : couleur
    pg.click('#next'); check(visible() == [3], 'étape 4 (Finition)')
    check(pg.locator('input[name=color]').count() == 5, '5 couleurs proposées (ébène, vert, écru, sable, gris)')
    pg.click('.swatch:has(input[value=gris])')
    check(pg.evaluate("() => clientApp.view.color") == '#a9aaa6', 'couleur grise appliquée au dôme 3D')
    # Retour garde les choix
    pg.click('#prev'); check(visible() == [2] and pg.is_checked('input[name=entry][value=sas]'), 'Retour : l\'entrée choisie est gardée')
    pg.click('#steps button[data-go="4"]'); check(visible() == [4], 'clic sur l\'étape 5 (Devis)')
    check(pg.is_hidden('#next'), 'Suivant masqué à la dernière étape')
    # étape 5 : devis
    rows = pg.locator('#quoteTable tr').count()
    check(rows == 4, 'devis : 4 postes (kit, fenêtres, entrée, couleur) — ' + str(rows))
    check('Fenêtres PVC cristal × 2' in pg.inner_text('#quoteTable'), 'devis : ligne « Fenêtres PVC cristal × 2 »')
    check('à chiffrer' in pg.inner_text('#total') and '4 poste(s) à chiffrer' in pg.inner_text('#missing'), 'devis : total « à chiffrer » tant que la grille est vide')
    check('hors TVA' in pg.inner_text('#taxNote'), 'devis : mention « hors TVA »')
    check(pg.is_visible('#quoteWarn'), 'devis : avertissement PVC visible')
    mail = unquote(pg.get_attribute('#quote', 'href'))
    for s in ['mailto:contact.nomadom@gmail.com', 'frequence=3V', 'methode=Kruschke', 'diametre=4.50', 'fenetres=2', 'entree=sas', 'couleur=gris', 'Revoir ma configuration : file://']:
        check(s in mail, 'e-mail : contient « ' + s + ' »')
    resume = pg.get_attribute('#resume', 'href')
    cfg = pg.evaluate('() => JSON.stringify(clientApp.config)')
    # lien de reprise : nouvelle page, même configuration
    p2 = b.new_page(viewport={'width': 1300, 'height': 820}); p2.on('pageerror', lambda e: errs.append(str(e)))
    p2.goto(resume); p2.wait_for_timeout(600)
    check(p2.evaluate('() => JSON.stringify(clientApp.config)') == cfg, 'lien de reprise : même configuration (' + resume.split('?')[1] + ')')
    check(p2.input_value('#diamNum') == '4.50' and p2.is_checked('input[name=color][value=gris]'), 'lien de reprise : diamètre et couleur affichés')
    # téléphone : la page reste utilisable
    p3 = b.new_page(viewport={'width': 390, 'height': 800}); p3.on('pageerror', lambda e: errs.append(str(e)))
    p3.goto(APP); p3.wait_for_timeout(500)
    check(p3.evaluate('() => document.documentElement.scrollWidth <= 392'), 'téléphone : pas de défilement horizontal')
    check(not errs, 'aucune erreur JavaScript' + ((' : ' + ' | '.join(errs)) if errs else ''))
    b.close()
sys.exit(1 if fails else 0)
